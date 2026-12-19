#!/usr/bin/env python3
"""
TrustX AI - Dry-Run-First JSON-to-Firestore & Firebase Storage Migration Script

Imports legacy JSON stores from DATA_DIR into Cloud Firestore (`trustx_*` collections)
and optionally uploads local files in UPLOAD_DIR into private Firebase Storage.
Maps legacy demo/unowned records (`owner_uid` is None/empty or a known demo UID) to
a target `--default-owner-uid` (or custom `--map-owner OLD=NEW` pairs) while keeping
real non-demo `owner_uid` values immutable.

Default mode is DRY-RUN (reads and prints planned changes without writing anything).
Pass `--apply` to execute writes against Firestore / Firebase Storage.
"""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import sys
from typing import Any, Dict, List, Optional, Tuple

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

LEGACY_DEMO_UIDS = {
    "",
    "USR-ACHEN-9921",
    "USR-BB458C34",
    "USR-ADMIN-0001",
}

LIST_COLLECTIONS: Tuple[Tuple[str, str, Tuple[str, ...]], ...] = (
    ("cases", "cases.json", ("case_id", "id")),
    ("documents", "documents.json", ("document_id", "id")),
    ("media_reports", "media_reports.json", ("report_id", "analysis_id", "id")),
    ("media_jobs", "media_jobs.json", ("job_id", "id")),
    ("users", "users.json", ("id", "firebase_uid")),
    ("verifications", "verifications.json", ("application_id", "id")),
    ("email_outbox", "email_outbox.json", ("email_id", "id")),
)

MAPPING_COLLECTIONS: Tuple[Tuple[str, str], ...] = (
    ("verification_tokens", "verification_tokens.json"),
    ("certificates", "certificates.json"),
    ("reset_tokens", "reset_tokens.json"),
)


def _load_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def _resolve_mapped_owner(
    existing_owner: Optional[str],
    default_owner_uid: str,
    owner_map: Dict[str, str],
) -> Tuple[Optional[str], bool]:
    clean = (existing_owner or "").strip()
    if clean in owner_map:
        mapped = owner_map[clean]
        return mapped, mapped != existing_owner
    if not clean or clean in LEGACY_DEMO_UIDS:
        if default_owner_uid:
            return default_owner_uid, True
        return existing_owner, False
    return existing_owner, False


def _extract_doc_id(rec: Dict[str, Any], id_keys: Tuple[str, ...], idx: int) -> str:
    for k in id_keys:
        if rec.get(k):
            return str(rec[k])
    return f"item_{idx}"


def _guess_mime(path: Path) -> str:
    ext = path.suffix.lower()
    return {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".webp": "image/webp",
        ".pdf": "application/pdf",
        ".mp4": "video/mp4",
        ".mov": "video/quicktime",
        ".webm": "video/webm",
    }.get(ext, "application/octet-stream")


def run_migration(
    *,
    data_dir: Path,
    default_owner_uid: str,
    owner_map: Dict[str, str],
    apply: bool = False,
    migrate_files: bool = False,
    firestore_repo: Any = None,
    blob_storage: Any = None,
) -> Dict[str, Any]:
    if apply and firestore_repo is None:
        from app.core.storage import FirestoreStorageRepository

        firestore_repo = FirestoreStorageRepository()
    if apply and migrate_files and blob_storage is None:
        from app.core.blob_storage import FirebaseBlobStorage

        blob_storage = FirebaseBlobStorage()

    summary: Dict[str, Any] = {
        "mode": "APPLY" if apply else "DRY_RUN",
        "data_dir": str(data_dir),
        "default_owner_uid": default_owner_uid,
        "collections": {},
        "audit_blocks": 0,
        "file_owners_mapped": 0,
        "files_queued": 0,
        "sample_owner_changes": [],
    }

    # 1. List-backed collections
    for col_name, filename, id_keys in LIST_COLLECTIONS:
        raw = _load_json(data_dir / filename, [])
        records = raw if isinstance(raw, list) else []
        remapped_count = 0
        for idx, rec in enumerate(records):
            if not isinstance(rec, dict):
                continue
            item = dict(rec)
            doc_id = _extract_doc_id(item, id_keys, idx)
            if col_name in ("cases", "documents", "media_reports", "media_jobs"):
                new_owner, changed = _resolve_mapped_owner(
                    item.get("owner_uid"), default_owner_uid, owner_map
                )
                if changed:
                    remapped_count += 1
                    if len(summary["sample_owner_changes"]) < 15:
                        summary["sample_owner_changes"].append(
                            {
                                "collection": col_name,
                                "doc_id": doc_id,
                                "from": item.get("owner_uid"),
                                "to": new_owner,
                            }
                        )
                    item["owner_uid"] = new_owner
            elif col_name == "verifications":
                cur_owner = item.get("owner_uid") or item.get("applicant_uid")
                new_owner, changed = _resolve_mapped_owner(cur_owner, default_owner_uid, owner_map)
                if changed and new_owner:
                    remapped_count += 1
                    item["owner_uid"] = new_owner
                    item["applicant_uid"] = new_owner
            if apply and firestore_repo is not None:
                firestore_repo.upsert_item(col_name, doc_id, item, id_field=id_keys[0])

        summary["collections"][col_name] = {
            "records": len(records),
            "owners_remapped": remapped_count,
        }

    # 2. Mapping-backed collections
    for col_name, filename in MAPPING_COLLECTIONS:
        raw = _load_json(data_dir / filename, {})
        mapping = raw if isinstance(raw, dict) else {}
        if apply and firestore_repo is not None:
            for k, v in mapping.items():
                firestore_repo.upsert_item(
                    col_name,
                    str(k),
                    v if isinstance(v, dict) else {"value": v},
                )
        summary["collections"][col_name] = {"records": len(mapping), "owners_remapped": 0}

    # 3. File owners mapping
    raw_owners = _load_json(data_dir / "file_owners.json", {})
    file_owners = raw_owners if isinstance(raw_owners, dict) else {}
    remapped_files = 0
    resolved_file_owners: Dict[str, str] = {}
    for fname, owner in file_owners.items():
        new_owner, changed = _resolve_mapped_owner(str(owner or ""), default_owner_uid, owner_map)
        if changed:
            remapped_files += 1
        final_owner = str(new_owner or default_owner_uid or "")
        resolved_file_owners[fname] = final_owner
        if apply and firestore_repo is not None and final_owner:
            firestore_repo.upsert_item(
                "file_owners",
                fname,
                {"id": fname, "owner_uid": final_owner},
            )
    summary["file_owners_mapped"] = remapped_files
    summary["collections"]["file_owners"] = {
        "records": len(file_owners),
        "owners_remapped": remapped_files,
    }

    # 4. Append-only Audit Chain
    audit_path = data_dir / "audit" / "audit_chain.json"
    raw_chain = _load_json(audit_path, [])
    chain = raw_chain if isinstance(raw_chain, list) else []
    chain.sort(key=lambda b: int(b.get("index", 0)))
    if apply and firestore_repo is not None:
        existing_blocks = {int(b.get("index", -1)) for b in firestore_repo.load_audit_chain()}
        for block in chain:
            idx = int(block.get("index", 0))
            if idx not in existing_blocks:
                firestore_repo.append_audit_block(block)
    summary["audit_blocks"] = len(chain)

    # 5. Optional binary uploads -> Firebase Storage
    uploads_dir = data_dir / "uploads"
    files_to_upload: List[Tuple[str, str, Path]] = []
    if uploads_dir.exists():
        for path in sorted(uploads_dir.rglob("*")):
            if not path.is_file() or path.name.startswith("."):
                continue
            rel = path.relative_to(uploads_dir)
            kind = "media" if (len(rel.parts) > 1 and rel.parts[0] == "media") else "uploads"
            files_to_upload.append((kind, path.name, path))
    summary["files_queued"] = len(files_to_upload)
    if apply and migrate_files and blob_storage is not None:
        uploaded = 0
        for kind, fname, fpath in files_to_upload:
            owner = resolved_file_owners.get(fname) or default_owner_uid or None
            blob_storage.save_bytes(
                kind,
                fname,
                fpath.read_bytes(),
                content_type=_guess_mime(fpath),
                owner_uid=owner,
            )
            uploaded += 1
        summary["files_uploaded"] = uploaded

    return summary


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Migrate TrustX AI JSON stores and uploads to Firestore/Firebase Storage (dry-run by default)."
    )
    parser.add_argument("--data-dir", default="data", help="Path to local JSON data directory (default: data)")
    parser.add_argument(
        "--default-owner-uid",
        default="",
        help="Target owner_uid for legacy demo/unowned records (required when unowned records exist)",
    )
    parser.add_argument(
        "--map-owner",
        action="append",
        default=[],
        help="Explicit owner mapping OLD_UID=NEW_UID (repeatable)",
    )
    parser.add_argument(
        "--migrate-files",
        action="store_true",
        help="Also migrate local data/uploads/* files to private Firebase Storage",
    )
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Execute writes to Firestore/Storage (without --apply, runs in dry-run mode)",
    )
    args = parser.parse_args()

    owner_map: Dict[str, str] = {}
    for pair in args.map_owner:
        if "=" not in pair:
            print(f"Invalid --map-owner '{pair}'. Expected OLD=NEW.", file=sys.stderr)
            return 2
        old_uid, new_uid = pair.split("=", 1)
        owner_map[old_uid.strip()] = new_uid.strip()

    summary = run_migration(
        data_dir=Path(args.data_dir),
        default_owner_uid=args.default_owner_uid.strip(),
        owner_map=owner_map,
        apply=bool(args.apply),
        migrate_files=bool(args.migrate_files),
    )
    print(json.dumps(summary, indent=2))
    if not args.apply:
        print("\nDry-run complete. Re-run with --apply to commit changes.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
