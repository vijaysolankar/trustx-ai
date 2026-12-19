# Security Secret Rotation & History Hygiene Guide

An `.env` file containing runtime credentials (`GEMINI_API_KEY`, `SECRET_KEY`, `HASH_SALT`) was shipped alongside the project archive (`trustx-ai.zip`). Although `.env` is ignored by `.gitignore` and is not present in the current git commits (`git log --oneline -- .env` is empty), you should treat those credentials as exposed and rotate them before production use:

1. **Rotate Gemini API Key**
   - Open Google AI Studio / Google Cloud Console -> Credentials.
   - Revoke or delete the previous `GEMINI_API_KEY` and generate a new restricted key.

2. **Regenerate Application Signing & Salt Secrets**
   ```bash
   python3 -c "import secrets; print('SECRET_KEY=' + secrets.token_urlsafe(48)); print('HASH_SALT=' + secrets.token_urlsafe(48))"
   ```
   - Update your local `.env` (never commit it) and update Secret Manager / hosting environment variables.
   - **Important (`HASH_SALT` and `SECRET_KEY` Stability):** Do not rotate `HASH_SALT` in place without preserving lookup compatibility.
     - Whenever rotating `HASH_SALT`, increment `HASH_SALT_VERSION` (e.g. `v2`) and append the previous salt to `HASH_SALT_PREVIOUS` (comma-separated) so historical audit-ledger block verification and salted document-number lookups continue to succeed.
     - Similarly, keep prior signing keys in `SECRET_KEY_PREVIOUS` during transition, or run a dedicated re-hash migration before retiring `HASH_SALT_PREVIOUS`.

3. **Purge Any Historical Copies (If Pushing to a Shared Remote)**
   If any older mirror or fork ever committed `.env`, purge it with `git filter-repo` before pushing:
   ```bash
   pip install git-filter-repo
   git filter-repo --invert-paths --path .env --force
   ```
   Then remove `.env` from any shared archive (`trustx-ai.zip`).
