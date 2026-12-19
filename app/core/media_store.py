"""
TrustX AI - Persistent Media Authenticity & Forensics Store
Stores media forensic reports, background job statuses, frame samples, and audit metadata.
"""

import os
import json
import threading
from typing import List, Optional, Dict, Any
from app.core.config import settings
from app.core.storage import atomic_read_json, atomic_write_json, get_storage_backend

class MediaStore:
    def __init__(self, reports_path=None, jobs_path=None):
        self._custom_paths = (reports_path is not None) or (jobs_path is not None)
        self.reports_path = reports_path or (settings.DATA_DIR / "media_reports.json")
        self.jobs_path = jobs_path or (settings.DATA_DIR / "media_jobs.json")
        self._lock = threading.Lock()
        self._ensure_stores()

    def _repo(self):
        return get_storage_backend()

    def _collection_for(self, path) -> str:
        return "media_jobs" if path == self.jobs_path else "media_reports"

    def _ensure_stores(self):
        if self._custom_paths or self._repo().backend_name == "json":
            for p in (self.reports_path, self.jobs_path):
                os.makedirs(os.path.dirname(p), exist_ok=True)
                if not os.path.exists(p):
                    atomic_write_json(p, [])

    def _read_json(self, path) -> List[Dict[str, Any]]:
        if not self._custom_paths and self._repo().backend_name == "firestore":
            return self._repo().load_list(self._collection_for(path))
        return atomic_read_json(path, [])

    def _write_json(self, path, data: List[Dict[str, Any]]):
        if not self._custom_paths and self._repo().backend_name == "firestore":
            self._repo().save_list(self._collection_for(path), data)
            return
        atomic_write_json(path, data)

    # ------------------- Report Persistence -------------------

    def save_report(self, report: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            rep_id = str(report.get("report_id") or "")
            if not self._custom_paths and self._repo().backend_name == "firestore" and rep_id:
                existing = self._repo().get_item("media_reports", rep_id, id_field="report_id")
                if isinstance(existing, dict) and existing.get("owner_uid"):
                    report["owner_uid"] = existing["owner_uid"]
                self._repo().upsert_item("media_reports", rep_id, report, id_field="report_id")
                return report
            records = self._read_json(self.reports_path)
            idx = next((i for i, r in enumerate(records) if r.get("report_id") == rep_id), None)
            if idx is not None:
                if records[idx].get("owner_uid"):
                    report["owner_uid"] = records[idx]["owner_uid"]
                records[idx] = report
            else:
                records.insert(0, report)
            self._write_json(self.reports_path, records)
            return report

    def get_report(self, identifier: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            if not self._custom_paths and self._repo().backend_name == "firestore":
                direct = self._repo().get_item("media_reports", identifier, id_field="report_id")
                if direct:
                    return direct
            records = self._read_json(self.reports_path)
            for r in records:
                if (
                    r.get("analysis_id") == identifier
                    or r.get("report_id") == identifier
                    or r.get("dt_id") == identifier
                ):
                    return r
            return None

    def list_reports(
        self,
        limit: int = 50,
        media_type: Optional[str] = None,
        search: Optional[str] = None,
        category: Optional[str] = None,
        owner_uid: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        with self._lock:
            records = self._read_json(self.reports_path)
            if owner_uid:
                records = [r for r in records if r.get("owner_uid") == owner_uid]
            if media_type:
                records = [r for r in records if r.get("media_type") == media_type]
            if category:
                cat_lower = category.lower().strip()
                records = [
                    r for r in records
                    if (r.get("visual_category") or "").lower().strip() == cat_lower
                    or (r.get("primary_category") or "").lower().strip() == cat_lower
                ]
            if search:
                s = search.lower().strip()
                def matches(r):
                    fields_to_check = [
                        r.get("report_id", ""),
                        r.get("analysis_id", ""),
                        r.get("dt_id", ""),
                        r.get("filename", ""),
                        r.get("applicant_name", "") or "",
                        r.get("visual_category", "") or "",
                        r.get("overall_verdict", "") or "",
                        r.get("defensible_status", "") or "",
                        (r.get("ocr_result") or {}).get("extracted_text", ""),
                        (r.get("ocr_result") or {}).get("document_summary", "")
                    ]
                    return any(s in str(val).lower() for val in fields_to_check)
                records = [r for r in records if matches(r)]
            records.sort(key=lambda r: str(r.get("created_at") or ""), reverse=True)
            return records[:limit]

    def delete_report(self, identifier: str) -> bool:
        with self._lock:
            if not self._custom_paths and self._repo().backend_name == "firestore":
                target = self.get_report(identifier)
                if not target or not target.get("report_id"):
                    return False
                return self._repo().delete_item("media_reports", str(target["report_id"]), id_field="report_id")
            records = self._read_json(self.reports_path)
            filtered = [
                r for r in records
                if (
                    r.get("analysis_id") != identifier
                    and r.get("report_id") != identifier
                    and r.get("dt_id") != identifier
                )
            ]
            if len(filtered) != len(records):
                self._write_json(self.reports_path, filtered)
                return True
            return False

    # ------------------- Job Persistence -------------------

    def save_job(self, job: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            if not self._custom_paths and self._repo().backend_name == "firestore":
                job_id = str(job.get("job_id") or "")
                if job_id:
                    self._repo().upsert_item("media_jobs", job_id, job, id_field="job_id")
                    return job
            records = self._read_json(self.jobs_path)
            job_id = job.get("job_id")
            idx = next((i for i, r in enumerate(records) if r.get("job_id") == job_id), None)
            if idx is not None:
                records[idx] = job
            else:
                records.insert(0, job)
            self._write_json(self.jobs_path, records)
            return job

    def get_job(self, job_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            if not self._custom_paths and self._repo().backend_name == "firestore":
                return self._repo().get_item("media_jobs", job_id, id_field="job_id")
            records = self._read_json(self.jobs_path)
            for r in records:
                if r.get("job_id") == job_id:
                    return r
            return None

media_store = MediaStore()
