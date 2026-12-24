"""
Firebase Admin & Firestore Credential Loader.
Reads service-account JSON strictly from the FIREBASE_SERVICE_ACCOUNT_JSON
environment variable (or GCP ADC outside the repository), never from a file
inside the repository.
"""

import json
import os
from pathlib import Path
from typing import Any, Dict, Optional

from app.core.config import settings

_REQUIRED_SA_FIELDS = ("type", "project_id", "client_email", "private_key")


def is_firestore_credentials_missing() -> bool:
    """
    Return True when no Firestore service-account credentials are configured via
    FIREBASE_SERVICE_ACCOUNT_JSON, GOOGLE_APPLICATION_CREDENTIALS, or Cloud Run ADC (K_SERVICE).
    """
    if (os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON") or "").strip():
        return False
    if (os.getenv("GOOGLE_APPLICATION_CREDENTIALS") or "").strip():
        return False
    if (os.getenv("K_SERVICE") or "").strip():
        return False
    return True


def assert_no_repo_credentials_file() -> None:
    """Reject GOOGLE_APPLICATION_CREDENTIALS if it points to any file inside the repo."""
    gac = os.getenv("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
    if not gac:
        return
    try:
        resolved = Path(gac).resolve()
        repo_root = settings.BASE_DIR.resolve()
        if resolved == repo_root or repo_root in resolved.parents:
            raise ValueError(
                "Service-account credentials must not be loaded from a file inside the repository; "
                "set FIREBASE_SERVICE_ACCOUNT_JSON instead."
            )
    except ValueError:
        raise
    except Exception:
        pass


def get_firebase_service_account_info() -> Optional[Dict[str, Any]]:
    """
    Parse and validate FIREBASE_SERVICE_ACCOUNT_JSON from the environment.
    Returns None when the env var is unset/empty; raises ValueError on invalid payloads.
    """
    assert_no_repo_credentials_file()

    raw = (os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON") or "").strip()
    if not raw:
        return None

    if not raw.startswith("{"):
        raise ValueError(
            "FIREBASE_SERVICE_ACCOUNT_JSON must contain raw JSON content, not a file path."
        )

    try:
        info = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise ValueError("FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON.") from exc

    if not isinstance(info, dict):
        raise ValueError("FIREBASE_SERVICE_ACCOUNT_JSON must decode to a JSON object.")

    missing = [k for k in _REQUIRED_SA_FIELDS if not str(info.get(k) or "").strip()]
    if missing:
        raise ValueError(
            f"FIREBASE_SERVICE_ACCOUNT_JSON is missing required fields: {', '.join(missing)}."
        )

    if info.get("type") != "service_account":
        raise ValueError("FIREBASE_SERVICE_ACCOUNT_JSON must have type='service_account'.")

    # Normalize escaped newlines in private_key when pasted into single-line env UIs
    pk = str(info["private_key"])
    if "\\n" in pk and "\n" not in pk:
        info["private_key"] = pk.replace("\\n", "\n")

    return info


def get_google_service_account_credentials(scopes: Optional[list[str]] = None):
    """Build google.oauth2.service_account.Credentials from FIREBASE_SERVICE_ACCOUNT_JSON if set."""
    info = get_firebase_service_account_info()
    if info is None:
        return None
    from google.oauth2 import service_account  # type: ignore

    return service_account.Credentials.from_service_account_info(
        info,
        scopes=scopes or ["https://www.googleapis.com/auth/datastore"],
    )


def initialize_firebase_admin():
    """
    Initialize firebase_admin using FIREBASE_SERVICE_ACCOUNT_JSON (never a repo file).
    Returns the active firebase_admin App instance.
    """
    import firebase_admin  # type: ignore
    from firebase_admin import credentials as fb_credentials  # type: ignore

    if firebase_admin._apps:
        return firebase_admin.get_app()

    info = get_firebase_service_account_info()
    if info is not None:
        cred = fb_credentials.Certificate(info)
        project_id = str(info.get("project_id") or settings.FIREBASE_PROJECT_ID).strip()
        return firebase_admin.initialize_app(cred, {"projectId": project_id})

    return firebase_admin.initialize_app(options={"projectId": settings.FIREBASE_PROJECT_ID})
