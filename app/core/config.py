"""
TrustX AI - Application Configuration
Academic B.Tech Final Year Project Prototype
"""

import os
from pathlib import Path
from typing import Optional
from pydantic import BaseModel, Field

# Base Directory Resolution
BASE_DIR = Path(__file__).resolve().parent.parent.parent

class Settings(BaseModel):
    BASE_DIR: Path = BASE_DIR

    # Application Info
    APP_NAME: str = os.getenv("APP_NAME", "TrustX AI")
    APP_VERSION: str = os.getenv("APP_VERSION", "1.0.0")
    APP_ENV: str = os.getenv("APP_ENV", "academic_demo")
    DEBUG: bool = os.getenv("DEBUG", "true").lower() == "true"
    
    # Server Binding
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", "8000"))
    
    # Security & Hashing
    # Note: In production GCP deployments, this is injected from Google Cloud Secret Manager
    SECRET_KEY: str = os.getenv("SECRET_KEY", "academic-trustx-prototype-secret-key-2026")
    HASH_SALT: str = os.getenv("HASH_SALT", "academic-salt-trustx-demo")
    
    # Storage Paths
    DATA_DIR: Path = BASE_DIR / os.getenv("DATA_DIR", "data")
    UPLOAD_DIR: Path = BASE_DIR / os.getenv("UPLOAD_DIR", "data/uploads")
    AUDIT_LOG_FILE: Path = BASE_DIR / os.getenv("AUDIT_LOG_FILE", "data/audit/audit_chain.json")
    SYNTHETIC_DIR: Path = BASE_DIR / os.getenv("SYNTHETIC_DIR", "data/synthetic_samples")
    
    # Multi-Modal Trust Weights (Sum must equal 1.0)
    WEIGHT_DOCUMENT_FORENSICS: float = float(os.getenv("WEIGHT_DOCUMENT_FORENSICS", "0.35"))
    WEIGHT_BIOMETRIC_LIVENESS: float = float(os.getenv("WEIGHT_BIOMETRIC_LIVENESS", "0.30"))
    WEIGHT_METADATA_INTEGRITY: float = float(os.getenv("WEIGHT_METADATA_INTEGRITY", "0.15"))
    WEIGHT_CONTEXTUAL_BEHAVIOR: float = float(os.getenv("WEIGHT_CONTEXTUAL_BEHAVIOR", "0.20"))
    
    # Academic & Ethical Risk Thresholds
    # In accordance with IEEE and EU AI Act guidelines for identity risk assessment:
    THRESHOLD_LOW_RISK_FAST_TRACK: float = float(os.getenv("THRESHOLD_LOW_RISK_FAST_TRACK", "85.0"))
    THRESHOLD_MODERATE_RISK_REVIEW: float = float(os.getenv("THRESHOLD_MODERATE_RISK_REVIEW", "60.0"))
    THRESHOLD_HIGH_RISK_FLAG: float = float(os.getenv("THRESHOLD_HIGH_RISK_FLAG", "40.0"))
    
    # Human-in-the-loop (HITL) Policy
    MANDATORY_REVIEW_THRESHOLD: float = float(os.getenv("MANDATORY_REVIEW_THRESHOLD", "85.0"))
    ALLOW_AUTOMATED_REJECTION: bool = os.getenv("ALLOW_AUTOMATED_REJECTION", "false").lower() == "true"
    ALLOW_AUTOMATED_ACCEPTANCE: bool = os.getenv("ALLOW_AUTOMATED_ACCEPTANCE", "false").lower() == "true"
    
    # Max certainty limit: An AI model in trust assessment must never claim 100.0% certainty
    MAX_PERMISSIBLE_TRUST_SCORE: float = 98.5
    MIN_PERMISSIBLE_TRUST_SCORE: float = 5.0

    # External Integrations Configuration
    DIGILOCKER_CLIENT_ID: Optional[str] = os.getenv("DIGILOCKER_CLIENT_ID", None)
    DIGILOCKER_CLIENT_SECRET: Optional[str] = os.getenv("DIGILOCKER_CLIENT_SECRET", None)
    DIGILOCKER_API_ENDPOINT: Optional[str] = os.getenv("DIGILOCKER_API_ENDPOINT", None)

    def is_digilocker_configured(self) -> bool:
        """Check if production/sandbox DigiLocker API credentials are configured."""
        return bool(self.DIGILOCKER_CLIENT_ID and self.DIGILOCKER_CLIENT_SECRET)

    def init_directories(self):
        """Ensure necessary runtime directories exist."""
        self.DATA_DIR.mkdir(parents=True, exist_ok=True)
        self.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        self.AUDIT_LOG_FILE.parent.mkdir(parents=True, exist_ok=True)
        self.SYNTHETIC_DIR.mkdir(parents=True, exist_ok=True)

settings = Settings()
settings.init_directories()
