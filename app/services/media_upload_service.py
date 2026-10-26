"""
TrustX AI - Media Upload & Orchestration Service
Coordinates media validation, AI synthetic detection, manipulation forensics,
provenance (C2PA / EXIF), video stream sampling, identity cross-checks,
and cryptographic audit logging. Supports synchronous image analysis and
asynchronous background processing for video media.
"""

import os
import time
import base64
import threading
import numpy as np
from typing import Dict, Any, Optional
from fastapi import UploadFile, BackgroundTasks

from app.core.config import settings
from app.core.media_store import media_store
from app.models.schemas import (
    MediaAnalysisReport,
    MediaJobInfo,
    MediaJobStatus,
    MediaCategory,
    RiskTier
)
from app.services.media_validation_service import media_validation_service
from app.services.provenance_service import provenance_service
from app.services.ai_media_detection_service import ai_media_detection_service
from app.services.image_manipulation_service import image_manipulation_service
from app.services.video_analysis_service import video_analysis_service
from app.services.identity_crosscheck_service import identity_crosscheck_service
from app.services.risk_assessment_service import risk_assessment_service, LIMITATIONS_DISCLAIMER
from app.services.audit_logging_service import audit_logging_service

class MediaUploadService:
    def __init__(self):
        self.upload_dir = settings.UPLOAD_DIR / "media"
        os.makedirs(self.upload_dir, exist_ok=True)

    def process_image_sync(
        self,
        file_bytes: bytes,
        filename: str,
        applicant_name: Optional[str] = None,
        credential_type: Optional[str] = None,
        document_number: Optional[str] = None
    ) -> MediaAnalysisReport:
        """Runs immediate end-to-end analysis on an image asset."""
        # 1. Validation
        is_sig_valid, media_type, mime_type, fmt_name = media_validation_service.inspect_file_signature(file_bytes, filename)
        if not is_sig_valid or media_type != "image":
            raise ValueError(f"Image validation failed: {fmt_name}")

        is_valid_content, img_meta, err_msg = media_validation_service.validate_image_content(file_bytes)
        if not is_valid_content:
            raise ValueError(f"Corrupted or invalid image: {err_msg}")

        # 2. Independent Checks
        prov_res = provenance_service.analyze_provenance(file_bytes, filename)
        ai_res = ai_media_detection_service.analyze_image(file_bytes)
        manip_res = image_manipulation_service.analyze_manipulation(file_bytes)
        ident_res = identity_crosscheck_service.cross_check_identity(
            file_bytes=file_bytes,
            applicant_name=applicant_name,
            credential_type=credential_type,
            document_number=document_number,
            ai_res=ai_res,
            manip_res=manip_res
        )

        # 3. Risk Assessment Synthesis
        primary_cat, multi_flags, trust_score, risk_tier, summary_findings = risk_assessment_service.assess_risk(
            ai_res=ai_res,
            manip_res=manip_res,
            prov_res=prov_res,
            video_res=None,
            identity_res=ident_res
        )

        dt_id = risk_assessment_service.generate_dt_id()
        report_id = risk_assessment_service.generate_report_id()
        iso_now = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())

        # 4. Cryptographic Audit Chain Record
        block_idx, block_hash = audit_logging_service.record_media_analysis(
            report_id=report_id,
            dt_id=dt_id,
            filename=filename,
            media_type="image",
            primary_category=primary_cat.value,
            trust_score=trust_score,
            sha256_hash=prov_res.sha256_hash
        )

        # 5. Build Report
        report = MediaAnalysisReport(
            report_id=report_id,
            dt_id=dt_id,
            filename=filename,
            media_type="image",
            file_format=fmt_name,
            file_size_bytes=len(file_bytes),
            primary_category=primary_cat,
            multi_category_flags=multi_flags,
            trust_score=trust_score,
            risk_tier=risk_tier,
            ai_detection=ai_res,
            manipulation_detection=manip_res,
            provenance=prov_res,
            video_forensics=None,
            identity_crosscheck=ident_res,
            summary_findings=summary_findings,
            limitations_disclaimer=LIMITATIONS_DISCLAIMER,
            created_at=iso_now,
            review_status="PENDING",
            audit_block_index=block_idx,
            audit_block_hash=block_hash
        )

        # Save report
        media_store.save_report(report.model_dump())
        return report

    def _run_video_worker(
        self,
        job_id: str,
        video_path: str,
        filename: str,
        file_size: int,
        applicant_name: Optional[str] = None,
        credential_type: Optional[str] = None,
        document_number: Optional[str] = None
    ):
        """Background thread worker for longer video analysis."""
        try:
            iso_now = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
            media_store.save_job({
                "job_id": job_id,
                "status": MediaJobStatus.PROCESSING.value,
                "progress_percent": 10,
                "current_step": "Extracting audio and video streams...",
                "error_message": None,
                "report_id": None,
                "created_at": iso_now,
                "updated_at": iso_now
            })

            with open(video_path, "rb") as f:
                file_bytes_head = f.read(1024 * 1024)  # First 1MB for provenance/C2PA
                f.seek(0)
                all_bytes = f.read()

            def progress_cb(pct, msg):
                media_store.save_job({
                    "job_id": job_id,
                    "status": MediaJobStatus.PROCESSING.value,
                    "progress_percent": pct,
                    "current_step": msg,
                    "error_message": None,
                    "report_id": None,
                    "created_at": iso_now,
                    "updated_at": time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
                })

            # Run provenance on container
            prov_res = provenance_service.analyze_provenance(all_bytes, filename)

            # Run video sampling and analysis
            video_res = video_analysis_service.analyze_video(video_path, progress_callback=progress_cb)

            # Aggregate frame AI scores for video-level AI result
            avg_ai = float(np.mean([s.ai_generation_score for s in video_res.sampled_frames])) if video_res.sampled_frames else 25.0
            avg_tamper = float(np.mean([s.tamper_score for s in video_res.sampled_frames])) if video_res.sampled_frames else 20.0

            from app.models.schemas import AIGenerationResult, ManipulationResult
            ai_res = AIGenerationResult(
                model_name="TrustX-VideoSpectralNet-v1.2",
                model_version="1.2.0",
                ai_generation_score=round(avg_ai, 2),
                verdict="LIKELY_SYNTHETIC" if avg_ai > 65.0 else ("LIKELY_ORGANIC" if avg_ai < 40.0 else "AMBIGUOUS"),
                spectral_entropy=0.5,
                high_freq_decay_rate=2.0,
                checkerboard_artifact_score=0.0,
                gan_grid_anomaly=0.0,
                findings=[f"Aggregated across {video_res.frames_analyzed} sampled frames. Average synthetic probability: {avg_ai:.1f}%."],
                calibration_info={"video_frame_aggregation": "Uniform timeline sample mean"},
                status="AVAILABLE"
            )

            manip_res = ManipulationResult(
                tamper_risk_score=round(avg_tamper, 2),
                verdict="POTENTIALLY_MANIPULATED" if avg_tamper > 60.0 else "CLEAN",
                ela_max_divergence=round(float(max([s.tamper_score for s in video_res.sampled_frames])), 1) if video_res.sampled_frames else 10.0,
                ela_anomaly_detected=avg_tamper > 60.0,
                noise_inconsistency_score=round(100.0 - video_res.temporal_consistency_score, 1),
                splicing_detected=len(video_res.suspicious_intervals) > 0,
                copy_move_clones_detected=False,
                cloned_regions_count=0,
                findings=[f"Video temporal consistency: {video_res.temporal_consistency_score:.1f}/100 with {len(video_res.suspicious_intervals)} flagged interval(s)."],
                ela_heatmap_base64=None
            )

            ident_res = identity_crosscheck_service.cross_check_identity(
                file_bytes=file_bytes_head,
                applicant_name=applicant_name,
                credential_type=credential_type,
                document_number=document_number,
                ai_res=ai_res,
                manip_res=manip_res
            )

            primary_cat, multi_flags, trust_score, risk_tier, summary_findings = risk_assessment_service.assess_risk(
                ai_res=ai_res,
                manip_res=manip_res,
                prov_res=prov_res,
                video_res=video_res,
                identity_res=ident_res
            )

            dt_id = risk_assessment_service.generate_dt_id()
            report_id = risk_assessment_service.generate_report_id()
            done_iso = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())

            block_idx, block_hash = audit_logging_service.record_media_analysis(
                report_id=report_id,
                dt_id=dt_id,
                filename=filename,
                media_type="video",
                primary_category=primary_cat.value,
                trust_score=trust_score,
                sha256_hash=prov_res.sha256_hash
            )

            report = MediaAnalysisReport(
                report_id=report_id,
                dt_id=dt_id,
                filename=filename,
                media_type="video",
                file_format=video_res.codec,
                file_size_bytes=file_size,
                primary_category=primary_cat,
                multi_category_flags=multi_flags,
                trust_score=trust_score,
                risk_tier=risk_tier,
                ai_detection=ai_res,
                manipulation_detection=manip_res,
                provenance=prov_res,
                video_forensics=video_res,
                identity_crosscheck=ident_res,
                summary_findings=summary_findings,
                limitations_disclaimer=LIMITATIONS_DISCLAIMER,
                created_at=done_iso,
                review_status="PENDING",
                audit_block_index=block_idx,
                audit_block_hash=block_hash
            )

            media_store.save_report(report.model_dump())

            media_store.save_job({
                "job_id": job_id,
                "status": MediaJobStatus.COMPLETED.value,
                "progress_percent": 100,
                "current_step": "Video forensics complete. Verification report generated.",
                "error_message": None,
                "report_id": report_id,
                "created_at": iso_now,
                "updated_at": done_iso
            })

        except Exception as e:
            media_store.save_job({
                "job_id": job_id,
                "status": MediaJobStatus.FAILED.value,
                "progress_percent": 100,
                "current_step": "Failed during video analysis.",
                "error_message": str(e),
                "report_id": None,
                "created_at": iso_now,
                "updated_at": time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
            })
        finally:
            if os.path.exists(video_path):
                try:
                    os.remove(video_path)
                except Exception:
                    pass

    def start_video_job(
        self,
        file_bytes: bytes,
        filename: str,
        applicant_name: Optional[str] = None,
        credential_type: Optional[str] = None,
        document_number: Optional[str] = None
    ) -> MediaJobInfo:
        """Saves video to temporary storage and kicks off background analysis worker."""
        # Validate signature
        is_sig_valid, media_type, mime_type, fmt_name = media_validation_service.inspect_file_signature(file_bytes, filename)
        if not is_sig_valid or media_type != "video":
            raise ValueError(f"Video validation failed: {fmt_name}")

        import secrets
        job_id = f"JOB-VID-{secrets.token_hex(4).upper()}"
        save_path = str(self.upload_dir / f"{job_id}_{filename}")
        with open(save_path, "wb") as f:
            f.write(file_bytes)

        # Validate video content
        is_valid_stream, v_meta, err_msg = media_validation_service.validate_video_content(save_path, len(file_bytes))
        if not is_valid_stream:
            if os.path.exists(save_path):
                os.remove(save_path)
            raise ValueError(f"Corrupted or invalid video stream: {err_msg}")

        iso_now = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
        job_info = {
            "job_id": job_id,
            "status": MediaJobStatus.QUEUED.value,
            "progress_percent": 0,
            "current_step": "Queued for frame extraction and spectral inference...",
            "error_message": None,
            "report_id": None,
            "created_at": iso_now,
            "updated_at": iso_now
        }
        media_store.save_job(job_info)

        # Spawn worker thread
        t = threading.Thread(
            target=self._run_video_worker,
            args=(job_id, save_path, filename, len(file_bytes), applicant_name, credential_type, document_number),
            daemon=True
        )
        t.start()

        return MediaJobInfo(**job_info)

media_upload_service = MediaUploadService()
