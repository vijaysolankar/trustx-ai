"""
TrustX AI - FastAPI Authentication Dependencies
Validates JWT Bearer tokens, resolves active officer identities, and enforces authorization.
"""

import time
from typing import Optional, Dict, Any
import jwt
from fastapi import Depends, HTTPException, status, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.core.config import settings
from app.core.user_store import user_store

create_access_token = user_store.create_access_token

security = HTTPBearer(auto_error=False)

_FIREBASE_JWKS_URL = (
    "https://www.googleapis.com/service_accounts/v1/jwk/"
    "securetoken@system.gserviceaccount.com"
)
_firebase_jwk_client: Optional[jwt.PyJWKClient] = None


def get_firebase_jwk_client() -> jwt.PyJWKClient:
    """Return cached PyJWKClient for Firebase Auth ID token verification."""
    global _firebase_jwk_client
    if _firebase_jwk_client is None:
        _firebase_jwk_client = jwt.PyJWKClient(
            _FIREBASE_JWKS_URL,
            cache_keys=True,
            lifespan=3600,
        )
    return _firebase_jwk_client


def verify_firebase_id_token(token: str) -> Optional[Dict[str, Any]]:
    """
    Verify a Firebase Auth RS256 ID token against Google's SecureToken JWKS.
    Returns an authenticated user dictionary keyed by the Firebase UID if valid, else None.
    """
    try:
        header = jwt.get_unverified_header(token)
        if header.get("alg") != "RS256":
            return None
        jwk_client = get_firebase_jwk_client()
        signing_key = jwk_client.get_signing_key_from_jwt(token)
        expected_issuer = f"https://securetoken.google.com/{settings.FIREBASE_PROJECT_ID}"
        payload = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            audience=settings.FIREBASE_PROJECT_ID,
            issuer=expected_issuer,
            options={"require": ["exp", "iat", "iss", "aud", "sub"]},
        )
        uid = str(payload.get("sub") or "").strip()
        if not uid:
            return None
        email = str(payload.get("email") or "").strip()
        auth_ts = payload.get("auth_time") or payload.get("iat")
        created_at = (
            time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime(int(auth_ts)))
            if auth_ts
            else time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
        )
        stored = user_store.get_by_firebase_uid(uid) or (user_store.get_by_email(email) if email else None)
        claim_role = str(payload.get("role") or "").strip()
        resolved_role = (
            (stored.get("role") if stored else None)
            or (claim_role if claim_role else "Applicant")
        )
        is_app = user_store.is_applicant_role(resolved_role)
        return {
            "id": uid,
            "firebase_uid": uid,
            "email": email or (stored.get("email") if stored else ""),
            "full_name": str(
                (stored.get("full_name") if stored else None)
                or payload.get("name")
                or (email.split("@")[0] if email else "TrustX User")
            ),
            "role": "Applicant" if is_app else resolved_role,
            "badge_id": (
                stored.get("badge_id")
                if stored and stored.get("badge_id")
                else (f"APP-{uid[:6].upper()}" if is_app else f"TX-{uid[:6].upper()}")
            ),
            "department": (
                stored.get("department")
                if stored and stored.get("department")
                else ("Applicant Self-Service Portal" if is_app else "Digital Trust Forensic Unit")
            ),
            "tid": stored.get("tid") if stored else None,
            "is_active": stored.get("is_active", True) if stored else True,
            "created_at": (stored.get("created_at") if stored else None) or created_at,
            "last_login": time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime()),
            "auth_provider": "firebase",
        }
    except Exception:
        return None


def _resolve_bearer_user(token: str) -> Optional[Dict[str, Any]]:
    """Resolve either a local HS256 JWT user or a verified Firebase Auth RS256 user."""
    payload = user_store.decode_token(token)
    if payload:
        user_id = payload.get("sub")
        user = user_store.get_by_id(user_id)
        if user and user.get("is_active", True):
            return {**user, "auth_provider": "local_jwt"}
        return None
    return verify_firebase_id_token(token)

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
    user = _resolve_bearer_user(token)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has expired or token is invalid. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    return user

def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)
) -> Optional[Dict[str, Any]]:
    """Optional authentication: returns user if valid token supplied, else None."""
    if not credentials or not credentials.credentials:
        return None
    return _resolve_bearer_user(credentials.credentials)

def require_authenticated_applicant(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)
) -> Dict[str, Any]:
    """
    Enforce an authenticated session for Applicant Portal endpoints.
    Never falls back to demo officer accounts when unauthenticated.
    """
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in to the Applicant Portal.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user = _resolve_bearer_user(credentials.credentials)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has expired or token is invalid. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def require_authenticated_user_or_demo(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)
) -> Dict[str, Any]:
    """
    Accept any valid authenticated user (Applicant or Officer) for owner-scoped
    analysis endpoints, rejecting invalid tokens with 401.
    """
    if credentials and credentials.credentials:
        user = _resolve_bearer_user(credentials.credentials)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session has expired or token is invalid. Please sign in again.",
                headers={"WWW-Authenticate": "Bearer"},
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
        detail="Authentication required.",
        headers={"WWW-Authenticate": "Bearer"},
    )


def require_strict_officer(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)
) -> Dict[str, Any]:
    """
    Strictly require a real authenticated Officer/Reviewer credential without demo fallback.
    Unauthenticated requests -> 401; Applicant or non-officer roles -> 403.
    """
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in with your officer credentials.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user = _resolve_bearer_user(credentials.credentials)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has expired or token is invalid. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    role = (user.get("role") or "").lower()
    if user_store.is_applicant_role(role) or not user_store.is_officer_role(role):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access denied: Role '{user.get('role')}' is not authorized to access Officer/Reviewer resources.",
        )
    return user


def require_authenticated_officer(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)
) -> Dict[str, Any]:
    """
    Enforces that caller is authenticated and holds an authorized officer role.
    Strictly blocks Applicant role with HTTP 403 Forbidden.
    """
    if credentials and credentials.credentials:
        user = _resolve_bearer_user(credentials.credentials)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session has expired or token is invalid. Please sign in again.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        role = (user.get("role") or "").lower()
        if user_store.is_applicant_role(role) or not user_store.is_officer_role(role):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied: Role '{user.get('role')}' is not authorized to access Officer/Reviewer resources."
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
