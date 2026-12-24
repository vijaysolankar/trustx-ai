"""
TrustX AI - Application Configuration
Academic B.Tech Final Year Project Prototype
"""

import importlib.metadata
import importlib.util
import math
import os
from pathlib import Path
from typing import Any, Optional
from pydantic import BaseModel, Field

# Base Directory Resolution
BASE_DIR = Path(__file__).resolve().parent.parent.parent

# Track where GEMINI_API_KEY was loaded from (non-secret metadata only)
_GEMINI_KEY_SOURCE: str = "missing"
if os.getenv("GEMINI_API_KEY"):
    _GEMINI_KEY_SOURCE = "env:GEMINI_API_KEY"
elif os.getenv("GOOGLE_API_KEY"):
    _GEMINI_KEY_SOURCE = "env:GOOGLE_API_KEY"

# Support production secret-file injection (e.g., Cloud Run Secret Manager volume mount or Docker secrets)
if _GEMINI_KEY_SOURCE == "missing":
    _secret_file_candidates = [
        os.getenv("GEMINI_API_KEY_FILE", ""),
        "/secrets/GEMINI_API_KEY",
        "/run/secrets/gemini_api_key",
    ]
    for _cand in _secret_file_candidates:
        if not _cand:
            continue
        _p = Path(_cand)
        if _p.is_file():
            try:
                _secret_val = _p.read_text(encoding="utf-8").strip()
                if _secret_val:
                    os.environ["GEMINI_API_KEY"] = _secret_val
                    _GEMINI_KEY_SOURCE = f"secret_file:{_p.name}"
                    break
            except Exception:
                pass

# Load Gemini / Vision keys from .env into process environment without altering core security salts/env
_ENV_PATH = BASE_DIR / ".env"
_ENV_SAFE_KEYS = {
    "GEMINI_API_KEY",
    "GOOGLE_API_KEY",
    "GEMINI_MODEL",
    "GEMINI_FALLBACK_MODEL",
    "GOOGLE_CLOUD_VISION_API_KEY",
    "MAX_DOCUMENT_BYTES",
    "MAX_VIDEO_BYTES",
    "MAX_OCR_PDF_PAGES",
    "PUBLIC_APP_URL",
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_USERNAME",
    "SMTP_PASSWORD",
    "SMTP_FROM_EMAIL",
    "SMTP_FROM_NAME",
    "SMTP_USE_TLS",
    "SUPPORT_CONTACT_EMAIL",
}
if _ENV_PATH.exists():
    try:
        for _line in _ENV_PATH.read_text(encoding="utf-8").splitlines():
            _line = _line.strip()
            if not _line or _line.startswith("#") or "=" not in _line:
                continue
            _k, _v = _line.split("=", 1)
            _k = _k.strip()
            _v = _v.strip().strip('"').strip("'")
            if _k in _ENV_SAFE_KEYS and _v and _k not in os.environ:
                os.environ[_k] = _v
                if _k in ("GEMINI_API_KEY", "GOOGLE_API_KEY") and _GEMINI_KEY_SOURCE == "missing":
                    _GEMINI_KEY_SOURCE = f"dotenv:{_k}"
    except Exception:
        pass

_PLACEHOLDER_KEY_MARKERS = (
    "your_api_key",
    "your-api-key",
    "replace_me",
    "changeme",
    "placeholder",
    "<gemini_api_key>",
)

_INSECURE_DEFAULT_SECRETS = (
    "academic-trustx-prototype-secret-key-2026",
    "academic-salt-trustx-demo",
    "trustx-academic-secret-key-change-in-production-2026",
    "trustx-salt-academic-demo-only",
    "replace-with-random",
)


def _default_secret_key() -> str:
    env_val = os.getenv("SECRET_KEY")
    if env_val is not None:
        return env_val
    if os.getenv("APP_ENV", "production") == "production":
        return ""
    return "academic-trustx-prototype-secret-key-2026"


def _default_hash_salt() -> str:
    env_val = os.getenv("HASH_SALT")
    if env_val is not None:
        return env_val
    if os.getenv("APP_ENV", "production") == "production":
        return ""
    return "academic-salt-trustx-demo"


def _parse_csv_secrets(env_name: str) -> list[str]:
    raw = os.getenv(env_name, "")
    return [item.strip() for item in raw.split(",") if item.strip()]


def _parse_int_env(env_name: str, default: int) -> int:
    raw = os.getenv(env_name)
    if raw is None or not raw.strip():
        return default
    try:
        return int(raw.strip())
    except ValueError as exc:
        raise ValueError(f"{env_name} must be a valid integer.") from exc


def _parse_float_env(env_name: str, default: float) -> float:
    raw = os.getenv(env_name)
    if raw is None or not raw.strip():
        return default
    try:
        val = float(raw.strip())
    except ValueError as exc:
        raise ValueError(f"{env_name} must be a valid number.") from exc
    if not math.isfinite(val):
        raise ValueError(f"{env_name} must be a finite number.")
    return val


def format_startup_error(exc: Exception) -> str:
    """Format a startup configuration exception as one clear line without echoing secret values."""
    errors_fn = getattr(exc, "errors", None)
    if callable(errors_fn):
        try:
            errs = errors_fn()
            if errs and isinstance(errs, list):
                first = errs[0]
                msg = str(first.get("msg") or "").strip()
                if msg.startswith("Value error, "):
                    msg = msg[len("Value error, "):]
                loc = first.get("loc") or ()
                if loc and not any(str(part).upper() in msg.upper() for part in loc):
                    field_name = ".".join(str(part) for part in loc)
                    msg = f"{field_name}: {msg}" if msg else f"{field_name} is invalid."
                if msg:
                    return " ".join(msg.splitlines()).strip()
        except Exception:
            pass
    msg = " ".join(str(exc).splitlines()).strip()
    return msg or exc.__class__.__name__


def _default_storage_backend() -> str:
    env_val = os.getenv("STORAGE_BACKEND")
    if env_val is not None:
        return env_val.strip().lower()
    if os.getenv("APP_ENV", "production") == "production":
        return "firestore"
    return "json"


def _default_blob_storage_backend() -> str:
    env_val = os.getenv("BLOB_STORAGE_BACKEND")
    if env_val is not None:
        return env_val.strip().lower()
    return "firebase_storage" if _default_storage_backend() == "firestore" else "local"


def _default_cors_origins() -> list[str]:
    env_val = os.getenv("CORS_ORIGINS")
    if env_val is not None:
        return [o.strip() for o in env_val.split(",") if o.strip()]
    prod_origins = [
        "https://trustx-ai.web.app",
        "https://trustx-ai.firebaseapp.com",
        "https://localhost",
        "capacitor://localhost",
    ]
    if os.getenv("APP_ENV", "production") == "production":
        return prod_origins
    return prod_origins + [
        "http://localhost",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ]


def _default_app_check_enforce() -> bool:
    env_val = os.getenv("FIREBASE_APP_CHECK_ENFORCE")
    if env_val is not None:
        return env_val.strip().lower() == "true"
    return os.getenv("APP_ENV", "production") == "production"


class Settings(BaseModel):
    BASE_DIR: Path = BASE_DIR

    # Application Info
    APP_NAME: str = os.getenv("APP_NAME", "TrustX AI")
    APP_VERSION: str = os.getenv("APP_VERSION", "1.0.0")
    APP_ENV: str = Field(default_factory=lambda: os.getenv("APP_ENV", "production"))
    DEBUG: bool = Field(default_factory=lambda: os.getenv("DEBUG", "false").lower() == "true")
    ALLOW_DEMO_AUTH: bool = Field(default_factory=lambda: os.getenv("ALLOW_DEMO_AUTH", "false").lower() == "true")
    
    # Server Binding & CORS
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = Field(default_factory=lambda: _parse_int_env("PORT", 8000))
    CORS_ORIGINS: list[str] = Field(default_factory=_default_cors_origins)
    RATE_LIMIT_BACKEND: str = Field(default_factory=lambda: os.getenv("RATE_LIMIT_BACKEND", "memory"))
    REDIS_URL: Optional[str] = Field(default_factory=lambda: os.getenv("REDIS_URL", None), repr=False)
    STORAGE_BACKEND: str = Field(default_factory=_default_storage_backend)
    BLOB_STORAGE_BACKEND: str = Field(default_factory=_default_blob_storage_backend)
    FIREBASE_STORAGE_BUCKET: str = Field(
        default_factory=lambda: os.getenv("FIREBASE_STORAGE_BUCKET", "trustx-ai.firebasestorage.app")
    )
    
    # Security & Hashing
    # Note: In production GCP deployments, this is injected from Google Cloud Secret Manager
    SECRET_KEY: str = Field(default_factory=_default_secret_key, repr=False)
    SECRET_KEY_PREVIOUS: list[str] = Field(
        default_factory=lambda: _parse_csv_secrets("SECRET_KEY_PREVIOUS"),
        repr=False,
    )
    HASH_SALT: str = Field(default_factory=_default_hash_salt, repr=False)
    HASH_SALT_VERSION: str = Field(
        default_factory=lambda: os.getenv("HASH_SALT_VERSION", "v1").strip() or "v1"
    )
    HASH_SALT_PREVIOUS: list[str] = Field(
        default_factory=lambda: _parse_csv_secrets("HASH_SALT_PREVIOUS"),
        repr=False,
    )
    
    # Storage Paths
    DATA_DIR: Path = BASE_DIR / os.getenv("DATA_DIR", "data")
    UPLOAD_DIR: Path = BASE_DIR / os.getenv("UPLOAD_DIR", "data/uploads")
    AUDIT_LOG_FILE: Path = BASE_DIR / os.getenv("AUDIT_LOG_FILE", "data/audit/audit_chain.json")
    SYNTHETIC_DIR: Path = BASE_DIR / os.getenv("SYNTHETIC_DIR", "data/synthetic_samples")
    
    # Multi-Modal Trust Weights (Sum must equal 1.0)
    WEIGHT_DOCUMENT_FORENSICS: float = Field(default_factory=lambda: _parse_float_env("WEIGHT_DOCUMENT_FORENSICS", 0.35))
    WEIGHT_BIOMETRIC_LIVENESS: float = Field(default_factory=lambda: _parse_float_env("WEIGHT_BIOMETRIC_LIVENESS", 0.30))
    WEIGHT_METADATA_INTEGRITY: float = Field(default_factory=lambda: _parse_float_env("WEIGHT_METADATA_INTEGRITY", 0.15))
    WEIGHT_CONTEXTUAL_BEHAVIOR: float = Field(default_factory=lambda: _parse_float_env("WEIGHT_CONTEXTUAL_BEHAVIOR", 0.20))
    
    # Academic & Ethical Risk Thresholds
    # In accordance with IEEE and EU AI Act guidelines for identity risk assessment:
    THRESHOLD_LOW_RISK_FAST_TRACK: float = Field(default_factory=lambda: _parse_float_env("THRESHOLD_LOW_RISK_FAST_TRACK", 85.0))
    THRESHOLD_MODERATE_RISK_REVIEW: float = Field(default_factory=lambda: _parse_float_env("THRESHOLD_MODERATE_RISK_REVIEW", 60.0))
    THRESHOLD_HIGH_RISK_FLAG: float = Field(default_factory=lambda: _parse_float_env("THRESHOLD_HIGH_RISK_FLAG", 40.0))
    
    # Human-in-the-loop (HITL) Policy
    MANDATORY_REVIEW_THRESHOLD: float = Field(default_factory=lambda: _parse_float_env("MANDATORY_REVIEW_THRESHOLD", 85.0))
    ALLOW_AUTOMATED_REJECTION: bool = os.getenv("ALLOW_AUTOMATED_REJECTION", "false").lower() == "true"
    ALLOW_AUTOMATED_ACCEPTANCE: bool = os.getenv("ALLOW_AUTOMATED_ACCEPTANCE", "false").lower() == "true"
    
    # Max certainty limit: An AI model in trust assessment must never claim 100.0% certainty
    MAX_PERMISSIBLE_TRUST_SCORE: float = 98.5
    MIN_PERMISSIBLE_TRUST_SCORE: float = 5.0

    # External Integrations Configuration
    DIGILOCKER_CLIENT_ID: Optional[str] = os.getenv("DIGILOCKER_CLIENT_ID", None)
    DIGILOCKER_CLIENT_SECRET: Optional[str] = Field(default=os.getenv("DIGILOCKER_CLIENT_SECRET", None), repr=False)
    DIGILOCKER_API_ENDPOINT: Optional[str] = os.getenv("DIGILOCKER_API_ENDPOINT", None)

    # Gemini AI & OCR Configuration (Backend-only; never expose keys to frontend)
    GEMINI_API_KEY: Optional[str] = Field(default=os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or None, repr=False)
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-4-hydrogen")
    GEMINI_FALLBACK_MODEL: str = os.getenv("GEMINI_FALLBACK_MODEL", "gemini-3.5-flash-lite")
    GOOGLE_CLOUD_VISION_API_KEY: Optional[str] = Field(default=os.getenv("GOOGLE_CLOUD_VISION_API_KEY", None), repr=False)

    # Media Upload & Processing Limits
    MAX_DOCUMENT_BYTES: int = Field(default_factory=lambda: _parse_int_env("MAX_DOCUMENT_BYTES", 50 * 1024 * 1024))
    MAX_VIDEO_BYTES: int = Field(default_factory=lambda: _parse_int_env("MAX_VIDEO_BYTES", 150 * 1024 * 1024))
    MAX_OCR_PDF_PAGES: int = Field(default_factory=lambda: _parse_int_env("MAX_OCR_PDF_PAGES", 50))

    # Firebase App Check Configuration (Custom Backend Protection; enforced by default in production)
    FIREBASE_PROJECT_ID: str = os.getenv("FIREBASE_PROJECT_ID", "trustx-ai")
    FIREBASE_PROJECT_NUMBER: str = os.getenv("FIREBASE_PROJECT_NUMBER", "929833330216")
    FIREBASE_APP_CHECK_ENFORCE: bool = Field(default_factory=_default_app_check_enforce)
    FIREBASE_APP_CHECK_JWKS_URL: str = os.getenv(
        "FIREBASE_APP_CHECK_JWKS_URL",
        "https://firebaseappcheck.googleapis.com/v1/jwks"
    )
    FIREBASE_SERVICE_ACCOUNT_JSON: Optional[str] = Field(
        default_factory=lambda: os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON", None),
        repr=False,
    )

    # Public Portal & Free SMTP Email Configuration (Zero paid email integrations)
    PUBLIC_APP_URL: str = os.getenv("PUBLIC_APP_URL", "https://trustx-ai.web.app")
    SMTP_HOST: Optional[str] = os.getenv("SMTP_HOST", None)
    SMTP_PORT: int = Field(default_factory=lambda: _parse_int_env("SMTP_PORT", 587))
    SMTP_USERNAME: Optional[str] = os.getenv("SMTP_USERNAME", None)
    SMTP_PASSWORD: Optional[str] = Field(default=os.getenv("SMTP_PASSWORD", None), repr=False)
    SMTP_FROM_EMAIL: str = os.getenv("SMTP_FROM_EMAIL", "noreply@trustx-ai.org")
    SMTP_FROM_NAME: str = os.getenv("SMTP_FROM_NAME", "TrustX AI Verification Authority")
    SMTP_USE_TLS: bool = os.getenv("SMTP_USE_TLS", "true").lower() == "true"
    SUPPORT_CONTACT_EMAIL: str = os.getenv("SUPPORT_CONTACT_EMAIL", "vijaysolankar.ce@gmail.com")

    def get_public_app_url(self) -> str:
        """Resolve public frontend URL from runtime environment or settings."""
        return (os.getenv("PUBLIC_APP_URL") or self.PUBLIC_APP_URL or "https://trustx-ai.web.app").strip().rstrip("/")

    def get_smtp_config(self) -> dict:
        """Resolve current SMTP configuration dynamically from environment or settings."""
        host = (os.getenv("SMTP_HOST") or self.SMTP_HOST or "").strip()
        port_raw = os.getenv("SMTP_PORT")
        port = int(port_raw) if (port_raw and port_raw.isdigit()) else int(self.SMTP_PORT or 587)
        username = (os.getenv("SMTP_USERNAME") or self.SMTP_USERNAME or "").strip() or None
        password = (os.getenv("SMTP_PASSWORD") or self.SMTP_PASSWORD or "").strip() or None
        from_email = (os.getenv("SMTP_FROM_EMAIL") or self.SMTP_FROM_EMAIL or "noreply@trustx-ai.org").strip()
        from_name = (os.getenv("SMTP_FROM_NAME") or self.SMTP_FROM_NAME or "TrustX AI Verification Authority").strip()
        use_tls_raw = os.getenv("SMTP_USE_TLS")
        use_tls = (use_tls_raw.lower() == "true") if use_tls_raw is not None else bool(self.SMTP_USE_TLS)
        support_email = (os.getenv("SUPPORT_CONTACT_EMAIL") or self.SUPPORT_CONTACT_EMAIL or "vijaysolankar.ce@gmail.com").strip()
        return {
            "host": host,
            "port": port,
            "username": username,
            "password": password,
            "from_email": from_email,
            "from_name": from_name,
            "use_tls": use_tls,
            "support_email": support_email,
        }

    def is_smtp_configured(self) -> bool:
        """Check whether an SMTP server is configured for outbound transactional emails."""
        return bool(self.get_smtp_config()["host"])

    def is_digilocker_configured(self) -> bool:
        """Check if production/sandbox DigiLocker API credentials are configured."""
        return bool(self.DIGILOCKER_CLIENT_ID and self.DIGILOCKER_CLIENT_SECRET)

    def is_gemini_configured(self) -> bool:
        """Check if a non-placeholder backend Gemini API key is configured."""
        return self.get_gemini_api_key() is not None

    def get_gemini_api_key(self) -> Optional[str]:
        """Resolve latest backend Gemini API key from environment or settings."""
        key = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or self.GEMINI_API_KEY or "").strip()
        if not key or any(marker in key.lower() for marker in _PLACEHOLDER_KEY_MARKERS):
            return None
        return key

    def get_gemini_key_source(self) -> str:
        """Return non-secret origin metadata for GEMINI_API_KEY."""
        if os.getenv("GEMINI_API_KEY") and _GEMINI_KEY_SOURCE != "missing":
            return _GEMINI_KEY_SOURCE
        if os.getenv("GEMINI_API_KEY"):
            return "env:GEMINI_API_KEY"
        if os.getenv("GOOGLE_API_KEY"):
            return "env:GOOGLE_API_KEY"
        if self.GEMINI_API_KEY:
            return "settings:GEMINI_API_KEY"
        return "missing"

    def model_post_init(self, __context: Any) -> None:
        self.validate_security_and_weights()

    @staticmethod
    def validate_weights_sum(
        document_forensics: float,
        biometric_liveness: float,
        metadata_integrity: float,
        contextual_behavior: float,
    ) -> None:
        weights = {
            "WEIGHT_DOCUMENT_FORENSICS": document_forensics,
            "WEIGHT_BIOMETRIC_LIVENESS": biometric_liveness,
            "WEIGHT_METADATA_INTEGRITY": metadata_integrity,
            "WEIGHT_CONTEXTUAL_BEHAVIOR": contextual_behavior,
        }
        for env_name, val in weights.items():
            if not math.isfinite(val) or val < 0.0 or val > 1.0:
                raise ValueError(f"{env_name} must be a finite number between 0.0 and 1.0.")
        total = sum(weights.values())
        if abs(total - 1.0) > 0.001:
            raise ValueError(
                "Fusion weights (WEIGHT_DOCUMENT_FORENSICS, WEIGHT_BIOMETRIC_LIVENESS, "
                "WEIGHT_METADATA_INTEGRITY, WEIGHT_CONTEXTUAL_BEHAVIOR) must sum to 1.0 (+/- 0.001)."
            )

    def validate_security_and_weights(self) -> None:
        if self.APP_ENV == "production":
            for var_name, val in (("SECRET_KEY", self.SECRET_KEY), ("HASH_SALT", self.HASH_SALT)):
                cleaned = (val or "").strip()
                if not cleaned:
                    raise ValueError(f"{var_name} must be configured in production.")
                if len(cleaned) < 32:
                    raise ValueError(f"{var_name} must be at least 32 characters in production.")
                lowered = cleaned.lower()
                if any(marker in lowered for marker in _INSECURE_DEFAULT_SECRETS):
                    raise ValueError(f"{var_name} cannot use or contain default/demo values in production.")
            if (self.STORAGE_BACKEND or "").strip().lower() != "firestore":
                raise ValueError(
                    "STORAGE_BACKEND must be 'firestore' in production to prevent ephemeral disk data loss."
                )

        self.validate_weights_sum(
            self.WEIGHT_DOCUMENT_FORENSICS,
            self.WEIGHT_BIOMETRIC_LIVENESS,
            self.WEIGHT_METADATA_INTEGRITY,
            self.WEIGHT_CONTEXTUAL_BEHAVIOR,
        )

    def validate_startup_config(self, raise_on_error: bool = False) -> dict:
        """Validate backend startup configuration without exposing secret values."""
        if raise_on_error:
            self.validate_security_and_weights()

        key = self.get_gemini_api_key()
        sdk_installed = False
        sdk_version = None
        try:
            sdk_installed = importlib.util.find_spec("google.genai") is not None
            if sdk_installed:
                try:
                    sdk_version = importlib.metadata.version("google-genai")
                except Exception:
                    sdk_version = "installed"
        except Exception:
            sdk_installed = False

        warnings = []
        if not key:
            warnings.append("GEMINI_API_KEY is not configured; Gemini service will operate in local fallback mode.")
        elif len(key) < 20:
            warnings.append("GEMINI_API_KEY appears unusually short; verify credential compatibility with Gemini API.")

        if not sdk_installed:
            warnings.append("google-genai SDK is not installed in Python environment.")

        try:
            self.validate_security_and_weights()
        except ValueError as exc:
            warnings.append(format_startup_error(exc))

        from app.core.firebase_credentials import (
            assert_no_repo_credentials_file,
            get_firebase_service_account_info,
            is_firestore_credentials_missing,
        )

        assert_no_repo_credentials_file()

        read_only_mode = False
        if (os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON") or "").strip():
            get_firebase_service_account_info()
        elif (self.STORAGE_BACKEND or "").strip().lower() == "firestore" and is_firestore_credentials_missing():
            read_only_mode = True
            warnings.append(
                "STORAGE_BACKEND=firestore has no FIREBASE_SERVICE_ACCOUNT_JSON configured; "
                "starting in read-only mode (writes disabled)."
            )

        return {
            "environment": self.APP_ENV,
            "gemini_configured": bool(key),
            "gemini_model": self.GEMINI_MODEL,
            "key_source": self.get_gemini_key_source() if key else "missing",
            "key_length": len(key) if key else 0,
            "sdk_installed": sdk_installed,
            "sdk_version": sdk_version,
            "read_only": read_only_mode,
            "valid": bool(key and sdk_installed and len(key) >= 20),
            "warnings": warnings,
        }

    def is_cloud_vision_configured(self) -> bool:
        """Check if Google Cloud Vision API key is configured."""
        return bool((os.getenv("GOOGLE_CLOUD_VISION_API_KEY") or self.GOOGLE_CLOUD_VISION_API_KEY or "").strip())

    def init_directories(self):
        """Ensure necessary runtime directories exist."""
        self.DATA_DIR.mkdir(parents=True, exist_ok=True)
        self.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        self.AUDIT_LOG_FILE.parent.mkdir(parents=True, exist_ok=True)
        self.SYNTHETIC_DIR.mkdir(parents=True, exist_ok=True)

settings = Settings()
settings.init_directories()
