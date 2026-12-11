"""
TrustX AI - Live Gemini API, Startup Security, Firebase UID Ownership & Rate-Limit Tests
Exercises real Google Gemini API requests (no mocked Gemini responses for live checks)
alongside backend security, startup validation, and Firebase UID scoping tests.
"""

import io
import os
import time
from types import SimpleNamespace
from unittest.mock import patch

import cv2
import jwt
import numpy as np
import pymupdf
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFont

from main import app
from app.core.config import settings
from app.core.user_store import analysis_rate_limiter
from app.services.gemini_ai_service import GeminiAIService, _sanitize_error_message, gemini_ai_service

client = TestClient(app)


def _render_test_doc(lines, size=(900, 520)) -> bytes:
    img = Image.new("RGB", size, color=(248, 250, 254))
    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 24)
    except Exception:
        font = ImageFont.load_default()
    y = 40
    for line in lines:
        draw.text((40, y), line, fill=(15, 25, 45), font=font)
        y += 56
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=92)
    return buf.getvalue()


def _make_rsa_firebase_token(priv_key, uid: str, email: str = "firebase.user@trustx.ai"):
    now = int(time.time())
    payload = {
        "iss": f"https://securetoken.google.com/{settings.FIREBASE_PROJECT_ID}",
        "aud": settings.FIREBASE_PROJECT_ID,
        "sub": uid,
        "user_id": uid,
        "email": email,
        "name": "Firebase Test User",
        "iat": now,
        "exp": now + 3600,
    }
    return jwt.encode(payload, priv_key, algorithm="RS256", headers={"kid": "fb-kid-1"})


def test_startup_validation_and_secret_non_exposure():
    validation = settings.validate_startup_config()
    assert "gemini_configured" in validation
    assert "sdk_installed" in validation
    assert validation["sdk_installed"] is True
    assert validation["gemini_model"] == settings.GEMINI_MODEL

    key = settings.get_gemini_api_key()
    settings_repr = repr(settings)
    if key:
        assert key not in settings_repr
        assert key not in str(validation)

    # Verify error sanitizer strips key-like tokens
    leaked = f"Request failed for https://generativelanguage.googleapis.com?key={key or 'AIzaSyFakeSecret1234567890'}"
    sanitized = _sanitize_error_message(leaked)
    assert "[REDACTED]" in sanitized
    if key:
        assert key not in sanitized


def test_invalid_gemini_key_is_not_silently_substituted():
    """Verify an explicit invalid key reports an auth/config error instead of silently using another key."""
    from google import genai

    bad_client = genai.Client(api_key="AIzaSyInvalidKeyForTestingOnly0000000000")
    svc = GeminiAIService()
    svc._create_client = lambda **kwargs: bad_client
    svc.is_configured = lambda: True

    res = svc._run_interaction("Say OK")
    assert res["ok"] is False
    assert res["status"] in ("auth_error", "error")
    assert res["error"]


def test_firebase_uid_authentication_scoping_and_rate_limit():
    priv = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    pub = priv.public_key()
    fake_jwk = SimpleNamespace(get_signing_key_from_jwt=lambda _t: SimpleNamespace(key=pub))

    uid_a = "fb-uid-alpha-001"
    uid_b = "fb-uid-beta-002"
    tok_a = _make_rsa_firebase_token(priv, uid_a, "alpha@trustx.ai")
    tok_b = _make_rsa_firebase_token(priv, uid_b, "beta@trustx.ai")

    img_bytes = _render_test_doc(["TRUSTX VERIFICATION", "Full Name: Kavita Nair", "Date of Birth: 1994-08-12"])

    with patch("app.core.auth.get_firebase_jwk_client", return_value=fake_jwk):
        # 1. Forged bearer token must be rejected with 401
        bad_res = client.post(
            "/api/analysis/analyze",
            files={"file": ("doc.jpg", img_bytes, "image/jpeg")},
            headers={"Authorization": "Bearer forged.jwt.token"},
        )
        assert bad_res.status_code == 401

        # 2. Valid Firebase ID token saves report against authenticated Firebase UID
        res_a = client.post(
            "/api/analysis/analyze",
            files={"file": ("doc_alpha.jpg", img_bytes, "image/jpeg")},
            data={"analysis_mode": "image", "consent_given": "true"},
            headers={"Authorization": f"Bearer {tok_a}"},
        )
        assert res_a.status_code == 200, res_a.text
        data_a = res_a.json()
        assert data_a["owner_uid"] == uid_a
        report_id = data_a["report"]["report_id"]
        assert data_a["report"]["owner_uid"] == uid_a

        # 3. Same Firebase user sees it in history
        hist_a = client.get("/api/analysis/history", headers={"Authorization": f"Bearer {tok_a}"})
        assert hist_a.status_code == 200
        assert any(r["report_id"] == report_id for r in hist_a.json()["reports"])

        # 4. Different Firebase user cannot access or delete user A's report
        cross_get = client.get(f"/api/analysis/reports/{report_id}", headers={"Authorization": f"Bearer {tok_b}"})
        assert cross_get.status_code == 403

        cross_del = client.delete(f"/api/analysis/history/{report_id}", headers={"Authorization": f"Bearer {tok_b}"})
        assert cross_del.status_code == 403

        # 5. Cleanup by owner A succeeds
        del_a = client.delete(f"/api/analysis/history/{report_id}", headers={"Authorization": f"Bearer {tok_a}"})
        assert del_a.status_code == 200


def test_analysis_endpoint_rate_limiting():
    img_bytes = _render_test_doc(["RATE LIMIT PROBE", "Name: Test User"])
    prev_max = analysis_rate_limiter.max_attempts
    analysis_rate_limiter.max_attempts = 2
    analysis_rate_limiter.attempts.clear()
    try:
        r1 = client.post(
            "/api/analysis/analyze",
            files={"file": ("rl1.jpg", img_bytes, "image/jpeg")},
            data={"consent_given": "true"},
        )
        r2 = client.post(
            "/api/analysis/analyze",
            files={"file": ("rl2.jpg", img_bytes, "image/jpeg")},
            data={"consent_given": "true"},
        )
        r3 = client.post(
            "/api/analysis/analyze",
            files={"file": ("rl3.jpg", img_bytes, "image/jpeg")},
            data={"consent_given": "true"},
        )
        assert r1.status_code == 200
        assert r2.status_code == 200
        assert r3.status_code == 429
        assert "Retry-After" in r3.headers
        # Clean up created reports
        for resp in (r1, r2):
            rep_id = resp.json()["report"]["report_id"]
            client.delete(f"/api/analysis/history/{rep_id}")
    finally:
        analysis_rate_limiter.max_attempts = prev_max
        analysis_rate_limiter.attempts.clear()


@pytest.mark.live_gemini
def test_live_gemini_full_integration_suite(tmp_path):
    """
    Executes REAL Google Gemini API requests across:
    1. Authentication & model availability
    2. Live image analysis + AI-generated content assessment
    3. Live OCR text interpretation
    4. Live document summarization (PDF + OCR)
    5. Live video frame analysis & end-to-end MP4 workflow
    6. Live API error handling (invalid model error)
    """
    assert settings.is_gemini_configured(), "GEMINI_API_KEY must be configured for live integration tests."

    # 1. Authentication & Model Availability
    conn = gemini_ai_service.verify_live_connectivity()
    assert conn["authenticated"] is True, f"Gemini auth failed: {conn}"
    assert conn["available_models_count"] >= 1

    # 2. Live Image Analysis + AI-generated assessment + OCR interpretation
    img_bytes = _render_test_doc([
        "IDENTITY VERIFICATION RECORD",
        "Full Name: Arjun Mehta",
        "Date of Birth: 1992-11-04",
        "Document No: IND-884210",
        "Issuing Authority: Government of India",
    ])
    ocr_res = gemini_ai_service.extract_text_from_image(img_bytes, mime_type="image/jpeg")
    assert ocr_res["ok"] is True, f"Live Gemini OCR failed: {ocr_res}"
    assert "Arjun" in ocr_res["text"]

    img_res = gemini_ai_service.analyze_image(
        image_bytes=img_bytes,
        mime_type="image/jpeg",
        ocr_text=ocr_res["text"],
        filename="arjun_id.jpg",
    )
    assert img_res["gemini_available"] is True, f"Live Gemini image analysis failed: {img_res}"
    assert img_res["status"] == "completed"
    assert img_res["description"]
    assert img_res["authenticity_assessment"]["ai_generated_assessment"]

    # 3. Live PDF Document Analysis + Gemini Summarization via Unified API
    pdf_doc = pymupdf.open()
    page = pdf_doc.new_page(width=612, height=400)
    page.insert_text(
        (50, 70),
        "OFFICIAL UNIVERSITY DEGREE CERTIFICATE\n"
        "Student Name: Meera Kulkarni\n"
        "Course: B.Tech Computer Engineering\n"
        "Passing Year: 2025\n"
        "Registration No: UNIV-2025-4419\n"
        "University: Savitribai Phule Pune University\n",
        fontsize=14,
    )
    pdf_bytes = pdf_doc.tobytes()
    pdf_doc.close()

    doc_api_res = client.post(
        "/api/analysis/analyze",
        files={"file": ("degree_cert.pdf", pdf_bytes, "application/pdf")},
        data={"analysis_mode": "document", "consent_given": "true"},
    )
    assert doc_api_res.status_code == 200, doc_api_res.text
    doc_rep = doc_api_res.json()["report"]
    assert doc_rep["gemini_analysis"]["gemini_available"] is True
    assert doc_rep["gemini_analysis"]["status"] == "completed"
    assert "Meera" in doc_rep["ocr_result"]["extracted_text"]
    client.delete(f"/api/analysis/history/{doc_rep['report_id']}")

    # 4. Live Video Analysis via Unified API
    vid_path = tmp_path / "live_gemini_video.mp4"
    writer = cv2.VideoWriter(str(vid_path), cv2.VideoWriter_fourcc(*"mp4v"), 10.0, (480, 320))
    for idx in range(12):
        frame = np.full((320, 480, 3), 240, dtype=np.uint8)
        cv2.putText(frame, f"TRUSTX LIVE {idx}", (45, 160), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (20, 45, 90), 2)
        writer.write(frame)
    writer.release()

    vid_sub = client.post(
        "/api/analysis/analyze",
        files={"file": ("live_gemini_video.mp4", vid_path.read_bytes(), "video/mp4")},
        data={"analysis_mode": "video", "consent_given": "true"},
    )
    assert vid_sub.status_code == 200, vid_sub.text
    job_id = vid_sub.json()["job"]["job_id"]
    final_vid_report = None
    for _ in range(60):
        poll = client.get(f"/api/analysis/jobs/{job_id}")
        assert poll.status_code == 200
        jdata = poll.json()
        if jdata["job"]["status"] == "COMPLETED":
            final_vid_report = jdata["report"]
            break
        assert jdata["job"]["status"] != "FAILED", jdata["job"].get("error_message")
        time.sleep(0.5)

    assert final_vid_report is not None, "Video job timed out"
    assert final_vid_report["gemini_analysis"]["gemini_available"] is True
    assert final_vid_report["gemini_analysis"]["status"] == "completed"
    assert final_vid_report["gemini_analysis"]["video_summary"]
    client.delete(f"/api/analysis/history/{final_vid_report['report_id']}")

    # 5. Live API Error Handling (invalid model name triggers real API error safely handled)
    err_svc = GeminiAIService()
    old_model = settings.GEMINI_MODEL
    settings.GEMINI_MODEL = "nonexistent-gemini-model-xyz"
    try:
        err_res = err_svc._run_interaction("Hello")
        assert err_res["ok"] is False
        assert err_res["status"] in ("error", "auth_error")
        assert err_res["error"]
    finally:
        settings.GEMINI_MODEL = old_model
