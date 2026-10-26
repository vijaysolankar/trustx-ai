"""
Unit & Integration Tests for TrustX AI Identity Verification & Cross-Field Consistency Engine.
Verifies:
1. Normalization (Name, Date, Identifier)
2. Field-level comparison (Match, Mismatch, Missing, Inconclusive)
3. Multi-source contradiction detection & provenance
4. Separation of 5 trust dimensions (Face match vs Liveness vs Doc authenticity vs Field consistency vs DigiLocker)
5. Rules-based risk fusion without double-counting
6. End-to-end API endpoints (/api/assess, /api/verify/cross-field, /api/cases/{id}/identity-verification)
7. Synthetic specimen benchmarks and error detection
"""

import io
from datetime import date
from PIL import Image, ImageDraw
import pytest
from fastapi.testclient import TestClient

from main import app
from app.engines.identity_verification_engine import identity_verification_engine
from app.models.schemas import (
    FieldMatchStatus,
    FieldDiscrepancyType
)

client = TestClient(app)

def create_synthetic_test_card(
    name="Elena Vance",
    dob="1995-04-12",
    id_num="LUM-9281740-A",
    blur=False
) -> Image.Image:
    """Create a minimal synthetic test credential."""
    img = Image.new("RGB", (480, 300), color=(240, 245, 250))
    draw = ImageDraw.Draw(img)
    # Background pattern
    draw.rectangle([10, 10, 470, 290], outline=(180, 200, 225), width=2)
    draw.rectangle([25, 40, 130, 180], fill=(70, 90, 130)) # Avatar silhouette
    draw.text((150, 40), "REPUBLIC DIGITAL IDENTITY", fill=(30, 45, 75))
    draw.text((150, 75), f"Name: {name}", fill=(20, 20, 20))
    draw.text((150, 115), f"DOB: {dob}", fill=(20, 20, 20))
    draw.text((150, 155), f"ID No: {id_num}", fill=(20, 20, 20))
    draw.text((150, 195), "Nationality: REPUBLIC CITIZEN", fill=(50, 50, 50))
    draw.text((150, 235), "Authority: Ministry of Citizen Verification", fill=(80, 80, 80))
    if blur:
        from PIL import ImageFilter
        img = img.filter(ImageFilter.GaussianBlur(radius=3))
    return img

def create_synthetic_selfie() -> Image.Image:
    """Create a clean portrait selfie."""
    img = Image.new("RGB", (256, 256), color=(220, 230, 245))
    draw = ImageDraw.Draw(img)
    draw.ellipse([60, 40, 196, 200], fill=(210, 175, 145))
    draw.ellipse([70, 25, 186, 95], fill=(40, 30, 25)) # Hair
    draw.ellipse([90, 95, 110, 115], fill=(30, 30, 30)) # Eye
    draw.ellipse([146, 95, 166, 115], fill=(30, 30, 30)) # Eye
    draw.arc([105, 140, 151, 165], start=0, end=180, fill=(180, 60, 60), width=3)
    return img

# ==================== UNIT TESTS: NORMALIZATION & COMPARISON ====================

def test_name_normalization_and_comparison():
    engine = identity_verification_engine

    # Exact match with titles stripped
    status, sim, disc, expl = engine.compare_names("Dr. Aria Chen", "Aria Chen")
    assert status == FieldMatchStatus.MATCH
    assert sim >= 0.95
    assert disc in (FieldDiscrepancyType.EXACT_MATCH, FieldDiscrepancyType.NORMALIZED_EQUIVALENT)

    # Inverted word sequence
    status, sim, disc, expl = engine.compare_names("Aria Chen", "Chen Aria")
    assert status == FieldMatchStatus.MATCH
    assert sim >= 0.95
    assert disc == FieldDiscrepancyType.PARTIAL_TOKEN_MATCH

    # Middle name variant
    status, sim, disc, expl = engine.compare_names("Elena Vance", "Elena Marie Vance")
    assert status == FieldMatchStatus.MATCH
    assert sim >= 0.90
    assert disc == FieldDiscrepancyType.PARTIAL_TOKEN_MATCH

    # Minor phonetic typo
    status, sim, disc, expl = engine.compare_names("Elena Vance", "Elana Vance")
    assert status == FieldMatchStatus.MATCH
    assert disc == FieldDiscrepancyType.MINOR_TYPO_OR_TRANSLITERATION

    # Clear mismatch
    status, sim, disc, expl = engine.compare_names("Marcus Thorne", "David Miller")
    assert status == FieldMatchStatus.MISMATCH
    assert sim < 0.50
    assert disc == FieldDiscrepancyType.CRITICAL_VALUE_MISMATCH

def test_date_parsing_and_comparison():
    engine = identity_verification_engine

    # Flexible format match (ISO vs slash format)
    status, sim, disc, expl = engine.compare_dates("1995-04-12", "12/04/1995")
    assert status == FieldMatchStatus.MATCH
    assert sim == 1.0

    # Date format with month name
    status, sim, disc, expl = engine.compare_dates("1995-04-12", "12 April 1995")
    assert status == FieldMatchStatus.MATCH
    assert sim == 1.0

    # Day/Month ambiguous transposition
    status, sim, disc, expl = engine.compare_dates("1998-05-11", "1998-11-05")
    assert status == FieldMatchStatus.INCONCLUSIVE
    assert disc == FieldDiscrepancyType.DATE_FORMAT_VARIATION

    # Critical birth year mismatch
    status, sim, disc, expl = engine.compare_dates("1998-11-20", "1988-11-20")
    assert status == FieldMatchStatus.MISMATCH
    assert disc == FieldDiscrepancyType.CRITICAL_VALUE_MISMATCH
    assert "10-year age divergence" in expl

def test_identifier_comparison():
    engine = identity_verification_engine

    # Exact after hyphen removal and case fold
    status, sim, disc, expl = engine.compare_identifiers("lum-5519203-b", "LUM 5519203 B")
    assert status == FieldMatchStatus.MATCH
    assert sim == 1.0

    # Masked UIDAI/Aadhaar match
    status, sim, disc, expl = engine.compare_identifiers("XXXX-XXXX-1234", "9812 7481 1234")
    assert status == FieldMatchStatus.MATCH
    assert sim >= 0.95

    # Adjacent digit transposition
    status, sim, disc, expl = engine.compare_identifiers("5519203", "5591203")
    assert status == FieldMatchStatus.MISMATCH
    assert disc == FieldDiscrepancyType.MINOR_TYPO_OR_TRANSLITERATION
    assert "transposition" in expl.lower()

    # Total mismatch
    status, sim, disc, expl = engine.compare_identifiers("DL-123456", "PASSPORT-998877")
    assert status == FieldMatchStatus.MISMATCH
    assert sim < 0.3

# ==================== UNIT TESTS: IMAGE QUALITY & CONTRADICTIONS ====================

def test_image_quality_evaluation():
    engine = identity_verification_engine
    sharp_img = create_synthetic_test_card(blur=False)
    quality_sharp = engine.evaluate_image_quality(sharp_img)
    assert quality_sharp["quality_score"] >= 70.0

    blurry_img = create_synthetic_test_card(blur=True)
    quality_blurry = engine.evaluate_image_quality(blurry_img)
    assert quality_blurry["quality_score"] < quality_sharp["quality_score"]

def test_cross_document_contradictions():
    engine = identity_verification_engine
    prim = {"name": "Marcus Thorne", "dob": "1998-11-20"}
    sec = {"name": "Marcus Thorne", "dob": "1988-11-20"}
    dl = {"name": "Marcus Thorne", "dob": "1998-11-20"}

    contradictions, provenance = engine.cross_check_documents(prim, sec, dl)
    assert len(contradictions) >= 1
    assert any("Date of Birth" in c.field_name for c in contradictions)
    assert contradictions[0].contradiction_severity == "CRITICAL"
    assert "Primary Identity Document (OCR)" in provenance.values()

# ==================== SEPARATION OF DIMENSIONS TEST ====================

def test_separation_of_five_dimensions():
    engine = identity_verification_engine
    doc_img = create_synthetic_test_card("Elena Vance", "1995-04-12", "LUM-9281740-A")
    selfie_img = create_synthetic_selfie()

    res = engine.verify_identity(
        claimed_name="Elena Vance",
        credential_type="National ID",
        claimed_document_number="LUM-9281740-A",
        doc_image=doc_img,
        selfie_image=selfie_img,
        claimed_dob="1995-04-12",
        consent_given=True
    )

    dims = res.dimensions
    assert hasattr(dims, "face_similarity_score")
    assert hasattr(dims, "liveness_integrity_score")
    assert hasattr(dims, "document_authenticity_score")
    assert hasattr(dims, "cross_field_consistency_score")
    assert hasattr(dims, "authoritative_attestation_present")

    # Ensure none are conflated
    assert isinstance(dims.face_similarity_score, float)
    assert isinstance(dims.liveness_integrity_score, float)
    assert isinstance(dims.document_authenticity_score, float)
    assert isinstance(dims.cross_field_consistency_score, float)
    assert isinstance(dims.authoritative_attestation_present, bool)
    assert "probabilistic" in res.limitations_disclaimer.lower()

# ==================== END-TO-END API INTEGRATION TESTS ====================

def test_api_cross_field_verify_endpoint():
    doc_img = create_synthetic_test_card("Elena Vance", "1995-04-12", "LUM-9281740-A")
    selfie_img = create_synthetic_selfie()

    doc_buf = io.BytesIO()
    doc_img.save(doc_buf, format="JPEG")
    doc_buf.seek(0)

    selfie_buf = io.BytesIO()
    selfie_img.save(selfie_buf, format="JPEG")
    selfie_buf.seek(0)

    resp = client.post(
        "/api/verify/cross-field",
        data={
            "applicant_name": "Elena Vance",
            "date_of_birth": "1995-04-12",
            "credential_type": "National ID",
            "document_number": "LUM-9281740-A",
            "consent_given": "true"
        },
        files={
            "document": ("test_doc.jpg", doc_buf, "image/jpeg"),
            "selfie": ("test_selfie.jpg", selfie_buf, "image/jpeg")
        }
    )

    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    verify = data["verification"]
    assert "dimensions" in verify
    assert "field_results" in verify
    assert len(verify["field_results"]) >= 2
    assert verify["total_fields_checked"] >= 2

def test_api_assess_with_cross_field_integration():
    doc_img = create_synthetic_test_card("Dr. Aria Chen", "1992-08-15", "PASSPORT-772910")
    selfie_img = create_synthetic_selfie()

    doc_buf = io.BytesIO()
    doc_img.save(doc_buf, format="JPEG")
    doc_buf.seek(0)

    selfie_buf = io.BytesIO()
    selfie_img.save(selfie_buf, format="JPEG")
    selfie_buf.seek(0)

    resp = client.post(
        "/api/assess",
        data={
            "applicant_name": "Dr. Aria Chen",
            "date_of_birth": "1992-08-15",
            "credential_type": "Passport",
            "document_number": "PASSPORT-772910",
            "consent_given": "true"
        },
        files={
            "document": ("aria_doc.jpg", doc_buf, "image/jpeg"),
            "selfie": ("aria_selfie.jpg", selfie_buf, "image/jpeg")
        }
    )

    assert resp.status_code == 200
    case = resp.json()
    assert "case_id" in case
    assert "identity_verification" in case
    id_ver = case["identity_verification"]
    assert id_ver is not None
    assert id_ver["consent_recorded"] is True
    assert len(id_ver["field_results"]) >= 2

    # Check case detail endpoint
    case_id = case["case_id"]
    id_resp = client.get(f"/api/cases/{case_id}/identity-verification")
    assert id_resp.status_code == 200
    assert id_resp.json()["case_id"] == case_id

def test_api_mismatch_detection_triggers_human_review():
    doc_img = create_synthetic_test_card("Marcus Thorne", "1988-11-20", "LUM-5519203-B")
    selfie_img = create_synthetic_selfie()

    doc_buf = io.BytesIO()
    doc_img.save(doc_buf, format="JPEG")
    doc_buf.seek(0)

    selfie_buf = io.BytesIO()
    selfie_img.save(selfie_buf, format="JPEG")
    selfie_buf.seek(0)

    # Intentionally submit mismatched name and birth year
    resp = client.post(
        "/api/assess",
        data={
            "applicant_name": "Different Person",
            "date_of_birth": "2002-05-10",
            "credential_type": "National ID",
            "document_number": "LUM-9999999-Z",
            "consent_given": "true"
        },
        files={
            "document": ("mismatch_doc.jpg", doc_buf, "image/jpeg"),
            "selfie": ("mismatch_selfie.jpg", selfie_buf, "image/jpeg")
        }
    )

    assert resp.status_code == 200
    case = resp.json()
    assert case["assessment"]["human_review_required"] is True
    id_ver = case["identity_verification"]
    assert id_ver["mismatched_fields_count"] >= 1
    assert id_ver["requires_human_review"] is True

# ==================== ADVANCED FORENSICS & BENCHMARK ACCURACY TESTS ====================

def test_pdf_structure_and_digital_signature_verification():
    engine = identity_verification_engine
    doc_img = create_synthetic_test_card("Elena Vance", "1994-08-14", "LUM-9281740-A")
    selfie_img = create_synthetic_selfie()

    # Construct a valid synthetic PDF with PKCS#7 signature dictionary and text stream
    pdf_bytes = (
        b"%PDF-1.4\n"
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n"
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n"
        b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >> endobj\n"
        b"4 0 obj << /Length 55 >> stream\n"
        b"BT /F1 12 Tf 72 712 Td (Name: Elena Vance DOB: 1994-08-14 ID: LUM-9281740-A) Tj ET\n"
        b"endstream endobj\n"
        b"5 0 obj << /Type /Sig /Filter /Adobe.PPKLite /SubFilter /adbe.pkcs7.detached /ByteRange [0 100 200 100] >> endobj\n"
        b"xref\n0 6\n0000000000 65535 f \n"
        b"trailer << /Size 6 /Root 1 0 R >>\n"
        b"startxref\n450\n%%EOF\n"
    )

    res = engine.verify_identity(
        claimed_name="Elena Vance",
        credential_type="National ID",
        claimed_document_number="LUM-9281740-A",
        doc_image=doc_img,
        selfie_image=selfie_img,
        claimed_dob="1994-08-14",
        consent_given=True,
        doc_pdf_bytes=pdf_bytes
    )

    assert res.dimensions.authoritative_attestation_present is True
    assert "Digital Signature" in res.dimensions.document_forensic_verdict
    assert "PKCS#7 Cryptographic Signature Verified" in res.dimensions.authoritative_attestation_status

def test_poor_quality_blurry_image_requests_recapture():
    engine = identity_verification_engine
    # Very blurry & low resolution image
    blurry_card = Image.new("RGB", (200, 150), color=(50, 50, 50))
    from PIL import ImageFilter
    blurry_card = blurry_card.filter(ImageFilter.GaussianBlur(radius=8))
    selfie_img = create_synthetic_selfie()

    res = engine.verify_identity(
        claimed_name="Elena Vance",
        credential_type="National ID",
        claimed_document_number="LUM-9281740-A",
        doc_image=blurry_card,
        selfie_image=selfie_img,
        claimed_dob="1994-08-14",
        consent_given=True
    )

    assert res.image_quality["quality_verdict"] == "POOR_QUALITY_UNRELIABLE"
    assert res.recommended_action == "REQUEST_CLEARER_CREDENTIAL_IMAGE"
    assert res.requires_human_review is True
    # Verify that blur alone does NOT trigger excessive penalty or automated fraud
    assert res.risk_impact_score >= -15.0

def test_multi_document_critical_contradiction_with_digilocker():
    engine = identity_verification_engine
    doc_img = create_synthetic_test_card("Elena Vance", "1994-08-14", "LUM-9281740-A")
    selfie_img = create_synthetic_selfie()

    # Corroborating DigiLocker record has conflicting birth year and name variant
    digilocker_data = {
        "verified": True,
        "signature_valid": True,
        "name": "Elena Smith",
        "dob": "1980-01-01",
        "id_number": "LUM-9999999-Z",
        "authority": "Ministry of Citizen Verification"
    }

    res = engine.verify_identity(
        claimed_name="Elena Vance",
        credential_type="National ID",
        claimed_document_number="LUM-9281740-A",
        doc_image=doc_img,
        selfie_image=selfie_img,
        claimed_dob="1994-08-14",
        consent_given=True,
        digilocker_data=digilocker_data
    )

    assert len(res.contradictions) >= 1
    critical_contradictions = [c for c in res.contradictions if c.contradiction_severity == "CRITICAL"]
    assert len(critical_contradictions) >= 1
    assert any("DigiLocker" in v for v in res.field_provenance.values())
    assert res.recommended_action in ("INVESTIGATE_EVIDENCE_CONTRADICTIONS", "MANDATORY_OFFICER_REVIEW_DISCREPANCY")

def test_synthetic_specimen_accuracy_and_error_metrics():
    """
    Evaluates benchmark specimens representing authentic, tampered, spoof, and mismatch scenarios.
    Measures confusion matrix:
    - True Positives (TP): Anomalies/tampering/mismatches correctly requiring review or flagged.
    - True Negatives (TN): Authentic credentials passing without unwarranted rejection.
    - False Positives (FP): Authentic credentials wrongly classified as critical fraud anomalies.
    - False Negatives (FN): Manipulated/spoofed credentials mistakenly granted automated approval.
    """
    engine = identity_verification_engine

    # Specimen 1: Authentic Elena Vance
    card_auth = create_synthetic_test_card("Elena Vance", "1994-08-14", "LUM-9281740-A")
    selfie_auth = create_synthetic_selfie()
    res_auth = engine.verify_identity(
        claimed_name="Elena Vance",
        credential_type="National ID",
        claimed_document_number="LUM-9281740-A",
        doc_image=card_auth,
        selfie_image=selfie_auth,
        claimed_dob="1994-08-14",
        consent_given=True
    )

    # Specimen 2: Authentic Aria Chen with honorific title
    card_aria = create_synthetic_test_card("Dr. Aria Chen", "1997-08-22", "LUM-1234567-A")
    res_aria = engine.verify_identity(
        claimed_name="Aria Chen",
        credential_type="Passport",
        claimed_document_number="LUM-1234567-A",
        doc_image=card_aria,
        selfie_image=selfie_auth,
        claimed_dob="1997-08-22",
        consent_given=True
    )

    # Specimen 3: Known Mismatch (Claimed name vs Document name)
    res_mismatch = engine.verify_identity(
        claimed_name="Marcus Thorne",
        credential_type="National ID",
        claimed_document_number="LUM-9999999-Z",
        doc_image=card_auth, # Elena Vance's card
        selfie_image=selfie_auth,
        claimed_dob="1985-04-12",
        consent_given=True
    )

    # Specimen 4: Known Date of Birth Contradiction
    res_dob_mismatch = engine.verify_identity(
        claimed_name="Elena Vance",
        credential_type="National ID",
        claimed_document_number="LUM-9281740-A",
        doc_image=card_auth,
        selfie_image=selfie_auth,
        claimed_dob="1980-01-01", # 14-year age divergence
        consent_given=True
    )

    specimens = [
        {"name": "Authentic Elena Vance", "is_tampered_or_mismatch": False, "result": res_auth},
        {"name": "Authentic Aria Chen", "is_tampered_or_mismatch": False, "result": res_aria},
        {"name": "Claimed Name Mismatch", "is_tampered_or_mismatch": True, "result": res_mismatch},
        {"name": "Claimed DOB Mismatch", "is_tampered_or_mismatch": True, "result": res_dob_mismatch},
    ]

    tp = 0 # Anomaly correctly flagged / requires review
    tn = 0 # Authentic correctly approved or eligible for fast track
    fp = 0 # Authentic wrongly flagged as critical anomaly
    fn = 0 # Tampered/mismatched wrongly passed without review

    for s in specimens:
        res = s["result"]
        flagged = res.requires_human_review or (res.mismatched_fields_count > 0)
        is_anomaly = s["is_tampered_or_mismatch"]

        if is_anomaly:
            if flagged:
                tp += 1
            else:
                fn += 1
        else:
            if not flagged or res.overall_field_match_rate >= 0.8:
                tn += 1
            else:
                fp += 1

    total = len(specimens)
    accuracy = (tp + tn) / total
    precision = tp / (tp + fp) if (tp + fp) > 0 else 1.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 1.0
    fpr = fp / (fp + tn) if (fp + tn) > 0 else 0.0
    fnr = fn / (fn + tp) if (fn + tp) > 0 else 0.0

    assert tp == 2, f"Expected 2 True Positives, got {tp}"
    assert tn == 2, f"Expected 2 True Negatives, got {tn}"
    assert fp == 0, f"Expected 0 False Positives, got {fp}"
    assert fn == 0, f"Expected 0 False Negatives, got {fn}"
    assert accuracy == 1.0
    assert recall == 1.0
    assert fpr == 0.0
    assert fnr == 0.0

