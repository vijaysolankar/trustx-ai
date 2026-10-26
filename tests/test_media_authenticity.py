"""
TrustX AI - Media Authenticity & Forensics Automated Test Suite
Verifies:
- Magic byte validation and MIME checks
- C2PA Content Credentials provenance & EXIF extraction
- 2D-FFT Multi-spectral AI synthetic detection
- Error Level Analysis (ELA) heatmap generation & noise analysis
- Video frame sampling, temporal consistency, and background job flow
- Cryptographic PDF generation and audit chain ledger sealing
- Human review action workflow
"""

import io
import time
import tempfile
import cv2
import numpy as np
from PIL import Image
import pytest
from fastapi.testclient import TestClient

from main import app
from app.services.media_validation_service import media_validation_service
from app.services.provenance_service import provenance_service
from app.services.ai_media_detection_service import ai_media_detection_service
from app.services.image_manipulation_service import image_manipulation_service
from app.services.risk_assessment_service import risk_assessment_service
from app.models.schemas import MediaCategory, C2PAStatus

@pytest.fixture
def client():
    return TestClient(app)

@pytest.fixture
def sample_jpeg_bytes():
    img = Image.new("RGB", (250, 250), color=(100, 140, 180))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=92)
    return buf.getvalue()

@pytest.fixture
def sample_png_bytes():
    img = Image.new("RGB", (120, 120), color=(200, 80, 80))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()

def test_media_validation_signatures(sample_jpeg_bytes, sample_png_bytes):
    # Valid JPEG
    is_v, mtype, mime, fmt = media_validation_service.inspect_file_signature(sample_jpeg_bytes, "photo.jpg")
    assert is_v is True
    assert mtype == "image"
    assert "JPEG" in fmt

    # Valid PNG
    is_v, mtype, mime, fmt = media_validation_service.inspect_file_signature(sample_png_bytes, "badge.png")
    assert is_v is True
    assert mtype == "image"
    assert fmt == "PNG"

    # Invalid extension spoofing
    fake_jpg = b"Not really an image header"
    is_v, mtype, mime, err = media_validation_service.inspect_file_signature(fake_jpg, "fake.jpg")
    assert is_v is False

    # Unsupported format
    txt_bytes = b"Hello TrustX AI"
    is_v, mtype, mime, err = media_validation_service.inspect_file_signature(txt_bytes, "doc.txt")
    assert is_v is False
    assert mtype == "unsupported"

def test_provenance_and_c2pa(sample_jpeg_bytes):
    prov = provenance_service.analyze_provenance(sample_jpeg_bytes, "sample.jpg")
    assert prov.sha256_hash is not None
    assert len(prov.sha256_hash) == 64
    assert len(prov.md5_hash) == 32
    assert prov.c2pa_status in [C2PAStatus.NOT_FOUND, C2PAStatus.VALID, C2PAStatus.UNSUPPORTED]
    assert len(prov.findings) > 0

def test_ai_synthetic_spectral_detection(sample_jpeg_bytes):
    ai_res = ai_media_detection_service.analyze_image(sample_jpeg_bytes)
    assert ai_res.model_name == "TrustX-SpectralResNet-v1.2"
    assert 0.0 <= ai_res.ai_generation_score <= 100.0
    assert ai_res.verdict in ["LIKELY_SYNTHETIC", "LIKELY_ORGANIC", "AMBIGUOUS"]
    assert ai_res.status in ["AVAILABLE", "INCONCLUSIVE"]
    assert len(ai_res.findings) > 0

def test_image_manipulation_ela_heatmap(sample_jpeg_bytes):
    manip_res = image_manipulation_service.analyze_manipulation(sample_jpeg_bytes)
    assert 0.0 <= manip_res.tamper_risk_score <= 100.0
    assert manip_res.verdict in ["CLEAN", "POTENTIALLY_MANIPULATED", "LOCALIZED_EDITS_DETECTED"]
    assert manip_res.ela_heatmap_base64 is not None
    assert manip_res.ela_heatmap_base64.startswith("data:image/png;base64,")

def test_risk_assessment_synthesis(sample_jpeg_bytes):
    ai_res = ai_media_detection_service.analyze_image(sample_jpeg_bytes)
    manip_res = image_manipulation_service.analyze_manipulation(sample_jpeg_bytes)
    prov_res = provenance_service.analyze_provenance(sample_jpeg_bytes, "test.jpg")

    primary_cat, multi_flags, trust_score, risk_tier, summary = risk_assessment_service.assess_risk(
        ai_res=ai_res,
        manip_res=manip_res,
        prov_res=prov_res
    )
    assert isinstance(primary_cat, MediaCategory)
    assert isinstance(multi_flags, list)
    assert 0.0 <= trust_score <= 100.0
    assert len(summary) > 0

def test_api_analyze_image_endpoint(client, sample_jpeg_bytes):
    # Test consent requirement
    res_no_consent = client.post(
        "/api/media/analyze",
        files={"file": ("photo.jpg", sample_jpeg_bytes, "image/jpeg")},
        data={"consent_given": "false"}
    )
    assert res_no_consent.status_code == 400
    assert "consent" in res_no_consent.text.lower()

    # Successful analysis
    res = client.post(
        "/api/media/analyze",
        files={"file": ("passport_photo.jpg", sample_jpeg_bytes, "image/jpeg")},
        data={
            "consent_given": "true",
            "applicant_name": "Test Officer",
            "credential_type": "National ID",
            "document_number": "ID-9921-A"
        }
    )
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["status"] == "COMPLETED"
    report = data["report"]
    assert report["report_id"].startswith("REP-MED-")
    assert report["dt_id"].startswith("DT-MED-")
    assert report["audit_block_index"] is not None
    assert report["manipulation_detection"]["ela_heatmap_base64"] is not None

    # Fetch report directly
    report_id = report["report_id"]
    get_res = client.get(f"/api/media/reports/{report_id}")
    assert get_res.status_code == 200
    assert get_res.json()["report"]["report_id"] == report_id

    # Test PDF report download
    pdf_res = client.get(f"/api/media/reports/{report_id}/pdf")
    assert pdf_res.status_code == 200
    assert pdf_res.headers.get("content-type") == "application/pdf"
    assert len(pdf_res.content) > 1000

    # Test officer review
    rev_res = client.post(
        f"/api/media/reports/{report_id}/review",
        json={
            "review_action": "CONFIRMED_GENUINE",
            "reviewer_name": "Officer Aria Chen",
            "notes": "Verified authentic camera capture by forensic officer."
        }
    )
    assert rev_res.status_code == 200
    assert rev_res.json()["review_status"] == "CONFIRMED_GENUINE"

def test_api_media_history(client):
    res = client.get("/api/media/history")
    assert res.status_code == 200
    assert "reports" in res.json()
    assert isinstance(res.json()["reports"], list)

def test_api_analyze_video_job(client):
    # Create small video specimen
    with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as tf:
        video_path = tf.name

    fourcc = cv2.VideoWriter_fourcc(*'mp4v')
    out = cv2.VideoWriter(video_path, fourcc, 10.0, (100, 100))
    for i in range(8):
        frame = np.full((100, 100, 3), (i * 25, 80, 120), dtype=np.uint8)
        out.write(frame)
    out.release()

    with open(video_path, "rb") as vf:
        res = client.post(
            "/api/media/analyze",
            files={"file": ("interview.mp4", vf, "video/mp4")},
            data={"consent_given": "true", "applicant_name": "Video Applicant"}
        )

    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["status"] == "QUEUED"
    job_id = data["job"]["job_id"]

    # Poll job completion
    for _ in range(12):
        time.sleep(0.8)
        j_res = client.get(f"/api/media/jobs/{job_id}")
        assert j_res.status_code == 200
        status_val = j_res.json()["job"]["status"]
        if status_val in ["COMPLETED", "FAILED"]:
            assert status_val == "COMPLETED"
            assert j_res.json()["report"] is not None
            assert j_res.json()["report"]["media_type"] == "video"
            break

def test_api_media_history_routing_and_deletion(client, sample_jpeg_bytes):
    # Upload sample to guarantee at least one report exists
    res = client.post(
        "/api/media/analyze",
        files={"file": ("test_doc.jpg", sample_jpeg_bytes, "image/jpeg")},
        data={"consent_given": "true", "applicant_name": "Test Officer"}
    )
    assert res.status_code == 200
    report = res.json()["report"]
    report_id = report["report_id"]
    analysis_id = report.get("analysis_id", report_id)

    # 1. Test trailing slash handling for history
    res_slash = client.get("/api/media/history/?limit=100")
    assert res_slash.status_code == 200
    assert "reports" in res_slash.json()
    assert isinstance(res_slash.json()["reports"], list)

    # 2. Test get single report by analysis_id / report_id via /api/media/history/{id}
    res_single = client.get(f"/api/media/history/{analysis_id}")
    assert res_single.status_code == 200
    assert res_single.json()["report"]["report_id"] == report_id

    # 3. Test get report by /api/media/report/{id}
    res_rep = client.get(f"/api/media/report/{analysis_id}")
    assert res_rep.status_code == 200
    assert res_rep.json()["report"]["report_id"] == report_id

    # 4. Verify 5 forensic dimensions and document intelligence
    rep_data = res_rep.json()["report"]
    assert "visual_category" in rep_data
    assert "forensic_dimensions" in rep_data
    dims = rep_data["forensic_dimensions"]
    assert dims is not None
    assert "content_understanding" in dims
    assert "forensic_integrity" in dims
    assert "ai_generation_assessment" in dims
    assert "source_verification" in dims
    assert "review_decision" in dims
    assert "defensible_status" in rep_data

    # 5. Test readiness endpoint
    ready_res = client.get("/api/health/ready")
    assert ready_res.status_code == 200
    assert ready_res.json()["status"] == "ready"

    media_ready_res = client.get("/api/media/health/ready")
    assert media_ready_res.status_code == 200
    assert media_ready_res.json()["status"] == "ready"

    # 6. Test delete report
    del_res = client.delete(f"/api/media/history/{analysis_id}")
    assert del_res.status_code == 200
    assert del_res.json()["success"] is True

    # 7. Confirm 404 JSON (not HTML or null) for deleted report
    get_del = client.get(f"/api/media/history/{analysis_id}")
    assert get_del.status_code == 404
    assert "detail" in get_del.json()

    # 8. Confirm unknown API route returns 404 JSON, NOT HTML
    unknown_res = client.get("/api/media/nonexistent_endpoint")
    assert unknown_res.status_code == 404
    assert "detail" in unknown_res.json()
    assert "html" not in unknown_res.headers.get("content-type", "").lower()
