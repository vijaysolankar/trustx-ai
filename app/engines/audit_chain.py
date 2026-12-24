"""
TrustX AI - Cryptographic Audit Ledger
Implements a tamper-evident SHA-256 chained transaction log for all AI assessments
and human officer decisions, ensuring non-repudiation and ethical traceability.
"""

import os
import json
import threading
import time
from typing import Dict, Any, List, Tuple, Optional
from app.core.config import settings
from app.core.security import (
    calculate_sha256,
    calculate_block_hash,
    generate_nonce,
    get_all_hash_salts,
)
from app.core.storage import StorageRepository, atomic_read_json, atomic_write_json, get_storage_backend
from app.models.schemas import AuditBlock

class AuditChain:
    def __init__(self, log_path=None, repository: Optional[StorageRepository] = None, lazy_init: bool = False):
        self._custom_path = log_path is not None
        self._custom_repo = repository
        self.log_path = log_path or settings.AUDIT_LOG_FILE
        self._lock = threading.RLock()
        if not lazy_init:
            repo = self._repo()
            if repo is None or (repo.backend_name != "firestore" and not getattr(repo, "read_only", False)):
                self._ensure_chain_initialized()

    def _repo(self) -> Optional[StorageRepository]:
        if self._custom_repo is not None:
            return self._custom_repo
        if self._custom_path:
            return None
        repo = get_storage_backend()
        return repo if repo.backend_name == "firestore" else None

    def _build_genesis_block(self) -> AuditBlock:
        genesis_time = time.time()
        nonce = generate_nonce(16)
        prev_hash = "0" * 64
        payload_hash = calculate_sha256("GENESIS_TRUSTX_AI_LEDGER_2026")
        block_hash = calculate_block_hash(0, prev_hash, genesis_time, "GENESIS", payload_hash, nonce)
        return AuditBlock(
            index=0,
            timestamp=genesis_time,
            iso_time=time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime(genesis_time)),
            event_type="GENESIS",
            case_id="GENESIS",
            payload_hash=payload_hash,
            previous_hash=prev_hash,
            nonce=nonce,
            block_hash=block_hash,
            salt_version=getattr(settings, "HASH_SALT_VERSION", "v1"),
            details={"system": settings.APP_NAME, "version": settings.APP_VERSION, "status": "Chain Initialized"}
        )

    def _ensure_chain_initialized(self):
        """Initialize genesis block if audit chain does not exist."""
        with self._lock:
            repo = self._repo()
            if repo is not None:
                if getattr(repo, "read_only", False):
                    return
                existing = repo.load_audit_chain()
                if not existing:
                    repo.append_audit_block(self._build_genesis_block().model_dump())
                return
            if not os.path.exists(self.log_path):
                os.makedirs(os.path.dirname(self.log_path), exist_ok=True)
                atomic_write_json(self.log_path, [self._build_genesis_block().model_dump()])

    def load_chain(self) -> List[AuditBlock]:
        """Load all blocks from the persistent ledger (JSON or Firestore)."""
        with self._lock:
            repo = self._repo()
            if repo is not None:
                raw_data = repo.load_audit_chain()
                return [AuditBlock(**item) for item in raw_data]
            raw_data = atomic_read_json(self.log_path, [])
            try:
                return [AuditBlock(**item) for item in raw_data]
            except Exception:
                return []

    def get_latest_block(self) -> AuditBlock:
        chain = self.load_chain()
        if not chain:
            self._ensure_chain_initialized()
            chain = self.load_chain()
        return chain[-1]

    def record_event(self, event_type: str, case_id: str, payload: Dict[str, Any], details: Dict[str, Any] = None) -> AuditBlock:
        """
        Record a new verified transaction block in the audit ledger atomically.
        """
        with self._lock:
            chain = self.load_chain()
            if not chain:
                self._ensure_chain_initialized()
                chain = self.load_chain()
            latest = chain[-1]

            index = latest.index + 1
            prev_hash = latest.block_hash
            timestamp = time.time()
            iso_time = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime(timestamp))
            nonce = generate_nonce(16)

            # Hash transaction payload
            payload_str = json.dumps(payload, sort_keys=True)
            payload_hash = calculate_sha256(payload_str)

            # Calculate new block header hash
            block_hash = calculate_block_hash(index, prev_hash, timestamp, event_type, payload_hash, nonce)

            new_block = AuditBlock(
                index=index,
                timestamp=timestamp,
                iso_time=iso_time,
                event_type=event_type,
                case_id=case_id,
                payload_hash=payload_hash,
                previous_hash=prev_hash,
                nonce=nonce,
                block_hash=block_hash,
                salt_version=getattr(settings, "HASH_SALT_VERSION", "v1"),
                details=details or {}
            )

            repo = self._repo()
            if repo is not None:
                repo.append_audit_block(new_block.model_dump())
            else:
                chain.append(new_block)
                atomic_write_json(self.log_path, [b.model_dump() for b in chain])

            return new_block

    def verify_ledger_integrity(self) -> Dict[str, Any]:
        """
        Cryptographically verify the integrity of the audit chain.
        Recalculates every block hash and validates link back to genesis block.
        """
        chain = self.load_chain()
        if not chain:
            repo = self._repo()
            if repo is not None and getattr(repo, "read_only", False):
                return {
                    "is_valid": False,
                    "total_blocks": 0,
                    "broken_at_index": 0,
                    "message": "Ledger unavailable (storage is in read-only mode; FIREBASE_SERVICE_ACCOUNT_JSON is not set).",
                }
            return {"is_valid": False, "total_blocks": 0, "broken_at_index": 0, "message": "Ledger is empty"}
            
        for i, block in enumerate(chain):
            # Check previous hash link
            if i > 0:
                prev_block = chain[i - 1]
                if block.previous_hash != prev_block.block_hash:
                    return {
                        "is_valid": False,
                        "total_blocks": len(chain),
                        "broken_at_index": block.index,
                        "message": f"Hash link broken between block {prev_block.index} and block {block.index}"
                    }
                    
            # Recalculate block hash against active salt and any configured HASH_SALT_PREVIOUS
            matched = False
            for candidate_salt in get_all_hash_salts():
                expected_hash = calculate_block_hash(
                    block.index,
                    block.previous_hash,
                    block.timestamp,
                    block.event_type,
                    block.payload_hash,
                    block.nonce,
                    salt_override=candidate_salt,
                )
                if block.block_hash == expected_hash:
                    matched = True
                    break

            if not matched:
                return {
                    "is_valid": False,
                    "total_blocks": len(chain),
                    "broken_at_index": block.index,
                    "message": f"Block {block.index} header hash mismatch; content tampering detected!"
                }
                
        return {
            "is_valid": True,
            "total_blocks": len(chain),
            "broken_at_index": None,
            "message": "All cryptographic block signatures and chain links successfully validated with zero tampering."
        }

audit_chain = AuditChain(lazy_init=True)
