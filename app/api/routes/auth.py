"""Authentication, token refresh, revocation, and password recovery routes."""

from typing import Any, Dict, Optional
from fastapi import APIRouter, Body, Depends, HTTPException, Request, status

from app.core.auth import get_current_user, get_optional_user, require_admin_role
from app.core.config import settings
from app.core.user_store import (
    login_rate_limiter,
    recovery_rate_limiter,
    register_rate_limiter,
    user_store,
)
from app.engines.audit_chain import audit_chain
from app.models.schemas import (
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    RefreshTokenRequest,
    ResetPasswordRequest,
    ResetPasswordResponse,
    TokenResponse,
    UserLoginRequest,
    UserRegisterRequest,
    UserResponse,
)

router = APIRouter(tags=["Authentication"])


@router.post("/auth/register", response_model=TokenResponse)
def register(req: UserRegisterRequest, request: Request):
    """Register a new user account with secure password hashing and anti-enumeration errors."""
    client_ip = request.client.host if request.client else "unknown"
    norm_email = req.email.strip().lower()
    limited, retry_after = register_rate_limiter.is_rate_limited(f"reg:{client_ip}:{norm_email}")
    if limited:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many registration attempts. Please wait {retry_after} seconds before trying again.",
            headers={"Retry-After": str(retry_after)},
        )

    if not req.terms_accepted:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You must accept the terms of service and forensic data governance policy.",
        )

    if len(req.password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters long.",
        )

    try:
        user = user_store.create_user(
            email=req.email,
            plain_password=req.password,
            full_name=req.full_name,
            role=req.role or "Applicant",
        )
    except ValueError as exc:
        msg = str(exc)
        if "already exists" in msg.lower():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unable to complete registration with the provided details.",
            )
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)

    token = user_store.create_access_token(
        user_id=user["id"],
        email=user["email"],
        role=user["role"],
        remember_me=False,
    )
    refresh_tok = user_store.create_refresh_token(
        user_id=user["id"],
        email=user["email"],
        role=user["role"],
        remember_me=False,
    )

    audit_chain.record_event(
        event_type="USER_REGISTERED",
        case_id=user["id"],
        payload={"email": user["email"], "role": user["role"]},
        details={"ip": client_ip},
    )

    from app.services.email_service import email_service

    email_service.send_event_email(
        event_type="account_registration",
        recipient_email=user["email"],
        applicant_name=user["full_name"],
        applicant_uid=user["id"],
        tid=user.get("tid"),
        verification_status="Registered",
        extra_details={"Portal Role": user["role"], "Account ID": user["badge_id"]},
    )

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        refresh_token=refresh_tok,
        expires_in=3600,
        user=UserResponse(**user),
    )


def _is_verified_officer_user(user: Optional[Dict[str, Any]]) -> bool:
    if not user or not user.get("is_active", True):
        return False
    role = str(user.get("role") or "")
    return user_store.is_officer_role(role) and not user_store.is_applicant_role(role)


@router.post("/auth/officer/login", response_model=TokenResponse)
def officer_login(req: UserLoginRequest, request: Request):
    """
    Server-enforced officer sign-in endpoint with brute-force rate limiting.
    Rejects non-officer/applicant accounts with 403 and logs a security audit event.
    """
    client_ip = request.client.host if request.client else "unknown"
    norm_email = req.email.strip().lower()
    rate_key = f"{client_ip}:{norm_email}"
    locked, retry_after = login_rate_limiter.is_locked(rate_key)
    if locked:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many failed login attempts. Please wait {retry_after} seconds.",
            headers={"Retry-After": str(retry_after)},
        )

    user = user_store.get_by_email(norm_email)
    valid_creds = bool(
        user
        and user.get("is_active", True)
        and user.get("password_hash")
        and user_store.verify_password(req.password, user.get("password_hash", ""))
    )
    if not valid_creds:
        now_locked, lock_retry = login_rate_limiter.record_failure(rate_key)
        if now_locked:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Too many failed login attempts. Account sign-in temporarily locked for {lock_retry} seconds.",
                headers={"Retry-After": str(lock_retry)},
            )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password. Please verify your credentials.",
        )

    if not _is_verified_officer_user(user):
        audit_chain.record_event(
            event_type="SECURITY_UNAUTHORIZED_OFFICER_LOGIN",
            case_id=str(user.get("id") or norm_email),
            payload={"email": norm_email, "role": user.get("role")},
            details={"ip": client_ip, "channel": "officer_login_password"},
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account does not have officer access",
        )

    login_rate_limiter.reset(rate_key)
    user_store.update_last_login(user["id"])
    token = user_store.create_access_token(
        user_id=user["id"],
        email=user["email"],
        role=user["role"],
        remember_me=bool(req.remember_me),
    )
    refresh_tok = user_store.create_refresh_token(
        user_id=user["id"],
        email=user["email"],
        role=user["role"],
        remember_me=bool(req.remember_me),
    )
    audit_chain.record_event(
        event_type="OFFICER_LOGGED_IN",
        case_id=user["id"],
        payload={"email": user["email"], "role": user["role"]},
        details={"ip": client_ip, "remember_me": req.remember_me},
    )
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        refresh_token=refresh_tok,
        expires_in=3600,
        user=UserResponse(**user),
    )


@router.post("/auth/officer/verify", response_model=UserResponse)
def verify_officer_session(
    request: Request,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """
    Verify an authenticated Firebase/Google or JWT Bearer token for officer portal access.
    Never creates or promotes an officer account; non-officers receive 403 and a security log.
    """
    client_ip = request.client.host if request.client else "unknown"
    uid = str(current_user.get("firebase_uid") or current_user.get("id") or "")
    email = str(current_user.get("email") or "").strip().lower()
    rate_key = f"officer_verify:{client_ip}:{email or uid}"
    limited, retry_after = login_rate_limiter.is_rate_limited(rate_key)
    if limited:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many verification attempts. Please wait {retry_after} seconds.",
            headers={"Retry-After": str(retry_after)},
        )

    stored = (
        user_store.get_by_firebase_uid(uid)
        or (user_store.get_by_email(email) if email else None)
    )
    resolved_user = stored or current_user
    if not _is_verified_officer_user(resolved_user):
        if current_user.get("auth_provider") == "firebase" and uid and not stored:
            user_store.upsert_firebase_user(
                firebase_uid=uid,
                email=email,
                full_name=current_user.get("full_name") or "TrustX User",
                requested_role=None,
                allow_create=True,
            )
        audit_chain.record_event(
            event_type="SECURITY_UNAUTHORIZED_OFFICER_LOGIN",
            case_id=uid or email or "UNKNOWN",
            payload={"email": email, "role": resolved_user.get("role")},
            details={"ip": client_ip, "channel": "officer_login_bearer"},
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account does not have officer access",
        )

    login_rate_limiter.reset(rate_key)
    return UserResponse(**resolved_user)


@router.post("/admin/users/{user_id}/role", response_model=UserResponse)
def admin_update_user_role(
    user_id: str,
    payload: Dict[str, Any] = Body(...),
    admin_user: Dict[str, Any] = Depends(require_admin_role),
):
    """Admin-only endpoint to assign an officer/admin role and optionally sync Firebase custom claims."""
    new_role = str(payload.get("role") or "").strip()
    if not new_role or not (
        user_store.is_applicant_role(new_role) or user_store.is_officer_role(new_role)
    ):
        raise HTTPException(status_code=400, detail="A valid Applicant, Officer, or Admin role is required.")
    updated = user_store.set_user_role(user_id, new_role)
    if not updated:
        raise HTTPException(status_code=404, detail="User not found.")

    fb_uid = updated.get("firebase_uid")
    if fb_uid:
        try:
            from firebase_admin import auth as fb_admin_auth  # type: ignore
            from app.core.firebase_credentials import initialize_firebase_admin

            initialize_firebase_admin()
            fb_admin_auth.set_custom_user_claims(str(fb_uid), {"role": updated["role"]})
        except Exception:
            pass

    audit_chain.record_event(
        event_type="ADMIN_USER_ROLE_UPDATED",
        case_id=updated["id"],
        payload={"target_user_id": updated["id"], "new_role": updated["role"]},
        details={"updated_by": admin_user.get("email", "admin")},
    )
    return UserResponse(**updated)


@router.post("/auth/login", response_model=TokenResponse)
def login(req: UserLoginRequest, request: Request):
    """Authenticate user with email and password, returning short-lived JWT + refresh token."""
    client_ip = request.client.host if request.client else "unknown"
    norm_email = req.email.strip().lower()
    rate_key = f"{client_ip}:{norm_email}"
    locked, retry_after = login_rate_limiter.is_locked(rate_key)
    if locked:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many failed login attempts. Please wait {retry_after} seconds.",
            headers={"Retry-After": str(retry_after)},
        )

    user = user_store.get_by_email(norm_email)
    valid_creds = bool(
        user
        and user.get("is_active", True)
        and user_store.verify_password(req.password, user.get("password_hash", ""))
    )
    if not valid_creds:
        now_locked, lock_retry = login_rate_limiter.record_failure(rate_key)
        if now_locked:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Too many failed login attempts. Account sign-in temporarily locked for {lock_retry} seconds.",
                headers={"Retry-After": str(lock_retry)},
            )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password. Please verify your credentials.",
        )

    login_rate_limiter.reset(rate_key)
    user_store.update_last_login(user["id"])
    token = user_store.create_access_token(
        user_id=user["id"],
        email=user["email"],
        role=user["role"],
        remember_me=bool(req.remember_me),
    )
    refresh_tok = user_store.create_refresh_token(
        user_id=user["id"],
        email=user["email"],
        role=user["role"],
        remember_me=bool(req.remember_me),
    )

    audit_chain.record_event(
        event_type="USER_LOGGED_IN",
        case_id=user["id"],
        payload={"email": user["email"], "role": user["role"]},
        details={"ip": client_ip, "remember_me": req.remember_me},
    )

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        refresh_token=refresh_tok,
        expires_in=3600,
        user=UserResponse(**user),
    )


@router.post("/auth/refresh", response_model=TokenResponse)
def refresh_access_token(req: RefreshTokenRequest):
    """Exchange a valid, non-revoked refresh token for a fresh 60-minute access token."""
    payload = user_store.decode_token(req.refresh_token, expected_type="refresh")
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token is invalid, expired, or revoked.",
        )
    user = user_store.get_by_id(payload.get("sub", ""))
    if not user or not user.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session is no longer active.",
        )
    user_store.revoke_token(req.refresh_token)
    new_access = user_store.create_access_token(
        user_id=user["id"], email=user["email"], role=user["role"], remember_me=False
    )
    new_refresh = user_store.create_refresh_token(
        user_id=user["id"], email=user["email"], role=user["role"], remember_me=True
    )
    return TokenResponse(
        access_token=new_access,
        token_type="bearer",
        refresh_token=new_refresh,
        expires_in=3600,
        user=UserResponse(**user),
    )


@router.get("/auth/me", response_model=UserResponse)
def get_me(current_user: Dict[str, Any] = Depends(get_current_user)):
    """Retrieve current authenticated user profile."""
    return UserResponse(**current_user)


@router.post("/auth/logout")
def logout(
    request: Request,
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_user),
):
    """Logout current user, revoke active JWT jti, and record security audit log."""
    auth_header = request.headers.get("Authorization", "")
    if auth_header.lower().startswith("bearer "):
        raw_tok = auth_header[7:].strip()
        user_store.revoke_token(raw_tok)
    if current_user:
        audit_chain.record_event(
            event_type="USER_LOGGED_OUT",
            case_id=current_user["id"],
            payload={"email": current_user["email"]},
            details={},
        )
    return {"message": "Successfully logged out."}


@router.post("/auth/forgot-password", response_model=ForgotPasswordResponse)
def forgot_password(req: ForgotPasswordRequest, request: Request):
    """
    Initiate password recovery with generic anti-enumeration response and rate limiting.
    """
    client_ip = request.client.host if request.client else "unknown"
    norm_email = req.email.strip().lower()
    limited, retry_after = recovery_rate_limiter.is_rate_limited(f"fp:{client_ip}:{norm_email}")
    if limited:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many password reset requests. Please wait {retry_after} seconds.",
            headers={"Retry-After": str(retry_after)},
        )

    token = user_store.create_password_reset_token(req.email)
    is_prod = settings.APP_ENV == "production"
    delivery_method = "simulation_sandbox"

    if token and settings.is_smtp_configured():
        from app.services.email_service import email_service

        user_rec = user_store.get_by_email(req.email)
        send_status, _, _ = email_service.send_password_reset_email(
            recipient_email=req.email,
            reset_token=token,
            applicant_name=(user_rec or {}).get("full_name") or "Account Holder",
        )
        if send_status == "sent":
            delivery_method = "smtp_email"
        elif is_prod:
            delivery_method = "smtp_delivery_failed"
    elif is_prod:
        delivery_method = "firebase_auth_or_support"

    audit_chain.record_event(
        event_type="PASSWORD_RESET_REQUESTED",
        case_id=req.email,
        payload={
            "email": req.email,
            "token_generated": bool(token),
            "delivery_method": delivery_method,
        },
        details={"ip": client_ip},
    )

    return ForgotPasswordResponse(
        message="If an account exists for this email, password reset instructions have been generated.",
        reset_token=None if is_prod else (token if token else None),
        delivery_method=delivery_method,
    )


@router.post("/auth/reset-password", response_model=ResetPasswordResponse)
def reset_password(req: ResetPasswordRequest, request: Request):
    """Reset account password using a validated, non-expired recovery token."""
    client_ip = request.client.host if request.client else "unknown"
    limited, retry_after = recovery_rate_limiter.is_rate_limited(f"rp:{client_ip}")
    if limited:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many password reset attempts. Please wait {retry_after} seconds.",
            headers={"Retry-After": str(retry_after)},
        )
    if req.new_password != req.confirm_password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Passwords do not match.")
    if len(req.new_password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters long.",
        )

    success, msg = user_store.verify_and_consume_reset_token(req.token, req.new_password)
    if not success:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)

    audit_chain.record_event(
        event_type="PASSWORD_RESET_COMPLETED",
        case_id="AUTH_RECOVERY",
        payload={"message": msg},
        details={"ip": client_ip},
    )

    return ResetPasswordResponse(message=msg, success=True)
