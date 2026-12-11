"""
TrustX AI - Persistent Case Store
Stores identity verification cases and reviewer decision workflows.
"""

import json
import os
import threading
import time
from typing import List, Optional, Dict, Any
from app.core.config import settings
from app.models.schemas import CaseRecord, ReviewAction, RiskTier

class CaseStore:
    def __init__(self, file_path=None):
        self.file_path = file_path or (settings.DATA_DIR / "cases.json")
        self._lock = threading.Lock()
        self._ensure_store()

    def _ensure_store(self):
        os.makedirs(os.path.dirname(self.file_path), exist_ok=True)
        if not os.path.exists(self.file_path):
            with open(self.file_path, "w", encoding="utf-8") as f:
                json.dump([], f, indent=2)

    def _read_cases(self) -> List[Dict[str, Any]]:
        self._ensure_store()
        try:
            with open(self.file_path, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return []

    def _write_cases(self, data: List[Dict[str, Any]]):
        self._ensure_store()
        with open(self.file_path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)

    def save_case(self, case: CaseRecord) -> CaseRecord:
        with self._lock:
            cases = self._read_cases()
            # Replace if already exists, else append
            idx = next((i for i, c in enumerate(cases) if c.get("case_id") == case.case_id), None)
            case_dict = case.model_dump()
            if idx is not None:
                cases[idx] = case_dict
            else:
                cases.append(case_dict)
            self._write_cases(cases)
            return case

    def get_case(self, case_id: str) -> Optional[CaseRecord]:
        with self._lock:
            cases = self._read_cases()
            for c in cases:
                if c.get("case_id") == case_id:
                    return CaseRecord(**c)
            return None

    def list_cases(
        self,
        status: Optional[str] = None,
        risk_tier: Optional[str] = None,
        owner_uid: Optional[str] = None,
    ) -> List[CaseRecord]:
        with self._lock:
            raw = self._read_cases()
            results = []
            for item in raw:
                try:
                    c = CaseRecord(**item)
                    if owner_uid and c.owner_uid != owner_uid:
                        continue
                    if status and c.status.value != status:
                        continue
                    if risk_tier and c.assessment.risk_tier.value != risk_tier:
                        continue
                    results.append(c)
                except Exception:
                    continue
            # Sort newest first by created_at
            results.sort(key=lambda x: x.created_at, reverse=True)
            return results

    def search_cases(
        self,
        query: str,
        limit: int = 15,
        owner_uid: Optional[str] = None,
    ) -> List[CaseRecord]:
        """
        Search cases across case_id, applicant_name, applicant_id,
        and extracted document fields with case-insensitive token matching.
        """
        with self._lock:
            raw = self._read_cases()
            q = query.strip().lower()
            if not q:
                return []
            results = []
            for item in raw:
                try:
                    c = CaseRecord(**item)
                    if owner_uid and c.owner_uid != owner_uid:
                        continue
                    matched = False
                    if q in c.case_id.lower():
                        matched = True
                    elif q in c.applicant_name.lower():
                        matched = True
                    elif c.applicant_id and q in c.applicant_id.lower():
                        matched = True
                    elif c.credential_type and q in c.credential_type.lower():
                        matched = True
                    else:
                        # Inspect extracted OCR and document forensic fields
                        extracted = getattr(c.assessment.document_forensics, "extracted_fields", None) or {}
                        for val in extracted.values():
                            if val and q in str(val).lower():
                                matched = True
                                break
                    if matched:
                        results.append(c)
                        if len(results) >= limit:
                            break
                except Exception:
                    continue
            results.sort(key=lambda x: x.created_at, reverse=True)
            return results

    def update_decision(
        self,
        case_id: str,
        decision: ReviewAction,
        reviewer_id: str,
        reviewer_notes: str,
        override_reason: Optional[str] = None
    ) -> Optional[CaseRecord]:
        with self._lock:
            cases = self._read_cases()
            found_idx = None
            for idx, c in enumerate(cases):
                if c.get("case_id") == case_id:
                    found_idx = idx
                    break

            if found_idx is None:
                return None

            now_iso = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
            cases[found_idx]["status"] = decision.value
            cases[found_idx]["reviewer_id"] = reviewer_id
            cases[found_idx]["reviewer_notes"] = reviewer_notes
            cases[found_idx]["decision_timestamp"] = now_iso

            self._write_cases(cases)
            return CaseRecord(**cases[found_idx])

case_store = CaseStore()
