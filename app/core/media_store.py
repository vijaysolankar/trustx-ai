"""
TrustX AI - Persistent Media Authenticity & Forensics Store
Stores media forensic reports, background job statuses, frame samples, and audit metadata.
"""

import os
import json
import threading
from typing import List, Optional, Dict, Any
from app.core.config import settings

class MediaStore:
    def __init__(self, reports_path=None, jobs_path=None):
        self.reports_path = reports_path or (settings.DATA_DIR / "media_reports.json")
        self.jobs_path = jobs_path or (settings.DATA_DIR / "media_jobs.json")
        self._lock = threading.Lock()
        self._ensure_stores()

    def _ensure_stores(self):
        os.makedirs(os.path.dirname(self.reports_path), exist_ok=True)
        if not os.path.exists(self.reports_path):
            with open(self.reports_path, "w", encoding="utf-8") as f:
                json.dump([], f, indent=2)
        if not os.path.exists(self.jobs_path):
            with open(self.jobs_path, "w", encoding="utf-8") as f:
                json.dump([], f, indent=2)

    def _read_json(self, path) -> List[Dict[str, Any]]:
        self._ensure_stores()
        try:
            with open(path, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return []

    def _write_json(self, path, data: List[Dict[str, Any]]):
        self._ensure_stores()
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)

    # ------------------- Report Persistence -------------------

    def save_report(self, report: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            records = self._read_json(self.reports_path)
            rep_id = report.get("report_id")
            idx = next((i for i, r in enumerate(records) if r.get("report_id") == rep_id), None)
            if idx is not None:
                records[idx] = report
            else:
                records.insert(0, report)
            self._write_json(self.reports_path, records)
            return report

    def get_report(self, identifier: str) -> Optional[Dict[str, Any]]:
        with self._lock:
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
            return records[:limit]

    def delete_report(self, identifier: str) -> bool:
        with self._lock:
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
            records = self._read_json(self.jobs_path)
            for r in records:
                if r.get("job_id") == job_id:
                    return r
            return None

media_store = MediaStore()
