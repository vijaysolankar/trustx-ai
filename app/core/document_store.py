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

class DocumentStore:
    def __init__(self, file_path=None):
        self.file_path = file_path or (settings.DATA_DIR / "documents.json")
        self._lock = threading.Lock()
        self._ensure_store()

    def _ensure_store(self):
        os.makedirs(os.path.dirname(self.file_path), exist_ok=True)
        if not os.path.exists(self.file_path):
            with open(self.file_path, "w", encoding="utf-8") as f:
                json.dump([], f, indent=2)

    def _read_records(self) -> List[Dict[str, Any]]:
        self._ensure_store()
        try:
            with open(self.file_path, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return []

    def _write_records(self, data: List[Dict[str, Any]]):
        self._ensure_store()
        with open(self.file_path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)

    def save_report(self, report: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            records = self._read_records()
            doc_id = report.get("document_id")
            idx = next((i for i, r in enumerate(records) if r.get("document_id") == doc_id), None)
            if idx is not None:
                records[idx] = report
            else:
                records.insert(0, report)
            self._write_records(records)
            return report

    def get_report(self, document_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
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
            return records[:limit]

    def delete_report(self, document_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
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

