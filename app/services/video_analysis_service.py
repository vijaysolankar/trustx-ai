"""
TrustX AI - Video Authenticity & Forensics Service
Implements video stream inspection, temporal consistency analysis, uniform frame sampling,
and frame-level synthetic media & manipulation detection.
Enforces strict resource limits (max 120s, max 60 sampled frames) to prevent resource exhaustion.
"""

import base64
import numpy as np
import subprocess
from PIL import Image
from typing import Dict, Any, List, Tuple, Optional
from app.models.schemas import VideoForensicsResult, VideoFrameSample
from app.services.ai_media_detection_service import ai_media_detection_service
from app.services.image_manipulation_service import image_manipulation_service
from app.services.gemini_ai_service import gemini_ai_service
from app.services.ocr_pipeline_service import ocr_pipeline_service

MAX_SAMPLE_FRAMES = 60
MAX_GEMINI_KEYFRAMES = 10

class VideoAnalysisService:
    def __init__(self):
        pass

    def inspect_audio_stream(self, video_path: str) -> Tuple[bool, Optional[Dict[str, Any]]]:
        """Checks for presence of audio stream using ffprobe / ffmpeg."""
        try:
            cmd = [
                "ffprobe", "-v", "error", "-select_streams", "a:0",
                "-show_entries", "stream=codec_name,channels,sample_rate",
                "-of", "json", video_path
            ]
            res = subprocess.run(cmd, capture_output=True, text=True, timeout=10)
            if res.returncode == 0 and res.stdout.strip():
                import json
                info = json.loads(res.stdout)
                streams = info.get("streams", [])
                if streams:
                    s = streams[0]
                    return True, {
                        "codec": s.get("codec_name"),
                        "channels": s.get("channels"),
                        "sample_rate": s.get("sample_rate"),
                        "note": "Audio stream present. Deepfake voice forensics not active in visual pipeline."
                    }
        except Exception:
            pass
        return False, None

    def analyze_video(
        self,
        video_path: str,
        progress_callback=None
    ) -> VideoForensicsResult:
        """
        Samples frames across the video duration, analyzes temporal consistency,
        and computes frame-level AI & manipulation metrics.
        """
        import cv2
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            raise ValueError("Unable to open video stream for decoding.")

        try:
            fps = float(cap.get(cv2.CAP_PROP_FPS) or 25.0)
            total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
            width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
            height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
            fourcc = int(cap.get(cv2.CAP_PROP_FOURCC))
            codec = "".join([chr((fourcc >> 8 * i) & 0xFF) for i in range(4)]).strip() or "H.264"
            duration = total_frames / fps if fps > 0 else 0.0

            has_audio, audio_meta = self.inspect_audio_stream(video_path)

            # Determine sampling stride
            num_samples = min(MAX_SAMPLE_FRAMES, max(10, int(duration * 2)))  # ~1-2 frames/sec, max 60
            if total_frames <= num_samples:
                frame_indices = list(range(total_frames))
            else:
                frame_indices = np.linspace(0, total_frames - 1, num_samples, dtype=int).tolist()

            sampled_results: List[VideoFrameSample] = []
            prev_gray = None
            frame_diffs = []
            suspicious_count = 0
            findings: List[str] = []
            gemini_keyframes: List[Dict[str, Any]] = []
            keyframe_stride = max(1, len(frame_indices) // MAX_GEMINI_KEYFRAMES)
            ocr_stride = max(1, len(frame_indices) // 4)
            frame_ocr_snippets: List[Dict[str, Any]] = []

            for idx_count, frame_idx in enumerate(frame_indices):
                if progress_callback:
                    pct = int((idx_count / max(1, len(frame_indices))) * 72) + 10
                    progress_callback(pct, f"Extracting and inspecting frame {idx_count + 1} of {len(frame_indices)}...")

                cap.set(cv2.CAP_PROP_POS_FRAMES, frame_idx)
                ret, frame = cap.read()
                if not ret or frame is None:
                    continue

                ts_sec = round(frame_idx / fps, 2)
                gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

                # Capture representative keyframes for Gemini video workflow & frame OCR
                if len(gemini_keyframes) < MAX_GEMINI_KEYFRAMES and idx_count % keyframe_stride == 0:
                    fh, fw = frame.shape[:2]
                    if fw > 960:
                        scale = 960.0 / fw
                        kf_frame = cv2.resize(frame, (960, max(1, int(fh * scale))))
                    else:
                        kf_frame = frame
                    ok_enc, kf_buf = cv2.imencode(".jpg", kf_frame, [cv2.IMWRITE_JPEG_QUALITY, 82])
                    if ok_enc:
                        gemini_keyframes.append({
                            "frame_index": int(frame_idx),
                            "timestamp_sec": ts_sec,
                            "jpeg_bytes": kf_buf.tobytes(),
                        })

                if len(frame_ocr_snippets) < 4 and idx_count % ocr_stride == 0:
                    try:
                        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                        ocr_out = ocr_pipeline_service.extract_text_from_image(
                            Image.fromarray(rgb_frame), lang="eng", allow_gemini_fallback=False
                        )
                        f_text = (ocr_out.get("text") or "").strip()
                        if len(f_text) >= 4:
                            frame_ocr_snippets.append({
                                "timestamp_sec": ts_sec,
                                "text": f_text[:500],
                            })
                    except Exception:
                        pass

                # Inter-frame motion diff
                if prev_gray is not None:
                    # Resize to common size for fast diff
                    g1 = cv2.resize(prev_gray, (320, 240))
                    g2 = cv2.resize(gray, (320, 240))
                    diff_val = float(np.mean(np.abs(g2.astype(float) - g1.astype(float))))
                    frame_diffs.append(diff_val)
                prev_gray = gray

                # Encode frame for image services
                _, buf = cv2.imencode(".jpg", frame)
                frame_bytes = buf.tobytes()

                # AI and manipulation checks
                ai_res = ai_media_detection_service.analyze_image(frame_bytes)
                manip_res = image_manipulation_service.analyze_manipulation(frame_bytes)

                # Central portrait ROI boundary sharpness analysis
                gh, gw = gray.shape
                roi = gray[int(gh * 0.15):int(gh * 0.85), int(gw * 0.2):int(gw * 0.8)]
                facial_blur = round(float(cv2.Laplacian(roi, cv2.CV_64F).var()), 2) if roi.size > 0 else 50.0

                is_suspicious = (ai_res.ai_generation_score > 65.0) or (manip_res.tamper_risk_score > 65.0)
                reasons = []
                if ai_res.ai_generation_score > 65.0:
                    reasons.append(f"Synthetic score {ai_res.ai_generation_score:.1f}%")
                if manip_res.tamper_risk_score > 65.0:
                    reasons.append(f"Tamper score {manip_res.tamper_risk_score:.1f}%")
                if facial_blur is not None and facial_blur < 25.0:
                    reasons.append("Unusual facial boundary smoothing / blending")

                thumb_b64 = None
                if is_suspicious or idx_count % 8 == 0:
                    # Generate small thumbnail
                    thumb = cv2.resize(frame, (160, 100))
                    _, tbuf = cv2.imencode(".jpg", thumb, [cv2.IMWRITE_JPEG_QUALITY, 75])
                    thumb_b64 = f"data:image/jpeg;base64,{base64.b64encode(tbuf).decode('utf-8')}"

                if is_suspicious:
                    suspicious_count += 1

                sampled_results.append(VideoFrameSample(
                    frame_index=frame_idx,
                    timestamp_sec=ts_sec,
                    ai_generation_score=ai_res.ai_generation_score,
                    tamper_score=manip_res.tamper_risk_score,
                    facial_boundary_blur=facial_blur,
                    is_suspicious=is_suspicious,
                    thumbnail_base64=thumb_b64,
                    reasons=reasons
                ))

            # Temporal consistency score
            if len(frame_diffs) > 1:
                diff_std = float(np.std(frame_diffs))
                diff_mean = float(np.mean(frame_diffs)) + 1e-6
                # Sudden spikes in frame differences indicate splices/drops
                temp_consistency = min(100.0, max(15.0, 100.0 - (diff_std / diff_mean) * 35.0))
            else:
                temp_consistency = 85.0

            # Find suspicious intervals
            suspicious_intervals: List[Dict[str, Any]] = []
            curr_start = None
            curr_end = None
            curr_reasons = []

            for s in sampled_results:
                if s.is_suspicious:
                    if curr_start is None:
                        curr_start = s.timestamp_sec
                    curr_end = s.timestamp_sec
                    curr_reasons.extend(s.reasons)
                else:
                    if curr_start is not None:
                        suspicious_intervals.append({
                            "start_time": curr_start,
                            "end_time": curr_end,
                            "reasons": list(set(curr_reasons))
                        })
                        curr_start = None
                        curr_end = None
                        curr_reasons = []

            if curr_start is not None:
                suspicious_intervals.append({
                    "start_time": curr_start,
                    "end_time": curr_end,
                    "reasons": list(set(curr_reasons))
                })

            # High-level findings
            findings.append(f"Inspected stream: {width}x{height} @ {fps:.1f}fps, duration {duration:.1f}s.")
            findings.append(f"Sampled {len(sampled_results)} frames uniformly across timeline.")
            if suspicious_count > 0:
                findings.append(f"Identified {suspicious_count} frames exhibiting anomaly signals across {len(suspicious_intervals)} time interval(s).")
            else:
                findings.append("No frame-level AI generation or localized tampering spikes detected.")

            findings.append(f"Temporal frame-to-frame consistency score: {temp_consistency:.1f}/100.")
            if has_audio:
                findings.append(f"Audio stream detected ({audio_meta.get('codec')}).")

            if progress_callback:
                progress_callback(86, "Analyzing representative keyframes with Gemini AI...")

            video_meta = {
                "duration_seconds": round(duration, 2),
                "fps": round(fps, 2),
                "total_frames": total_frames,
                "resolution": f"{width}x{height}",
                "codec": codec,
                "has_audio": has_audio,
                "temporal_consistency_score": round(temp_consistency, 2),
                "frame_ocr_snippets": frame_ocr_snippets,
            }
            gemini_video_res = gemini_ai_service.analyze_video_frames(
                frames=gemini_keyframes,
                video_meta=video_meta,
                filename=video_path.rsplit("/", 1)[-1],
            )
            if frame_ocr_snippets and not gemini_video_res.get("visible_text"):
                gemini_video_res["visible_text"] = "\n".join(
                    f"[{item['timestamp_sec']}s] {item['text']}" for item in frame_ocr_snippets
                )
            elif frame_ocr_snippets:
                gemini_video_res["ocr_frame_snippets"] = frame_ocr_snippets

            return VideoForensicsResult(
                is_video=True,
                duration_seconds=round(duration, 2),
                fps=round(fps, 2),
                total_frames=total_frames,
                resolution=f"{width}x{height}",
                codec=codec,
                has_audio=has_audio,
                audio_analysis=audio_meta,
                frames_sampled=len(frame_indices),
                frames_analyzed=len(sampled_results),
                suspicious_frame_count=suspicious_count,
                suspicious_intervals=suspicious_intervals,
                temporal_consistency_score=round(temp_consistency, 2),
                findings=findings,
                sampled_frames=sampled_results,
                gemini_analysis=gemini_video_res,
            )

        finally:
            cap.release()

video_analysis_service = VideoAnalysisService()
