#!/usr/bin/env python3
"""
TrustX AI - Collection Backup Export Script

Exports all operational collections (cases, documents, media_reports, media_jobs,
users with password hashes preserved only if requested, verifications,
verification_tokens, certificates, file_owners, email_outbox, and audit_chain)
to a single JSON backup file for disaster recovery.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys
import time
from typing import Any, Dict, List

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

LIST_COLLECTIONS = (
    "cases",
    "documents",
    "media_reports",
    "media_jobs",
    "users",
    "verifications",
    "email_outbox",
    "file_owners",
)

MAPPING_COLLECTIONS = (
    "verification_tokens",
    "certificates",
    "reset_tokens",
)


def export_all_collections(
    *,
    repo: Any = None,
    source: str = "auto",
    include_sensitive_auth: bool = False,
) -> Dict[str, Any]:
    if repo is None:
        if source == "firestore":
            from app.core.storage import FirestoreStorageRepository

            repo = FirestoreStorageRepository()
        elif source == "json":
            from app.core.storage import JsonStorageRepository

            repo = JsonStorageRepository()
        else:
            from app.core.storage import get_storage_backend

            repo = get_storage_backend()

    collections: Dict[str, Any] = {}
    for col in LIST_COLLECTIONS:
        items = repo.load_list(col)
        if col == "users" and not include_sensitive_auth:
            sanitized: List[Dict[str, Any]] = []
            for u in items:
                if isinstance(u, dict):
                    copy = {k: v for k, v in u.items() if k != "password_hash"}
                    sanitized.append(copy)
            items = sanitized
        collections[col] = items

    for col in MAPPING_COLLECTIONS:
        if col == "reset_tokens" and not include_sensitive_auth:
            collections[col] = {}
            continue
        collections[col] = repo.load_mapping(col)

    audit_chain = repo.load_audit_chain()
    return {
        "exported_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "backend": getattr(repo, "backend_name", "unknown"),
        "counts": {
            **{k: len(v) for k, v in collections.items()},
            "audit_chain": len(audit_chain),
        },
        "collections": collections,
        "audit_chain": audit_chain,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Export all TrustX AI collections to a JSON backup file.")
    parser.add_argument(
        "--source",
        choices=("auto", "firestore", "json"),
        default="auto",
        help="Storage backend to export from (default: auto)",
    )
    parser.add_argument(
        "--output",
        default="",
        help="Output JSON file path (default: backups/trustx_backup_<timestamp>.json)",
    )
    parser.add_argument(
        "--include-sensitive-auth",
        action="store_true",
        help="Include user password hashes and reset tokens in backup",
    )
    args = parser.parse_args()

    payload = export_all_collections(
        source=args.source,
        include_sensitive_auth=bool(args.include_sensitive_auth),
    )
    ts = time.strftime("%Y%m%d_%H%M%S", time.gmtime())
    out_path = Path(args.output) if args.output else (REPO_ROOT / "backups" / f"trustx_backup_{ts}.json")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    print(
        json.dumps(
            {
                "output": str(out_path),
                "backend": payload["backend"],
                "exported_at": payload["exported_at"],
                "counts": payload["counts"],
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
