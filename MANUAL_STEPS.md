# Manual Steps Required by Repository Owner

1. **Rotate Secrets & Purge Archive/History (Phase 1)**
   - Rotate `GEMINI_API_KEY` in Google AI Studio / Google Cloud Console (an `.env` file was included in the project archive).
   - Regenerate `SECRET_KEY` and `HASH_SALT` (at least 32 cryptographically random characters each; e.g., `python3 -c "import secrets; print(secrets.token_urlsafe(48))"`).
   - Purge `.env` from any external backup/archive (`trustx-ai.zip`) and, if pushing to a new or shared remote where `.env` ever existed in prior history, follow `SECURITY_ROTATION.md` (`git filter-repo`).
2. **Set Runtime Secrets in Hosting / Cloud Run** (commands listed in Phase 7 output).
3. **Run Cloud Run & Firebase Hosting Deploy Commands** (commands listed in Phase 7 output — not executed automatically).
4. **Configure GCP Billing Budget Alert** (see `docs/COST.md` prepared in Phase 7).
5. **Verify Live OpenGraph Social Previews**
   - Test `https://trustx-ai.web.app/` and `https://trustx-ai.web.app/share/verify/<TOKEN>` in Facebook Sharing Debugger (`https://developers.facebook.com/tools/debug/`).
   - Paste a live verification URL into WhatsApp ("Message yourself") to verify the preview card renders with zero PII.
