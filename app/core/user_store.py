"""
TrustX AI - Persistent User Store & Authentication Security
Handles user registration, bcrypt password hashing, JWT session token generation,
password recovery tokens, and rate-limiting enforcement.
"""

import os
import json
import time
import uuid
import secrets
import threading
from typing import Optional, Dict, Any, List, Tuple
from datetime import datetime, timedelta, timezone
import jwt
from passlib.context import CryptContext

from app.core.config import settings
from app.core.rate_limiter import RateLimiterBackend, InMemoryRateLimiterBackend, create_rate_limiter
from app.core.storage import atomic_read_json, atomic_write_json, get_storage_backend

# Password hashing context using standard bcrypt
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# JWT configuration
JWT_ALGORITHM = "HS256"
# Ensure secret key is at least 32 bytes for HMAC-SHA256
JWT_SECRET_KEY = (settings.SECRET_KEY * 2)[:64] if len(settings.SECRET_KEY) < 32 else settings.SECRET_KEY
ACCESS_TOKEN_EXPIRE_MINUTES = 60  # 60-minute short-lived access token
REFRESH_TOKEN_EXPIRE_DAYS = 7  # 7-day refresh token for extended sessions


def _normalize_jwt_secret(raw: str) -> str:
    return (raw * 2)[:64] if len(raw) < 32 else raw


def _get_jwt_verification_keys() -> List[str]:
    keys: List[str] = []
    for raw in [settings.SECRET_KEY, *getattr(settings, "SECRET_KEY_PREVIOUS", []), JWT_SECRET_KEY]:
        cleaned = (raw or "").strip()
        if not cleaned:
            continue
        norm = _normalize_jwt_secret(cleaned)
        if norm not in keys:
            keys.append(norm)
    return keys

# Backward-compatible alias for RateLimiter
RateLimiter = InMemoryRateLimiterBackend


class TokenRevocationStore:
    """
    Thread-safe JTI revocation registry with automatic expired-entry pruning
    and Firestore persistence when STORAGE_BACKEND=firestore (stateless across instances).
    """

    def __init__(self, repository: Optional[Any] = None):
        self._revoked: Dict[str, float] = {}
        self._lock = threading.Lock()
        self._repository = repository

    def _repo(self):
        return self._repository if self._repository is not None else get_storage_backend()

    def revoke(self, jti: str, exp_ts: Optional[float] = None) -> None:
        if not jti:
            return
        now = time.time()
        expires_at = float(exp_ts) if exp_ts else (now + ACCESS_TOKEN_EXPIRE_MINUTES * 60)
        with self._lock:
            self._prune_locked(now)
            self._revoked[jti] = expires_at
        repo = self._repo()
        if self._repository is not None or repo.backend_name == "firestore":
            repo.upsert_item(
                "token_revocations",
                jti,
                {"id": jti, "expires_at": expires_at},
            )

    def is_revoked(self, jti: Optional[str]) -> bool:
        if not jti:
            return False
        now = time.time()
        with self._lock:
            self._prune_locked(now)
            exp = self._revoked.get(jti)
            if exp is not None and exp > now:
                return True
        repo = self._repo()
        if self._repository is not None or repo.backend_name == "firestore":
            rec = repo.get_item("token_revocations", jti)
            if isinstance(rec, dict):
                remote_exp = float(rec.get("expires_at") or 0.0)
                if remote_exp > now:
                    with self._lock:
                        self._revoked[jti] = remote_exp
                    return True
                repo.delete_item("token_revocations", jti)
        return False

    def _prune_locked(self, now: float) -> None:
        expired = [k for k, v in self._revoked.items() if v <= now]
        for k in expired:
            del self._revoked[k]


token_revocation_store = TokenRevocationStore()

# Rate limiters for auth, audit & analysis endpoints
login_rate_limiter: RateLimiterBackend = create_rate_limiter(
    max_attempts=5, window_seconds=900, lockout_seconds=900, namespace="trustx:login"
)
register_rate_limiter: RateLimiterBackend = create_rate_limiter(
    max_attempts=5, window_seconds=300, lockout_seconds=900, namespace="trustx:register"
)
recovery_rate_limiter: RateLimiterBackend = create_rate_limiter(
    max_attempts=4, window_seconds=600, lockout_seconds=900, namespace="trustx:recovery"
)
analysis_rate_limiter: RateLimiterBackend = create_rate_limiter(
    max_attempts=60, window_seconds=60, lockout_seconds=60, namespace="trustx:analysis"
)
audit_verify_rate_limiter: RateLimiterBackend = create_rate_limiter(
    max_attempts=30, window_seconds=60, lockout_seconds=60, namespace="trustx:audit_verify"
)

class UserStore:
    def __init__(self, user_file=None, reset_file=None):
        self._custom_paths = (user_file is not None) or (reset_file is not None)
        self.user_file = user_file or (settings.DATA_DIR / "users.json")
        self.reset_file = reset_file or (settings.DATA_DIR / "reset_tokens.json")
        self._lock = threading.Lock()
        self._ensure_stores()
        self._seed_default_user()

    def _repo(self):
        return get_storage_backend()

    def _ensure_stores(self):
        if self._custom_paths or self._repo().backend_name == "json":
            os.makedirs(os.path.dirname(self.user_file), exist_ok=True)
            if not os.path.exists(self.user_file):
                atomic_write_json(self.user_file, [])
            if not os.path.exists(self.reset_file):
                atomic_write_json(self.reset_file, {})

    def _read_users(self) -> List[Dict[str, Any]]:
        if not self._custom_paths and self._repo().backend_name == "firestore":
            return self._repo().load_list("users")
        return atomic_read_json(self.user_file, [])

    def _write_users(self, data: List[Dict[str, Any]]):
        if not self._custom_paths and self._repo().backend_name == "firestore":
            self._repo().save_list("users", data)
            return
        atomic_write_json(self.user_file, data)

    def _read_reset_tokens(self) -> Dict[str, Any]:
        if not self._custom_paths and self._repo().backend_name == "firestore":
            return self._repo().load_mapping("reset_tokens")
        return atomic_read_json(self.reset_file, {})

    def _write_reset_tokens(self, data: Dict[str, Any]):
        if not self._custom_paths and self._repo().backend_name == "firestore":
            self._repo().save_mapping("reset_tokens", data)
            return
        atomic_write_json(self.reset_file, data)

    def _seed_default_user(self):
        """Seed demo accounts only in academic_demo mode when passwords are provided via env vars."""
        if settings.APP_ENV != "academic_demo":
            return
        if not self._custom_paths and getattr(self._repo(), "read_only", False):
            return

        seed_specs = [
            (
                os.getenv("DEMO_OFFICER_PASSWORD", "").strip(),
                {
                    "id": "USR-ACHEN-9921",
                    "email": "officer.chen@trustx.ai",
                    "full_name": "Dr. Aria Chen",
                    "role": "Senior Trust Officer",
                    "badge_id": "AUTH-9921",
                    "department": "Forensic Intelligence Division",
                    "last_login": time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime()),
                },
            ),
            (
                os.getenv("DEMO_SPECIALIST_PASSWORD", "").strip(),
                {
                    "id": "USR-BB458C34",
                    "email": "analyst.valkyrie@trustx.ai",
                    "full_name": "Valkyrie Security Specialist",
                    "role": "Forensics Specialist",
                    "badge_id": "AUTH-7454",
                    "department": "Digital Trust Forensic Unit",
                    "last_login": None,
                },
            ),
            (
                os.getenv("DEMO_ADMIN_PASSWORD", "").strip(),
                {
                    "id": "USR-ADMIN-0001",
                    "email": "admin@trustx.ai",
                    "full_name": "System Administrator",
                    "role": "System Administrator",
                    "badge_id": "AUTH-0001",
                    "department": "Platform Administration",
                    "last_login": None,
                },
            ),
        ]

        users = self._read_users()
        changed = False
        now_iso = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
        for raw_password, spec in seed_specs:
            if not raw_password:
                continue
            if any(u.get("email", "").lower() == spec["email"] for u in users):
                continue
            users.append(
                {
                    **spec,
                    "password_hash": pwd_context.hash(raw_password),
                    "is_active": True,
                    "created_at": now_iso,
                }
            )
            changed = True

        if changed:
            self._write_users(users)

    @staticmethod
    def validate_admin_password_strength(password: str, email: Optional[str] = None) -> None:
        """
        Enforce strong password rules for initial production admin bootstrap.
        Raises ValueError on weak passwords without echoing the password value.
        """
        if not password or len(password) < 12:
            raise ValueError("INITIAL_ADMIN_PASSWORD must be at least 12 characters long.")
        if any(ch.isspace() for ch in password):
            raise ValueError("INITIAL_ADMIN_PASSWORD must not contain whitespace.")
        if not any(ch.isupper() for ch in password):
            raise ValueError("INITIAL_ADMIN_PASSWORD must include at least one uppercase letter.")
        if not any(ch.islower() for ch in password):
            raise ValueError("INITIAL_ADMIN_PASSWORD must include at least one lowercase letter.")
        if not any(ch.isdigit() for ch in password):
            raise ValueError("INITIAL_ADMIN_PASSWORD must include at least one digit.")
        if not any(not ch.isalnum() for ch in password):
            raise ValueError("INITIAL_ADMIN_PASSWORD must include at least one special character.")

        lowered = password.lower()
        weak_markers = ("password", "admin123", "changeme", "qwerty", "123456", "letmein", "trustx", "welcome")
        if any(marker in lowered for marker in weak_markers):
            raise ValueError("INITIAL_ADMIN_PASSWORD contains a common or predictable substring.")
        if email and "@" in email:
            local_part = email.split("@", 1)[0].strip().lower()
            if len(local_part) >= 3 and local_part in lowered:
                raise ValueError("INITIAL_ADMIN_PASSWORD must not contain the admin email local-part.")

    def bootstrap_initial_admin_from_env(self) -> Optional[Dict[str, Any]]:
        """
        Read INITIAL_ADMIN_EMAIL / INITIAL_ADMIN_PASSWORD / INITIAL_ADMIN_NAME once from
        the process environment at startup to create the first admin account safely.
        Clears the bootstrap env vars after reading and refuses weak passwords.
        """
        raw_email = os.environ.pop("INITIAL_ADMIN_EMAIL", "").strip()
        raw_password = os.environ.pop("INITIAL_ADMIN_PASSWORD", "")
        raw_name = os.environ.pop("INITIAL_ADMIN_NAME", "").strip() or "System Administrator"

        if not raw_email and not raw_password:
            return None

        if not raw_email or not raw_password:
            raise ValueError(
                "Both INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD must be provided together."
            )

        clean_email = raw_email.lower()
        if " " in clean_email or "@" not in clean_email or "." not in clean_email.split("@", 1)[1]:
            raise ValueError("INITIAL_ADMIN_EMAIL must be a valid email address.")

        self.validate_admin_password_strength(raw_password, email=clean_email)

        with self._lock:
            users = self._read_users()
            has_active_admin = any(
                "admin" in str(u.get("role", "")).lower() and u.get("is_active", True)
                for u in users
            )
            if has_active_admin:
                return None
            if any(str(u.get("email", "")).lower() == clean_email for u in users):
                return None

            now_iso = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
            admin_user = {
                "id": f"USR-ADMIN-{uuid.uuid4().hex[:6].upper()}",
                "email": clean_email,
                "password_hash": self.hash_password(raw_password),
                "full_name": raw_name,
                "role": "System Administrator",
                "badge_id": f"AUTH-{uuid.uuid4().hex[:4].upper()}",
                "department": "Platform Administration",
                "tid": None,
                "is_active": True,
                "created_at": now_iso,
                "last_login": None,
            }
            users.append(admin_user)
            self._write_users(users)
            return admin_user

    # ----------------- Password Utilities -----------------

    @staticmethod
    def hash_password(password: str) -> str:
        return pwd_context.hash(password)

    @staticmethod
    def verify_password(plain_password: str, hashed_password: str) -> bool:
        return pwd_context.verify(plain_password, hashed_password)

    # ----------------- JWT Token Utilities -----------------

    @staticmethod
    def create_access_token(user_id: str, email: str, role: str, remember_me: bool = False) -> str:
        now = datetime.now(timezone.utc)
        expire = now + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        payload = {
            "sub": user_id,
            "email": email,
            "role": role,
            "type": "access",
            "jti": secrets.token_hex(16),
            "exp": expire,
            "iat": now,
        }
        return jwt.encode(payload, _normalize_jwt_secret(settings.SECRET_KEY), algorithm=JWT_ALGORITHM)

    @staticmethod
    def create_refresh_token(user_id: str, email: str, role: str, remember_me: bool = False) -> str:
        now = datetime.now(timezone.utc)
        delta = timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS) if remember_me else timedelta(hours=12)
        expire = now + delta
        payload = {
            "sub": user_id,
            "email": email,
            "role": role,
            "type": "refresh",
            "jti": secrets.token_hex(16),
            "exp": expire,
            "iat": now,
        }
        return jwt.encode(payload, _normalize_jwt_secret(settings.SECRET_KEY), algorithm=JWT_ALGORITHM)

    @staticmethod
    def decode_token(token: str, expected_type: Optional[str] = "access") -> Optional[Dict[str, Any]]:
        for candidate_key in _get_jwt_verification_keys():
            try:
                payload = jwt.decode(token, candidate_key, algorithms=[JWT_ALGORITHM])
                tok_type = payload.get("type")
                if expected_type == "refresh" and tok_type != "refresh":
                    return None
                if expected_type == "access" and tok_type == "refresh":
                    return None
                jti = payload.get("jti")
                if token_revocation_store.is_revoked(jti):
                    return None
                return payload
            except jwt.ExpiredSignatureError:
                return None
            except jwt.PyJWTError:
                continue
            except Exception:
                return None
        return None

    @staticmethod
    def revoke_token(token: Optional[str]) -> bool:
        if not token:
            return False
        for candidate_key in _get_jwt_verification_keys():
            try:
                payload = jwt.decode(
                    token,
                    candidate_key,
                    algorithms=[JWT_ALGORITHM],
                    options={"verify_exp": False},
                )
                jti = payload.get("jti")
                exp = payload.get("exp")
                if jti:
                    token_revocation_store.revoke(str(jti), float(exp) if exp else None)
                    return True
            except jwt.PyJWTError:
                continue
            except Exception:
                break
        return False

    # ----------------- User Management -----------------

    def get_by_email(self, email: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            users = self._read_users()
            for u in users:
                if u.get("email", "").lower() == email.strip().lower():
                    return u
            return None

    def get_by_id(self, user_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            users = self._read_users()
            for u in users:
                if u.get("id") == user_id or u.get("firebase_uid") == user_id:
                    return u
            return None

    def get_by_firebase_uid(self, firebase_uid: str) -> Optional[Dict[str, Any]]:
        if not firebase_uid:
            return None
        with self._lock:
            users = self._read_users()
            for u in users:
                if u.get("firebase_uid") == firebase_uid or u.get("id") == firebase_uid:
                    return u
            return None

    @staticmethod
    def is_applicant_role(role: Optional[str]) -> bool:
        return (role or "").strip().lower() == "applicant"

    @staticmethod
    def is_officer_role(role: Optional[str]) -> bool:
        r = (role or "").strip().lower()
        if not r or r == "applicant":
            return False
        valid_roles = ["officer", "specialist", "investigator", "analyst", "compliance", "admin", "administrator", "director", "auditor", "senior"]
        return any(k in r for k in valid_roles)

    def create_user(
        self,
        email: str,
        plain_password: str,
        full_name: str,
        role: str = "Applicant"
    ) -> Dict[str, Any]:
        with self._lock:
            users = self._read_users()
            clean_email = email.strip().lower()
            if any(u.get("email", "").lower() == clean_email for u in users):
                raise ValueError("An account with this email address already exists.")

            clean_role = (role or "Applicant").strip()
            lowered_role = clean_role.lower()
            restricted_terms = ("admin", "administrator", "director", "superuser", "root")
            if any(term in lowered_role for term in restricted_terms):
                raise ValueError("Self-registration for administrative roles is not permitted.")
            is_app = self.is_applicant_role(clean_role)
            user_id = f"USR-{uuid.uuid4().hex[:8].upper()}"
            badge_id = f"APP-{uuid.uuid4().hex[:6].upper()}" if is_app else f"AUTH-{uuid.uuid4().hex[:4].upper()}"
            department = "Applicant Self-Service Portal" if is_app else "Digital Trust Forensic Unit"
            new_user = {
                "id": user_id,
                "email": clean_email,
                "password_hash": self.hash_password(plain_password),
                "full_name": full_name.strip(),
                "role": "Applicant" if is_app else clean_role,
                "badge_id": badge_id,
                "department": department,
                "tid": None,
                "is_active": True,
                "created_at": time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime()),
                "last_login": None
            }
            users.append(new_user)
            self._write_users(users)
            return new_user

    def upsert_firebase_user(
        self,
        firebase_uid: str,
        email: str,
        full_name: str,
        requested_role: Optional[str] = None,
        allow_create: bool = True,
    ) -> Optional[Dict[str, Any]]:
        """
        Sync or look up a Firebase-authenticated user without ever allowing an Applicant
        to self-escalate to an Officer role after registration.
        """
        with self._lock:
            users = self._read_users()
            clean_email = (email or "").strip().lower()
            existing_idx = next(
                (
                    i
                    for i, u in enumerate(users)
                    if u.get("firebase_uid") == firebase_uid
                    or u.get("id") == firebase_uid
                    or (clean_email and u.get("email", "").lower() == clean_email)
                ),
                None,
            )
            now_iso = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
            if existing_idx is not None:
                user = users[existing_idx]
                if firebase_uid and not user.get("firebase_uid"):
                    user["firebase_uid"] = firebase_uid
                if full_name and not user.get("full_name"):
                    user["full_name"] = full_name.strip()
                user["last_login"] = now_iso
                users[existing_idx] = user
                self._write_users(users)
                return user

            if not allow_create:
                return None

            # New Firebase/Google users ALWAYS start as Applicant; officer/admin roles
            # may only be granted by an existing admin or the startup admin bootstrap.
            safe_role = "Applicant"
            new_user = {
                "id": firebase_uid,
                "firebase_uid": firebase_uid,
                "email": clean_email,
                "password_hash": "",
                "full_name": (full_name or (clean_email.split("@")[0] if clean_email else "TrustX User")).strip(),
                "role": safe_role,
                "badge_id": f"APP-{firebase_uid[:6].upper()}",
                "department": "Applicant Self-Service Portal",
                "tid": None,
                "is_active": True,
                "created_at": now_iso,
                "last_login": now_iso,
            }
            users.append(new_user)
            self._write_users(users)
            return new_user

    def set_user_role(self, user_id: str, new_role: str) -> Optional[Dict[str, Any]]:
        """Update a user's stored role (intended strictly for admin-only promotion endpoints)."""
        clean_role = (new_role or "").strip()
        if not clean_role:
            raise ValueError("Role must not be empty.")
        with self._lock:
            users = self._read_users()
            for idx, u in enumerate(users):
                if u.get("id") == user_id or u.get("firebase_uid") == user_id:
                    is_app = self.is_applicant_role(clean_role)
                    u["role"] = "Applicant" if is_app else clean_role
                    u["department"] = (
                        "Applicant Self-Service Portal" if is_app else "Digital Trust Forensic Unit"
                    )
                    users[idx] = u
                    self._write_users(users)
                    return u
            return None

    def update_user_tid(self, user_id: str, tid: str) -> None:
        with self._lock:
            users = self._read_users()
            for u in users:
                if u.get("id") == user_id or u.get("firebase_uid") == user_id:
                    if not u.get("tid"):
                        u["tid"] = tid
                    break
            self._write_users(users)

    def update_last_login(self, user_id: str):
        with self._lock:
            users = self._read_users()
            for u in users:
                if u.get("id") == user_id:
                    u["last_login"] = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
                    break
            self._write_users(users)

    # ----------------- Password Reset Flow -----------------

    def create_password_reset_token(self, email: str) -> Optional[str]:
        """Generate secure token with 15-minute expiry."""
        user = self.get_by_email(email)
        if not user:
            return None

        token = secrets.token_urlsafe(32)
        expiry = time.time() + 900  # 15 minutes

        with self._lock:
            tokens = self._read_reset_tokens()
            # Clean expired tokens
            now = time.time()
            tokens = {k: v for k, v in tokens.items() if v.get("expiry", 0) > now and not v.get("used", False)}
            
            tokens[token] = {
                "email": user["email"],
                "user_id": user["id"],
                "expiry": expiry,
                "used": False,
                "created_at": time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
            }
            self._write_reset_tokens(tokens)
            return token

    def verify_and_consume_reset_token(self, token: str, new_password: str) -> Tuple[bool, str]:
        """Validate reset token and update password securely."""
        with self._lock:
            tokens = self._read_reset_tokens()
            token_record = tokens.get(token)

            if not token_record:
                return False, "Invalid or unrecognized password reset token."

            if token_record.get("used"):
                return False, "This password reset token has already been consumed."

            if time.time() > token_record.get("expiry", 0):
                return False, "This password reset token has expired. Please request a new one."

            user_id = token_record.get("user_id")
            users = self._read_users()
            user_idx = next((i for i, u in enumerate(users) if u.get("id") == user_id), None)

            if user_idx is None:
                return False, "Associated user account was not found."

            # Update password hash
            users[user_idx]["password_hash"] = self.hash_password(new_password)
            self._write_users(users)

            # Invalidate token
            tokens[token]["used"] = True
            self._write_reset_tokens(tokens)

            return True, "Password has been successfully reset."

user_store = UserStore()
