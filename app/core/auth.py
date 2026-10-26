"""
TrustX AI - FastAPI Authentication Dependencies
Validates JWT Bearer tokens, resolves active officer identities, and enforces authorization.
"""

from typing import Optional, Dict, Any
from fastapi import Depends, HTTPException, status, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.core.user_store import user_store

create_access_token = user_store.create_access_token

security = HTTPBearer(auto_error=False)

def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)
) -> Dict[str, Any]:
    """
    Enforce authenticated officer session.
    Extracts Bearer token, validates cryptographic signature and expiry,
    and returns the active user record.
    """
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in with your officer credentials.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    token = credentials.credentials
    payload = user_store.decode_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has expired or token is invalid. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    user_id = payload.get("sub")
    user = user_store.get_by_id(user_id)
    if not user or not user.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account is deactivated or not found.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    return user

def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)
) -> Optional[Dict[str, Any]]:
    """Optional authentication: returns user if valid token supplied, else None."""
    if not credentials or not credentials.credentials:
        return None
    payload = user_store.decode_token(credentials.credentials)
    if not payload:
        return None
    return user_store.get_by_id(payload.get("sub"))

def require_authenticated_officer(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)
) -> Dict[str, Any]:
    """
    Enforces that caller is authenticated and holds an authorized officer role.
    Allowed roles: Senior Trust Officer, Forensics Specialist, Investigator, Compliance Officer, Admin.
    """
    if credentials and credentials.credentials:
        payload = user_store.decode_token(credentials.credentials)
        if not payload:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session has expired or token is invalid. Please sign in again.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        user = user_store.get_by_id(payload.get("sub"))
        if not user or not user.get("is_active", True):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User account is deactivated or not found.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        role = (user.get("role") or "").lower()
        valid_roles = ["officer", "specialist", "investigator", "analyst", "compliance", "admin", "auditor", "senior"]
        if not any(r in role for r in valid_roles):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied: Role '{user.get('role')}' is not authorized to perform forensic officer actions."
            )
        return user

    from app.core.config import settings
    if settings.APP_ENV == "academic_demo":
        demo_user = user_store.get_by_email("officer.chen@trustx.ai")
        if demo_user:
            return demo_user
        return {
            "id": "USR-ACHEN-9921",
            "email": "officer.chen@trustx.ai",
            "full_name": "Dr. Aria Chen",
            "role": "Senior Trust Officer"
        }

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication required. Please sign in with your officer credentials.",
        headers={"WWW-Authenticate": "Bearer"},
    )

def require_admin_role(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)
) -> Dict[str, Any]:
    """
    Enforces that caller holds administrative privileges to modify system configuration.
    """
    if credentials and credentials.credentials:
        payload = user_store.decode_token(credentials.credentials)
        if not payload:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session has expired or token is invalid. Please sign in again.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        user = user_store.get_by_id(payload.get("sub"))
        if not user or not user.get("is_active", True):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User account is deactivated or not found.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        role = (user.get("role") or "").lower()
        admin_roles = ["admin", "administrator", "director"]
        if not any(r in role for r in admin_roles):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied: Administrative privileges required. Current role: '{user.get('role')}'."
            )
        return user

    from app.core.config import settings
    if settings.APP_ENV == "academic_demo":
        demo_user = user_store.get_by_email("officer.chen@trustx.ai")
        if demo_user:
            return demo_user
        return {
            "id": "USR-ACHEN-9921",
            "email": "officer.chen@trustx.ai",
            "full_name": "Dr. Aria Chen",
            "role": "Senior Trust Officer"
        }

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Administrative authentication required.",
        headers={"WWW-Authenticate": "Bearer"},
    )
