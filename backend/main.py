from fastapi import FastAPI, Depends, Header, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from database import init_db, get_db, set_tenant_context, SessionLocal, ThreatLog, NetworkDevice, AIAnalysis, Company, User, RefreshToken, AuditLog, EnrollmentToken, RegisteredAgent
from malicious_feeds import is_ip_malicious, is_domain_malicious, MALICIOUS_IPS, MALICIOUS_DOMAINS
from ai_model import AI_MODEL
from email_service import send_critical_alert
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
import json
import os
import random
import secrets
import asyncio
import json
from dotenv import load_dotenv
from pydantic import BaseModel
import redis

load_dotenv()

ENV = os.getenv("NETWORKGUARD_ENV", "development").lower()

app = FastAPI(title="NetworkGuard AI API", version="2.0")

allowed_origins = os.getenv("NETWORKGUARD_CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
allowed_origins = [origin.strip() for origin in allowed_origins if origin.strip()]
if "*" in allowed_origins:
    raise RuntimeError("NETWORKGUARD_CORS_ORIGINS must not contain '*' in secure mode")

agent_api_key = os.getenv("NETWORKGUARD_AGENT_API_KEY", "").strip()
agent_api_key_hash = os.getenv("NETWORKGUARD_AGENT_API_KEY_HASH", sha256_hex(agent_api_key) if agent_api_key else "").strip()
redis_url = os.getenv("NETWORKGUARD_REDIS_URL", "redis://localhost:6379/0")
redis_client = redis.from_url(redis_url, decode_responses=True)
cookie_secure = os.getenv("NETWORKGUARD_COOKIE_SECURE", "true").lower() == "true"
csrf_cookie_name = "networkguard_csrf"
unsafe_methods = {"POST", "PUT", "PATCH", "DELETE"}
# Superadmin IP whitelist disabled for development
superadmin_ip_whitelist = set()

limiter = Limiter(
    key_func=get_remote_address,
    storage_uri=redis_url,
    in_memory_fallback_enabled=True,
)
app.state.limiter = limiter


class ConnectionManager:
    def __init__(self):
        self.active_connections: dict[int, set[WebSocket]] = {}
        self.loop: asyncio.AbstractEventLoop | None = None

    async def connect(self, websocket: WebSocket, company_id: int):
        await websocket.accept()
        self.loop = asyncio.get_running_loop()
        self.active_connections.setdefault(company_id, set()).add(websocket)

    def disconnect(self, websocket: WebSocket, company_id: int):
        connections = self.active_connections.get(company_id)
        if not connections:
            return
        connections.discard(websocket)
        if not connections:
            self.active_connections.pop(company_id, None)

    async def broadcast(self, company_id: int | None, message: dict):
        if company_id is None:
            return
        disconnected = []
        for websocket in list(self.active_connections.get(company_id, set())):
            try:
                await websocket.send_json(message)
            except Exception:
                disconnected.append(websocket)
        for websocket in disconnected:
            self.disconnect(websocket, company_id)

    def broadcast_from_sync(self, company_id: int | None, message: dict):
        if company_id is None or self.loop is None or not self.loop.is_running():
            return
        asyncio.run_coroutine_threadsafe(self.broadcast(company_id, message), self.loop)


connection_manager = ConnectionManager()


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

    docs_paths = {"/docs", "/docs/", "/redoc", "/redoc/", "/openapi.json", "/openapi.json/"}
    if request.url.path in docs_paths or request.url.path.startswith("/docs") or request.url.path.startswith("/redoc"):
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "img-src 'self' data: https://fastapi.tiangolo.com https://cdn.jsdelivr.net; "
            "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
            "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
            "connect-src 'self' https://cdn.jsdelivr.net; "
            "font-src 'self' data: https://cdn.jsdelivr.net; "
            "frame-ancestors 'none'; object-src 'none'; base-uri 'self'"
        )
    else:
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
    exempt_paths = {"/api/auth/login", "/api/auth/refresh", "/api/agent/data", "/api/agent/report", "/api/agent/enroll", "/api/devices/discovery"}
    if request.method.upper() in unsafe_methods and request.url.path.startswith("/api/") and request.url.path not in exempt_paths:
        cookie_token = request.cookies.get(csrf_cookie_name)
        header_token = request.headers.get("x-csrf-token")
        csrf_ok = False
        
        if header_token:
            # First, check if we have the access token in cookies
            access_token = request.cookies.get("networkguard_access")
            if access_token:
                payload = decode_access_token(access_token)
                if payload and payload.get("csrf_hash"):
                    # Verify header token against the hash securely stored in JWT
                    csrf_ok = secure_compare_sha256(header_token, payload["csrf_hash"])
            
            # Fallback for API clients using Authorization header
            if not csrf_ok:
                auth = request.headers.get("Authorization", "")
                if auth.lower().startswith("bearer "):
                    payload = decode_access_token(auth.split(" ", 1)[1].strip())
                    if payload and payload.get("csrf_hash"):
                        csrf_ok = secure_compare_sha256(header_token, payload["csrf_hash"])
                        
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


def scoped_devices(db: Session, current_user: dict):
    query = db.query(NetworkDevice)
    if current_user["role"] != "superadmin":
        query = query.filter(NetworkDevice.company_id == current_user["company_id"])
    return query


def verify_agent_key(x_agent_key: str | None, db: Session | None = None):
    if not agent_api_key_hash and not x_agent_key:
        return
    if not x_agent_key:
        raise HTTPException(status_code=401, detail="Agent API key required")
    
    if ENV == "development":
        print("[DEBUG] verify_agent_key: agent key validation in progress")
    
    if agent_api_key_hash and secure_compare_sha256(x_agent_key, agent_api_key_hash):
        if ENV == "development":
            print("[DEBUG] verify_agent_key: Matched global agent API key")
        return
    if db is not None:
        key_hash = sha256_hex(x_agent_key)
        if ENV == "development":
            print("[DEBUG] verify_agent_key: Checking DB for registered agent")
        
        agent = db.query(RegisteredAgent).filter(
            RegisteredAgent.agent_key_hash == key_hash,
            RegisteredAgent.active == True,
        ).first()
        
        if ENV == "development":
            print(f"[DEBUG] verify_agent_key: DB agent found: {agent is not None}")
        if agent:
            agent.last_seen_at = datetime.utcnow()
            db.commit()
            return
    if ENV == "development":
        print("[DEBUG] verify_agent_key: Invalid agent API key")
    raise HTTPException(status_code=403, detail="Invalid agent API key")


def resolve_agent_company_id(data: dict, db: Session, x_agent_key: str | None) -> int | None:
    company_id = data.get("company_id")
    if company_id:
        return company_id
    if not x_agent_key:
        return None
    key_hash = sha256_hex(x_agent_key)
    agent = db.query(RegisteredAgent).filter(
        RegisteredAgent.agent_key_hash == key_hash,
        RegisteredAgent.active == True,
    ).first()
    return agent.company_id if agent else None


def audit_log(db: Session, actor_user_id: int | None, action: str, request: Request | None = None, target_type: str | None = None, target_id: str | None = None, details: str | None = None):
    from database import CURRENT_TENANT_ID
    ip_address = get_remote_address(request) if request else None
    db.add(AuditLog(
        actor_user_id=actor_user_id,
        company_id=CURRENT_TENANT_ID.get(),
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
    if ENV == "development":
        print(f"[DEBUG] require_superadmin: client_ip = {client_ip}, whitelist = {superadmin_ip_whitelist}")
    if superadmin_ip_whitelist and client_ip not in superadmin_ip_whitelist:
        if ENV == "development":
            print(f"[DEBUG] require_superadmin: IP NOT in whitelist, raising 403")
        raise HTTPException(status_code=403, detail="Adresse IP non autorisée pour SuperAdmin")

@app.on_event("startup")
def startup():
    init_db()
    # Clean up devices without MAC addresses, broadcast addresses, virtual devices, duplicates, etc.
    db = SessionLocal()
    try:
        # Get all devices
        all_devices = db.query(NetworkDevice).all()
        seen_macs = set()
        devices_to_delete = []
        
        for d in all_devices:
            mac = d.mac_address.upper() if d.mac_address else None
            
            # Filter conditions
            should_delete = False
            if not mac or mac == "FF:FF:FF:FF:FF:FF":
                should_delete = True
            elif mac in seen_macs:
                should_delete = True  # Duplicate MAC
            elif d.ip and (d.ip.endswith(".255") or d.ip.endswith(".0")):
                should_delete = True
            elif d.ip and (d.ip.startswith("172.16.") or d.ip.startswith("172.17.") or d.ip.startswith("172.18.") or d.ip.startswith("172.19.") or d.ip.startswith("172.20.") or d.ip.startswith("172.21.") or d.ip.startswith("172.22.") or d.ip.startswith("172.23.") or d.ip.startswith("172.24.") or d.ip.startswith("172.25.") or d.ip.startswith("172.26.") or d.ip.startswith("172.27.") or d.ip.startswith("172.28.") or d.ip.startswith("172.29.") or d.ip.startswith("172.30.") or d.ip.startswith("172.31.") or d.ip.startswith("192.168.56.")):
                should_delete = True
            elif mac and any(mac.startswith(prefix) for prefix in ["00:15:5D", "00:50:56", "08:00:27", "00:0C:29", "00:1C:42"]):
                should_delete = True
            elif d.name and d.name.startswith("Device "):
                should_delete = True
            
            if should_delete:
                devices_to_delete.append(d)
            elif mac:
                seen_macs.add(mac)
        
        for d in devices_to_delete:
            db.delete(d)
        db.commit()
        print(f"✅ Cleaned up {len(devices_to_delete)} invalid/broadcast/virtual/duplicate devices")
    except Exception as e:
        print(f"⚠️ Error cleaning up devices: {e}")
        db.rollback()
    finally:
        db.close()
    print("NetworkGuard AI Backend started!")

@app.get("/")
def root():
    return {"message": "NetworkGuard AI API v2.0 - Real Network Data", "status": "running"}


@app.websocket("/ws/alerts")
async def websocket_alerts(websocket: WebSocket):
    token = websocket.query_params.get("token") or websocket.cookies.get("networkguard_access")
    if not token:
        await websocket.close(code=1008)
        return

    payload = decode_access_token(token)
    if not payload:
        await websocket.close(code=1008)
        return

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.id == int(payload.get("sub")), User.active == True).first()
        if not user or user.company_id is None:
            await websocket.close(code=1008)
            return
        company_id = user.company_id
    finally:
        db.close()

    await connection_manager.connect(websocket, company_id)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        connection_manager.disconnect(websocket, company_id)

# ===================== REAL-TIME AGENT DATA =====================

@app.post("/api/agent/data")
def receive_agent_data(data: dict, x_agent_key: str = Header(None), db: Session = Depends(get_db)):
    verify_agent_key(x_agent_key, db)
    return process_agent_data(data, db, x_agent_key)


@app.post("/api/agent/report")
def receive_encrypted_agent_report(request: Request, x_agent_key: str = Header(None), db: Session = Depends(get_db)):
    verify_agent_key(x_agent_key, db)
    return process_agent_data(request.state.decrypted_payload, db, x_agent_key)


@app.post("/api/agent/enroll")
def enroll_agent(data: dict, db: Session = Depends(get_db)):
    raw_token = (data.get("enrollment_token") or "").strip()
    hostname = (data.get("hostname") or "unknown").strip()
    ip = (data.get("ip") or "unknown").strip()
    if not raw_token:
        raise HTTPException(status_code=400, detail="رمز التفعيل مطلوب")

    token_hash = sha256_hex(raw_token)
    enrollment = db.query(EnrollmentToken).filter(
        EnrollmentToken.token_hash == token_hash,
        EnrollmentToken.revoked == False,
    ).first()
    if not enrollment:
        raise HTTPException(status_code=404, detail="رمز التفعيل غير صالح")
    if enrollment.used_at is not None:
        raise HTTPException(status_code=409, detail="رمز التفعيل مستخدم مسبقاً")
    if enrollment.expires_at < datetime.utcnow():
        raise HTTPException(status_code=410, detail="رمز التفعيل منتهي الصلاحية")

    company = db.query(Company).filter(Company.id == enrollment.company_id, Company.active == True).first()
    if not company:
        raise HTTPException(status_code=403, detail="الشركة غير نشطة")

    agent_key = secrets.token_urlsafe(32)
    registered = RegisteredAgent(
        company_id=enrollment.company_id,
        hostname=hostname,
        ip=ip,
        agent_key_hash=sha256_hex(agent_key),
        enrollment_token_id=enrollment.id,
    )
    enrollment.used_at = datetime.utcnow()
    db.add(registered)
    db.commit()

    return {
        "success": True,
        "company_id": enrollment.company_id,
        "company_name": company.name,
        "agent_key": agent_key,
        "agent_id": registered.id,
        "api_url": os.getenv("NETWORKGUARD_PUBLIC_API_URL", os.getenv("NETWORKGUARD_API_URL", "http://127.0.0.1:8000")),
        "message": "تم تسجيل الوكيل بنجاح",
    }


@app.post("/api/agent/enrollment-tokens")
def create_enrollment_token(request: Request, data: dict, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("admin", "superadmin"):
        raise HTTPException(status_code=403, detail="غير مصرح")

    company_id = data.get("company_id") or current_user["company_id"]
    if current_user["role"] != "superadmin" and company_id != current_user["company_id"]:
        raise HTTPException(status_code=403, detail="غير مصرح")

    company = db.query(Company).filter(Company.id == company_id, Company.active == True).first()
    if not company:
        raise HTTPException(status_code=404, detail="الشركة غير موجودة")

    label = (data.get("label") or "Agent").strip()
    hours = int(data.get("expires_hours", 72))
    raw_token = f"ng_{secrets.token_urlsafe(24)}"
    enrollment = EnrollmentToken(
        token_hash=sha256_hex(raw_token),
        company_id=company_id,
        label=label,
        created_by_user_id=current_user["id"],
        expires_at=datetime.utcnow() + timedelta(hours=hours),
    )
    db.add(enrollment)
    audit_log(db, current_user["id"], "enrollment_token_created", request, "company", company_id, label)
    db.commit()

    return {
        "success": True,
        "enrollment_token": raw_token,
        "label": label,
        "company_id": company_id,
        "expires_at": str(enrollment.expires_at),
        "message": "انسخ الرمز الآن — لن يُعرض مرة أخرى",
    }


@app.get("/api/agent/enrollment-tokens")
def list_enrollment_tokens(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("admin", "superadmin"):
        raise HTTPException(status_code=403, detail="غير مصرح")

    query = db.query(EnrollmentToken)
    if current_user["role"] != "superadmin":
        query = query.filter(EnrollmentToken.company_id == current_user["company_id"])
    tokens = query.order_by(EnrollmentToken.created_at.desc()).limit(50).all()
    return {
        "tokens": [
            {
                "id": t.id,
                "label": t.label,
                "company_id": t.company_id,
                "created_at": str(t.created_at),
                "expires_at": str(t.expires_at),
                "used": t.used_at is not None,
                "revoked": t.revoked,
            }
            for t in tokens
        ]
    }


@app.get("/api/agent/registered")
def list_registered_agents(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("admin", "superadmin"):
        raise HTTPException(status_code=403, detail="غير مصرح")

    query = db.query(RegisteredAgent).filter(RegisteredAgent.active == True)
    if current_user["role"] != "superadmin":
        query = query.filter(RegisteredAgent.company_id == current_user["company_id"])
    agents = query.order_by(RegisteredAgent.last_seen_at.desc()).all()
    return {
        "agents": [
            {
                "id": a.id,
                "hostname": a.hostname,
                "ip": a.ip,
                "company_id": a.company_id,
                "registered_at": str(a.registered_at),
                "last_seen_at": str(a.last_seen_at),
            } for a in agents
        ]
    }

# Endpoint to update threat status
@app.put("/api/threats/{threat_id}/status")
def update_threat_status(
    threat_id: int,
    status: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    valid_statuses = ["new", "investigating", "mitigated", "resolved"]
    if status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {valid_statuses}")
    
    threat = scoped_threats(db, current_user).filter(ThreatLog.id == threat_id).first()
    if not threat:
        raise HTTPException(status_code=404, detail="Threat not found")
    
    threat.status = status
    if status == "resolved":
        threat.resolved_at = datetime.now()
        threat.resolved_by = current_user.get("email", "unknown")
    
    db.commit()
    db.refresh(threat)
    
    def parse_json_field(field):
        try:
            return json.loads(field) if field else None
        except:
            return None
    
    return {
        "id": threat.id,
        "status": threat.status,
        "resolved_at": str(threat.resolved_at) if threat.resolved_at else None,
        "resolved_by": threat.resolved_by
    }


@app.post("/api/devices/discovery")
def receive_discovered_devices(data: dict, x_agent_key: str = Header(None), db: Session = Depends(get_db)):
    verify_agent_key(x_agent_key, db)
    company_id = data.get("company_id")
    if not company_id:
        raise HTTPException(status_code=400, detail="company_id required")
    devices = data.get("discovered_devices", [])
    
    # Get existing devices for the company
    existing_devices = db.query(NetworkDevice).filter(NetworkDevice.company_id == company_id).all()
    existing_by_mac = {d.mac_address: d for d in existing_devices if d.mac_address}
    existing_by_ip = {d.ip: d for d in existing_devices if not d.mac_address}
    
    # Process incoming devices
    seen_device_ids = set()
    for device_data in devices:
        mac = device_data.get("mac_address")
        ip = device_data.get("ip")
        
        # Normalize MAC address to uppercase
        if mac:
            mac = mac.upper()
        
        # Filter out broadcast addresses, invalid MACs, and virtual interfaces
        if (not ip) or (ip.endswith(".255")) or (ip.endswith(".0")):
            continue
        if (not mac) or (mac == "FF:FF:FF:FF:FF:FF"):
            continue
        # Filter out known virtual MAC prefixes
        virtual_mac_prefixes = ["00:15:5D", "00:50:56", "08:00:27", "00:0C:29", "00:1C:42"]
        if any(mac.startswith(prefix) for prefix in virtual_mac_prefixes):
            continue
        # Filter out virtual subnets
        if ip.startswith("172.16.") or ip.startswith("172.17.") or ip.startswith("172.18.") or ip.startswith("172.19.") or ip.startswith("172.20.") or ip.startswith("172.21.") or ip.startswith("172.22.") or ip.startswith("172.23.") or ip.startswith("172.24.") or ip.startswith("172.25.") or ip.startswith("172.26.") or ip.startswith("172.27.") or ip.startswith("172.28.") or ip.startswith("172.29.") or ip.startswith("172.30.") or ip.startswith("172.31.") or ip.startswith("192.168.56."):
            continue
        
        # Find existing device (priority: MAC > IP, case-insensitive MAC)
        device = None
        if mac:
            for existing_dev in existing_devices:
                if existing_dev.mac_address and existing_dev.mac_address.upper() == mac:
                    device = existing_dev
                    break
        if not device and ip:
            device = existing_by_ip.get(ip)
        
        if device:
            # Update existing device—only update if new value is not empty
            if ip:
                device.ip = ip
            if mac:
                device.mac_address = mac
            if device_data.get("vendor"):
                device.vendor = device_data.get("vendor")
            if device_data.get("os"):
                device.os = device_data.get("os")
            if device_data.get("hostname"):
                device.hostname = device_data.get("hostname")
            if device_data.get("device_type"):
                device.device_type = device_data.get("device_type")
            if device_data.get("open_ports"):
                device.open_ports = json.dumps(device_data.get("open_ports"))
            if device_data.get("name"):
                device.name = device_data.get("name")
            device.last_seen = datetime.now()
        else:
            # Create new device
            new_device = NetworkDevice(
                ip=ip,
                mac_address=mac,
                vendor=device_data.get("vendor"),
                os=device_data.get("os"),
                hostname=device_data.get("hostname"),
                device_type=device_data.get("device_type"),
                open_ports=json.dumps(device_data.get("open_ports", [])),
                name=device_data.get("name"),
                company_id=company_id,
                status="safe",
                risk_score=0.0
            )
            db.add(new_device)
            db.flush()
            db.refresh(new_device)
            device = new_device
        
        seen_device_ids.add(device.id)
    
    # Do NOT delete devices that were not seen—just leave them!
    # They'll stay in the list with their last_seen time
    
    db.commit()
    return {"success": True, "message": f"Processed {len(devices)} devices"}

def get_threat_info(threat_type, flow):
    """Helper function to get detailed description and recommended actions for threats"""
    descriptions = {
        "DDoS Attack": "High packet rate detected—possible Distributed Denial of Service attack originating from this IP.",
        "Port Scan": "Multiple connection attempts to different ports—possible reconnaissance activity.",
        "Brute Force": "Multiple failed login attempts detected—possible brute‑force password attack.",
        "Malicious Domain": "Connection to a known malicious domain detected.",
        "Malicious IP": "Connection to a known malicious IP address detected.",
        "Suspicious Traffic": "Unusual traffic pattern detected—requires further investigation.",
        "Trafic Normal": "Normal, expected network traffic."
    }
    
    action_items = {
        "DDoS Attack": [
            "Isolate the source device from the network immediately.",
            "Check the device for malware or unauthorized software.",
            "Review firewall rules to block malicious traffic patterns.",
            "Notify the network administrator.",
            "Collect and preserve logs for forensic analysis."
        ],
        "Port Scan": [
            "Monitor the IP for further suspicious activity.",
            "Block the IP temporarily if scans continue.",
            "Verify firewall rules are correctly configured.",
            "Check all devices for open sensitive ports."
        ],
        "Brute Force": [
            "Lock the affected user accounts temporarily.",
            "Force password resets for affected accounts.",
            "Enable two‑factor authentication (2FA) if not already enabled.",
            "Review access logs for successful logins from this IP."
        ],
        "Malicious Domain": [
            "Block the domain at the firewall and DNS level.",
            "Scan the source/destination device for malware immediately.",
            "Review browser history and installed software.",
            "Check for unauthorized data exfiltration."
        ],
        "Malicious IP": [
            "Block the IP address at the firewall immediately.",
            "Scan all communicating devices for malware.",
            "Review connection logs for additional suspicious activity.",
            "Check for data exfiltration attempts."
        ],
        "Suspicious Traffic": [
            "Investigate the source device's recent activity.",
            "Monitor the traffic flow for additional anomalies.",
            "Check the device for unauthorized software.",
            "Review user activity logs if applicable."
        ],
        "Trafic Normal": []
    }
    
    # Get flow details for storage
    flow_details = {
        "source_ip": flow.get("Src IP"),
        "destination_ip": flow.get("Dst IP"),
        "destination_port": flow.get("Dst Port"),
        "total_packets": flow.get("Tot Fwd Pkts", 0) + flow.get("Tot Bwd Pkts", 0),
        "forward_packets": flow.get("Tot Fwd Pkts", 0),
        "backward_packets": flow.get("Tot Bwd Pkts", 0),
        "packet_rate": flow.get("Flow Pkts/s"),
        "byte_rate": flow.get("Flow Byts/s"),
        "flow_duration": flow.get("Flow Duration")
    }
    
    return {
        "description": descriptions.get(threat_type, "Unknown threat detected. Requires further investigation."),
        "action_items": action_items.get(threat_type, ["Investigate the source of the traffic."]),
        "flow_details": flow_details
    }


def process_agent_data(data: dict, db: Session, x_agent_key: str | None = None):
    company_id = resolve_agent_company_id(data, db, x_agent_key)
    if ENV == "development":
        print(f"[DEBUG] process_agent_data: company_id={company_id}")
    hostname = data.get("hostname", "unknown")
    real_ip = data.get("ip", "unknown")
    cpu = data.get("cpu_percent", 0)
    memory = data.get("memory_percent", 0)

    flows = data.get("flows", [])
    if ENV == "development":
        print(f"[DEBUG] process_agent_data: {len(flows)} flows received")
    if not flows:
        return {"success": True, "message": "Heartbeat received, no flows"}

    threats_detected = []
    
    for i, flow in enumerate(flows):
        # First check for malicious IPs/domains
        src_ip = flow.get("Src IP")
        dst_ip = flow.get("Dst IP")
        domain = flow.get("Domain")
        
        is_malicious = False
        malicious_threat_type = None
        
        if src_ip and is_ip_malicious(src_ip, MALICIOUS_IPS):
            is_malicious = True
            malicious_threat_type = "Malicious IP"
        elif dst_ip and is_ip_malicious(dst_ip, MALICIOUS_IPS):
            is_malicious = True
            malicious_threat_type = "Malicious IP"
        elif domain and is_domain_malicious(domain, MALICIOUS_DOMAINS):
            is_malicious = True
            malicious_threat_type = "Malicious Domain"
        
        if is_malicious:
            # Override analysis with malicious indicator detection
            analysis = {
                "threat_level": "critical",
                "threat_type": malicious_threat_type,
                "confidence": 0.95,
                "anomaly_score": 0.9,
                "risk_score": 0.95
            }
        else:
            # Use normal AI analysis
            analysis = AI_MODEL.analyze(flow)
        
        if ENV == "development":
            print(f"[DEBUG] Flow {i}: threat_level={analysis['threat_level']}, threat_type={analysis['threat_type']}")
        
        # Email alert variables
        port = flow.get("Dst Port", 80)
        packets = flow.get("Tot Fwd Pkts", 0) + flow.get("Tot Bwd Pkts", 0)
        connections = 1
        
        src_ip = flow.get("Src IP", real_ip)
        dst_ip = flow.get("Dst IP")
        
        # Get enhanced threat info
        threat_info = get_threat_info(analysis["threat_type"], flow)
        
        # Get device info from NetworkDevice
        source_device_info = None
        dst_device_info = None
        
        if src_ip:
            src_device = db.query(NetworkDevice).filter(
                NetworkDevice.company_id == company_id,
                NetworkDevice.ip == src_ip
            ).first()
            if src_device:
                source_device_info = {
                    "name": src_device.name,
                    "ip": src_device.ip,
                    "mac_address": src_device.mac_address,
                    "vendor": src_device.vendor,
                    "device_type": src_device.device_type,
                    "os": src_device.os,
                    "status": src_device.status
                }
        
        if dst_ip:
            dest_device = db.query(NetworkDevice).filter(
                NetworkDevice.company_id == company_id,
                NetworkDevice.ip == dst_ip
            ).first()
            if dest_device:
                dst_device_info = {
                    "name": dest_device.name,
                    "ip": dest_device.ip,
                    "mac_address": dest_device.mac_address,
                    "vendor": dest_device.vendor,
                    "device_type": dest_device.device_type,
                    "os": dest_device.os,
                    "status": dest_device.status
                }
        
        # Persist ALL flows (safe + unsafe) so Recent Events table shows live up-to-date data
        log = None
        if analysis["threat_level"] == "safe":
            effective_threat_type = analysis.get("threat_type") if analysis.get("threat_type") else "Trafic Normal"
        else:
            effective_threat_type = analysis["threat_type"]
        
        log = ThreatLog(
            ip=src_ip,
            dst_ip=dst_ip,
            threat_level=analysis["threat_level"],
            threat_type=effective_threat_type,
            anomaly_score=analysis["anomaly_score"],
            port=port,
            packets=packets,
            connections=connections,
            company_id=company_id,
            description=threat_info["description"],
            source_device_info=json.dumps(source_device_info) if source_device_info else None,
            dst_device_info=json.dumps(dst_device_info) if dst_device_info else None,
            flow_details=json.dumps(threat_info["flow_details"]),
            action_items=json.dumps(threat_info["action_items"]),
            status="new" if analysis["threat_level"] != "safe" else "resolved"
        )
        db.add(log)
        db.flush()
        db.refresh(log)
        
        # Only add NetworkDevice if it's a private IP (local network)
        is_private_ip = False
        if src_ip:
            if src_ip.startswith("10."):
                is_private_ip = True
            elif src_ip.startswith("192.168."):
                is_private_ip = True
            elif src_ip.startswith("172."):
                # 172.16.0.0 - 172.31.255.255
                try:
                    second_octet = int(src_ip.split(".")[1])
                    if 16 <= second_octet <=31:
                        is_private_ip = True
                except:
                    pass
        
        if is_private_ip:
            # Update EXISTING NetworkDevice only (status and risk_score), don't change last_seen
            device = db.query(NetworkDevice).filter(
                NetworkDevice.company_id == company_id,
                (NetworkDevice.ip == src_ip) | (NetworkDevice.mac_address != None)
            ).first()
            
            if device:
                # Only update status and risk_score, don't touch last_seen
                if analysis["threat_level"] == "critical":
                    device.status = "danger"
                    device.risk_score = max(device.risk_score, 0.8)
                elif analysis["threat_level"] == "warning":
                    device.status = "caution"
                    device.risk_score = max(device.risk_score, 0.5)
                else:
                    device.risk_score = max(device.risk_score * 0.9, 0)
                    if device.risk_score < 0.3:
                        device.status = "safe"
        
        if analysis["threat_level"] != "safe" and log is not None:
            alert_payload = {
                "event": "threat_detected",
                "company_id": company_id,
                "threat": {
                    "id": log.id,
                    "ip": log.ip,
                    "threat_level": log.threat_level,
                    "threat_type": log.threat_type,
                    "anomaly_score": log.anomaly_score,
                    "port": log.port,
                    "packets": log.packets,
                    "connections": log.connections,
                    "detected_at": log.detected_at.isoformat() if log.detected_at else None,
                    "hostname": hostname,
                    "cpu": cpu,
                    "memory": memory,
                },
            }
            connection_manager.broadcast_from_sync(company_id, alert_payload)
            threats_detected.append(alert_payload)

            if analysis["threat_level"] in ["critical", "warning"]:
                try:
                    company = db.query(Company).filter(Company.id == company_id).first()
                    if company and company.email:
                        send_critical_alert(
                            to=company.email,
                            company_name=company.name,
                            threat_type=analysis["threat_type"],
                            threat_level=analysis["threat_level"],
                            ip=src_ip,
                            port=port,
                            anomaly_score=analysis["anomaly_score"],
                            packets=packets,
                            connections=connections,
                            recommendation=analysis.get("recommendation", "Verifier le reseau")
                        )
                except Exception as e:
                    print(f"[EMAIL ERROR] {e}")

    # ================================================
    # DB CLEANUP: Only keep last 1000 ThreatLogs per company to avoid huge DB
    # ================================================
    try:
        all_companies_to_clean = set()
        if company_id:
            all_companies_to_clean.add(company_id)
        # Always clean global company_id 1
        all_companies_to_clean.add(1)
        for cid in all_companies_to_clean:
            # Get IDs of the 1000 newest logs to keep
            keep_ids_subq = (
                db.query(ThreatLog.id)
                .filter(ThreatLog.company_id == cid)
                .order_by(ThreatLog.detected_at.desc())
                .limit(1000)
                .subquery()
            )
            # Delete everything older for that company
            (
                db.query(ThreatLog)
                .filter(
                    ThreatLog.company_id == cid,
                    ~ThreatLog.id.in_(keep_ids_subq)
                )
                .delete(synchronize_session=False)
            )
    except Exception as e:
        print(f"[DB CLEANUP WARNING] Could not prune old ThreatLogs: {e}")

    db.commit()
    return {"success": True, "threats_processed": len(threats_detected)}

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
        "token_type": "bearer",
        "expires_in": 15 * 60,
        "user": serialize_user(user),
        "csrf_token": csrf_token
    })
    response.set_cookie("networkguard_access", access_token, httponly=True, secure=cookie_secure, samesite="lax", max_age=60 * 60)
    response.set_cookie("networkguard_refresh", refresh_token, httponly=True, secure=cookie_secure, samesite="lax", max_age=30 * 24 * 60 * 60)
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
        "token_type": "bearer",
        "expires_in": 15 * 60,
        "user": serialize_user(user),
        "csrf_token": csrf_token
    })
    response.set_cookie("networkguard_access", access_token, httponly=True, secure=cookie_secure, samesite="lax", max_age=60 * 60)
    response.set_cookie(csrf_cookie_name, csrf_token, httponly=False, secure=cookie_secure, samesite="lax", max_age=30 * 24 * 60 * 60)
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
    if ENV == "development":
        print(f"[DEBUG] superadmin_stats: Found {len(companies)} companies")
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
                "dst_ip": t.dst_ip,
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

    data = sanitize_payload(data, {"name", "email", "admin_name", "admin_email", "plan", "admin_password"})
    
    admin_password = data.get("admin_password")
    if ENV == "production" and not admin_password:
        raise HTTPException(status_code=400, detail="Admin password is required in production")
    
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
        password=hash_password(admin_password or "admin123"),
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
    
    data = sanitize_payload(data, {"name", "email", "role", "password"})
    
    password = data.get("password")
    if ENV == "production" and not password:
        raise HTTPException(status_code=400, detail="Password is required in production")

    user = User(
        name=data.get("name"),
        email=data.get("email"),
        password=hash_password(password or "user123"),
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
            "email": None,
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
        "email": company.email,
        "subscription_end": str(company.subscription_end),
        "days_left": days_left,
        "is_active": is_active,
        "can_access": is_active or current_user["role"] == "superadmin"
    }


class AlertEmailPayload(BaseModel):
    email: str


@app.post("/api/company/alert-email")
def update_alert_email(body: AlertEmailPayload, request: Request, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    """Set the email address that receives threat alerts for this company."""
    if current_user["role"] not in ("admin", "superadmin"):
        raise HTTPException(status_code=403, detail="Non autorisé")
    company = db.query(Company).filter(Company.id == current_user["company_id"]).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")

    email = (body.email or "").strip()
    if email:
        import re as _re
        if not _re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
            raise HTTPException(status_code=400, detail="Adresse email invalide")

    company.email = email or None
    audit_log(db, current_user["id"], "alert_email_updated", request, "company", company.id)
    db.commit()
    return {"ok": True, "email": company.email}

# ===================== STATS FOR NORMAL USERS =====================

@app.get("/api/stats")
def get_stats(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    threats_query = scoped_threats(db, current_user)
    devices_query = scoped_devices(db, current_user)
    threats_count = threats_query.count()
    devices = devices_query.count() or 1
    # Calculate a simple security score based on threat severity
    critical = threats_query.filter(ThreatLog.threat_level == "critical").count()
    warning = threats_query.filter(ThreatLog.threat_level == "warning").count()
    total = threats_count
    security_score = 100 - min(100, (critical * 10) + (warning * 3))
    return {
        "threats_blocked": threats_count,
        "devices_monitored": devices,
        "active_alerts": threats_query.filter(ThreatLog.threat_level.in_(["warning", "critical"])).count(),
        "security_score": max(0, security_score),
        "ai_status": "active" if AI_MODEL.is_loaded else "heuristic",
        "timestamp": datetime.now().isoformat()
    }

@app.get("/api/public/stats")
def get_public_stats(db: Session = Depends(get_db)):
    """Aggregate, anonymized platform-wide stats for the public landing page preview.
    No per-company data is exposed — only global counts and the AI status."""
    threats_query = db.query(ThreatLog)
    devices_query = db.query(NetworkDevice)
    threats_count = threats_query.count()
    devices = devices_query.count()
    critical = threats_query.filter(ThreatLog.threat_level == "critical").count()
    warning = threats_query.filter(ThreatLog.threat_level == "warning").count()
    security_score = 100 - min(100, (critical * 10) + (warning * 3))
    return {
        "threats_blocked": threats_count,
        "devices_monitored": devices,
        "active_alerts": threats_query.filter(ThreatLog.threat_level.in_(["warning", "critical"])).count(),
        "security_score": max(0, security_score),
        "ai_status": "active" if AI_MODEL.is_loaded else "heuristic",
        "timestamp": datetime.now().isoformat()
    }


@app.get("/api/public/traffic")
def get_public_traffic(db: Session = Depends(get_db)):
    """Aggregate traffic samples from all threat logs for the public preview chart."""
    logs = db.query(ThreatLog).order_by(ThreatLog.detected_at.desc()).limit(12).all()
    if logs:
        return {"traffic": [
            {"time": str(l.detected_at)[11:16], "normal": max(0, float(l.packets or 0) - 100), "threats": float(l.packets or 0)}
            for l in reversed(logs)
        ]}
    return {"traffic": []}


@app.get("/api/public/threat-types")
def get_public_threat_types(db: Session = Depends(get_db)):
    """Threat-type distribution across the platform (counts only, no company info)."""
    from collections import Counter
    threats = db.query(ThreatLog).filter(ThreatLog.threat_level != "safe").all()
    counter = Counter(t.threat_type for t in threats if t.threat_type)
    top = counter.most_common(5)
    return {"types": [{"name": name, "value": count} for name, count in top]}


@app.get("/api/public/device-health")
def get_public_device_health(db: Session = Depends(get_db)):
    """Aggregate device health across the platform (counts only, no identifiers)."""
    from collections import Counter
    statuses = Counter((d.status or "safe") for d in db.query(NetworkDevice).all())
    total = sum(statuses.values())
    safe = statuses.get("safe", 0)
    warning = statuses.get("warning", 0)
    danger = statuses.get("danger", 0) + statuses.get("critical", 0)
    return {"total": total, "safe": safe, "warning": warning, "danger": danger}


@app.get("/api/public/recent-signals")
def get_public_recent_signals(limit: int = 6, db: Session = Depends(get_db)):
    """Most recent anonymized signals across the platform (type + level + time only)."""
    logs = db.query(ThreatLog).order_by(ThreatLog.detected_at.desc()).limit(max(1, min(limit, 12))).all()
    now = datetime.now()
    signals = []
    for log in logs:
        detected = log.detected_at or now
        delta = now - detected
        minutes = int(delta.total_seconds() // 60)
        if minutes < 1:
            when = "now"
        elif minutes < 60:
            when = f"{minutes}m"
        elif minutes < 1440:
            when = f"{minutes // 60}h"
        else:
            when = f"{minutes // 1440}d"
        signals.append({
            "type": log.threat_type or "Signal",
            "level": (log.threat_level or "info").lower(),
            "time": when,
        })
    return {"signals": signals}


@app.get("/api/threats/history")
def get_history(
    start_date: str = None,
    end_date: str = None,
    threat_level: str = None,
    threat_type: str = None,
    status: str = None,
    limit: int = 1000,
    offset: int = 0,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    query = scoped_threats(db, current_user)
    
    # Apply filters
    if start_date:
        try:
            start_dt = datetime.fromisoformat(start_date.replace('Z', '+00:00'))
            query = query.filter(ThreatLog.detected_at >= start_dt)
        except:
            pass
    if end_date:
        try:
            end_dt = datetime.fromisoformat(end_date.replace('Z', '+00:00'))
            query = query.filter(ThreatLog.detected_at <= end_dt)
        except:
            pass
    if threat_level and threat_level != 'all':
        query = query.filter(ThreatLog.threat_level == threat_level)
    if threat_type:
        query = query.filter(ThreatLog.threat_type == threat_type)
    if status:
        query = query.filter(ThreatLog.status == status)
    
    # Optional filter: if threat_level is specified, use it; otherwise show all (including safe)
    if threat_level and threat_level != 'all':
        query = query.filter(ThreatLog.threat_level == threat_level)
    
    # Get total count for pagination
    total = query.count()
    
    # Get threats with pagination
    threats = query.order_by(ThreatLog.detected_at.desc()).offset(offset).limit(limit).all()
    
    # Helper to safely parse JSON fields
    def parse_json(json_str):
        if not json_str:
            return None
        try:
            return json.loads(json_str)
        except:
            return None
    
    return {
        "total": total,
        "offset": offset,
        "limit": limit,
        "threats": [
            {
                "id": t.id,
                "ip": mask_ip(t.ip, current_user["role"]),
                "dst_ip": mask_ip(t.dst_ip, current_user["role"]) if t.dst_ip else None,
                "threat_level": t.threat_level,
                "threat_type": mask_sensitive_text(t.threat_type, current_user["role"]),
                "anomaly_score": t.anomaly_score,
                "port": t.port,
                "packets": t.packets,
                "connections": t.connections,
                "detected_at": str(t.detected_at),
                "description": t.description,
                "source_device_info": parse_json(t.source_device_info),
                "dst_device_info": parse_json(t.dst_device_info),
                "flow_details": parse_json(t.flow_details),
                "status": t.status,
                "action_items": parse_json(t.action_items),
                "resolved_at": str(t.resolved_at) if t.resolved_at else None,
                "resolved_by": t.resolved_by
            } for t in threats
        ]
    }

@app.get("/api/threats/types")
def get_threat_types(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    # Get all unique threat types
    threats = scoped_threats(db, current_user).filter(ThreatLog.threat_level != 'safe').all()
    types = list(set([t.threat_type for t in threats if t.threat_type]))
    return {"types": sorted(types)}

@app.post("/api/threats/migrate-old")
def migrate_old_threats(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("admin", "superadmin"):
        raise HTTPException(status_code=403, detail="غير مصرح")
    
    # Find all threats without company_id
    old_threats = db.query(ThreatLog).filter(ThreatLog.company_id.is_(None)).all()
    count = 0
    for threat in old_threats:
        threat.company_id = current_user["company_id"]
        count += 1
    
    db.commit()
    return {"success": True, "migrated": count}

@app.delete("/api/threats/{threat_id}")
def delete_threat(threat_id: int, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("admin", "superadmin"):
        raise HTTPException(status_code=403, detail="غير مصرح")
    
    threat = scoped_threats(db, current_user).filter(ThreatLog.id == threat_id).first()
    if not threat:
        raise HTTPException(status_code=404, detail="التهديد غير موجود")
    
    db.delete(threat)
    db.commit()
    return {"success": True, "message": "تم حذف التهديد بنجاح"}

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
    devices = scoped_devices(db, current_user).order_by(NetworkDevice.last_seen.desc()).all()
    if not devices:
        return {"devices": [{"name": "Agent Actif", "ip": "En attente de données", "status": "safe", "os": "Inconnu"}]}
    return {"devices": [
        {
            "id": d.id,
            "name": d.name,
            "ip": mask_ip(d.ip, current_user["role"]),
            "status": d.status,
            "os": d.os,
            "risk_score": d.risk_score,
            "last_seen": str(d.last_seen)
        }
        for d in devices
    ]}

class DeviceAction(BaseModel):
    action: str

@app.post("/api/devices/{device_id}/action")
def device_action(device_id: int, body: DeviceAction, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("admin", "superadmin"):
        raise HTTPException(status_code=403, detail="Non autorisé")
    device = scoped_devices(db, current_user).filter(NetworkDevice.id == device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
    if body.action == "block":
        device.status = "blocked"
    elif body.action == "isolate":
        device.status = "isolated"
    elif body.action == "ignore":
        device.status = "safe"
    else:
        raise HTTPException(status_code=400, detail="Invalid action")
    db.commit()
    return {"ok": True, "status": device.status, "message": f"Device {device.name} is now {device.status}"}

class UserSettings(BaseModel):
    notifications: bool
    auto_scan: bool
    scan_interval: int
    dark_mode: bool

@app.post("/api/settings")
def save_settings(body: UserSettings, current_user: dict = Depends(get_current_user)):
    redis_client.set(f"settings:{current_user['id']}", json.dumps(body.dict()))
    return {"ok": True, "message": "Settings saved"}

@app.get("/api/settings")
def load_settings(current_user: dict = Depends(get_current_user)):
    data = redis_client.get(f"settings:{current_user['id']}")
    if data:
        return json.loads(data)
    return {"notifications": True, "auto_scan": True, "scan_interval": 10, "dark_mode": True}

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
