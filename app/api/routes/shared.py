"""Shared authorization and ownership helpers for modular API routers."""

from typing import Any, Dict, Optional
from fastapi import HTTPException, status

from app.core.user_store import user_store


def resolve_user_uid(current_user: Optional[Dict[str, Any]]) -> Optional[str]:
    """Return the canonical immutable user UID for the authenticated caller."""
    if not current_user:
        return None
    uid = str(current_user.get("firebase_uid") or current_user.get("id") or "").strip()
    return uid or None


def firebase_scoped_uid(current_user: Optional[Dict[str, Any]]) -> Optional[str]:
    """
    Return an owner_uid filter for list/search endpoints:
    - Officers and Admins see across records by role (returns None).
    - Applicants (and any non-officer role) see ONLY their own records (returns UID).
    """
    if not current_user:
        return None
    role = current_user.get("role")
    if user_store.is_officer_role(role) and not user_store.is_applicant_role(role):
        return None
    return resolve_user_uid(current_user)


def enforce_record_owner(
    record_owner_uid: Optional[str],
    current_user: Optional[Dict[str, Any]],
) -> None:
    """
    Enforce record ownership for single-item access:
    - Officers and Admins have role-based visibility.
    - Applicants can only access records whose owner_uid matches their UID.
    """
    scoped_uid = firebase_scoped_uid(current_user)
    if scoped_uid and record_owner_uid != scoped_uid:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: record belongs to a different authenticated user.",
        )


# Backward-compatible aliases
_firebase_scoped_uid = firebase_scoped_uid
_enforce_record_owner = enforce_record_owner
