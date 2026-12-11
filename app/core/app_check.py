"""
TrustX AI - Firebase App Check Token Verification for Custom Backend
Cryptographically verifies X-Firebase-AppCheck JWTs against Google's official JWKS.
"""

from typing import Optional, Dict, Any
import jwt
from fastapi import HTTPException, Request, status
from app.core.config import settings

_jwk_client: Optional[jwt.PyJWKClient] = None


def get_jwk_client() -> jwt.PyJWKClient:
    """Return a cached PyJWKClient instance for Firebase App Check public keys."""
    global _jwk_client
    if _jwk_client is None:
        _jwk_client = jwt.PyJWKClient(
            settings.FIREBASE_APP_CHECK_JWKS_URL,
            cache_keys=True,
            lifespan=3600,
        )
    return _jwk_client


def verify_app_check_token(token: Optional[str]) -> Dict[str, Any]:
    """
    Cryptographically verify a Firebase App Check JWT token.
    Validates RS256 signature via Firebase App Check JWKS, issuer, audience, and expiry.
    Never returns verified=True on missing, malformed, or unverifiable tokens.
    """
    if not token or not isinstance(token, str) or not token.strip():
        return {
            "verified": False,
            "error": "Missing X-Firebase-AppCheck token header.",
        }

    clean_token = token.strip()
    if len(clean_token.split(".")) != 3:
        return {
            "verified": False,
            "error": "Malformed App Check token (expected 3-segment JWT).",
        }

    expected_issuer = f"https://firebaseappcheck.googleapis.com/{settings.FIREBASE_PROJECT_NUMBER}"
    expected_audience = f"projects/{settings.FIREBASE_PROJECT_NUMBER}"

    try:
        jwk_client = get_jwk_client()
        signing_key = jwk_client.get_signing_key_from_jwt(clean_token)
        payload = jwt.decode(
            clean_token,
            signing_key.key,
            algorithms=["RS256"],
            audience=expected_audience,
            issuer=expected_issuer,
            options={"require": ["exp", "iss", "aud", "sub"]},
        )
        return {
            "verified": True,
            "app_id": payload.get("sub"),
            "issuer": payload.get("iss"),
            "audience": payload.get("aud"),
            "expires_at": payload.get("exp"),
            "issued_at": payload.get("iat"),
        }
    except jwt.ExpiredSignatureError:
        return {"verified": False, "error": "App Check token has expired."}
    except jwt.InvalidAudienceError:
        return {
            "verified": False,
            "error": f"App Check token audience mismatch (expected {expected_audience}).",
        }
    except jwt.InvalidIssuerError:
        return {
            "verified": False,
            "error": f"App Check token issuer mismatch (expected {expected_issuer}).",
        }
    except Exception as exc:
        return {
            "verified": False,
            "error": f"App Check token verification failed: {str(exc)}",
        }


def require_app_check_if_enforced(request: Request) -> Optional[Dict[str, Any]]:
    """
    FastAPI dependency that verifies X-Firebase-AppCheck when enforcement is enabled.
    When enforcement is disabled, still verifies and attaches status if a token is provided.
    """
    token = request.headers.get("X-Firebase-AppCheck")
    if not token:
        if settings.FIREBASE_APP_CHECK_ENFORCE:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Firebase App Check token required (X-Firebase-AppCheck header missing).",
            )
        return None

    result = verify_app_check_token(token)
    if not result.get("verified") and settings.FIREBASE_APP_CHECK_ENFORCE:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=result.get("error", "Invalid Firebase App Check token."),
        )
    return result
