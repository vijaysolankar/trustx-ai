# TrustX AI — Render Deployment Steps

Follow this checklist in order to deploy the TrustX AI backend (`trustx-ai-api`) on Render.

---

## 1. Push Your Branch to GitHub

Commit your local changes and push the target branch (`main`) to `origin`:

```bash
git status
git add -A
git commit -m "Prepare Render deployment configuration"
git push origin main
```

---

## 2. Set Environment Variables in Render

Open **Render Dashboard -> `trustx-ai-api` -> Environment** and configure the variables below.

### Required Secrets (Never commit these values)

1. **`SECRET_KEY`** *(Secret)* — Generate locally with:
   ```bash
   python3 -c "import secrets; print(secrets.token_urlsafe(48))"
   ```
2. **`HASH_SALT`** *(Secret)* — Generate a separate 48-byte random token with the same command (must be at least 32 characters and different from `SECRET_KEY`).
3. **`GEMINI_API_KEY`** *(Secret)* — Your rotated Google AI Studio / Gemini API key.
4. **`FIREBASE_SERVICE_ACCOUNT_JSON`** *(Secret)* — Full raw JSON of your Firebase Admin service account (from **Firebase Console -> Project Settings -> Service accounts -> Generate new private key**). Paste the JSON string directly into the Render environment variable; never commit a `.json` file to the repo.

### One-Time First Admin Bootstrap (Required on First Deploy)

Set these for your first startup to create the initial `System Administrator` account safely:

5. **`INITIAL_ADMIN_EMAIL`** — Valid administrator email address (e.g., `admin@your-domain.org`).
6. **`INITIAL_ADMIN_PASSWORD`** *(Secret)* — Strong password (at least **12 characters**, including uppercase, lowercase, digit, and special character; weak passwords are refused at startup).
7. **`INITIAL_ADMIN_NAME`** *(Optional)* — Display name (defaults to `System Administrator`).

> **After first boot:** Once you verify login as the new admin, remove `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` from the Render **Environment** tab.

### Non-Secret Settings (Pre-filled in `render.yaml`)

Verify these match your environment (if deploying without a Blueprint sync, add them in Render):

- `APP_ENV=production`
- `APP_NAME=TrustX AI`
- `APP_VERSION=1.0.0`
- `DEBUG=false`
- `ALLOW_DEMO_AUTH=false`
- `STORAGE_BACKEND=firestore`
- `RATE_LIMIT_BACKEND=firestore`
- `SYNC_VIDEO_JOBS=true`
- `FIREBASE_PROJECT_ID=trustx-ai`
- `FIREBASE_PROJECT_NUMBER=929833330216`
- `FIREBASE_APP_CHECK_ENFORCE=true`
- `FIREBASE_APP_CHECK_JWKS_URL=https://firebaseappcheck.googleapis.com/v1/jwks`
- `PUBLIC_APP_URL=https://trustx-ai.web.app`
- `CORS_ORIGINS=https://trustx-ai.web.app,https://trustx-ai.firebaseapp.com,https://localhost,capacitor://localhost`
- `GEMINI_MODEL=gemini-4-hydrogen`
- `GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite`
- `ENABLE_RAPIDOCR=false`
- `MAX_DOCUMENT_BYTES=52428800`
- `MAX_VIDEO_BYTES=157286400`
- `MAX_OCR_PDF_PAGES=50`
- `WEIGHT_DOCUMENT_FORENSICS=0.35`
- `WEIGHT_BIOMETRIC_LIVENESS=0.30`
- `WEIGHT_METADATA_INTEGRITY=0.15`
- `WEIGHT_CONTEXTUAL_BEHAVIOR=0.20`
- `THRESHOLD_LOW_RISK_FAST_TRACK=85.0`
- `THRESHOLD_MODERATE_RISK_REVIEW=60.0`
- `THRESHOLD_HIGH_RISK_FLAG=40.0`
- `MANDATORY_REVIEW_THRESHOLD=85.0`
- `ALLOW_AUTOMATED_REJECTION=false`
- `ALLOW_AUTOMATED_ACCEPTANCE=false`
- `SMTP_PORT=587`
- `SMTP_FROM_EMAIL=noreply@trustx-ai.org`
- `SMTP_FROM_NAME=TrustX AI Verification Authority`
- `SMTP_USE_TLS=true`
- `SUPPORT_CONTACT_EMAIL=support@trustx-ai.org`

### Optional Integration Variables (Set only if enabled)

- `GOOGLE_CLOUD_VISION_API_KEY` *(Secret)*
- `SMTP_HOST`, `SMTP_USERNAME`, `SMTP_PASSWORD` *(Secret)*
- `DIGILOCKER_CLIENT_ID`, `DIGILOCKER_CLIENT_SECRET` *(Secret)*, `DIGILOCKER_API_ENDPOINT`
- `REDIS_URL` *(Secret, only if `RATE_LIMIT_BACKEND=redis`)*

---

## 3. Deploy on Render

1. In **Render Dashboard -> `trustx-ai-api` -> Settings**, confirm:
   - **Branch:** `main`
   - **Runtime:** `Docker` (`./Dockerfile`)
   - **Health Check Path:** `/api/health/live`
2. Click **Manual Deploy -> Deploy latest commit** and wait for the Docker build and service startup logs to report live.

---

## 4. Test Live Endpoints with `curl`

Run these checks after the Render deploy turns green:

```bash
# 1. Keep-alive liveness probe (GET) -> expects HTTP 200 {"status":"ok"}
curl -i https://trustx-ai-api.onrender.com/api/health/live

# 2. Keep-alive liveness probe (HEAD) -> expects HTTP 200 with empty body
curl -I https://trustx-ai-api.onrender.com/api/health/live

# 3. Deep readiness probe (storage, Gemini, OCR, audit chain)
curl -sS https://trustx-ai-api.onrender.com/api/health/ready

# 4. Legacy health diagnostic endpoint
curl -sS https://trustx-ai-api.onrender.com/api/health
```

---

## 5. Set Up UptimeRobot (5-Minute Keep-Alive)

1. Log in to **UptimeRobot** (`https://uptimerobot.com`) and click **+ Add New Monitor**.
2. Set:
   - **Monitor Type:** `HTTP(s)`
   - **Friendly Name:** `TrustX AI Backend Keep-Alive`
   - **URL (or IP):** `https://trustx-ai-api.onrender.com/api/health/live`
   - **Monitoring Interval:** `5 minutes`
   - **Monitor Timeout:** `30 seconds`
3. Under **Advanced Settings** (optional):
   - **HTTP Method:** `HEAD` (or `GET` with Keyword check for `"ok"`).
   - **Authentication:** None.
4. Choose your alert contact(s) and click **Create Monitor**.
