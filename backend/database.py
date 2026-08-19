import os
from contextvars import ContextVar
from dotenv import load_dotenv
from sqlalchemy import create_engine, Column, Integer, String, Float, DateTime, Text, Boolean, ForeignKey, inspect, text, event
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, relationship, with_loader_criteria
from datetime import datetime, timedelta
from security import hash_password

load_dotenv()

ENV = os.getenv("NETWORKGUARD_ENV", "development").lower()

DATABASE_URL = os.getenv("DATABASE_URL") or os.getenv("NETWORKGUARD_DATABASE_URL", "sqlite:///./networkguard.db")
if DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg2://", 1)
elif DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg2://", 1)

IS_SQLITE = DATABASE_URL.startswith("sqlite")

if ENV == "production" and IS_SQLITE:
    raise ValueError("PostgreSQL is required in production. Set NETWORKGUARD_DATABASE_URL or DATABASE_URL to a PostgreSQL connection string.")
_connect_args = {"check_same_thread": False} if IS_SQLITE else {}
_engine_options = {
    "connect_args": _connect_args,
    "pool_pre_ping": not IS_SQLITE,
}
if not IS_SQLITE:
    _engine_options.update({
        "pool_size": int(os.getenv("DATABASE_POOL_SIZE", os.getenv("NETWORKGUARD_DATABASE_POOL_SIZE", "10"))),
        "max_overflow": int(os.getenv("DATABASE_MAX_OVERFLOW", os.getenv("NETWORKGUARD_DATABASE_MAX_OVERFLOW", "20"))),
    })

engine = create_engine(DATABASE_URL, **_engine_options)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()
CURRENT_TENANT_ID: ContextVar[int | None] = ContextVar("CURRENT_TENANT_ID", default=None)
CURRENT_ROLE: ContextVar[str | None] = ContextVar("CURRENT_ROLE", default=None)


def set_tenant_context(company_id: int | None, role: str | None):
    CURRENT_TENANT_ID.set(None if role == "superadmin" else company_id)
    CURRENT_ROLE.set(role)


def clear_tenant_context():
    CURRENT_TENANT_ID.set(None)
    CURRENT_ROLE.set(None)


class Company(Base):
    __tablename__ = "companies"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True)
    email = Column(String)
    plan = Column(String, default="basic")
    active = Column(Boolean, default=True)
    subscription_start = Column(DateTime, default=datetime.now)
    subscription_end = Column(DateTime, default=lambda: datetime.now() + timedelta(days=30))
    created_at = Column(DateTime, default=datetime.now)
    users = relationship("User", back_populates="company", cascade="all, delete-orphan")
    threats = relationship("ThreatLog", back_populates="company")


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String)
    email = Column(String, unique=True)
    password = Column(String)
    role = Column(String, default="viewer")
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)
    active = Column(Boolean, default=True)
    login_attempts = Column(Integer, default=0)
    locked_until = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.now)
    company = relationship("Company", back_populates="users")
    refresh_tokens = relationship("RefreshToken", back_populates="user", cascade="all, delete-orphan")


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"
    id = Column(Integer, primary_key=True, index=True)
    token_hash = Column(String, unique=True, index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    revoked = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.now)
    expires_at = Column(DateTime, nullable=False)
    revoked_at = Column(DateTime, nullable=True)
    user_agent = Column(String, nullable=True)
    ip_address = Column(String, nullable=True)
    user = relationship("User", back_populates="refresh_tokens")


class ThreatLog(Base):
    __tablename__ = "threats"
    id = Column(Integer, primary_key=True, index=True)
    ip = Column(String)  # Source IP
    dst_ip = Column(String, nullable=True)  # Destination IP
    threat_level = Column(String)
    threat_type = Column(String)
    anomaly_score = Column(Float)
    port = Column(Integer)
    packets = Column(Float)
    connections = Column(Float)
    detected_at = Column(DateTime, default=datetime.now)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)
    company = relationship("Company", back_populates="threats")
    # New fields for IT managers
    description = Column(Text, nullable=True)  # Detailed description of the threat
    source_device_info = Column(Text, nullable=True)  # Store as JSON (source device name, vendor, type, etc.)
    dst_device_info = Column(Text, nullable=True)  # Store as JSON (destination device info)
    flow_details = Column(Text, nullable=True)  # Store as JSON (packet count, bytes, duration, etc.)
    status = Column(String, default="new")  # new, investigating, mitigated, resolved
    action_items = Column(Text, nullable=True)  # Store as JSON (list of recommended actions)
    resolved_at = Column(DateTime, nullable=True)  # When threat was resolved
    resolved_by = Column(String, nullable=True)  # User ID or name who resolved it


class NetworkDevice(Base):
    __tablename__ = "devices"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String)
    ip = Column(String)
    mac_address = Column(String, nullable=True)
    vendor = Column(String, nullable=True)
    hostname = Column(String, nullable=True)
    device_type = Column(String, nullable=True)
    open_ports = Column(Text, nullable=True)  # Store as JSON string
    status = Column(String)
    os = Column(String)
    last_seen = Column(DateTime, default=datetime.now)
    risk_score = Column(Float, default=0.0)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)


class AIAnalysis(Base):
    __tablename__ = "ai_analysis"
    id = Column(Integer, primary_key=True, index=True)
    analysis_type = Column(String)
    result = Column(Text)
    confidence = Column(Float)
    created_at = Column(DateTime, default=datetime.now)


class EnrollmentToken(Base):
    __tablename__ = "enrollment_tokens"
    id = Column(Integer, primary_key=True, index=True)
    token_hash = Column(String, unique=True, index=True, nullable=False)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    label = Column(String, nullable=True)
    created_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.now)
    expires_at = Column(DateTime, nullable=False)
    used_at = Column(DateTime, nullable=True)
    revoked = Column(Boolean, default=False)


class RegisteredAgent(Base):
    __tablename__ = "registered_agents"
    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    hostname = Column(String, nullable=True)
    ip = Column(String, nullable=True)
    agent_key_hash = Column(String, unique=True, index=True, nullable=False)
    enrollment_token_id = Column(Integer, ForeignKey("enrollment_tokens.id"), nullable=True)
    registered_at = Column(DateTime, default=datetime.now)
    last_seen_at = Column(DateTime, default=datetime.now)
    active = Column(Boolean, default=True)


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True, index=True)
    actor_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)
    action = Column(String, nullable=False)
    target_type = Column(String, nullable=True)
    target_id = Column(String, nullable=True)
    ip_address = Column(String, nullable=True)
    details = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.now, index=True)


class Backup(Base):
    __tablename__ = "backups"
    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)
    backup_type = Column(String, default="full")
    file_path = Column(String, nullable=True)
    file_size_bytes = Column(Integer, nullable=True)
    status = Column(String, default="pending")
    error_message = Column(Text, nullable=True)
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    created_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.now)


class Subscription(Base):
    __tablename__ = "subscriptions"
    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False, unique=True)
    plan = Column(String, default="basic")
    status = Column(String, default="active")
    payment_provider = Column(String, nullable=True)
    payment_provider_customer_id = Column(String, nullable=True)
    payment_provider_subscription_id = Column(String, nullable=True)
    current_period_start = Column(DateTime, nullable=True)
    current_period_end = Column(DateTime, nullable=True)
    cancel_at_period_end = Column(Boolean, default=False)
    canceled_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.now)
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now)


TENANT_SCOPED_MODELS = (User, ThreatLog, NetworkDevice, AuditLog, Backup)


@event.listens_for(SessionLocal, "do_orm_execute")
def add_tenant_criteria(execute_state):
    tenant_id = CURRENT_TENANT_ID.get()
    if tenant_id is None or not execute_state.is_select:
        return
    for model in TENANT_SCOPED_MODELS:
        execute_state.statement = execute_state.statement.options(
            with_loader_criteria(
                model,
                lambda cls: cls.company_id == tenant_id,
                include_aliases=True,
            )
        )


def init_db():
    Base.metadata.create_all(bind=engine)
    migrate_schema()
    seed_data()
    migrate_plaintext_passwords()


def migrate_schema():
    inspector = inspect(engine)
    user_columns = {col["name"] for col in inspector.get_columns("users")} if "users" in inspector.get_table_names() else set()
    threat_columns = {col["name"] for col in inspector.get_columns("threats")} if "threats" in inspector.get_table_names() else set()
    device_columns = {col["name"] for col in inspector.get_columns("devices")} if "devices" in inspector.get_table_names() else set()
    
    fixed_migrations = []
    if "users" in inspector.get_table_names() and "login_attempts" not in user_columns:
        fixed_migrations.append("ALTER TABLE users ADD COLUMN login_attempts INTEGER DEFAULT 0")
    if "users" in inspector.get_table_names() and "locked_until" not in user_columns:
        date_type = "DATETIME" if IS_SQLITE else "TIMESTAMP"
        fixed_migrations.append(f"ALTER TABLE users ADD COLUMN locked_until {date_type}")
    if "threats" in inspector.get_table_names() and "dst_ip" not in threat_columns:
        fixed_migrations.append("ALTER TABLE threats ADD COLUMN dst_ip TEXT")
    if "devices" in inspector.get_table_names() and "mac_address" not in device_columns:
        fixed_migrations.append("ALTER TABLE devices ADD COLUMN mac_address TEXT")
    if "devices" in inspector.get_table_names() and "vendor" not in device_columns:
        fixed_migrations.append("ALTER TABLE devices ADD COLUMN vendor TEXT")
    if "devices" in inspector.get_table_names() and "hostname" not in device_columns:
        fixed_migrations.append("ALTER TABLE devices ADD COLUMN hostname TEXT")
    if "devices" in inspector.get_table_names() and "device_type" not in device_columns:
        fixed_migrations.append("ALTER TABLE devices ADD COLUMN device_type TEXT")
    if "devices" in inspector.get_table_names() and "open_ports" not in device_columns:
        fixed_migrations.append("ALTER TABLE devices ADD COLUMN open_ports TEXT")
    # New columns for ThreatLog
    if "threats" in inspector.get_table_names() and "description" not in threat_columns:
        fixed_migrations.append("ALTER TABLE threats ADD COLUMN description TEXT")
    if "threats" in inspector.get_table_names() and "source_device_info" not in threat_columns:
        fixed_migrations.append("ALTER TABLE threats ADD COLUMN source_device_info TEXT")
    if "threats" in inspector.get_table_names() and "dst_device_info" not in threat_columns:
        fixed_migrations.append("ALTER TABLE threats ADD COLUMN dst_device_info TEXT")
    if "threats" in inspector.get_table_names() and "flow_details" not in threat_columns:
        fixed_migrations.append("ALTER TABLE threats ADD COLUMN flow_details TEXT")
    if "threats" in inspector.get_table_names() and "status" not in threat_columns:
        fixed_migrations.append("ALTER TABLE threats ADD COLUMN status TEXT DEFAULT 'new'")
    if "threats" in inspector.get_table_names() and "action_items" not in threat_columns:
        fixed_migrations.append("ALTER TABLE threats ADD COLUMN action_items TEXT")
    if "threats" in inspector.get_table_names() and "resolved_at" not in threat_columns:
        date_type = "DATETIME" if IS_SQLITE else "TIMESTAMP"
        fixed_migrations.append(f"ALTER TABLE threats ADD COLUMN resolved_at {date_type}")
    if "threats" in inspector.get_table_names() and "resolved_by" not in threat_columns:
        fixed_migrations.append("ALTER TABLE threats ADD COLUMN resolved_by TEXT")

    if fixed_migrations:
        with engine.begin() as conn:
            for statement in fixed_migrations:
                conn.execute(text(statement))

    inspector = inspect(engine)
    existing_tables = inspector.get_table_names()
    if "audit_logs" in existing_tables:
        audit_cols = {col["name"] for col in inspector.get_columns("audit_logs")}
        if "company_id" not in audit_cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE audit_logs ADD COLUMN company_id INTEGER REFERENCES companies(id)"))


def migrate_plaintext_passwords():
    db = SessionLocal()
    try:
        users = db.query(User).all()
        changed = False
        for user in users:
            if user.password and not user.password.startswith("$argon2") and not user.password.startswith("pbkdf2_sha256$"):
                user.password = hash_password(user.password)
                changed = True
        if changed:
            db.commit()
            print("Password hashes migrated!")
    except Exception as e:
        print(f"Password migration error: {e}")
        db.rollback()
    finally:
        db.close()


def seed_data():
    ENV = os.getenv("NETWORKGUARD_ENV", "development").lower()
    if ENV != "development":
        print("Seed data skipped (not in development environment)")
        return
    
    db = SessionLocal()
    try:
        if ENV != "development":
            # In production, only seed if there are NO companies at all (first boot)
            if db.query(Company).count() > 0:
                print("Seed data skipped (database already has data)")
                db.close()
                return
            # Seed a superadmin company and user for production first boot
            admin_email = os.getenv("SUPERADMIN_EMAIL", "admin@networkguard.dz")
            admin_password = os.getenv("SUPERADMIN_PASSWORD", "admin123")
            admin_company = Company(
                name="NetworkGuard Admin",
                email=admin_email,
                plan="enterprise",
                active=True,
                subscription_end=datetime.now() + timedelta(days=3650)
            )
            db.add(admin_company)
            db.flush()
            admin_user = User(
                name="SuperAdmin",
                email=admin_email,
                password=hash_password(admin_password),
                role="superadmin",
                company_id=admin_company.id
            )
            db.add(admin_user)
            db.commit()
            print(f"Production superadmin created: {admin_email}")
            return
            companies = [
                Company(
                    name="NetworkGuard Admin",
                    email="admin@networkguard.dz",
                    plan="enterprise",
                    active=True,
                    subscription_end=datetime.now() + timedelta(days=3650)
                ),
                Company(
                    name="PME Alger",
                    email="contact@pme-alger.dz",
                    plan="pro",
                    active=True,
                    subscription_end=datetime.now() + timedelta(days=30)
                ),
                Company(
                    name="Clinique El Shifa",
                    email="it@elshifa.dz",
                    plan="basic",
                    active=True,
                    subscription_end=datetime.now() + timedelta(days=15)
                ),
            ]
            for c in companies:
                db.add(c)
            db.flush()

            pw_superadmin = "admin123"
            pw_pme = "pme123"
            pw_clinic = "clinic123"

            print("="*40)
            print("DEMO CREDENTIALS (DEV ONLY):")
            print(f"admin@networkguard.dz : {pw_superadmin}")
            print(f"manager@pme-alger.dz  : {pw_pme}")
            print(f"it@elshifa.dz         : {pw_clinic}")
            print("="*40)

            users = [
                User(name="BOUALEM Raouf", email="admin@networkguard.dz", password=hash_password(pw_superadmin), role="superadmin", company_id=1),
                User(name="Manager PME", email="manager@pme-alger.dz", password=hash_password(pw_pme), role="admin", company_id=2),
                User(name="IT Clinique", email="it@elshifa.dz", password=hash_password(pw_clinic), role="viewer", company_id=3),
            ]
            for u in users:
                db.add(u)
            db.commit()
            print("Database seeded!")
    except Exception as e:
        print(f"Seed error: {e}")
        db.rollback()
    finally:
        db.close()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        clear_tenant_context()
        db.close()
