import base64
import hashlib
import hmac
import json
import os
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, VerificationError
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives import serialization
from dotenv import load_dotenv

load_dotenv()

ENV = os.getenv("NETWORKGUARD_ENV", "development").lower()


ACCESS_TOKEN_MINUTES = int(os.getenv("NETWORKGUARD_ACCESS_TOKEN_MINUTES", "60"))  # 1 hour
REFRESH_TOKEN_DAYS = int(os.getenv("NETWORKGUARD_REFRESH_TOKEN_DAYS", "365"))  # 1 year
ISSUER = os.getenv("NETWORKGUARD_TOKEN_ISSUER", "networkguard-ai")
AUDIENCE = os.getenv("NETWORKGUARD_TOKEN_AUDIENCE", "networkguard-dashboard")
LEGACY_SECRET_KEY = os.getenv("NETWORKGUARD_SECRET_KEY")

import logging as _logging
_sec_logger = _logging.getLogger("networkguard.security")

if ENV == "production":
    if not LEGACY_SECRET_KEY or LEGACY_SECRET_KEY == "change-this-secret-before-production":
        _sec_logger.warning("NETWORKGUARD_SECRET_KEY not set — generating ephemeral key. Set a persistent key for production!")
        LEGACY_SECRET_KEY = secrets.token_hex(32)
    
    if not os.getenv("NETWORKGUARD_AES_GCM_KEY"):
        _sec_logger.warning("NETWORKGUARD_AES_GCM_KEY not set — generating ephemeral key. Set a persistent key for production!")
        os.environ["NETWORKGUARD_AES_GCM_KEY"] = base64.b64encode(secrets.token_bytes(32)).decode()




_password_hasher = PasswordHasher(
    time_cost=int(os.getenv("NETWORKGUARD_ARGON2_TIME_COST", "3")),
    memory_cost=int(os.getenv("NETWORKGUARD_ARGON2_MEMORY_COST", "65536")),
    parallelism=int(os.getenv("NETWORKGUARD_ARGON2_PARALLELISM", "2")),
)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def _read_key_from_env_or_file(env_name: str, file_env_name: str) -> str | None:
    value = os.getenv(env_name)
    if value:
        # Handle both escaped newlines (\\n) and literal backslash-n sequences
        processed = value.replace("\\n", "\n").replace("\\\\", "\\")
        return processed
    path = os.getenv(file_env_name)
    if path and Path(path).exists():
        return Path(path).read_text(encoding="utf-8")
    return None


def _generate_dev_rsa_keypair() -> tuple[str, str]:
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    private_key = key.private_bytes(
        serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8,
        serialization.NoEncryption(),
    ).decode("utf-8")
    public_key = key.public_key().public_bytes(
        serialization.Encoding.PEM,
        serialization.PublicFormat.SubjectPublicKeyInfo,
    ).decode("utf-8")
    return private_key, public_key


_PRIVATE_KEY = _read_key_from_env_or_file("NETWORKGUARD_JWT_PRIVATE_KEY", "NETWORKGUARD_JWT_PRIVATE_KEY_FILE")
_PUBLIC_KEY = _read_key_from_env_or_file("NETWORKGUARD_JWT_PUBLIC_KEY", "NETWORKGUARD_JWT_PUBLIC_KEY_FILE")

if not _PRIVATE_KEY or not _PUBLIC_KEY:
    if ENV == "production":
        _sec_logger.warning("NETWORKGUARD_JWT_PRIVATE_KEY not set — generating ephemeral RSA keypair. Set persistent keys for production!")
    _PRIVATE_KEY, _PUBLIC_KEY = _generate_dev_rsa_keypair()


def hash_password(password: str) -> str:
    return _password_hasher.hash(password)


def verify_password(password: str, stored: str) -> bool:
    if not stored:
        return False
    if stored.startswith("$argon2"):
        try:
            return _password_hasher.verify(stored, password)
        except (VerifyMismatchError, VerificationError):
            return False

    if stored.startswith("pbkdf2_sha256$"):
        try:
            _, rounds, salt, expected = stored.split("$", 3)
            digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), int(rounds))
            return secrets.compare_digest(digest.hex(), expected)
        except ValueError:
            return False

    return secrets.compare_digest(password, stored)


def password_needs_rehash(stored: str) -> bool:
    return not stored.startswith("$argon2") or _password_hasher.check_needs_rehash(stored)


def create_access_token(user_id: int, role: str, company_id: int | None, csrf_token: str | None = None) -> str:
    now = _utcnow()
    payload = {
        "sub": str(user_id),
        "role": role,
        "company_id": company_id,
        "iat": now,
        "nbf": now,
        "exp": now + timedelta(minutes=ACCESS_TOKEN_MINUTES),
        "iss": ISSUER,
        "aud": AUDIENCE,
        "jti": secrets.token_urlsafe(16),
    }
    if csrf_token:
        payload["csrf_hash"] = sha256_hex(csrf_token)
    return jwt.encode(payload, _PRIVATE_KEY, algorithm="RS256")


def decode_access_token(token: str) -> dict | None:
    try:
        return jwt.decode(
            token,
            _PUBLIC_KEY,
            algorithms=["RS256"],
            issuer=ISSUER,
            audience=AUDIENCE,
        )
    except jwt.PyJWTError:
        return None


def create_refresh_token() -> tuple[str, str, datetime]:
    token = secrets.token_urlsafe(48)
    digest = hash_refresh_token(token)
    expires_at = _utcnow() + timedelta(days=REFRESH_TOKEN_DAYS)
    return token, digest, expires_at


def hash_refresh_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def sha256_hex(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def secure_compare_sha256(value: str, expected_hash: str) -> bool:
    return hmac.compare_digest(sha256_hex(value), expected_hash)


def create_csrf_token() -> str:
    return secrets.token_urlsafe(32)


def _aes_key() -> bytes:
    raw = os.getenv("NETWORKGUARD_AES_GCM_KEY")
    if raw:
        try:
            key = base64.b64decode(raw)
        except Exception:
            key = raw.encode("utf-8")
        if len(key) != 32:
            raise ValueError("NETWORKGUARD_AES_GCM_KEY must decode to exactly 32 bytes")
        return key
    if ENV == "production":
        raise ValueError("NETWORKGUARD_AES_GCM_KEY must be set in production")
    if not LEGACY_SECRET_KEY:
        raise ValueError("Either NETWORKGUARD_AES_GCM_KEY or NETWORKGUARD_SECRET_KEY must be set in development")
    return hashlib.sha256(LEGACY_SECRET_KEY.encode("utf-8")).digest()


def encrypt_payload_aes_gcm(payload: dict) -> dict:
    key = _aes_key()
    iv = secrets.token_bytes(12)
    plaintext = json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    ciphertext_and_tag = AESGCM(key).encrypt(iv, plaintext, None)
    return {
        "iv": base64.b64encode(iv).decode("ascii"),
        "ciphertext": base64.b64encode(ciphertext_and_tag[:-16]).decode("ascii"),
        "tag": base64.b64encode(ciphertext_and_tag[-16:]).decode("ascii"),
    }


def decrypt_payload_aes_gcm(envelope: dict) -> dict:
    iv = base64.b64decode(envelope["iv"])
    ciphertext = base64.b64decode(envelope["ciphertext"])
    tag = base64.b64decode(envelope["tag"])
    plaintext = AESGCM(_aes_key()).decrypt(iv, ciphertext + tag, None)
    return json.loads(plaintext.decode("utf-8"))
