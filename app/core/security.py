"""
TrustX AI - Cryptographic Security & Integrity Helpers
Provides SHA-256 block hashing, versioned salted identifier hashing with previous-salt
lookup compatibility, HMAC signatures, and secure random token generation.
"""

import hashlib
import hmac
import secrets
from typing import List, Optional, Tuple, Union
from app.core.config import settings


def calculate_sha256(data: Union[bytes, str]) -> str:
    """Calculate SHA-256 digest of bytes or string."""
    if isinstance(data, str):
        data = data.encode("utf-8")
    return hashlib.sha256(data).hexdigest()


def calculate_hmac_signature(message: str, secret_override: Optional[str] = None) -> str:
    """Generate HMAC-SHA256 signature for message tampering detection."""
    key = (secret_override if secret_override is not None else settings.SECRET_KEY).encode("utf-8")
    msg = message.encode("utf-8")
    return hmac.new(key, msg, hashlib.sha256).hexdigest()


def get_all_hash_salts() -> List[str]:
    """Return active HASH_SALT followed by any configured HASH_SALT_PREVIOUS salts."""
    salts: List[str] = []
    for cand in [settings.HASH_SALT, *getattr(settings, "HASH_SALT_PREVIOUS", [])]:
        cleaned = (cand or "").strip()
        if cleaned and cleaned not in salts:
            salts.append(cleaned)
    return salts


def get_all_secret_keys() -> List[str]:
    """Return active SECRET_KEY followed by any configured SECRET_KEY_PREVIOUS secrets."""
    keys: List[str] = []
    for cand in [settings.SECRET_KEY, *getattr(settings, "SECRET_KEY_PREVIOUS", [])]:
        cleaned = (cand or "").strip()
        if cleaned and cleaned not in keys:
            keys.append(cleaned)
    return keys


def salted_hash_with_version(value: str, salt_override: Optional[str] = None) -> Tuple[str, str]:
    """
    Compute a stable salted HMAC-SHA256 digest for an identifier (e.g., document number)
    paired with the active HASH_SALT_VERSION so future salt rotations remain traceable.
    """
    clean_val = (value or "").strip()
    active_salt = (salt_override if salt_override is not None else settings.HASH_SALT).encode("utf-8")
    digest = hmac.new(active_salt, clean_val.encode("utf-8"), hashlib.sha256).hexdigest()
    version = getattr(settings, "HASH_SALT_VERSION", "v1") or "v1"
    return digest, version


def salted_hash_candidates(value: str, include_legacy_unsalted: bool = True) -> List[str]:
    """
    Generate candidate digests for matching an identifier across current HASH_SALT,
    HASH_SALT_PREVIOUS entries, and optional legacy unsalted SHA-256 records.
    """
    clean_val = (value or "").strip()
    candidates: List[str] = []
    for salt in get_all_hash_salts():
        digest = hmac.new(salt.encode("utf-8"), clean_val.encode("utf-8"), hashlib.sha256).hexdigest()
        if digest not in candidates:
            candidates.append(digest)
    if include_legacy_unsalted:
        legacy = calculate_sha256(clean_val)
        if legacy not in candidates:
            candidates.append(legacy)
    return candidates


def generate_nonce(length: int = 16) -> str:
    """Generate cryptographically secure random hexadecimal nonce."""
    return secrets.token_hex(length)


def calculate_block_hash(
    index: int,
    prev_hash: str,
    timestamp: float,
    event_type: str,
    payload_hash: str,
    nonce: str,
    salt_override: Optional[str] = None,
) -> str:
    """Calculate the block header hash for the audit ledger."""
    salt = salt_override if salt_override is not None else settings.HASH_SALT
    header = f"{index}:{prev_hash}:{timestamp:.4f}:{event_type}:{payload_hash}:{nonce}:{salt}"
    return calculate_sha256(header)
