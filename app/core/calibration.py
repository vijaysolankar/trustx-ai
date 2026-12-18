"""
TrustX AI - Lock-Protected Runtime Calibration Configuration
Replaces runtime mutation of global `settings` with an immutable snapshot /
thread-safe lock-protected calibration store read per fusion call.
"""

from dataclasses import dataclass
import threading
from typing import Any, Dict, Optional

from app.core.config import settings
from app.core.storage import get_storage_backend


@dataclass(frozen=True)
class CalibrationSnapshot:
    weight_document_forensics: float
    weight_biometric_liveness: float
    weight_metadata_integrity: float
    weight_contextual_behavior: float
    threshold_low_risk_fast_track: float
    threshold_moderate_risk_review: float
    threshold_high_risk_flag: float
    mandatory_review_threshold: float


class CalibrationConfig:
    """Thread-safe holder for runtime fusion weights and risk thresholds."""

    def __init__(self):
        self._lock = threading.RLock()
        self._weight_document_forensics = float(settings.WEIGHT_DOCUMENT_FORENSICS)
        self._weight_biometric_liveness = float(settings.WEIGHT_BIOMETRIC_LIVENESS)
        self._weight_metadata_integrity = float(settings.WEIGHT_METADATA_INTEGRITY)
        self._weight_contextual_behavior = float(settings.WEIGHT_CONTEXTUAL_BEHAVIOR)
        self._threshold_low_risk_fast_track = float(settings.THRESHOLD_LOW_RISK_FAST_TRACK)
        self._threshold_moderate_risk_review = float(settings.THRESHOLD_MODERATE_RISK_REVIEW)
        self._threshold_high_risk_flag = float(settings.THRESHOLD_HIGH_RISK_FLAG)
        self._mandatory_review_threshold = float(settings.MANDATORY_REVIEW_THRESHOLD)

    def snapshot(self) -> CalibrationSnapshot:
        with self._lock:
            repo = get_storage_backend()
            if repo.backend_name == "firestore":
                remote = repo.get_item("calibration", "active")
                if isinstance(remote, dict):
                    return CalibrationSnapshot(
                        weight_document_forensics=float(remote.get("weight_document_forensics", self._weight_document_forensics)),
                        weight_biometric_liveness=float(remote.get("weight_biometric_liveness", self._weight_biometric_liveness)),
                        weight_metadata_integrity=float(remote.get("weight_metadata_integrity", self._weight_metadata_integrity)),
                        weight_contextual_behavior=float(remote.get("weight_contextual_behavior", self._weight_contextual_behavior)),
                        threshold_low_risk_fast_track=float(remote.get("threshold_low_risk_fast_track", self._threshold_low_risk_fast_track)),
                        threshold_moderate_risk_review=float(remote.get("threshold_moderate_risk_review", self._threshold_moderate_risk_review)),
                        threshold_high_risk_flag=float(remote.get("threshold_high_risk_flag", self._threshold_high_risk_flag)),
                        mandatory_review_threshold=float(remote.get("mandatory_review_threshold", self._mandatory_review_threshold)),
                    )
            return CalibrationSnapshot(
                weight_document_forensics=self._weight_document_forensics,
                weight_biometric_liveness=self._weight_biometric_liveness,
                weight_metadata_integrity=self._weight_metadata_integrity,
                weight_contextual_behavior=self._weight_contextual_behavior,
                threshold_low_risk_fast_track=self._threshold_low_risk_fast_track,
                threshold_moderate_risk_review=self._threshold_moderate_risk_review,
                threshold_high_risk_flag=self._threshold_high_risk_flag,
                mandatory_review_threshold=self._mandatory_review_threshold,
            )

    def as_dict(self) -> Dict[str, Dict[str, object]]:
        snap = self.snapshot()
        return {
            "weights": {
                "document_forensics": snap.weight_document_forensics,
                "biometric_liveness": snap.weight_biometric_liveness,
                "metadata_integrity": snap.weight_metadata_integrity,
                "contextual_behavior": snap.weight_contextual_behavior,
            },
            "thresholds": {
                "low_risk_fast_track": snap.threshold_low_risk_fast_track,
                "moderate_risk_review": snap.threshold_moderate_risk_review,
                "high_risk_flag": snap.threshold_high_risk_flag,
                "mandatory_review": snap.mandatory_review_threshold,
            },
            "hitl_policy": {
                "allow_automated_rejection": settings.ALLOW_AUTOMATED_REJECTION,
                "allow_automated_acceptance": settings.ALLOW_AUTOMATED_ACCEPTANCE,
                "max_permissible_score": settings.MAX_PERMISSIBLE_TRUST_SCORE,
                "min_permissible_score": settings.MIN_PERMISSIBLE_TRUST_SCORE,
            },
        }

    def update(
        self,
        *,
        weights: Optional[Dict[str, float]] = None,
        thresholds: Optional[Dict[str, float]] = None,
    ) -> Dict[str, Dict[str, object]]:
        with self._lock:
            if weights:
                allowed_weight_keys = {
                    "document_forensics",
                    "biometric_liveness",
                    "metadata_integrity",
                    "contextual_behavior",
                }
                unknown_keys = set(weights.keys()) - allowed_weight_keys
                if unknown_keys:
                    raise ValueError(f"Unsupported weight keys: {', '.join(sorted(unknown_keys))}")

                cand_doc = float(weights.get("document_forensics", self._weight_document_forensics))
                cand_bio = float(weights.get("biometric_liveness", self._weight_biometric_liveness))
                cand_meta = float(weights.get("metadata_integrity", self._weight_metadata_integrity))
                cand_ctx = float(weights.get("contextual_behavior", self._weight_contextual_behavior))
                settings.validate_weights_sum(cand_doc, cand_bio, cand_meta, cand_ctx)

                self._weight_document_forensics = cand_doc
                self._weight_biometric_liveness = cand_bio
                self._weight_metadata_integrity = cand_meta
                self._weight_contextual_behavior = cand_ctx

            if thresholds:
                if "low_risk_fast_track" in thresholds:
                    self._threshold_low_risk_fast_track = float(thresholds["low_risk_fast_track"])
                if "moderate_risk_review" in thresholds:
                    self._threshold_moderate_risk_review = float(thresholds["moderate_risk_review"])
                if "high_risk_flag" in thresholds:
                    self._threshold_high_risk_flag = float(thresholds["high_risk_flag"])
                if "mandatory_review" in thresholds:
                    self._mandatory_review_threshold = float(thresholds["mandatory_review"])

            repo = get_storage_backend()
            if repo.backend_name == "firestore":
                repo.upsert_item(
                    "calibration",
                    "active",
                    {
                        "id": "active",
                        "weight_document_forensics": self._weight_document_forensics,
                        "weight_biometric_liveness": self._weight_biometric_liveness,
                        "weight_metadata_integrity": self._weight_metadata_integrity,
                        "weight_contextual_behavior": self._weight_contextual_behavior,
                        "threshold_low_risk_fast_track": self._threshold_low_risk_fast_track,
                        "threshold_moderate_risk_review": self._threshold_moderate_risk_review,
                        "threshold_high_risk_flag": self._threshold_high_risk_flag,
                        "mandatory_review_threshold": self._mandatory_review_threshold,
                    },
                )

            return self.as_dict()


calibration_config = CalibrationConfig()
