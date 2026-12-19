# Manual Steps Required by Repository Owner

1. **Rotate Secrets & Purge Archive/History (Phase 1)**
   - Rotate `GEMINI_API_KEY` in Google AI Studio / Google Cloud Console (an `.env` file was included in the project archive).
   - Regenerate `SECRET_KEY` and `HASH_SALT` (at least 32 cryptographically random characters each):
     ```bash
     python3 -c "import secrets; print('SECRET_KEY=' + secrets.token_urlsafe(48)); print('HASH_SALT=' + secrets.token_urlsafe(48))"
     ```
   - Purge `.env` from any external backup/archive (`trustx-ai.zip`) and, if pushing to a new or shared remote where `.env` ever existed in prior history, follow `SECURITY_ROTATION.md` (`git filter-repo`).

2. **Enable Google Cloud APIs & Create Artifact Registry (Phase 7)**
   ```bash
   export PROJECT_ID="trustx-ai"
   export REGION="asia-south1"
   gcloud config set project "$PROJECT_ID"
   gcloud services enable run.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com firestore.googleapis.com iamcredentials.googleapis.com
   gcloud artifacts repositories create trustx-ai --repository-format=docker --location="$REGION" --description="TrustX AI container images"
   ```

3. **Create Runtime Service Account & Set Secret Manager Secrets (Render / Cloud Run)**
   ```bash
   gcloud iam service-accounts create trustx-ai-runner --display-name="TrustX AI Cloud Run Runtime"
   gcloud projects add-iam-policy-binding "$PROJECT_ID" --member="serviceAccount:trustx-ai-runner@${PROJECT_ID}.iam.gserviceaccount.com" --role="roles/datastore.user"

   # Store rotated secret values in Secret Manager (never commit these values)
   printf '%s' "$NEW_SECRET_KEY" | gcloud secrets create trustx-secret-key --data-file=-
   printf '%s' "$NEW_HASH_SALT" | gcloud secrets create trustx-hash-salt --data-file=-
   printf '%s' "$NEW_GEMINI_API_KEY" | gcloud secrets create trustx-gemini-api-key --data-file=-

   for s in trustx-secret-key trustx-hash-salt trustx-gemini-api-key; do
     gcloud secrets add-iam-policy-binding "$s" --member="serviceAccount:trustx-ai-runner@${PROJECT_ID}.iam.gserviceaccount.com" --role="roles/secretmanager.secretAccessor"
   done
   ```

4. **Build, Deploy Cloud Run Service & Firebase Hosting Rewrites**
   ```bash
   # Build and push container image
   gcloud builds submit --tag "${REGION}-docker.pkg.dev/${PROJECT_ID}/trustx-ai/trustx-ai-api:v1.0.0" .

   # Deploy stateless Cloud Run service (asia-south1, 2Gi, 1 vCPU, concurrency 8, min 0, max 3)
   gcloud run deploy trustx-ai-api \
     --image="${REGION}-docker.pkg.dev/${PROJECT_ID}/trustx-ai/trustx-ai-api:v1.0.0" \
     --region="$REGION" \
     --platform=managed \
     --allow-unauthenticated \
     --service-account="trustx-ai-runner@${PROJECT_ID}.iam.gserviceaccount.com" \
     --memory=2Gi \
     --cpu=1 \
     --concurrency=8 \
     --timeout=300 \
     --min-instances=0 \
     --max-instances=3 \
     --cpu-throttling \
     --set-env-vars="APP_ENV=production,ALLOW_DEMO_AUTH=false,DEBUG=false,STORAGE_BACKEND=firestore,RATE_LIMIT_BACKEND=firestore,SYNC_VIDEO_JOBS=true,FIREBASE_PROJECT_ID=${PROJECT_ID},FIREBASE_APP_CHECK_ENFORCE=true,PUBLIC_APP_URL=https://${PROJECT_ID}.web.app,CORS_ORIGINS=https://${PROJECT_ID}.web.app,https://${PROJECT_ID}.firebaseapp.com,https://localhost,capacitor://localhost" \
     --set-secrets="SECRET_KEY=trustx-secret-key:latest,HASH_SALT=trustx-hash-salt:latest,GEMINI_API_KEY=trustx-gemini-api-key:latest"

   # Build frontend and deploy Firebase Hosting rewrites (/api/**, /verify/**, /share/** -> Cloud Run)
   (cd frontend && npm ci && npm run build)
   npx -y firebase-tools@latest deploy --only hosting --project "$PROJECT_ID" --non-interactive
   ```

5. **Smoke Test Live Deployment & Delete Deprecated `render.yaml`**
   ```bash
   curl -fsS "https://${PROJECT_ID}.web.app/api/health/live"
   curl -fsS "https://${PROJECT_ID}.web.app/api/health/ready"
   curl -i -sS -A "WhatsApp/2.23.20.0" "https://${PROJECT_ID}.web.app/share/verify/VTOK-TEST" | head -n 30
   # Once confirmed working, delete render.yaml and pause/delete the old Render service.
   ```

6. **Configure GCP Billing Budget Alert**
   - Follow [docs/COST.md](docs/COST.md) in **Google Cloud Console -> Billing -> Budgets & alerts** (recommended $5/month alert at 50%, 90%, 100%).

7. **Verify Live OpenGraph Social Previews**
   - Test `https://trustx-ai.web.app/` and `https://trustx-ai.web.app/share/verify/<TOKEN>` in Facebook Sharing Debugger (`https://developers.facebook.com/tools/debug/`).
   - Paste a live verification URL into WhatsApp ("Message yourself") to verify the preview card renders with zero PII (append a cache-busting query if updating an image later).

8. **Google Sign-In, Firestore Migration & Officer Login Setup (Latest Release)**
   1. **Enable Google Sign-In in Firebase Console:** Go to **Firebase Console -> Authentication -> Sign-in method**, enable **Google**, and set the project support email.
   2. **Verify Authorized Domains:** Under **Authentication -> Settings -> Authorized domains**, confirm `trustx-ai.web.app` (and `trustx-ai.firebaseapp.com`) are listed.
   3. **Android Fingerprints & Native Plugin:** In **Firebase Project Settings -> Your apps (Android)**, add your debug/release **SHA-1** and **SHA-256** fingerprints and download the updated `google-services.json` into `frontend/android/app/`. Install `@capacitor-firebase/authentication` in `frontend/` and run `npx cap sync android` before building the APK.
   4. **Set Production Persistence Secrets on Render:** Set `FIREBASE_SERVICE_ACCOUNT_JSON` (raw service-account JSON in a secret env var), `SECRET_KEY`, `HASH_SALT`, `HASH_SALT_VERSION=v1` (and `HASH_SALT_PREVIOUS` when rotating), `STORAGE_BACKEND=firestore`, `BLOB_STORAGE_BACKEND=firebase_storage`, and `FIREBASE_STORAGE_BUCKET=trustx-ai.firebasestorage.app` in Render Dashboard.
   5. **Migrate Legacy JSON Data & Uploads (Dry-Run First):**
      ```bash
      python3 scripts/migrate_json_to_firestore.py --data-dir data --default-owner-uid <TARGET_OFFICER_OR_ADMIN_UID> --migrate-files
      # Review the dry-run summary carefully, then commit with --apply:
      python3 scripts/migrate_json_to_firestore.py --data-dir data --default-owner-uid <TARGET_OFFICER_OR_ADMIN_UID> --migrate-files --apply
      ```
      Take an export backup afterward with `python3 scripts/export_backup.py --source firestore`.
   6. **Bootstrap First Officer / Admin & Verify Both Login Paths:** Set `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD` (12+ chars, upper/lower/digit/symbol), and `INITIAL_ADMIN_NAME` for the first production boot, remove them once created, promote any additional staff via `POST /api/admin/users/{user_id}/role`, and test both the main Applicant login (email + Google) and the **Officer login** popup (confirming applicant accounts are rejected).
