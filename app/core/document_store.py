"""
TrustX AI - Persistent Document Forensics Store
Stores uploaded identity and credential document analysis records,
forensic metrics, ELA heatmaps, and OCR extraction reports.
"""

import os
import json
import threading
from typing import List, Optional, Dict, Any
from app.core.config import settings
from app.core.storage import atomic_read_json, atomic_write_json, get_storage_backend

class DocumentStore:
    def __init__(self, file_path=None):
        self._custom_file_path = file_path is not None
        self.file_path = file_path or (settings.DATA_DIR / "documents.json")
        self._lock = threading.Lock()
        self._ensure_store()

    def _repo(self):
        return get_storage_backend()

    def _ensure_store(self):
        if self._custom_file_path or self._repo().backend_name == "json":
            os.makedirs(os.path.dirname(self.file_path), exist_ok=True)
            if not os.path.exists(self.file_path):
                atomic_write_json(self.file_path, [])

    def _read_records(self) -> List[Dict[str, Any]]:
        if not self._custom_file_path and self._repo().backend_name == "firestore":
            return self._repo().load_list("documents")
        return atomic_read_json(self.file_path, [])

    def _write_records(self, data: List[Dict[str, Any]]):
        if not self._custom_file_path and self._repo().backend_name == "firestore":
            self._repo().save_list("documents", data)
            return
        atomic_write_json(self.file_path, data)

    def save_report(self, report: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            doc_id = str(report.get("document_id") or "")
            if not self._custom_file_path and self._repo().backend_name == "firestore" and doc_id:
                existing = self._repo().get_item("documents", doc_id, id_field="document_id")
                if isinstance(existing, dict) and existing.get("owner_uid"):
                    report["owner_uid"] = existing["owner_uid"]
                self._repo().upsert_item("documents", doc_id, report, id_field="document_id")
                return report
            records = self._read_records()
            idx = next((i for i, r in enumerate(records) if r.get("document_id") == doc_id), None)
            if idx is not None:
                if records[idx].get("owner_uid"):
                    report["owner_uid"] = records[idx]["owner_uid"]
                records[idx] = report
            else:
                records.insert(0, report)
            self._write_records(records)
            return report

    def get_report(self, document_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            if not self._custom_file_path and self._repo().backend_name == "firestore":
                return self._repo().get_item("documents", document_id, id_field="document_id")
            records = self._read_records()
            for r in records:
                if r.get("document_id") == document_id:
                    return r
            return None

    def list_reports(self, limit: int = 50, owner_uid: Optional[str] = None) -> List[Dict[str, Any]]:
        with self._lock:
            records = self._read_records()
            if owner_uid:
                records = [r for r in records if r.get("owner_uid") == owner_uid]
            records.sort(
                key=lambda r: str(r.get("analyzed_at") or r.get("created_at") or ""),
                reverse=True,
            )
            return records[:limit]

    def delete_report(self, document_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            if not self._custom_file_path and self._repo().backend_name == "firestore":
                target = self._repo().get_item("documents", document_id, id_field="document_id")
                if target is None:
                    return None
                self._repo().delete_item("documents", document_id, id_field="document_id")
                return target
            records = self._read_records()
            target = next((r for r in records if r.get("document_id") == document_id), None)
            if target is None:
                return None
            updated = [r for r in records if r.get("document_id") != document_id]
            self._write_records(updated)
            return target

    # Aliases
    save_document = save_report
    get_document = get_report
    list_documents = list_reports
    delete_document = delete_report

document_store = DocumentStore()

