# TrustX AI — Multi-Modal Digital Trust & Identity Verification System

**AI-Assisted, Human-Decided Identity Verification, Document Forensics, Biometric Liveness, and Tamper-Evident Audit Ledger**

TrustX AI combines multi-modal heuristic screening (document error-level forensics, OCR consistency, passive facial liveness, and behavioral telemetry) with mandatory human-in-the-loop officer adjudication and a SHA-256 hash-chained audit ledger.

> **Limitation & Ethics Notice:** Automated forensic and biometric signals are heuristic indicators intended to assist human reviewers — never standalone proof of authenticity or forgery. Automated final rejection and automated final acceptance remain disabled.

---

## Quickstart Setup

### 1. Environment Configuration
Copy `.env.example` to `.env` and populate secrets before starting the backend:

```bash
cp .env.example .env
```

Never commit `.env`, service-account JSON keys, `.apk` binaries, or build artifacts.

### 2. Backend Setup (Python 3.12 + FastAPI)
```bash
python3.12 -m venv venv
source venv/bin/activate
pip install -r requirements-dev.txt

# Local demo/dev startup (explicit opt-in)
APP_ENV=academic_demo ALLOW_DEMO_AUTH=true uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```
API documentation: `http://127.0.0.1:8000/docs`.

### 3. Frontend Setup (React 19 + TypeScript + Vite)
```bash
cd frontend
npm ci
npm run dev
```
Web application: `http://localhost:5173`.

---

## Environment Variables

| Variable | Default | Required in Production | Purpose |
| :--- | :--- | :--- | :--- |
| `APP_ENV` | `production` | Yes | Runtime mode: `production` or `academic_demo`. |
| `ALLOW_DEMO_AUTH` | `false` | Must be `false` | Explicitly enables unauthenticated demo fallback only when `APP_ENV=academic_demo`. |
| `SECRET_KEY` | *(none)* | Yes (>= 32 chars) | HS256 JWT signing secret. Startup fails in production if weak or default. |
| `HASH_SALT` | *(none)* | Yes (>= 32 chars) | Salt for irreversible hashes and audit digests. Startup fails if weak/default. |
| `STORAGE_BACKEND` | `json` | Recommend `firestore` | Storage adapter (`json` with atomic `os.replace` + locks, or `firestore`). |
| `GEMINI_API_KEY` | *(none)* | Optional | Backend-only Google Gemini API key (`google-genai` SDK). |
| `GEMINI_MODEL` | `gemini-4-hydrogen` | No | Primary Gemini model identifier. |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.5-flash-lite` | No | Secondary Gemini model used only on transient quota/503 responses. |
| `FIREBASE_PROJECT_ID` | `trustx-ai-platform` | Yes | Firebase Auth / Firestore / App Check project ID. |
| `FIREBASE_PROJECT_NUMBER` | *(set per project)* | Yes | Numeric project ID for Firebase App Check JWKS verification. |
| `FIREBASE_APP_CHECK_ENFORCE` | `true` in `production` | Recommended `true` | Enforces `X-Firebase-AppCheck` validation on protected API paths. |
| `CORS_ORIGINS` | Explicit prod origins | Yes | Allowed CORS origins (`localhost` excluded by default in `production`). |
| `DEMO_OFFICER_PASSWORD` | *(none)* | Demo only | Seed password for demo officer when `APP_ENV=academic_demo`. |
| `DEMO_ADMIN_PASSWORD` | *(none)* | Demo only | Seed password for demo admin when `APP_ENV=academic_demo`. |
| `DEMO_SPECIALIST_PASSWORD` | *(none)* | Demo only | Seed password for demo specialist when `APP_ENV=academic_demo`. |
| `PUBLIC_APP_URL` | `https://trustx-ai.web.app` | Yes | Canonical HTTPS origin for QR links, emails, and OpenGraph tags. |

---

## Security Model

- **Fail-Fast Production Configuration (`app/core/config.py`):** Default `APP_ENV=production`. Startup raises immediately if `SECRET_KEY` or `HASH_SALT` is shorter than 32 characters or matches shipped placeholder strings. Fusion weights must sum to `1.0 ± 0.001` (validated at startup and returning HTTP `422` via `/api/config`).
- **Private Identity Media (`GET /api/files/{kind}/{filename}`):** Unauthenticated `/data/uploads` static mounting is disabled. Identity documents, selfies, and supplemental evidence require Bearer JWT authentication, owner-or-officer authorization, strict path-traversal containment, unguessable `secrets.token_urlsafe` filenames, and `Cache-Control: private, no-store` + `X-Content-Type-Options: nosniff`.
- **Upload Validation (`app/core/file_security.py`):** Enforces byte-size caps, magic-byte file signature verification, `Image.MAX_IMAGE_PIXELS = 40_000_000` decompression-bomb limits, and EXIF GPS metadata stripping across all upload endpoints.
- **Brute-Force & Enumeration Defense (`app/core/rate_limiter.py`):** IP + normalized-email key with progressive 15-minute lockout after 5 failed login attempts, generic anti-enumeration error responses across login/register/forgot-password, and rate limits on public `/api/verify/*` and `/api/audit/verify`.
- **Short-Lived JWTs & Revocation (`app/core/auth.py`):** 60-minute access tokens (`jti` + `iat`) plus 7-day refresh tokens checked against `TokenRevocationStore` and invalidated on logout.
- **HTTP Security Headers & CORS (`main.py`):** Enforces `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Content-Security-Policy`, plus Firebase App Check enforcement in production.

---

## Role & Permission Matrix

| Capability / Endpoint | Public / Crawler | Applicant | Senior Trust Officer | Admin |
| :--- | :---: | :---: | :---: | :---: |
| `/api/health`, `/api/health/ready`, `/share/verify/{token}` | Allow (Rate-limited) | Allow | Allow | Allow |
| `/api/audit/verify` (Read-only integrity check) | Allow (Rate-limited) | Allow | Allow | Allow |
| Applicant Portal & 4-Step Verification Wizard | Deny (401) | Own Records Only | N/A | N/A |
| `GET /api/files/{kind}/{filename}` | Deny (401) | Own Files Only (403 others) | Allow | Allow |
| Officer Work Queue, Case Review, HITL Decisions (`/api/cases*`, `/api/assess`) | Deny (401) | Deny (403) | Allow | Allow |
| `/api/config` (`POST`/`PUT` Calibration Weights) | Deny (401) | Deny (403) | Deny (403) | Allow |
| `/api/synthetic/*`, `/api/digilocker/simulate` | Deny (401) | Deny (403) | Demo Mode Only | Demo Mode Only |

---

## Demo Mode vs Production Mode

| Feature | `APP_ENV=academic_demo` | `APP_ENV=production` |
| :--- | :--- | :--- |
| Weak / default secrets | Warned | Raises `ValueError` on startup |
| Default seeded accounts | Seeded only from `DEMO_*_PASSWORD` env vars | **Disabled** (zero seeded passwords) |
| Demo auth fallback (`ALLOW_DEMO_AUTH=true`) | Allowed only when explicitly set to `true` | **Disabled** (`401` without Bearer JWT) |
| Synthetic scenarios & DigiLocker simulator | Enabled for authenticated officers | **Disabled** (`403 Forbidden`) |
| `/data/synthetic_samples` static mount | Mounted | **Unmounted** |
| Password reset token in API response | Returned in sandbox | Omitted (`None`, sent via SMTP/Firebase) |
| Firebase App Check enforcement default | `false` | `true` |
| Default CORS localhost origins | Allowed | Excluded unless explicitly configured |

---

## Running Tests & Audits

```bash
# Backend test suite (excluding outbound live Gemini network suite)
./venv/bin/pytest -q -m "not live_gemini"

# Frontend lint, typecheck, build & Vitest suite
cd frontend
npx oxlint -c .oxlintrc.json src
npm run build
npm test -- --run

# Security dependency audits
pip-audit -r requirements.txt
npm audit --audit-level=high
```

---

## Deployment Overview

- **Frontend:** Built with `cd frontend && npm run build` and deployed to Firebase Hosting (`firebase.json`).
- **Backend:** See `docs/ARCHITECTURE.md` and Phase 7 Cloud Run configuration (`Dockerfile`, `cloudrun/service.yaml`) for stateless Cloud Run + Secret Manager + Firestore deployment.
