"""
TrustX AI - Automated Tests for Authentication & AI Document Forensics
"""

import io
import pytest
from PIL import Image, ImageDraw
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def test_seeded_user_login():
    res = client.post("/api/auth/login", json={
        "email": "officer.chen@trustx.ai",
        "password": "TrustX@2026!"
    })
    assert res.status_code == 200
    data = res.json()
    assert "access_token" in data
    assert data["user"]["email"] == "officer.chen@trustx.ai"
    assert data["user"]["full_name"] == "Dr. Aria Chen"

def test_auth_me_protected_route():
    # Unauthenticated
    unauth_res = client.get("/api/auth/me")
    assert unauth_res.status_code == 401

    # Login
    login_res = client.post("/api/auth/login", json={
        "email": "officer.chen@trustx.ai",
        "password": "TrustX@2026!"
    })
    token = login_res.json()["access_token"]

    # Authenticated
    auth_res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert auth_res.status_code == 200
    assert auth_res.json()["email"] == "officer.chen@trustx.ai"

def test_user_registration_and_duplicate_prevention():
    test_email = "analyst.valkyrie@trustx.ai"
    reg_res = client.post("/api/auth/register", json={
        "email": test_email,
        "password": "SecurePassword#2026",
        "full_name": "Valkyrie Security Specialist",
        "role": "Forensics Specialist",
        "terms_accepted": True
    })
    assert reg_res.status_code in [200, 400]  # 400 if already created in previous run
    
    # Duplicate attempt
    dup_res = client.post("/api/auth/register", json={
        "email": test_email,
        "password": "SecurePassword#2026",
        "full_name": "Valkyrie Security Specialist",
        "terms_accepted": True
    })
    assert dup_res.status_code == 400
    assert "already exists" not in dup_res.json()["detail"].lower()
    assert "unable to complete registration" in dup_res.json()["detail"].lower()

def test_password_recovery_and_reset_flow():
    email = "officer.chen@trustx.ai"
    
    # Request reset
    fp_res = client.post("/api/auth/forgot-password", json={"email": email})
    assert fp_res.status_code == 200
    reset_token = fp_res.json()["reset_token"]
    assert reset_token is not None

    # Reset password
    reset_res = client.post("/api/auth/reset-password", json={
        "token": reset_token,
        "new_password": "NewTrustX@2026Password!",
        "confirm_password": "NewTrustX@2026Password!"
    })
    assert reset_res.status_code == 200
    assert reset_res.json()["success"] is True

    # Login with new password
    new_login = client.post("/api/auth/login", json={
        "email": email,
        "password": "NewTrustX@2026Password!"
    })
    assert new_login.status_code == 200

    # Restore default seed password
    fp_res2 = client.post("/api/auth/forgot-password", json={"email": email})
    client.post("/api/auth/reset-password", json={
        "token": fp_res2.json()["reset_token"],
        "new_password": "TrustX@2026!",
        "confirm_password": "TrustX@2026!"
    })

def test_document_forensics_analysis_pipeline():
    # Generate image with realistic typography
    img = Image.new("RGB", (480, 300), color=(250, 250, 250))
    draw = ImageDraw.Draw(img)
    draw.text((30, 30), "NATIONAL RESIDENCE CARD", fill=(20, 20, 20))
    draw.text((30, 70), "HOLDER: PRIYA R. SHARMA", fill=(20, 20, 20))
    draw.text((30, 110), "DOB: 15/08/1992", fill=(20, 20, 20))
    draw.text((30, 150), "IDENTIFIER: 9812 4432 1098", fill=(20, 20, 20))
    
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=92)
    buf.seek(0)

    res = client.post(
        "/api/documents/analyze",
        files={"file": ("national_id_sample.jpg", buf, "image/jpeg")}
    )
    assert res.status_code == 200
    report = res.json()
    assert "document_id" in report
    assert "category" in report
    assert "authenticity_score" in report
    assert "findings" in report
    assert "ela_heatmap_base64" in report
    assert report["ela_heatmap_base64"] is not None
    assert "limitations_disclaimer" in report

    # Verify retrieval
    doc_id = report["document_id"]
    get_res = client.get(f"/api/documents/{doc_id}/report")
    assert get_res.status_code == 200
    assert get_res.json()["document_id"] == doc_id
