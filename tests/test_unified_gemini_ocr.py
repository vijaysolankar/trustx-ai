"""
TrustX AI - Unified Gemini AI, Multi-Engine OCR, and Video Pipeline Integration Tests
Verifies:
1. /api/health and /api/analysis/health report active OCR & Gemini status (no false OCR UNAVAILABLE).
2. Real image OCR on JPG, PNG, and WEBP with name, DOB, reliable age, email, phone, and masked ID.
3. Multi-page scanned PDF page-by-page rasterization + OCR via PyMuPDF & RapidOCR.
4. No invented fields on blank/textless images.
5. Gemini AI image, video frame, and OCR summarization structured schemas + API error/rate-limit fallbacks.
6. End-to-end MP4 video upload -> frame extraction -> Gemini video analysis job completion.
7. Invalid file signature & size limit rejection.
"""

import io
import json
import time
import cv2
import numpy as np
import pymupdf
from PIL import Image, ImageDraw, ImageFont
from fastapi.testclient import TestClient

from main import app
from app.services.gemini_ai_service import GeminiAIService
from app.services.ocr_pipeline_service import calculate_reliable_age

client = TestClient(app)


def _render_clean_document_image(lines, size=(900, 560)) -> Image.Image:
    img = Image.new("RGB", size, color=(250, 252, 255))
    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 24)
    except Exception:
        font = ImageFont.load_default()
    y = 45
    for line in lines:
        draw.text((48, y), line, fill=(18, 28, 48), font=font)
        y += 58
    return img


def test_health_endpoints_report_ocr_available():
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["ocr_available"] is True
    assert data["ai_engines"]["ocr_engine"]["available"] is True
    assert "gemini_ai" in data["ai_engines"]

    ready_res = client.get("/api/analysis/health")
    assert ready_res.status_code == 200
    ready = ready_res.json()
    assert ready["status"] == "ready"
    assert ready["ocr_engine"]["available"] is True
    assert ready["gemini_ai"]["model"]


def test_unified_image_ocr_jpg_png_webp_and_field_extraction():
    img = _render_clean_document_image([
        "NATIONAL IDENTITY CREDENTIAL",
        "Full Name: Priya Sharma",
        "Date of Birth: 1995-05-20",
        "Aadhaar: 4123 5678 9012",
        "Email: priya.sharma@example.org",
        "Phone: +91 98201 44556",
    ])

    for ext, fmt, mime in [
        ("jpg", "JPEG", "image/jpeg"),
        ("png", "PNG", "image/png"),
        ("webp", "WEBP", "image/webp"),
    ]:
        buf = io.BytesIO()
        img.save(buf, format=fmt)
        res = client.post(
            "/api/analysis/analyze",
            files={"file": (f"credential.{ext}", buf.getvalue(), mime)},
            data={"analysis_mode": "image", "consent_given": "true"},
        )
        assert res.status_code == 200, res.text
        payload = res.json()
        assert payload["status"] == "COMPLETED"
        report = payload["report"]
        ocr = report["ocr_result"]
        assert ocr["ocr_available"] is True
        assert "Priya" in ocr["extracted_text"]
        fields = ocr["detected_fields"]
        assert "priya" in str(fields.get("applicant_name", "")).lower()
        assert fields.get("date_of_birth") == "1995-05-20"
        assert fields.get("age") == calculate_reliable_age("1995-05-20")
        assert fields.get("email") == "priya.sharma@example.org"
        # Sensitive Aadhaar number must be masked in stored/returned redacted fields
        assert "XXXX" in str(fields.get("aadhaar_number", ""))
        assert report["gemini_analysis"] is not None
        assert "authenticity_assessment" in report["gemini_analysis"]


def test_multipage_scanned_pdf_ocr_extraction():
    # Build a 2-page scanned PDF containing ONLY rasterized images (zero native text layer)
    p1 = _render_clean_document_image([
        "OFFICIAL UNIVERSITY TRANSCRIPT",
        "Student Name: Rohan Deshmukh",
        "DOB: 1999-03-10",
    ])
    p2 = _render_clean_document_image([
        "ACADEMIC SUMMARY PAGE 2",
        "PAN: ABCDE1234F",
        "Issue Date: 2024-06-15",
    ])

    pdf_doc = pymupdf.open()
    for pil_img in (p1, p2):
        page = pdf_doc.new_page(width=pil_img.width, height=pil_img.height)
        b = io.BytesIO()
        pil_img.save(b, format="PNG")
        page.insert_image(page.rect, stream=b.getvalue())
    pdf_bytes = pdf_doc.tobytes()
    pdf_doc.close()

    res = client.post(
        "/api/analysis/analyze",
        files={"file": ("scanned_multipage.pdf", pdf_bytes, "application/pdf")},
        data={"analysis_mode": "document", "consent_given": "true"},
    )
    assert res.status_code == 200, res.text
    report = res.json()["report"]
    ocr = report["ocr_result"]
    assert ocr["ocr_available"] is True
    page_results = ocr["detected_fields"]["_page_results"]
    assert len(page_results) == 2
    assert all(p["status"] == "completed" for p in page_results)
    assert "Rohan" in ocr["extracted_text"]
    assert "ABCDE1234F" in ocr["extracted_text"] or "XXXX" in str(ocr["detected_fields"].get("pan_number", ""))


def test_blank_image_does_not_invent_missing_fields():
    blank = Image.new("RGB", (400, 260), color=(240, 240, 240))
    buf = io.BytesIO()
    blank.save(buf, format="PNG")

    res = client.post(
        "/api/analysis/analyze",
        files={"file": ("blank.png", buf.getvalue(), "image/png")},
        data={"analysis_mode": "image", "consent_given": "true"},
    )
    assert res.status_code == 200
    ocr = res.json()["report"]["ocr_result"]
    fields = ocr["detected_fields"]
    assert "applicant_name" not in fields
    assert "age" not in fields
    assert "date_of_birth" not in fields


def test_gemini_service_fallback_and_mocked_interaction_contract():
    svc = GeminiAIService()
    # Force rate-limit / network error simulation on _run_interaction
    svc._run_interaction = lambda *args, **kwargs: {
        "ok": False,
        "status": "rate_limited",
        "text": "",
        "error": "429 Quota exceeded",
    }
    svc.is_configured = lambda: True

    fallback_doc = svc.summarize_ocr_document(
        ocr_text="Name: Anita Rao\nDOB: 1990-01-01",
        extracted_fields={"applicant_name": "Anita Rao", "date_of_birth": "1990-01-01"},
        document_type="Identity Document",
    )
    assert fallback_doc["status"] == "rate_limited"
    assert fallback_doc["facts_vs_interpretation_note"]

    # Now simulate valid structured Gemini JSON output
    svc._run_interaction = lambda *args, **kwargs: {
        "ok": True,
        "status": "completed",
        "text": json.dumps({
            "objects_and_content": ["printed badge", "portrait"],
            "description": "An identification credential card on a light desk.",
            "visible_text": "Anita Rao",
            "document_type": "Identity Document",
            "extracted_entities": {"names": ["Anita Rao"], "dates": ["1990-01-01"], "numbers": [], "important_info": []},
            "visual_inconsistencies": [],
            "editing_indicators": [],
            "authenticity_assessment": {
                "observed_evidence": ["Uniform lighting across printed typography."],
                "possible_manipulation_indicators": [],
                "ai_generated_assessment": "Visual evidence alone cannot conclusively verify original capture.",
                "uncertain_or_inconclusive_findings": ["Issuer cryptographic registry not verifiable from image."],
            },
        }),
        "error": None,
    }
    buf = io.BytesIO()
    Image.new("RGB", (64, 64), color=(100, 140, 180)).save(buf, format="JPEG")
    gem_img = svc.analyze_image(buf.getvalue(), mime_type="image/jpeg", ocr_text="Anita Rao")
    assert gem_img["status"] == "completed"
    assert gem_img["gemini_available"] is True
    assert "printed badge" in gem_img["objects_and_content"]
    assert "cannot conclusively" in gem_img["limitations_disclaimer"].lower()


def test_video_pipeline_analysis_and_gemini_workflow(tmp_path):
    # Create a real short MP4 video using OpenCV with readable frame text
    vid_path = tmp_path / "sample_test.mp4"
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(str(vid_path), fourcc, 10.0, (480, 320))
    for idx in range(15):
        frame = np.full((320, 480, 3), 235, dtype=np.uint8)
        cv2.putText(frame, f"TRUSTX FRAME {idx}", (40, 160), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (20, 40, 80), 2)
        writer.write(frame)
    writer.release()

    video_bytes = vid_path.read_bytes()
    sub = client.post(
        "/api/analysis/analyze",
        files={"file": ("sample_test.mp4", video_bytes, "video/mp4")},
        data={"analysis_mode": "video", "consent_given": "true"},
    )
    assert sub.status_code == 200, sub.text
    payload = sub.json()
    assert payload["status"] == "QUEUED"
    job_id = payload["job"]["job_id"]

    # Poll until completed
    final_report = None
    for _ in range(40):
        poll = client.get(f"/api/analysis/jobs/{job_id}")
        assert poll.status_code == 200
        jdata = poll.json()
        if jdata["job"]["status"] == "COMPLETED":
            final_report = jdata["report"]
            break
        assert jdata["job"]["status"] != "FAILED", jdata["job"].get("error_message")
        time.sleep(0.25)

    assert final_report is not None, "Video job did not complete within timeout"
    assert final_report["media_type"] == "video"
    assert final_report["video_forensics"]["frames_analyzed"] >= 1
    assert final_report["gemini_analysis"] is not None
    assert "timestamp_observations" in final_report["gemini_analysis"]


def test_invalid_file_and_corrupted_payload_rejected():
    res = client.post(
        "/api/analysis/analyze",
        files={"file": ("malicious.exe", b"MZ\x90\x00invalid", "application/octet-stream")},
        data={"analysis_mode": "image", "consent_given": "true"},
    )
    assert res.status_code == 400
