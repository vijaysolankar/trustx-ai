# TrustX AI Architecture & Folder Structure

TrustX AI is a Multi-Modal Digital Trust & Identity Verification System combining Document Forensics, Biometric Liveness, Contextual Risk Analysis, Explainable AI (XAI), and a Cryptographic Audit Ledger.

```
trustx-ai/
├── app/                        # Backend Application Logic (FastAPI)
│   ├── api/                    # REST API Endpoints (/api/assess, /api/cases, /api/audit, etc.)
│   │   └── endpoints.py
│   ├── core/                   # Application Core Configurations & Persistence
│   │   ├── case_store.py       # Thread-safe persistent JSON case store
│   │   ├── config.py           # Environment settings, thresholds, and weights
│   │   └── security.py         # Cryptographic hashing & API security
│   ├── engines/                # Multi-modal detection & forensics engines
│   │   ├── audit_chain.py      # Immutable SHA-256 cryptographic audit ledger
│   │   ├── biometric_engine.py # Facial matching, frequency spectrum & passive liveness
│   │   ├── context_engine.py   # IP, device integrity, and keystroke dynamics
│   │   ├── doc_forensics.py    # Error Level Analysis (ELA), Laplacian noise, EXIF metadata
│   │   └── fusion_engine.py    # Weighted trust score aggregation & XAI waterfall
│   ├── models/                 # Pydantic data schemas
│   │   └── schemas.py
│   └── synthetic/              # Synthetic test specimens & scenario benchmark generator
│       └── dataset_generator.py
├── data/                       # Local data storage (cases, audit ledger, uploads)
│   ├── audit/                  # Persistent audit chain blocks
│   ├── synthetic_samples/      # Pre-generated benchmark ID credentials & selfies
│   └── uploads/                # Submitted verification media
├── docs/                       # Project documentation & architecture guides
│   └── ARCHITECTURE.md
├── frontend/                   # Modern React + TypeScript + Vite + Tailwind + Capacitor frontend
│   ├── android/                # Native Android Capacitor wrapper
│   ├── public/                 # Static web assets & icons
│   └── src/
│       ├── components/         # Modular Component System with barrel exports
│       │   ├── ai/             # AI engines, benchmarking, and audit ledger viewer
│       │   ├── cases/          # Case table and detailed review modal
│       │   ├── dashboard/      # Trust score gauges, metric cards, trend charts
│       │   ├── layout/         # Headers, sidebars, mobile drawer, notification drawer
│       │   ├── ui/             # GlassCard, StatusBadge, Toast, RadarChart, WaterfallChart
│       │   ├── verification/   # Verification upload form and DigiLocker integration
│       │   └── views/          # Reports, Settings, and Authentication views
│       ├── api.ts              # Frontend API client
│       ├── types.ts            # Frontend TypeScript models
│       ├── App.tsx             # Root application orchestrator
│       └── main.tsx            # React application entrypoint
├── scripts/                    # Developer scripts & utilities
│   └── run_dev.sh              # Start backend and frontend development servers
├── tests/                      # Pytest automated test suite
│   └── test_api.py
├── main.py                     # Backend server entrypoint
├── requirements.txt            # Python dependencies
└── pytest.ini                  # Pytest configuration
```
