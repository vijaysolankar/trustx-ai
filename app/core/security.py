"""
TrustX AI - Cryptographic Security & Integrity Helpers
Provides SHA-256 block hashing, integrity checksums, and secure random token generation.
"""

import hashlib
import hmac
import time
import secrets
from typing import Union
from app.core.config import settings

def calculate_sha256(data: Union[bytes, str]) -> str:
    """Calculate SHA-256 digest of bytes or string."""
    if isinstance(data, str):
        data = data.encode("utf-8")
    return hashlib.sha256(data).hexdigest()

def calculate_hmac_signature(message: str) -> str:
    """Generate HMAC-SHA256 signature for message tampering detection."""
    key = settings.SECRET_KEY.encode("utf-8")
    msg = message.encode("utf-8")
    return hmac.new(key, msg, hashlib.sha256).hexdigest()

def generate_nonce(length: int = 16) -> str:
    """Generate cryptographically secure random hexadecimal nonce."""
    return secrets.token_hex(length)

def calculate_block_hash(index: int, prev_hash: str, timestamp: float, event_type: str, payload_hash: str, nonce: str) -> str:
    """Calculate the block header hash for the audit ledger."""
    header = f"{index}:{prev_hash}:{timestamp:.4f}:{event_type}:{payload_hash}:{nonce}:{settings.HASH_SALT}"
    return calculate_sha256(header)
