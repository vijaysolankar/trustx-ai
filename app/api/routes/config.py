"""Calibration configuration routes backed by lock-protected CalibrationConfig."""

from typing import Any, Dict
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.auth import require_admin_role
from app.core.calibration import calibration_config
from app.engines.audit_chain import audit_chain
from app.models.schemas import ConfigUpdateRequest

router = APIRouter(tags=["Calibration & Config"])


@router.get("/config")
def get_config():
    """Return thread-safe system weighting factors, decision thresholds, and HITL policy."""
    return calibration_config.as_dict()


@router.post("/config")
@router.put("/config")
def update_config(
    req: ConfigUpdateRequest,
    current_user: Dict[str, Any] = Depends(require_admin_role),
):
    """
    Dynamically update multi-modal fusion weights and thresholds without
    mutating global immutable startup settings.
    Protected by role-based authorization: administrative privileges mandatory.
    """
    try:
        updated = calibration_config.update(
            weights=req.weights,
            thresholds=req.thresholds,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        )

    audit_chain.record_event(
        event_type="SYSTEM_CALIBRATION_MODIFIED",
        case_id="SYSTEM-CONFIG",
        payload={
            "weights": updated["weights"],
            "thresholds": {
                k: v
                for k, v in updated["thresholds"].items()
                if k in ("low_risk_fast_track", "moderate_risk_review", "high_risk_flag")
            },
            "updated_by": current_user.get("email", "admin"),
        },
        details={"status": "Configuration successfully applied to lock-protected runtime store."},
    )

    return updated
