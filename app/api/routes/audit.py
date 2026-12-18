"""Cryptographic audit ledger retrieval and verification routes."""

from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.core.auth import require_authenticated_officer
from app.core.user_store import audit_verify_rate_limiter
from app.engines.audit_chain import audit_chain
from app.models.schemas import AuditBlock

router = APIRouter(tags=["Audit Ledger"])


@router.get("/audit/chain", response_model=List[AuditBlock])
def get_audit_chain(
    current_user: Dict[str, Any] = Depends(require_authenticated_officer),
):
    """Retrieve the tamper-evident audit ledger."""
    return audit_chain.load_chain()


@router.get("/audit/verify")
@router.post("/audit/verify")
def verify_audit_ledger(request: Request):
    """
    Read-only cryptographic verification of all block header hashes and linkage
    in the audit ledger. Publicly accessible and rate-limited.
    """
    client_ip = request.client.host if request.client else "unknown"
    limited, retry_after = audit_verify_rate_limiter.is_rate_limited(f"audit_verify:{client_ip}")
    if limited:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Audit verification rate limit exceeded. Please wait {retry_after} seconds.",
            headers={"Retry-After": str(retry_after)},
        )
    return audit_chain.verify_ledger_integrity()
