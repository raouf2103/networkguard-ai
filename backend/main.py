from fastapi import FastAPI, Depends, Header, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from database import init_db, get_db, set_tenant_context, ThreatLog, NetworkDevice, AIAnalysis, Company, User, RefreshToken, AuditLog
from ai_model import AI_MODEL
from security import (
    create_access_token,
    create_csrf_token,
    create_refresh_token,
    decode_access_token,
    decrypt_payload_aes_gcm,
    hash_password,
    hash_refresh_token,
    password_needs_rehash,
    secure_compare_sha256,
    sha256_hex,
    verify_password,
)
from sanitization import sanitize_payload
from data_privacy import mask_ip, mask_sensitive_text
from datetime import datetime, timedelta
import os
import random
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="NetworkGuard AI API", version="2.0")

allowed_origins = os.getenv("NETWORKGUARD_CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
allowed_origins = [origin.strip() for origin in allowed_origins if origin.strip()]
if "*" in allowed_origins:
    raise RuntimeError("NETWORKGUARD_CORS_ORIGINS must not contain '*' in secure mode")

agent_api_key = os.getenv("NETWORKGUARD_AGENT_API_KEY", "").strip()
agent_api_key_hash = os.getenv("NETWORKGUARD_AGENT_API_KEY_HASH", sha256_hex(agent_api_key) if agent_api_key else "").strip()
redis_url = os.getenv("NETWORKGUARD_REDIS_URL", "redis://localhost:6379/0")
cookie_secure = os.getenv("NETWORKGUARD_COOKIE_SECURE", "true").lower() == "true"
csrf_cookie_name = "networkguard_csrf"
unsafe_methods = {"POST", "PUT", "PATCH", "DELETE"}
superadmin_ip_whitelist = {
    ip.strip()
    for ip in os.getenv("NETWORKGUARD_SUPERADMIN_IP_WHITELIST", "127.0.0.1,::1").split(",")
    if ip.strip()
}

limiter = Limiter(
    key_func=get_remote_address,
    storage_uri=redis_url,
    in_memory_fallback_enabled=True,
)
app.state.limiter = limiter


@app.exception_handler(RateLimitExceeded)
def rate_limit_handler(request: Request, exc: RateLimitExceeded):
    return JSONResponse(status_code=429, content={"detail": "Trop de tentatives. Réessayez dans une minute."})

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    response = await call_next(request)
    response.headers["Content-Security-Policy"] = os.getenv(
        "NETWORKGUARD_CSP",
        "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
    )
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


@app.middleware("http")
async def encrypted_agent_payload_middleware(request: Request, call_next):
    if request.url.path == "/api/agent/report" and request.method.upper() == "POST":
        try:
            envelope = await request.json()
            request.state.decrypted_payload = decrypt_payload_aes_gcm(envelope)
        except Exception:
            return JSONResponse(status_code=400, content={"detail": "Invalid encrypted agent payload"})
    return await call_next(request)


@app.middleware("http")
async def csrf_middleware(request: Request, call_next):
    exempt_paths = {"/api/auth/login", "/api/auth/refresh", "/api/agent/data", "/api/agent/report"}
    if request.method.upper() in unsafe_methods and request.url.path.startswith("/api/") and request.url.path not in exempt_paths:
        cookie_token = request.cookies.get(csrf_cookie_name)
        header_token = request.headers.get("X-CSRF-Token")
        csrf_ok = False
        if cookie_token and header_token:
            csrf_ok = secure_compare_sha256(header_token, sha256_hex(cookie_token))
        if not csrf_ok and header_token:
            auth = request.headers.get("Authorization", "")
            payload = decode_access_token(auth.split(" ", 1)[1].strip()) if auth.lower().startswith("bearer ") else None
            csrf_ok = bool(payload and payload.get("csrf_hash") and secure_compare_sha256(header_token, payload["csrf_hash"]))
        if not csrf_ok:
            return JSONResponse(status_code=403, content={"detail": "CSRF token invalide"})
    return await call_next(request)

def serialize_user(user: User):
    company = user.company
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "company_id": user.company_id,
        "company_name": company.name if company else "Unknown",
        "plan": company.plan if company else "basic"
    }


def get_current_user(request: Request, db: Session = Depends(get_db)):
    token = request.cookies.get("networkguard_access")
    if not token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.lower().startswith("bearer "):
            token = auth_header.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Authentification requise")
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Session invalide ou expirée")
    user = db.query(User).filter(User.id == int(payload.get("sub")), User.active == True).first()
    if not user:
        raise HTTPException(status_code=401, detail="Utilisateur introuvable")
    set_tenant_context(user.company_id, user.role)
    return serialize_user(user)


def scoped_threats(db: Session, current_user: dict):
    query = db.query(ThreatLog)
    if current_user["role"] != "superadmin":
        query = query.filter(ThreatLog.company_id == current_user["company_id"])
    return query


def verify_agent_key(x_agent_key: str | None):
    if agent_api_key_hash and not x_agent_key:
        raise HTTPException(status_code=401, detail="Agent API key required")
    if agent_api_key_hash and not secure_compare_sha256(x_agent_key, agent_api_key_hash):
        raise HTTPException(status_code=403, detail="Invalid agent API key")


def audit_log(db: Session, actor_user_id: int | None, action: str, request: Request | None = None, target_type: str | None = None, target_id: str | None = None, details: str | None = None):
    ip_address = get_remote_address(request) if request else None
    db.add(AuditLog(
        actor_user_id=actor_user_id,
        action=action,
        target_type=target_type,
        target_id=str(target_id) if target_id is not None else None,
        ip_address=ip_address,
        details=details,
    ))


def require_superadmin(current_user: dict, request: Request):
    if current_user["role"] != "superadmin":
        raise HTTPException(status_code=403, detail="Non autorisé")
    client_ip = get_remote_address(request)
    if superadmin_ip_whitelist and client_ip not in superadmin_ip_whitelist:
        raise HTTPException(status_code=403, detail="Adresse IP non autorisée pour SuperAdmin")

@app.on_event("startup")
def startup():
    init_db()
    print("NetworkGuard AI Backend started!")

@app.get("/")
def root():
    return {"message": "NetworkGuard AI API v2.0 - Real Network Data", "status": "running"}

# ===================== REAL-TIME AGENT DATA =====================

@app.post("/api/agent/data")
def receive_agent_data(data: dict, x_agent_key: str = Header(None), db: Session = Depends(get_db)):
    verify_agent_key(x_agent_key)
    return process_agent_data(data, db)


@app.post("/api/agent/report")
def receive_encrypted_agent_report(request: Request, x_agent_key: str = Header(None), db: Session = Depends(get_db)):
    verify_agent_key(x_agent_key)
    return process_agent_data(request.state.decrypted_payload, db)


def process_agent_data(data: dict, db: Session):
    packets = data.get("packets_per_second", 0)
    connections = data.get("active_connections", 0)
    ports = data.get("ports_used", [80])
    port = ports[0] if ports else 80
    cpu = data.get("cpu_percent", 0)
    memory = data.get("memory_percent", 0)
    company_id = data.get("company_id") or None

    analysis = AI_MODEL.analyze(data)
    analysis["hostname"] = data.get("hostname", "unknown")
    analysis["real_ip"] = data.get("ip", "unknown")
    analysis["cpu"] = cpu
    analysis["memory"] = memory

    log = ThreatLog(
        ip=data.get("ip", "unknown"),
        threat_level=analysis["threat_level"],
        threat_type=analysis["threat_type"],
        anomaly_score=analysis["anomaly_score"],
        port=port,
        packets=packets,
        connections=connections,
        company_id=company_id
    )
    db.add(log)
    db.commit()

    return analysis

@app.get("/api/agent/realtime")
def get_realtime(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    threats = scoped_threats(db, current_user).order_by(ThreatLog.detected_at.desc()).limit(50).all()
    return {
        "real_threats": [
            {
                "id": t.id,
                "ip": mask_ip(t.ip, current_user["role"]),
                "threat_level": t.threat_level,
                "threat_type": t.threat_type,
                "anomaly_score": t.anomaly_score,
                "port": t.port,
                "packets": t.packets,
                "detected_at": str(t.detected_at)
            } for t in threats
        ],
        "total": len(threats)
    }

# ===================== AUTHENTIFICATION =====================

@app.post("/api/auth/login")
@limiter.limit("5/minute")
def login(request: Request, data: dict, db: Session = Depends(get_db)):
    email = data.get("email")
    password = data.get("password")
    user = db.query(User).filter(User.email == email, User.active == True).first()

    if user and user.locked_until and user.locked_until > datetime.utcnow():
        audit_log(db, user.id, "login_locked", request, "user", user.id)
        db.commit()
        raise HTTPException(status_code=423, detail="Compte verrouillé temporairement. Réessayez plus tard.")

    if not user or not verify_password(password, user.password):
        if user:
            user.login_attempts = (user.login_attempts or 0) + 1
            if user.login_attempts >= 5:
                user.locked_until = datetime.utcnow() + timedelta(minutes=30)
                audit_log(db, user.id, "account_locked", request, "user", user.id, "Too many failed login attempts")
            audit_log(db, user.id, "login_failed", request, "user", user.id)
            db.commit()
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect")

    if user.password and password_needs_rehash(user.password):
        user.password = hash_password(password)

    user.login_attempts = 0
    user.locked_until = None
    
    company = db.query(Company).filter(Company.id == user.company_id).first()
    
    if user.role != "superadmin" and company:
        if not company.active or company.subscription_end < datetime.now():
            raise HTTPException(status_code=403, detail="Abonnement expiré. Contactez l'administrateur.")
    
    refresh_token, refresh_token_hash, refresh_expires_at = create_refresh_token()
    db.add(RefreshToken(
        token_hash=refresh_token_hash,
        user_id=user.id,
        expires_at=refresh_expires_at.replace(tzinfo=None),
        user_agent=request.headers.get("user-agent"),
        ip_address=get_remote_address(request),
    ))
    audit_log(db, user.id, "login_success", request, "user", user.id)
    db.commit()

    csrf_token = create_csrf_token()
    access_token = create_access_token(user.id, user.role, user.company_id, csrf_token)
    response = JSONResponse(content={
        "success": True,
        "token": access_token,
        "access_token": access_token,
        "refresh_token": refresh_token,
        "csrf_token": csrf_token,
        "token_type": "bearer",
        "expires_in": 15 * 60,
        "user": serialize_user(user)
    })
    response.set_cookie("networkguard_access", access_token, httponly=True, secure=cookie_secure, samesite="strict", max_age=15 * 60)
    response.set_cookie("networkguard_refresh", refresh_token, httponly=True, secure=cookie_secure, samesite="strict", max_age=30 * 24 * 60 * 60)
    response.set_cookie(csrf_cookie_name, csrf_token, httponly=False, secure=cookie_secure, samesite="strict", max_age=30 * 24 * 60 * 60)
    return response


@app.post("/api/auth/refresh")
@limiter.limit("5/minute")
def refresh_access_token(request: Request, data: dict, db: Session = Depends(get_db)):
    token = data.get("refresh_token") or request.cookies.get("networkguard_refresh")
    if not token:
        raise HTTPException(status_code=400, detail="Refresh token required")

    token_hash = hash_refresh_token(token)
    stored = db.query(RefreshToken).filter(
        RefreshToken.token_hash == token_hash,
        RefreshToken.revoked == False,
    ).first()

    if not stored or stored.expires_at < datetime.utcnow():
        raise HTTPException(status_code=401, detail="Refresh token invalide")

    user = db.query(User).filter(User.id == stored.user_id, User.active == True).first()
    if not user:
        raise HTTPException(status_code=401, detail="Utilisateur introuvable")

    csrf_token = create_csrf_token()
    access_token = create_access_token(user.id, user.role, user.company_id, csrf_token)
    audit_log(db, user.id, "token_refreshed", request, "user", user.id)
    db.commit()
    response = JSONResponse(content={
        "success": True,
        "token": access_token,
        "access_token": access_token,
        "csrf_token": csrf_token,
        "token_type": "bearer",
        "expires_in": 15 * 60,
        "user": serialize_user(user),
    })
    response.set_cookie("networkguard_access", access_token, httponly=True, secure=cookie_secure, samesite="strict", max_age=15 * 60)
    response.set_cookie(csrf_cookie_name, csrf_token, httponly=False, secure=cookie_secure, samesite="strict", max_age=30 * 24 * 60 * 60)
    return response


@app.post("/api/auth/logout")
def logout(request: Request, data: dict, db: Session = Depends(get_db)):
    token = data.get("refresh_token") or request.cookies.get("networkguard_refresh")
    if token:
        stored = db.query(RefreshToken).filter(RefreshToken.token_hash == hash_refresh_token(token)).first()
        if stored:
            stored.revoked = True
            stored.revoked_at = datetime.utcnow()
            audit_log(db, stored.user_id, "logout", request, "user", stored.user_id)
            db.commit()
    response = JSONResponse(content={"success": True})
    response.delete_cookie("networkguard_access")
    response.delete_cookie("networkguard_refresh")
    response.delete_cookie(csrf_cookie_name)
    return response

# ===================== SUPER ADMIN DASHBOARD =====================

@app.get("/api/superadmin/stats")
def superadmin_stats(request: Request, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    require_superadmin(current_user, request)
    
    companies = db.query(Company).all()
    total_users = db.query(User).filter(User.role != "superadmin").count()
    total_threats = db.query(ThreatLog).count()
    
    expiring_soon = 0
    for c in companies:
        days_left = (c.subscription_end - datetime.now()).days
        if 0 < days_left < 7:
            expiring_soon += 1
    
    return {
        "total_companies": len(companies),
        "active_companies": len([c for c in companies if c.active]),
        "total_users": total_users,
        "total_threats": total_threats,
        "expiring_soon": expiring_soon,
        "companies": [
            {
                "id": c.id,
                "name": c.name,
                "email": c.email,
                "plan": c.plan,
                "active": c.active,
                "users_count": len(c.users),
                "threats_count": len(c.threats),
                "subscription_end": str(c.subscription_end),
                "days_left": (c.subscription_end - datetime.now()).days,
                "created_at": str(c.created_at)
            } for c in companies
        ]
    }

@app.get("/api/superadmin/company/threats/{company_id}")
def get_company_threats(company_id: int, request: Request, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    require_superadmin(current_user, request)
    
    threats = db.query(ThreatLog).filter(ThreatLog.company_id == company_id).order_by(ThreatLog.detected_at.desc()).limit(20).all()
    return {
        "threats": [
            {
                "id": t.id,
                "ip": t.ip,
                "threat_level": t.threat_level,
                "threat_type": t.threat_type,
                "detected_at": str(t.detected_at)
            } for t in threats
        ],
        "total": len(threats)
    }

@app.post("/api/superadmin/switch/{company_id}")
def switch_to_company(company_id: int, request: Request, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    require_superadmin(current_user, request)
    
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    admin_user = db.query(User).filter(User.company_id == company_id, User.role == "admin").first()
    if not admin_user:
        admin_user = db.query(User).filter(User.company_id == company_id).first()
    
    if not admin_user:
        raise HTTPException(status_code=404, detail="No user found for this company")
    
    return {
        "success": True,
        "company": {
            "id": company.id,
            "name": company.name
        },
        "user": {
            "id": admin_user.id,
            "name": admin_user.name,
            "email": admin_user.email,
            "role": "admin",
            "company_id": company.id,
            "company_name": company.name,
            "plan": company.plan,
            "is_impersonating": True
        }
    }

# ===================== ADMIN - COMPANIES =====================

@app.get("/api/admin/companies")
def get_companies(request: Request, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    require_superadmin(current_user, request)
    
    companies = db.query(Company).all()
    return {"companies": [
        {
            "id": c.id,
            "name": c.name,
            "email": c.email,
            "plan": c.plan,
            "active": c.active,
            "users_count": len(c.users),
            "threats_count": len(c.threats),
            "subscription_end": str(c.subscription_end),
            "created_at": str(c.created_at)
        } for c in companies
    ]}

@app.get("/api/admin/users")
def get_admin_users(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    if current_user["role"] == "superadmin":
        users = db.query(User).all()
    else:
        users = db.query(User).filter(User.company_id == current_user["company_id"]).all()
    return {"users": [
        {
            "id": u.id,
            "name": u.name,
            "email": u.email,
            "role": u.role,
            "company_id": u.company_id,
            "active": u.active,
            "created_at": str(u.created_at)
        } for u in users
    ]}

@app.post("/api/admin/companies")
def create_company(request: Request, data: dict, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    require_superadmin(current_user, request)

    data = sanitize_payload(data, {"name", "email", "admin_name", "admin_email", "plan"})
    
    company = Company(
        name=data.get("name"),
        email=data.get("email"),
        plan=data.get("plan", "basic"),
        subscription_end=datetime.now() + timedelta(days=30)
    )
    db.add(company)
    db.flush()
    
    user = User(
        name=data.get("admin_name", "Admin"),
        email=data.get("admin_email"),
        password=hash_password(data.get("admin_password", "admin123")),
        role="admin",
        company_id=company.id
    )
    db.add(user)
    audit_log(db, current_user["id"], "company_created", request, "company", company.id)
    db.commit()
    return {"success": True, "company_id": company.id, "message": "Entreprise créée!"}

@app.put("/api/admin/company/{company_id}")
def update_company(company_id: int, request: Request, data: dict, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    require_superadmin(current_user, request)
    
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    data = sanitize_payload(data, {"name", "email", "plan"})

    if "name" in data:
        company.name = data["name"]
    if "email" in data:
        company.email = data["email"]
    if "plan" in data:
        company.plan = data["plan"]
    if "active" in data:
        company.active = data["active"]
    if "subscription_end" in data and data["subscription_end"]:
        company.subscription_end = datetime.fromisoformat(data["subscription_end"])
    
    audit_log(db, current_user["id"], "company_updated", request, "company", company_id)
    db.commit()
    return {"success": True, "message": "Entreprise modifiée"}

@app.delete("/api/admin/company/{company_id}")
def delete_company(company_id: int, request: Request, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    require_superadmin(current_user, request)
    
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    db.query(User).filter(User.company_id == company_id).delete()
    db.query(ThreatLog).filter(ThreatLog.company_id == company_id).delete()
    db.delete(company)
    audit_log(db, current_user["id"], "company_deleted", request, "company", company_id)
    db.commit()
    return {"success": True, "message": "Entreprise supprimée"}

@app.post("/api/admin/company/{company_id}/extend")
def extend_subscription(company_id: int, request: Request, data: dict, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    require_superadmin(current_user, request)
    
    months = data.get("months", 1)
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    if company.subscription_end < datetime.now():
        company.subscription_end = datetime.now() + timedelta(days=30 * months)
    else:
        company.subscription_end += timedelta(days=30 * months)
    
    company.active = True
    audit_log(db, current_user["id"], "subscription_extended", request, "company", company_id, f"months={months}")
    db.commit()
    
    return {
        "success": True,
        "new_end_date": str(company.subscription_end),
        "message": f"Abonnement étendu de {months} mois"
    }

@app.post("/api/admin/company/{company_id}/toggle")
def toggle_company(company_id: int, request: Request, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    require_superadmin(current_user, request)
    
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    company.active = not company.active
    audit_log(db, current_user["id"], "company_toggled", request, "company", company_id, f"active={company.active}")
    db.commit()
    return {"success": True, "active": company.active}

# ===================== USERS (RESTRICTED BY COMPANY - unchanged) =====================

@app.get("/api/admin/company/users/{company_id}")
def get_company_users(company_id: int, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "superadmin" and current_user["company_id"] != company_id:
        raise HTTPException(status_code=403, detail="Non autorisé")
    
    users = db.query(User).filter(User.company_id == company_id).all()
    return {"users": [
        {
            "id": u.id,
            "name": u.name,
            "email": u.email,
            "role": u.role,
            "active": u.active,
            "created_at": str(u.created_at)
        } for u in users
    ]}

@app.post("/api/admin/company/users")
def create_company_user(request: Request, data: dict, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    company_id = data.get("company_id")
    
    if current_user["role"] != "superadmin" and current_user["company_id"] != company_id:
        raise HTTPException(status_code=403, detail="Non autorisé")
    
    data = sanitize_payload(data, {"name", "email", "role"})

    user = User(
        name=data.get("name"),
        email=data.get("email"),
        password=hash_password(data.get("password", "user123")),
        role=data.get("role", "viewer"),
        company_id=company_id
    )
    db.add(user)
    db.flush()
    audit_log(db, current_user["id"], "user_created", request, "user", user.id)
    db.commit()
    return {"success": True, "message": "Utilisateur créé"}

@app.put("/api/admin/user/{user_id}")
def update_user(user_id: int, request: Request, data: dict, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if current_user["role"] != "superadmin" and current_user["company_id"] != user.company_id:
        raise HTTPException(status_code=403, detail="Non autorisé")
    
    data = sanitize_payload(data, {"name", "email", "role"})

    if "name" in data and data["name"]:
        user.name = data["name"]
    if "email" in data and data["email"]:
        user.email = data["email"]
    if "role" in data and data["role"] and current_user["role"] == "superadmin":
        user.role = data["role"]
    if "password" in data and data["password"]:
        user.password = hash_password(data["password"])
    
    audit_log(db, current_user["id"], "user_updated", request, "user", user_id)
    db.commit()
    return {"success": True, "message": "Utilisateur mis à jour"}

@app.delete("/api/admin/user/{user_id}")
def delete_user(user_id: int, request: Request, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if current_user["role"] != "superadmin" and current_user["company_id"] != user.company_id:
        raise HTTPException(status_code=403, detail="Non autorisé")
    
    if user.role == "superadmin" or user.id == current_user.get("id"):
        raise HTTPException(status_code=403, detail="Impossible de supprimer")
    
    audit_log(db, current_user["id"], "user_deleted", request, "user", user_id)
    db.delete(user)
    db.commit()
    return {"success": True, "message": "Utilisateur supprimé"}

# ===================== COMPANY STATUS (MODIFIED FOR SUPERADMIN) =====================

@app.get("/api/company/status")
def get_company_status(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    if current_user["role"] == "superadmin":
        return {
            "company_id": current_user["company_id"],
            "company_name": current_user.get("company_name", "NetworkGuard Admin"),
            "plan": "enterprise",
            "subscription_end": None,
            "days_left": 3650,
            "is_active": True,
            "can_access": True
        }

    company = db.query(Company).filter(Company.id == current_user["company_id"]).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    if company.subscription_end is None or company.subscription_end < datetime(2024, 1, 1):
        company.subscription_end = datetime.now() + timedelta(days=30)
        db.commit()
    
    now = datetime.now()
    is_active = company.active and company.subscription_end > now
    days_left = (company.subscription_end - now).days if is_active else 0
    if days_left < 0:
        days_left = 0
    
    return {
        "company_id": company.id,
        "company_name": company.name,
        "plan": company.plan,
        "subscription_end": str(company.subscription_end),
        "days_left": days_left,
        "is_active": is_active,
        "can_access": is_active or current_user["role"] == "superadmin"
    }

# ===================== STATS FOR NORMAL USERS =====================

@app.get("/api/stats")
def get_stats(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    threats_query = scoped_threats(db, current_user)
    threats_count = threats_query.count()
    devices = threats_query.distinct(ThreatLog.ip).count() or 1
    return {
        "threats_blocked": threats_count,
        "devices_monitored": devices,
        "active_alerts": threats_query.filter(ThreatLog.threat_level.in_(["warning", "critical"])).count(),
        "security_score": 95,
        "ai_status": "active",
        "model_accuracy": 94.27,
        "timestamp": datetime.now().isoformat()
    }

@app.get("/api/threats/history")
def get_history(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    threats = scoped_threats(db, current_user).order_by(ThreatLog.detected_at.desc()).limit(50).all()
    return {"threats": [
        {
            "id": t.id,
            "ip": mask_ip(t.ip, current_user["role"]),
            "threat_level": t.threat_level,
            "threat_type": mask_sensitive_text(t.threat_type, current_user["role"]),
            "anomaly_score": t.anomaly_score,
            "port": t.port,
            "detected_at": str(t.detected_at)
        } for t in threats
    ]}

@app.get("/api/alerts")
def get_alerts(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    alerts = scoped_threats(db, current_user).filter(ThreatLog.threat_level.in_(["warning", "critical"])).order_by(ThreatLog.detected_at.desc()).limit(10).all()
    return {"alerts": [
        {
            "id": a.id,
            "type": a.threat_level,
            "message": f"{mask_sensitive_text(a.threat_type, current_user['role'])} - IP: {mask_ip(a.ip, current_user['role'])}",
            "time": f"Il y a {int((datetime.now() - a.detected_at).total_seconds() / 60)} min",
            "icon": "🔴" if a.threat_level == "critical" else "🟡"
        } for a in alerts
    ]}

@app.get("/api/devices")
def get_devices(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    threats = scoped_threats(db, current_user).all()
    unique_ips = list(set([mask_ip(t.ip, current_user["role"]) for t in threats]))
    if not unique_ips:
        return {"devices": [{"name": "Agent Actif", "ip": "En attente de données", "status": "safe", "os": "Inconnu"}]}
    devices = [{"name": f"Appareil {i+1}", "ip": ip, "status": "safe", "os": "Détecté par Agent"} for i, ip in enumerate(unique_ips)]
    return {"devices": devices}

@app.get("/api/traffic")
def get_traffic(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    logs = scoped_threats(db, current_user).order_by(ThreatLog.detected_at.desc()).limit(10).all()
    if logs:
        return {"traffic": [
            {"time": str(l.detected_at)[11:16], "normal": max(0, l.packets - 100), "threats": l.packets}
            for l in reversed(logs)
        ]}
    else:
        return {"traffic": []}
