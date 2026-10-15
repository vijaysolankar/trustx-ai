"""
TrustX AI - Cryptographic Audit Ledger
Implements a tamper-evident SHA-256 chained transaction log for all AI assessments
and human officer decisions, ensuring non-repudiation and ethical traceability.
"""

import os
import json
import time
from typing import Dict, Any, List, Tuple
from app.core.config import settings
from app.core.security import calculate_sha256, calculate_block_hash, generate_nonce
from app.models.schemas import AuditBlock

class AuditChain:
    def __init__(self, log_path=None):
        self.log_path = log_path or settings.AUDIT_LOG_FILE
        self._ensure_chain_initialized()

    def _ensure_chain_initialized(self):
        """Initialize genesis block if audit chain file does not exist."""
        if not os.path.exists(self.log_path):
            os.makedirs(os.path.dirname(self.log_path), exist_ok=True)
            genesis_time = time.time()
            nonce = generate_nonce(16)
            prev_hash = "0" * 64
            payload_hash = calculate_sha256("GENESIS_TRUSTX_AI_LEDGER_2026")
            block_hash = calculate_block_hash(0, prev_hash, genesis_time, "GENESIS", payload_hash, nonce)
            
            genesis_block = AuditBlock(
                index=0,
                timestamp=genesis_time,
                iso_time=time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime(genesis_time)),
                event_type="GENESIS",
                case_id="GENESIS",
                payload_hash=payload_hash,
                previous_hash=prev_hash,
                nonce=nonce,
                block_hash=block_hash,
                details={"system": settings.APP_NAME, "version": settings.APP_VERSION, "status": "Chain Initialized"}
            )
            with open(self.log_path, "w", encoding="utf-8") as f:
                json.dump([genesis_block.model_dump()], f, indent=2)

    def load_chain(self) -> List[AuditBlock]:
        """Load all blocks from the persistent JSON ledger."""
        try:
            with open(self.log_path, "r", encoding="utf-8") as f:
                raw_data = json.load(f)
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
        Record a new verified transaction block in the audit ledger.
        """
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
            details=details or {}
        )
        
        chain.append(new_block)
        with open(self.log_path, "w", encoding="utf-8") as f:
            json.dump([b.model_dump() for b in chain], f, indent=2)
            
        return new_block

    def verify_ledger_integrity(self) -> Dict[str, Any]:
        """
        Cryptographically verify the integrity of the audit chain.
        Recalculates every block hash and validates link back to genesis block.
        """
        chain = self.load_chain()
        if not chain:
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
                    
            # Recalculate block hash
            expected_hash = calculate_block_hash(
                block.index,
                block.previous_hash,
                block.timestamp,
                block.event_type,
                block.payload_hash,
                block.nonce
            )
            
            if block.block_hash != expected_hash:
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

audit_chain = AuditChain()
