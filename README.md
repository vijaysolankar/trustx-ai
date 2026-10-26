<div align="center">

# 🛡️ TrustX AI — Multi-Modal Sovereign Digital Trust & Identity Verification System

**Zero-Trust Identity Verification, Document Forensics, Biometric Liveness, and Immutable Cryptographic Audit Ledger**

[![Backend CI](https://img.shields.io/badge/Pytest-45%20Passed-emerald.svg)](tests/)
[![Frontend CI](https://img.shields.io/badge/Vitest-15%20Passed-blue.svg)](frontend/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict%20Zero--Errors-blue.svg)](frontend/)
[![Production Live](https://img.shields.io/badge/Firebase%20Hosting-Live%20Production-green.svg)](https://trustx-ai.web.app)
[![License](https://img.shields.io/badge/License-Proprietary%20%2F%20Research-purple.svg)](LICENSE)

[**Live Production App**](https://trustx-ai.web.app) • [**API Documentation**](http://127.0.0.1:8000/docs) • [**Architecture Guide**](docs/ARCHITECTURE.md)

</div>

---

## 📌 Executive Overview

**TrustX AI** is an enterprise-grade, privacy-first, multi-modal identity verification and media authenticity verification platform. It protects high-stakes digital onboarding flows against sophisticated synthetic fraud, generative deepfakes, document tampering, credential replay attacks, and identity contradictions.

### Core Architecture Pillars

1. **Document Forensics & Tamper Detection:**
   - Error Level Analysis (ELA) compression artifact analysis
   - High-frequency 2D Fast Fourier Transform (FFT) manipulation detection
   - Laplacian edge blur and quality distribution scoring
   - Metadata & EXIF anomaly inspection
   - PDF cryptographic certificate and signature verification

2. **Biometric Liveness & Facial Matching:**
   - Multi-scale cosine similarity face embeddings
   - Passive anti-spoofing via chromatic distribution and Moire screen replay detection
   - 3D facial geometry consistency analysis

3. **Multi-Document Cross-Field Verification:**
   - 5-dimensional reconciliation: Name normalization (Levenshtein & token sort), Date of Birth parsing, Identifier matching, Quality scoring, and Cross-Document contradictions
   - Sovereign DigiLocker federated verification simulation

4. **Deepfake & Media Authenticity Analysis:**
   - Generative AI artifact detection (Diffusion model fingerprints, GAN high-frequency anomalies)
   - C2PA Content Credentials provenance inspection
   - ELA visual heatmap generation
   - Asynchronous batch video frame forensic inspection

5. **Cryptographic SHA-256 Audit Ledger:**
   - Immutable block-chained audit ledger recording all decisions, overrides, and raw model inference hashes
   - Continuous chain-integrity verification preventing tampering with historical adjudications

6. **Explainable AI (XAI) & Human-In-The-Loop (HITL):**
   - Five-tier weighted fusion score (0–100)
   - Detailed waterfall attribution explaining risk factors
   - Configurable risk thresholds (Fast-Track, Moderate Review, High-Risk Escalation)

---

## 🚀 Live Demo & Endpoints

- **Live Production Web UI:** [https://trustx-ai.web.app](https://trustx-ai.web.app)
- **Local API Swagger Docs:** `http://127.0.0.1:8000/docs`
- **ReDoc Interactive Docs:** `http://127.0.0.1:8000/redoc`

---

## 🛠️ System Architecture

```mermaid
flowchart TD
    Client[Web & Mobile Clients] -->|HTTPS / REST| API[FastAPI Orchestrator]
    
    subgraph "Forensic & Verification Engines"
        API --> DocEng[Document Forensics Engine]
        API --> BioEng[Biometric Liveness Engine]
        API --> IdEng[Cross-Field Identity Engine]
        API --> MedEng[Media Authenticity Engine]
        API --> CtxEng[Contextual Integrity Engine]
    end

    subgraph "Aggregation & Audit"
        DocEng & BioEng & IdEng & MedEng & CtxEng --> Fusion[Multi-Modal Fusion Engine]
        Fusion --> XAI[XAI Waterfall & Risk Tiering]
        XAI --> Ledger[(SHA-256 Cryptographic Audit Ledger)]
        XAI --> Store[(Persistent Case Store)]
    end

    Store --> Client
```

---

## 📦 Directory Structure

```text
trustx-ai/
├── app/                        # FastAPI Backend Application
│   ├── api/                    # REST API Endpoints (/api/assess, /api/cases, /api/media, etc.)
│   │   ├── endpoints.py        # Core case, config, audit & verification routes
│   │   └── media_endpoints.py  # Deepfake, C2PA & media authenticity routes
│   ├── core/                   # Application Infrastructure & Persistence
│   │   ├── auth.py             # Role-based access control & token verification
│   │   ├── case_store.py       # Thread-safe persistent JSON case registry
│   │   ├── config.py           # System settings, weights & threshold configs
│   │   ├── document_store.py   # Document storage & metadata tracking
│   │   ├── media_store.py      # Media forensics job queue & report registry
│   │   └── user_store.py       # User credentials & session tokens
│   ├── engines/                # AI/ML & Forensic Analysis Engines
│   │   ├── audit_chain.py      # SHA-256 blockchain-style audit ledger
│   │   ├── biometric_engine.py # Facial matching, liveness & Moire detection
│   │   ├── context_engine.py   # Device, IP & behavioral telemetry analysis
│   │   ├── doc_forensics.py    # ELA, Laplacian noise, EXIF & PDF inspection
│   │   ├── fusion_engine.py    # Weighted multi-modal fusion & XAI waterfall
│   │   └── identity_verification_engine.py # Cross-field 5-dimension reconciler
│   ├── models/                 # Pydantic Data Models & Schemas
│   │   └── schemas.py
│   └── synthetic/              # Benchmark personas & synthetic sample generator
│       └── dataset_generator.py
├── data/                       # Local Storage (Cases, Audit Blocks, Seeded Personas)
├── docs/                       # Architectural & Technical Specifications
├── frontend/                   # Modern React 19 + TypeScript + Vite + Tailwind CSS + Capacitor
│   ├── src/
│   │   ├── components/         # Modular Component Library
│   │   │   ├── ai/             # AI Benchmarks & Audit Ledger Viewer
│   │   │   ├── auth/           # Login & Session Management
│   │   │   ├── cases/          # Case Registry & Case Detail Modal
│   │   │   ├── dashboard/      # Trust score gauges, metrics, charts
│   │   │   ├── layout/         # Header, Global Search, Collapsible Sidebar
│   │   │   ├── media/          # Media Upload Hub, ELA Heatmaps, C2PA Viewer
│   │   │   ├── ui/             # GlassCard, StatusBadge, Toast, Modal
│   │   │   ├── verification/   # Verification Upload & Sovereign DigiLocker
│   │   │   └── views/          # Reports & Settings Views
│   │   ├── context/            # ThemeContext (Light / Dark / System modes)
│   │   ├── api.ts              # Resilient API Client with offline fallbacks
│   │   ├── types.ts            # Complete TypeScript Domain Interfaces
│   │   ├── App.tsx             # Root Application Orchestrator
│   │   └── main.tsx            # Application Entrypoint
│   ├── capacitor.config.ts     # Mobile packaging configuration
│   └── tailwind.config.js      # Semantic theme design tokens
├── tests/                      # Automated Verification Suites
│   ├── test_api.py             # API endpoints & case search tests
│   ├── test_auth_and_docs.py   # RBAC & document forensics tests
│   ├── test_identity_verification.py # Cross-field matching tests
│   ├── test_media_authenticity.py    # Deepfake & C2PA tests
│   └── test_security_and_validation.py # File safety & boundary tests
├── main.py                     # Backend server entrypoint
├── requirements.txt            # Python dependencies
└── pytest.ini                  # Pytest configuration
```

---

## ⚡ Quickstart Guide

### Prerequisites
- **Python:** 3.11 or 3.12
- **Node.js:** >= 18.x
- **npm:** >= 9.x

### 1. Backend Setup & Run

```bash
# Navigate to the repository
cd trustx-ai

# Activate Python virtual environment
source venv/bin/activate

# Install dependencies (if not already installed)
pip install -r requirements.txt

# Start FastAPI development server
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```
*API Swagger Documentation is now available at `http://127.0.0.1:8000/docs`.*

### 2. Frontend Setup & Run

```bash
# Navigate to frontend directory
cd trustx-ai/frontend

# Install dependencies (if needed)
npm install

# Start Vite development server
npm run dev
```
*Web application is now running at `http://localhost:5173`.*

### 3. Production Build & Deployment

```bash
# Build production bundle
cd trustx-ai/frontend
npm run build

# Deploy to Firebase Hosting
cd trustx-ai
firebase deploy --only hosting
```

---

## 🧪 Testing & Quality Assurance

TrustX AI includes automated test suites covering backend APIs, AI forensics engines, security boundaries, and responsive frontend components.

### Run Backend Tests (Pytest)
```bash
cd trustx-ai
./venv/bin/pytest tests/ -v
```
**Results:** `45 passed, 0 failed in 23.00s`

### Run Frontend Tests (Vitest)
```bash
cd trustx-ai/frontend
npm test -- --run
```
**Results:** `15 passed, 0 failed in 9.93s`

### Run TypeScript Compilation & Strict Typecheck
```bash
cd trustx-ai/frontend
npx tsc --noEmit
```
**Results:** `Zero type errors`

---

## 🔒 Security, Privacy & Ethical AI Standards

- **Zero-Trust Input Validation:** Rigorous magic-number binary signature checking prevents MIME-spoofing and blocks executable payloads (`.exe`, `.sh`, `.bat`).
- **Strict Size Limits:** Multi-tier file size ceilings (15MB document ceiling, 100MB media ceiling).
- **Cryptographic Immutability:** Decisions and audit blocks are sealed with SHA-256 chaining. If any record in `data/audit/audit_chain.json` is modified retroactively, the verification endpoint `/api/audit/verify` identifies the tampering and pinpoints the exact index.
- **Ethical Human-In-The-Loop (HITL):** High-stakes cases with scores below the configured threshold or exhibiting cross-document contradictions automatically escalate to qualified human trust officers.
- **Truthful Telemetry:** The platform never fabricates model results or claims an AI engine is operational when credentials or connections are unavailable.

---

## 📄 License & Attribution

Developed by the **TrustX AI Engineering Team**. Licensed for academic, enterprise evaluation, and forensic research purposes.
