# TrustX AI — Architecture & Technical Guide

TrustX AI is a multi-modal digital trust and identity verification platform built on FastAPI (Python 3.12), React 19 + TypeScript + Vite + Tailwind CSS, Capacitor Android, Firebase Auth / App Check / Firestore, and an immutable SHA-256 audit chain.

---

## System Topology

```mermaid
flowchart LR
    Client["Web SPA / Capacitor Android"] -->|HTTPS + Bearer JWT + App Check| Hosting["Firebase Hosting"]
    Hosting -->|"/api/**, /verify/**, /share/**"| API["FastAPI Backend"]

    subgraph "API Routers (app/api/)"
        API --> RHealth["routes/health.py & media_endpoints.py"]
        API --> RAuth["routes/auth.py (JWT, Refresh, Lockout)"]
        API --> RAssess["routes/assess.py (Assess, Files, Docs)"]
        API --> RCases["routes/cases.py (Queue, Decisions, Reports)"]
        API --> RConfig["routes/config.py (Lock-Protected Calibration)"]
        API --> RAudit["routes/audit.py (Hash Chain & Verify)"]
        API --> RPortal["portal_endpoints.py (Applicant & OG Previews)"]
    end

    subgraph "Forensic & AI Engines (app/engines/ & app/services/)"
        RAssess --> Doc["doc_forensics.py (ELA, Noise, 2D-FFT, PDF)"]
        RAssess --> Bio["biometric_engine.py (Cosine Match, Passive Liveness)"]
        RAssess --> Ctx["context_engine.py (Behavioral Telemetry)"]
        RAssess --> ID["identity_verification_engine.py (Cross-Field)"]
        Doc & Bio & Ctx & ID --> Fusion["fusion_engine.py (Reads CalibrationConfig)"]
        RAssess --> Gemini["gemini_ai_service.py (Explicit Graceful Degradation)"]
    end

    subgraph "Persistence Abstraction (app/core/storage.py)"
        Repo["StorageRepository"] --> JsonRepo["JsonStorageRepository (Atomic + flock)"]
        Repo --> FsRepo["FirestoreStorageRepository (Production ADC)"]
    end

    RCases & RAudit & RPortal --> Repo
```

---

## Backend Module Structure

- **`app/api/routes/`**: Modular routers aggregated in `app/api/endpoints.py`:
  - `health.py`: `/api/health/live` (instant startup/liveness probe), `/api/health`, `/api/health/ready` (reporting `storage`, `gemini`, `ocr`, `audit_chain`), App Check verification.
  - `auth.py`: `/api/auth/register`, `login`, `refresh`, `me`, `logout`, `forgot-password`, `reset-password` with IP + normalized-email lockout and JWT revocation.
  - `assess.py`: Protected `/api/files/{kind}/{filename}`, `/api/assess`, `/api/verify/cross-field`, and `/api/documents/*`.
  - `cases.py`: Officer queue `/api/dashboard`, `/api/cases*`, `/api/cases/{id}/decision`, `/api/cases/{id}/evidence`, `/api/reports/generate`.
  - `config.py`: Admin-only `/api/config` backed by lock-protected `CalibrationConfig` (`app/core/calibration.py`) without mutating global `settings`.
  - `audit.py`: Officer `/api/audit/chain` and rate-limited read-only `/api/audit/verify`.
  - `synthetic.py`: Synthetic scenarios and DigiLocker simulator strictly gated to authenticated officers in `academic_demo` mode.
- **`app/core/`**:
  - `storage.py`: Repository abstraction selected via `STORAGE_BACKEND=json|firestore` with atomic `os.replace` writes and `fcntl` locks for local JSON and append-only ordered audit blocks in Firestore.
  - `calibration.py`: Lock-protected runtime weights/threshold snapshots read per fusion call.
  - `rate_limiter.py`: `RateLimiterBackend` interface (`InMemoryRateLimiterBackend`, `FirestoreRateLimiterBackend` for stateless Cloud Run, and `RedisRateLimiterBackend` hook).
  - `file_security.py`: Magic-byte verification, `Image.MAX_IMAGE_PIXELS` bomb protection, GPS EXIF stripping, unguessable filenames, and path traversal containment.

---

## Frontend Architecture

- **Design System (`frontend/src/design/tokens.ts`, `frontend/src/index.css`)**:
  - 8-pt spacing scale, predictable type hierarchy, single Indigo brand accent, Slate neutrals, WCAG 2.2 AA verified contrast in both light and dark modes, crisp flat data shells (`.tx-data-shell`), and `prefers-reduced-motion` support.
- **Role-Separated Portals**:
  - **Applicant Portal (`ApplicantPortal.tsx`, `ApplicantVerificationWizard.tsx`)**: 4-step guided capture wizard with live framing checks, automatic `localStorage` draft saving/resumption, plain non-jargon language, status timeline, and certificate/QR sharing (`ShareCredentialCard.tsx`).
  - **Officer Console (`App.tsx`, `CaseDetailModal.tsx`, `CommandPalette.tsx`)**: Priority work queue sorted by risk and age, clickable KPI filters, `Cmd/Ctrl+K` keyboard palette, two-pane evidence vs `"Why this score?"` view with 95% confidence intervals, expandable technical details, and a sticky human decision bar.
- **Performance & Accessibility**:
  - Route/tab-level `React.lazy` splitting plus dynamic imports for `pdfjs-dist` and `tesseract.js` keep initial entry JavaScript under 250 KB gzipped.
  - Semantic landmarks (`<header>`, `<nav>`, `<main>`), skip-to-content link, modal focus trapping, `aria-live` announcements, and icon+label risk badges ensure WCAG 2.2 AA compliance.
