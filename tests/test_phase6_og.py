"""
Phase 6 Part B OpenGraph Share Preview Tests:
- Crawler requests to /share/verify/{token} and /verify/{token}
- Zero PII exposure in tags, HTML body, or preview images
- HTML attribute escaping against injection
- 404 + noindex on invalid/unknown tokens
- Cache-Control & X-Robots-Tag headers and rate limiting
- Image asset validation (1200x630, < 300 KB) via scripts/check_og.py
"""

from pathlib import Path
from PIL import Image
from fastapi.testclient import TestClient

from main import app
from app.core.verification_store import VerificationStore, verification_store
import app.api.portal_endpoints as portal_mod
from scripts.check_og import validate_html


client = TestClient(app)


def _setup_isolated_verification_records(tmp_path, monkeypatch):
    iso = VerificationStore(
        verifications_file=tmp_path / "verifications.json",
        tokens_file=tmp_path / "tokens.json",
        certificates_file=tmp_path / "certs.json",
    )
    monkeypatch.setattr(portal_mod, "verification_store", iso)

    # Seed verified, revoked, and under-review tokens with sensitive PII that MUST NEVER leak
    iso._write_json(
        iso.tokens_file,
        {
            "VTOK-VERIFIED-1001": {
                "token_id": "VTOK-VERIFIED-1001",
                "tid": "TID-2026-10010001",
                "status": "Verified",
                "certificate_id": "CERT-2026-1001",
                "credential_type": 'National ID "Gold" <v2> & Co',
                "verified_name": "Priya Nair SecretName",
                "revoked": False,
            },
            "VTOK-REVOKED-1002": {
                "token_id": "VTOK-REVOKED-1002",
                "tid": "TID-2026-10020002",
                "status": "Verified",
                "certificate_id": "CERT-2026-1002",
                "credential_type": "Passport",
                "verified_name": "Hidden Revoked Name",
                "revoked": True,
            },
            "VTOK-REVIEW-1003": {
                "token_id": "VTOK-REVIEW-1003",
                "tid": "TID-2026-10030003",
                "status": "Under Review",
                "credential_type": "Driver License",
                "verified_name": "Hidden Pending Name",
                "revoked": False,
            },
        },
    )
    iso._write_json(
        iso.certificates_file,
        {
            "CERT-2026-1001": {
                "certificate_id": "CERT-2026-1001",
                "token_id": "VTOK-VERIFIED-1001",
                "tid": "TID-2026-10010001",
                "verified_name": "Priya Nair SecretName",
                "credential_type": 'National ID "Gold" <v2> & Co',
                "verification_scope": "Digital Identity Verification",
                "revoked": False,
            },
            "CERT-2026-1002": {
                "certificate_id": "CERT-2026-1002",
                "token_id": "VTOK-REVOKED-1002",
                "tid": "TID-2026-10020002",
                "verified_name": "Hidden Revoked Name",
                "credential_type": "Passport",
                "verification_scope": "Digital Identity Verification",
                "revoked": True,
            },
        },
    )
    return iso


def test_share_verify_valid_crawler_preview_has_og_tags_escaping_and_zero_pii(tmp_path, monkeypatch):
    _setup_isolated_verification_records(tmp_path, monkeypatch)
    portal_mod._public_verify_limiter.reset("public_verify:testclient")

    res = client.get(
        "/share/verify/VTOK-VERIFIED-1001",
        headers={"User-Agent": "WhatsApp/2.23.20.0"},
    )
    assert res.status_code == 200
    assert res.headers.get("x-robots-tag") == "noindex, nofollow"
    assert res.headers.get("cache-control") == "public, max-age=300"

    html_body = res.text
    assert '<meta name="robots" content="noindex, nofollow"' in html_body
    assert 'property="og:title" content="TrustX Verified Credential — Verified"' in html_body
    assert 'property="og:image" content="https://trustx-ai.web.app/og/verified.png"' in html_body
    assert 'name="twitter:card" content="summary_large_image"' in html_body

    # Special characters in credential_type must be HTML-escaped
    assert "&quot;Gold&quot; &lt;v2&gt; &amp; Co" in html_body
    assert "<v2>" not in html_body

    # Strictly zero PII in preview HTML
    for pii_marker in ("Priya Nair SecretName", "verified_name", "document_number", "date_of_birth"):
        assert pii_marker not in html_body


def test_share_verify_revoked_and_under_review_previews(tmp_path, monkeypatch):
    _setup_isolated_verification_records(tmp_path, monkeypatch)
    portal_mod._public_verify_limiter.reset("public_verify:testclient")

    rev = client.get("/share/verify/VTOK-REVOKED-1002", headers={"User-Agent": "TelegramBot (like TwitterBot)"})
    assert rev.status_code == 200
    assert "Revoked" in rev.text
    assert "/og/revoked.png" in rev.text
    assert "Hidden Revoked Name" not in rev.text

    pending = client.get("/verify/VTOK-REVIEW-1003", headers={"User-Agent": "facebookexternalhit/1.1"})
    assert pending.status_code == 200
    assert "Under review" in pending.text
    assert "/og/under-review.png" in pending.text
    assert "Hidden Pending Name" not in pending.text


def test_share_verify_invalid_and_unknown_tokens_return_404_noindex(tmp_path, monkeypatch):
    _setup_isolated_verification_records(tmp_path, monkeypatch)
    portal_mod._public_verify_limiter.reset("public_verify:testclient")

    for bad in ("UNKNOWN-999", "bad$tok!", "<script>alert(1)<"):
        res = client.get(f"/share/verify/{bad}", headers={"User-Agent": "WhatsApp/2.23.20.0"})
        assert res.status_code == 404
        assert res.headers.get("x-robots-tag") == "noindex, nofollow"
        assert "no-store" in (res.headers.get("cache-control") or "")
        assert '<meta name="robots" content="noindex, nofollow"' in res.text
        assert "<script>alert(1)" not in res.text
        assert "/og/not-found.png" in res.text


def test_share_verify_rate_limited(tmp_path, monkeypatch):
    _setup_isolated_verification_records(tmp_path, monkeypatch)
    tiny_limiter = portal_mod.RateLimiter(max_attempts=2, window_seconds=60)
    monkeypatch.setattr(portal_mod, "_public_verify_limiter", tiny_limiter)

    assert client.get("/share/verify/VTOK-VERIFIED-1001").status_code == 200
    assert client.get("/share/verify/VTOK-VERIFIED-1001").status_code == 200
    limited = client.get("/share/verify/VTOK-VERIFIED-1001")
    assert limited.status_code == 429
    assert "Retry-After" in limited.headers


def test_static_og_images_and_index_html_validation():
    repo_root = Path(__file__).resolve().parent.parent
    public_dir = repo_root / "frontend" / "public"
    index_html = (repo_root / "frontend" / "index.html").read_text(encoding="utf-8")

    result = validate_html(index_html, public_dir=public_dir)
    assert result["image_dimensions"] == "1200x630"
    assert result["image_kb"] < 300

    for slug in ("verified.png", "revoked.png", "under-review.png", "not-found.png"):
        for folder in (public_dir / "og", repo_root / "app" / "static" / "og"):
            img_path = folder / slug
            assert img_path.is_file(), f"Missing {img_path}"
            assert img_path.stat().st_size < 300 * 1024
            with Image.open(img_path) as im:
                assert im.size == (1200, 630)
