"""Shared authorization and ownership helpers for modular API routers."""

from typing import Any, Dict, Optional
from fastapi import HTTPException, status


def firebase_scoped_uid(current_user: Optional[Dict[str, Any]]) -> Optional[str]:
    if current_user and current_user.get("auth_provider") == "firebase":
        return str(current_user.get("firebase_uid") or current_user.get("id") or "")
    return None


def enforce_record_owner(
    record_owner_uid: Optional[str],
    current_user: Optional[Dict[str, Any]],
) -> None:
    scoped_uid = firebase_scoped_uid(current_user)
    if scoped_uid and record_owner_uid and record_owner_uid != scoped_uid:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: record belongs to a different authenticated user.",
        )


# Backward-compatible aliases
_firebase_scoped_uid = firebase_scoped_uid
_enforce_record_owner = enforce_record_owner
