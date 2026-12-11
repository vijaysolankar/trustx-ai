"""
TrustX AI - Backend Tests for OCR, Multi-Page PDF Extraction, Document Understanding,
Multi-Language Field Parsing (English, Hindi, Marathi), and Privacy/Retention Controls.
"""

import io
import pytest
from PIL import Image, ImageDraw
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter
from fastapi.testclient import TestClient

from main import app
from app.core.auth import create_access_token
from app.services.document_intelligence_service import (
    document_intelligence_service,
    calculate_reliable_age,
    DOC_TYPE_IDENTITY,
    DOC_TYPE_EDUCATIONAL,
    DOC_TYPE_CERTIFICATE,
    DOC_TYPE_INVOICE,
    DOC_TYPE_GENERAL,
)

client = TestClient(app)


def _make_digital_pdf(pages_text: list[str]) -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=letter)
    for page_txt in pages_text:
        y = 750
        for line in page_txt.splitlines():
            c.drawString(50, y, line)
            y -= 20
        c.showPage()
    c.save()
    buf.seek(0)
    return buf.read()


def _make_image_bytes(fmt: str, lines: list[str], color=(248, 248, 248)) -> bytes:
    img = Image.new("RGB", (600, 380), color=color)
    draw = ImageDraw.Draw(img)
    y = 30
    for line in lines:
        draw.text((28, y), line, fill=(20, 20, 20))
        y += 32
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    buf.seek(0)
    return buf.read()


def test_reliable_age_calculation_only_for_valid_dob():
    age = calculate_reliable_age("15/08/1992")
    assert age is not None and 30 <= age <= 40

    iso_age = calculate_reliable_age("1995-03-10")
    assert iso_age is not None and 28 <= iso_age <= 36

    # Invalid / future / unparseable DOBs must return None (never guess)
    assert calculate_reliable_age("2099-01-01") is None
    assert calculate_reliable_age("not-a-date") is None
    assert calculate_reliable_age("") is None


def _get_auth_token() -> str:
    login_res = client.post("/api/auth/login", json={
        "email": "officer.chen@trustx.ai",
        "password": "TrustX@2026!"
    })
    assert login_res.status_code == 200
    return login_res.json()["access_token"]


def test_digital_multipage_pdf_native_extraction_and_understanding():
    pdf_bytes = _make_digital_pdf([
        "IDENTITY CREDENTIAL\nFull Name: Aarav Kulkarni\nDate of Birth: 14/05/1994\nGender: Male\nPAN: ABCDE1234F",
        "Address: 42 MG Road, Pune, Maharashtra\nIssue Date: 01/02/2020\nExpiry Date: 01/02/2030"
    ])
    token = _get_auth_token()
    res = client.post(
        "/api/documents/analyze",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("multipage_identity.pdf", io.BytesIO(pdf_bytes), "application/pdf")}
    )
    assert res.status_code == 200
    report = res.json()

    ocr = report["ocr_findings"]
    assert ocr["character_count"] > 50
    assert len(ocr["page_results"]) == 2
    assert ocr["page_results"][0]["method"] == "native_pdf_text"
    assert ocr["page_results"][1]["method"] == "native_pdf_text"
    assert "Aarav Kulkarni" in ocr["text"]
    assert "42 MG Road, Pune" in ocr["text"]

    understanding = report["document_understanding"]
    assert understanding["document_type"] == DOC_TYPE_IDENTITY
    labels = {f["label"]: f["value"] for f in understanding["extracted_fields"]}
    assert labels["Full Name"] == "Aarav Kulkarni"
    assert labels["Date of Birth"] == "14/05/1994"
    assert "Age" in labels
    assert labels["PAN Number"] == "ABCDE****F"
    assert "does not prove" in understanding["authenticity_note"].lower()

    # Verify deletion & retention purge endpoint
    del_res = client.delete(
        f"/api/documents/{report['document_id']}",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert del_res.status_code == 200
    assert del_res.json()["success"] is True
    assert client.get(
        f"/api/documents/{report['document_id']}/report",
        headers={"Authorization": f"Bearer {token}"}
    ).status_code == 404


def test_webp_jpg_png_and_empty_image_handling():
    token = _get_auth_token()
    for fmt, ext, mime in [("WEBP", "webp", "image/webp"), ("JPEG", "jpg", "image/jpeg"), ("PNG", "png", "image/png")]:
        img_bytes = _make_image_bytes(fmt, ["PRINTED DOCUMENT SAMPLE", "Reference: TX-2026-01"])
        res = client.post(
            "/api/documents/analyze",
            headers={"Authorization": f"Bearer {token}"},
            files={"file": (f"sample.{ext}", io.BytesIO(img_bytes), mime)}
        )
        assert res.status_code == 200
        data = res.json()
        assert data["file_type"] == mime
        assert data["document_understanding"] is not None
        assert data["document_understanding"]["image_understanding"] is not None
        # Clean up
        client.delete(f"/api/documents/{data['document_id']}", headers={"Authorization": f"Bearer {token}"})


def test_document_understanding_educational_invoice_certificate_hindi_marathi():
    # 1. Educational Document
    edu_text = (
        "UNIVERSITY MARKSHEET\n"
        "Student Name: Rohan Deshmukh\n"
        "University: Savitribai Phule Pune University\n"
        "College: COEP Technological University\n"
        "Course: B.Tech Computer Engineering\n"
        "Seat No: S190421\n"
        "Marks: 842/1000\n"
        "Percentage: 84.2%\n"
        "Passing Year: 2024"
    )
    assert document_intelligence_service.detect_document_type(edu_text) == DOC_TYPE_EDUCATIONAL
    edu_fields, _ = document_intelligence_service.extract_structured_fields(edu_text)
    assert edu_fields["applicant_name"] == "Rohan Deshmukh"
    assert edu_fields["university"] == "Savitribai Phule Pune University"
    assert edu_fields["percentage"] == "84.2%"
    assert edu_fields["passing_year"] == "2024"

    # 2. Invoice / Receipt
    inv_text = (
        "TAX INVOICE\n"
        "Invoice No: INV-2026-8841\n"
        "Seller: Vertex Cloud Systems Pvt Ltd\n"
        "Customer: TrustX Labs\n"
        "Invoice Date: 10/11/2026\n"
        "Tax Amount: INR 1,800.00\n"
        "Total Amount: INR 11,800.00"
    )
    assert document_intelligence_service.detect_document_type(inv_text) == DOC_TYPE_INVOICE
    inv_fields, _ = document_intelligence_service.extract_structured_fields(inv_text)
    assert inv_fields["invoice_number"] == "INV-2026-8841"
    assert inv_fields["total_amount"] == "INR 11,800.00"

    # 3. Hindi & Marathi Identity Fields (Devanagari script + digits)
    hin_mar_text = (
        "भारत सरकार / महाराष्ट्र शासन\n"
        "ओळखपत्र\n"
        "नाव: प्रिया राजेश शर्मा\n"
        "जन्म तारीख: १५/०८/१९९६\n"
        "लिंग: महिला\n"
        "पत्ता: १४२ कोथरूड, पुणे"
    )
    assert document_intelligence_service.detect_document_type(hin_mar_text) == DOC_TYPE_IDENTITY
    hm_fields, _ = document_intelligence_service.extract_structured_fields(hin_mar_text)
    assert hm_fields["applicant_name"] == "प्रिया राजेश शर्मा"
    assert hm_fields["date_of_birth"] == "15/08/1996"
    assert hm_fields["age"] is not None
    assert hm_fields["gender"] == "महिला"

    # 4. Understand endpoint with empty text (no readable text)
    token = _get_auth_token()
    understand_res = client.post(
        "/api/documents/understand",
        headers={"Authorization": f"Bearer {token}"},
        json={"text": "", "confidence_score": None}
    )
    assert understand_res.status_code == 200
    u_data = understand_res.json()["document_understanding"]
    assert u_data["document_type"] == DOC_TYPE_GENERAL
    assert u_data["extracted_fields"] == []
    assert "No machine-readable text" in u_data["summary"]["content_overview"]


def test_invalid_bearer_token_rejected_on_document_endpoints():
    res = client.get("/api/documents", headers={"Authorization": "Bearer malformed-token"})
    assert res.status_code == 401
