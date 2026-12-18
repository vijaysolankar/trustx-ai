"""
TrustX AI - Reusable Gemini AI Multimodal & Document Analysis Service
Uses the official `google-genai` SDK (>= 3.8.0) with `gemini-4-hydrogen` on the
backend only. Never exposes API keys to the frontend and never fabricates
certainty percentages or conclusive authenticity claims.
"""

import base64
import json
import logging
import os
import re
from typing import Any, Dict, List, Optional

from app.core.config import settings

logger = logging.getLogger(__name__)

GEMINI_AUTH_DISCLAIMER = (
    "AI-assisted visual and textual analysis cannot conclusively prove whether an image, "
    "video, or document is authentic or AI-generated. Observed evidence, possible manipulation "
    "indicators, and uncertain findings are reported separately for human review."
)


def _sanitize_error_message(raw: str) -> str:
    """Redact any credential-like substrings from error messages before logging or returning."""
    if not raw:
        return ""
    sanitized = re.sub(r"(key|api_key|token)=[^&\s'\"]+", r"\1=[REDACTED]", raw, flags=re.IGNORECASE)
    sanitized = re.sub(r"\b(AIza[0-9A-Za-z_\-]{10,}|AQ\.[0-9A-Za-z_\-\.]{10,})\b", "[REDACTED_KEY]", sanitized)
    return sanitized


def _safe_json_extract(raw_text: str) -> Optional[Dict[str, Any]]:
    """Parse JSON object from model output, stripping optional markdown code fences."""
    if not raw_text or not raw_text.strip():
        return None
    text = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, re.DOTALL)
    if fence_match:
        text = fence_match.group(1).strip()
    else:
        brace_start = text.find("{")
        brace_end = text.rfind("}")
        if brace_start != -1 and brace_end > brace_start:
            text = text[brace_start : brace_end + 1]
    try:
        parsed = json.loads(text)
        return parsed if isinstance(parsed, dict) else None
    except Exception:
        return None


class GeminiAIService:
    """Backend-only Gemini multimodal analysis, video frame synthesis, and OCR summarization."""

    def __init__(self):
        self.model_name = settings.GEMINI_MODEL or "gemini-4-hydrogen"
        self.fallback_model_name = settings.GEMINI_FALLBACK_MODEL or "gemini-3.5-flash-lite"

    def is_configured(self) -> bool:
        return settings.is_gemini_configured()

    @staticmethod
    def _check_sdk() -> Dict[str, Any]:
        try:
            import google.genai as genai_pkg

            return {"installed": True, "version": getattr(genai_pkg, "__version__", "installed")}
        except Exception:
            return {"installed": False, "version": None}

    def get_status(self) -> Dict[str, Any]:
        configured = self.is_configured()
        sdk_info = self._check_sdk()
        available = bool(configured and sdk_info["installed"])
        if available:
            user_message = f"Gemini AI ({self.model_name}) is active."
            status_val = "online"
            details = f"Gemini API configured ({self.model_name}, sdk={sdk_info['version']})"
        elif not sdk_info["installed"]:
            user_message = "Gemini AI analysis is unavailable because the google-genai SDK is not installed; only local forensic and OCR checks are active."
            status_val = "unavailable"
            details = user_message
        else:
            user_message = "Gemini AI analysis is unavailable (GEMINI_API_KEY not configured on backend); only local forensic and OCR checks are active."
            status_val = "unavailable"
            details = user_message

        return {
            "configured": configured,
            "available": available,
            "model": self.model_name,
            "fallback_model": self.fallback_model_name,
            "sdk_installed": sdk_info["installed"],
            "sdk_version": sdk_info["version"],
            "key_source": settings.get_gemini_key_source() if configured else "missing",
            "status": status_val,
            "user_message": user_message,
            "details": details,
        }

    def verify_live_connectivity(self) -> Dict[str, Any]:
        """Verify live Gemini API authentication and model availability without exposing credentials."""
        if not self.is_configured():
            return {
                "authenticated": False,
                "status": "unconfigured",
                "model": self.model_name,
                "error": "GEMINI_API_KEY is not configured in backend environment.",
            }
        try:
            client = self._create_client()
            if client is None:
                return {
                    "authenticated": False,
                    "status": "unconfigured",
                    "model": self.model_name,
                    "error": "Unable to initialize Gemini client.",
                }
            models = list(client.models.list())
            model_names = [getattr(m, "name", str(m)) for m in models]
            return {
                "authenticated": True,
                "status": "online",
                "model": self.model_name,
                "available_models_count": len(model_names),
                "available_models_sample": model_names[:10],
            }
        except Exception as exc:
            msg = _sanitize_error_message(str(exc))
            logger.warning("[TrustX Gemini] Connectivity verification failed: %s", msg[:220])
            return {
                "authenticated": False,
                "status": "auth_error",
                "model": self.model_name,
                "error": msg[:260],
            }

    def _create_client(self, timeout_seconds: float = 35.0):
        api_key = settings.get_gemini_api_key()
        if not api_key:
            return None
        from google import genai

        return genai.Client(
            api_key=api_key,
            http_options={
                "timeout": int(max(10.0, timeout_seconds) * 1000),
                "retry_options": {"attempts": 1},
            },
        )

    def _run_interaction(
        self,
        input_parts: Any,
        system_instruction: Optional[str] = None,
        timeout_seconds: float = 35.0,
    ) -> Dict[str, Any]:
        """Execute a single stateless Gemini interaction with bounded timeout & rate-limit handling."""
        client = self._create_client(timeout_seconds=timeout_seconds)
        if client is None:
            return {
                "ok": False,
                "status": "unconfigured",
                "error": "GEMINI_API_KEY is not configured on the backend.",
                "text": "",
                "model_used": self.model_name,
            }

        primary_model = settings.GEMINI_MODEL or self.model_name
        fallback_model = getattr(settings, "GEMINI_FALLBACK_MODEL", None) or self.fallback_model_name
        candidate_models = [primary_model]
        if fallback_model and fallback_model != primary_model and not primary_model.startswith("nonexistent"):
            candidate_models.append(fallback_model)

        last_result: Optional[Dict[str, Any]] = None
        for idx, model_to_use in enumerate(candidate_models):
            try:
                kwargs: Dict[str, Any] = {
                    "model": model_to_use,
                    "input": input_parts,
                    "store": False,
                    "timeout": timeout_seconds,
                }
                if system_instruction:
                    kwargs["system_instruction"] = system_instruction

                interaction = client.interactions.create(**kwargs)
                output_text = (getattr(interaction, "output_text", None) or "").strip()
                if not output_text and getattr(interaction, "steps", None):
                    chunks: List[str] = []
                    for step in interaction.steps:
                        if getattr(step, "type", None) == "model_output":
                            for item in getattr(step, "content", []) or []:
                                if getattr(item, "type", None) == "text" and getattr(item, "text", None):
                                    chunks.append(item.text)
                    output_text = "\n".join(chunks).strip()

                return {
                    "ok": True,
                    "status": "completed",
                    "text": output_text,
                    "model_used": model_to_use,
                    "interaction_id": getattr(interaction, "id", None),
                }
            except Exception as exc:
                err_str = _sanitize_error_message(str(exc))
                lower = err_str.lower()
                if "429" in err_str or "resource_exhausted" in lower or "rate" in lower or "quota" in lower or "too_many_requests" in lower:
                    status = "rate_limited"
                    msg = f"Gemini API rate limit or quota reached on {model_to_use}."
                elif "503" in err_str or "service_unavailable" in lower:
                    status = "service_unavailable"
                    msg = f"Gemini model {model_to_use} temporarily unavailable (503)."
                elif "401" in err_str or "403" in err_str or "api_key_invalid" in lower or "unauthenticated" in lower or "permission_denied" in lower:
                    status = "auth_error"
                    msg = f"Gemini API authentication/authorization error: {err_str[:220]}"
                elif "timeout" in lower or "timed out" in lower:
                    status = "timeout"
                    msg = f"Gemini API request timed out on {model_to_use}."
                else:
                    status = "error"
                    msg = f"Gemini API error: {err_str[:220]}"
                logger.warning("[TrustX Gemini] %s", msg)
                last_result = {
                    "ok": False,
                    "status": status,
                    "error": msg,
                    "text": "",
                    "model_used": model_to_use,
                }
                # Only retry on alternate Gemini model if rate-limited or 503 transient capacity error
                if idx + 1 < len(candidate_models) and status in ("rate_limited", "service_unavailable"):
                    logger.info("[TrustX Gemini] Retrying request with fallback Gemini model '%s'.", candidate_models[idx + 1])
                    continue
                return last_result

        return last_result or {
            "ok": False,
            "status": "error",
            "error": "Gemini request failed.",
            "text": "",
            "model_used": primary_model,
        }

    # ------------------------------------------------------------------
    # 1. Complementary Visual OCR / Handwriting Extraction
    # ------------------------------------------------------------------

    def extract_text_from_image(self, image_bytes: bytes, mime_type: str = "image/jpeg") -> Dict[str, Any]:
        """Extract visible printed or handwritten text from an image using Gemini vision."""
        if not self.is_configured():
            return {"ok": False, "status": "unconfigured", "text": "", "error": "Gemini API key not configured."}
        if not image_bytes:
            return {"ok": False, "status": "invalid_input", "text": "", "error": "Empty image bytes."}

        b64 = base64.b64encode(image_bytes).decode("utf-8")
        prompt = (
            "Transcribe ALL visible text in this image verbatim in reading order, including printed "
            "and handwritten text if legible. Return ONLY a JSON object with keys: "
            '{"text": string, "handwriting_detected": boolean, "unreadable_regions": string[]}. '
            "If no readable text is present, return an empty string for text."
        )
        res = self._run_interaction(
            [
                {"type": "image", "mime_type": mime_type or "image/jpeg", "data": b64},
                {"type": "text", "text": prompt},
            ],
            system_instruction="You are a precise OCR transcription assistant. Never invent illegible text.",
        )
        if not res["ok"]:
            return res

        parsed = _safe_json_extract(res["text"])
        if parsed is not None:
            return {
                "ok": True,
                "status": "completed",
                "text": str(parsed.get("text") or "").strip(),
                "handwriting_detected": bool(parsed.get("handwriting_detected", False)),
                "unreadable_regions": parsed.get("unreadable_regions") or [],
            }
        return {
            "ok": True,
            "status": "completed",
            "text": res["text"].strip(),
            "handwriting_detected": False,
            "unreadable_regions": [],
        }

    # ------------------------------------------------------------------
    # 2. Image Analysis (Content + Entities + Careful Authenticity)
    # ------------------------------------------------------------------

    def analyze_image(
        self,
        image_bytes: bytes,
        mime_type: str = "image/jpeg",
        ocr_text: str = "",
        filename: str = "image.jpg",
    ) -> Dict[str, Any]:
        """Analyze an image via Gemini and return structured content & authenticity evidence."""
        if not self.is_configured():
            return self._fallback_image_analysis(ocr_text=ocr_text, filename=filename, status="fallback_unconfigured")

        if not image_bytes:
            return self._fallback_image_analysis(
                ocr_text=ocr_text,
                filename=filename,
                status="error",
                error="Empty image payload.",
            )

        b64 = base64.b64encode(image_bytes).decode("utf-8")
        prompt = (
            f"Analyze the uploaded image '{filename}'.\n"
            f"OCR text already extracted (may be empty if photographic): {ocr_text[:2500]}\n\n"
            "Return ONLY valid JSON with this exact schema:\n"
            "{\n"
            '  "objects_and_content": ["list of visible objects, people, UI elements, or regions"],\n'
            '  "description": "concise factual description of the image",\n'
            '  "visible_text": "exact visible text observed in the image, or empty string",\n'
            '  "document_type": "applicable document category or Not a Document",\n'
            '  "extracted_entities": {\n'
            '    "names": [],\n'
            '    "dates": [],\n'
            '    "numbers": [],\n'
            '    "important_info": []\n'
            "  },\n"
            '  "visual_inconsistencies": ["lighting, perspective, font alignment, or boundary anomalies observed"],\n'
            '  "editing_indicators": ["possible editing/compositing indicators if observable"],\n'
            '  "authenticity_assessment": {\n'
            '    "observed_evidence": ["objective visual facts observed"],\n'
            '    "possible_manipulation_indicators": ["any suspicious edits or empty list"],\n'
            '    "ai_generated_assessment": "cautious qualitative assessment without claiming certainty or fake percentages",\n'
            '    "uncertain_or_inconclusive_findings": ["aspects that cannot be determined from pixels alone"]\n'
            "  }\n"
            "}\n"
            "RULES: Never invent missing names/dates/IDs. Never claim conclusive proof of originality or AI generation. "
            "Never output fabricated authenticity percentages or confidence scores."
        )

        res = self._run_interaction(
            [
                {"type": "image", "mime_type": mime_type or "image/jpeg", "data": b64},
                {"type": "text", "text": prompt},
            ],
            system_instruction=(
                "You are a digital media and document inspection analyst. Report only directly observable "
                "visual evidence, keep uncertain conclusions explicitly marked as inconclusive, and never fabricate certainty percentages."
            ),
        )
        if not res["ok"]:
            return self._fallback_image_analysis(
                ocr_text=ocr_text,
                filename=filename,
                status=res["status"],
                error=res.get("error"),
            )

        parsed = _safe_json_extract(res["text"])
        if not parsed:
            return {
                "gemini_available": True,
                "status": "completed",
                "model": self.model_name,
                "objects_and_content": [],
                "description": res["text"][:1000],
                "visible_text": ocr_text,
                "document_type": "General Image",
                "extracted_entities": {"names": [], "dates": [], "numbers": [], "important_info": []},
                "visual_inconsistencies": [],
                "editing_indicators": [],
                "authenticity_assessment": {
                    "observed_evidence": [res["text"][:600]],
                    "possible_manipulation_indicators": [],
                    "ai_generated_assessment": "Qualitative narrative generated; structured indicators inconclusive.",
                    "uncertain_or_inconclusive_findings": ["Pixel inspection alone cannot conclusively establish origin."],
                },
                "limitations_disclaimer": GEMINI_AUTH_DISCLAIMER,
            }

        auth = parsed.get("authenticity_assessment") or {}
        entities = parsed.get("extracted_entities") or {}
        return {
            "gemini_available": True,
            "status": "completed",
            "model": res.get("model_used") or self.model_name,
            "objects_and_content": list(parsed.get("objects_and_content") or []),
            "description": str(parsed.get("description") or "").strip(),
            "visible_text": str(parsed.get("visible_text") or "").strip(),
            "document_type": str(parsed.get("document_type") or "Not a Document"),
            "extracted_entities": {
                "names": list(entities.get("names") or []),
                "dates": list(entities.get("dates") or []),
                "numbers": list(entities.get("numbers") or []),
                "important_info": list(entities.get("important_info") or []),
            },
            "visual_inconsistencies": list(parsed.get("visual_inconsistencies") or []),
            "editing_indicators": list(parsed.get("editing_indicators") or []),
            "authenticity_assessment": {
                "observed_evidence": list(auth.get("observed_evidence") or []),
                "possible_manipulation_indicators": list(auth.get("possible_manipulation_indicators") or []),
                "ai_generated_assessment": str(
                    auth.get("ai_generated_assessment")
                    or "No definitive AI-generation determination can be made from visual inspection alone."
                ),
                "uncertain_or_inconclusive_findings": list(
                    auth.get("uncertain_or_inconclusive_findings")
                    or ["Visual inspection alone cannot conclusively verify original capture vs synthetic generation."]
                ),
            },
            "limitations_disclaimer": GEMINI_AUTH_DISCLAIMER,
        }

    # ------------------------------------------------------------------
    # 3. Video Analysis (Sampled Representative Frames)
    # ------------------------------------------------------------------

    def analyze_video_frames(
        self,
        frames: List[Dict[str, Any]],
        video_meta: Dict[str, Any],
        filename: str = "video.mp4",
    ) -> Dict[str, Any]:
        """
        Analyze representative sampled video frames (each containing `timestamp_sec` and `jpeg_bytes`
        or `thumbnail_base64`) through Gemini. Never sends raw unsupported video containers directly.
        """
        if not frames:
            return self._fallback_video_analysis(
                frames=[],
                video_meta=video_meta,
                filename=filename,
                status="error",
                error="No decodable video frames available.",
            )

        if not self.is_configured():
            return self._fallback_video_analysis(
                frames=frames,
                video_meta=video_meta,
                filename=filename,
                status="fallback_unconfigured",
            )

        # Select up to 10 evenly spaced keyframes
        step = max(1, len(frames) // 10)
        selected = frames[::step][:10]

        input_parts: List[Dict[str, Any]] = []
        ts_labels: List[str] = []
        for idx, frame in enumerate(selected, start=1):
            b64_data = frame.get("jpeg_base64")
            if not b64_data and frame.get("jpeg_bytes"):
                b64_data = base64.b64encode(frame["jpeg_bytes"]).decode("utf-8")
            elif not b64_data and isinstance(frame.get("thumbnail_base64"), str):
                raw_thumb = frame["thumbnail_base64"]
                b64_data = raw_thumb.split(",", 1)[1] if "," in raw_thumb else raw_thumb
            if not b64_data:
                continue
            ts = frame.get("timestamp_sec", 0.0)
            ts_labels.append(f"Frame {idx}: {ts}s")
            input_parts.append({"type": "text", "text": f"Sampled Frame {idx} at timestamp {ts}s:"})
            input_parts.append({"type": "image", "mime_type": "image/jpeg", "data": b64_data})

        if not ts_labels:
            return self._fallback_video_analysis(
                frames=frames,
                video_meta=video_meta,
                filename=filename,
                status="error",
                error="Could not encode representative video frames.",
            )

        prompt = (
            f"Analyze these {len(ts_labels)} representative video frames from '{filename}' "
            f"(resolution {video_meta.get('resolution', 'unknown')}, duration {video_meta.get('duration_seconds', 0)}s, "
            f"fps {video_meta.get('fps', 0)}).\n"
            f"Timestamps: {', '.join(ts_labels)}.\n\n"
            "Return ONLY valid JSON with this exact schema:\n"
            "{\n"
            '  "video_summary": "concise summary of what happens across the sampled frames",\n'
            '  "objects_and_scenes": ["key objects, people, and scenes observed"],\n'
            '  "visible_text_from_frames": ["any legible text shown in frames"],\n'
            '  "timestamp_observations": [\n'
            '    {"timestamp_sec": 0.0, "observation": "what is visible", "visible_text": "", "visual_inconsistencies": []}\n'
            "  ],\n"
            '  "possible_visual_inconsistencies": ["cross-frame jumps, lighting shifts, warping, or blending anomalies"],\n'
            '  "authenticity_assessment": {\n'
            '    "observed_evidence": ["objective frame-level observations"],\n'
            '    "possible_manipulation_indicators": ["observable temporal or blending anomalies, if any"],\n'
            '    "ai_generated_assessment": "cautious qualitative assessment without fabricated percentages or absolute claims",\n'
            '    "uncertain_or_inconclusive_findings": ["limitations of frame-sampled inspection"]\n'
            "  }\n"
            "}\n"
            "RULES: Never invent text or timestamps not supplied. Never claim conclusive proof of authenticity or AI generation."
        )
        input_parts.append({"type": "text", "text": prompt})

        res = self._run_interaction(
            input_parts,
            system_instruction=(
                "You are a video media inspection analyst reviewing sampled keyframes. "
                "Report timestamped visual facts and cautious qualitative observations only."
            ),
            timeout_seconds=60.0,
        )
        if not res["ok"]:
            return self._fallback_video_analysis(
                frames=frames,
                video_meta=video_meta,
                filename=filename,
                status=res["status"],
                error=res.get("error"),
            )

        parsed = _safe_json_extract(res["text"])
        if not parsed:
            return {
                "gemini_available": True,
                "status": "completed",
                "model": self.model_name,
                "video_summary": res["text"][:1000],
                "objects_and_scenes": [],
                "visible_text_from_frames": [],
                "timestamp_observations": [],
                "possible_visual_inconsistencies": [],
                "authenticity_assessment": {
                    "observed_evidence": [res["text"][:500]],
                    "possible_manipulation_indicators": [],
                    "ai_generated_assessment": "Qualitative summary generated; frame sampling cannot conclusively prove origin.",
                    "uncertain_or_inconclusive_findings": ["Frame-sampled review may miss brief sub-second transitions."],
                },
                "limitations_disclaimer": GEMINI_AUTH_DISCLAIMER,
            }

        auth = parsed.get("authenticity_assessment") or {}
        return {
            "gemini_available": True,
            "status": "completed",
            "model": res.get("model_used") or self.model_name,
            "video_summary": str(parsed.get("video_summary") or "").strip(),
            "objects_and_scenes": list(parsed.get("objects_and_scenes") or []),
            "visible_text_from_frames": list(parsed.get("visible_text_from_frames") or []),
            "timestamp_observations": list(parsed.get("timestamp_observations") or []),
            "possible_visual_inconsistencies": list(parsed.get("possible_visual_inconsistencies") or []),
            "authenticity_assessment": {
                "observed_evidence": list(auth.get("observed_evidence") or []),
                "possible_manipulation_indicators": list(auth.get("possible_manipulation_indicators") or []),
                "ai_generated_assessment": str(
                    auth.get("ai_generated_assessment")
                    or "No definitive AI-generation conclusion can be made from sampled frames alone."
                ),
                "uncertain_or_inconclusive_findings": list(
                    auth.get("uncertain_or_inconclusive_findings")
                    or ["Sampled frames cannot guarantee full temporal provenance."]
                ),
            },
            "limitations_disclaimer": GEMINI_AUTH_DISCLAIMER,
        }

    # ------------------------------------------------------------------
    # 4. OCR Content Summarization (Separates Facts vs AI Interpretation)
    # ------------------------------------------------------------------

    def summarize_ocr_document(
        self,
        ocr_text: str,
        extracted_fields: Dict[str, Any],
        document_type: str = "General Document",
        filename: str = "document",
    ) -> Dict[str, Any]:
        """Send OCR-extracted text to Gemini to synthesize a grounded summary."""
        if not ocr_text or not ocr_text.strip():
            return self._fallback_document_summary(
                ocr_text="",
                extracted_fields=extracted_fields,
                document_type=document_type,
                status="empty_ocr",
            )

        if not self.is_configured():
            return self._fallback_document_summary(
                ocr_text=ocr_text,
                extracted_fields=extracted_fields,
                document_type=document_type,
                status="fallback_unconfigured",
            )

        prompt = (
            f"Summarize the following OCR-extracted text from '{filename}' (preliminary classification: {document_type}).\n"
            f"Structured OCR facts already detected (masked where sensitive): {json.dumps(extracted_fields, ensure_ascii=False)}\n\n"
            f"OCR TEXT:\n{ocr_text[:12000]}\n\n"
            "Return ONLY valid JSON with this exact schema:\n"
            "{\n"
            '  "document_overview": "clear 1-3 sentence overview",\n'
            '  "document_type": "detected document type",\n'
            '  "main_information": "concise bullet-style prose of primary subject matter",\n'
            '  "important_names": [],\n'
            '  "dates": [],\n'
            '  "numbers": [],\n'
            '  "key_points": [],\n'
            '  "missing_or_unreadable_information": [],\n'
            '  "ai_summary": "concise Gemini interpretation clearly marked as AI-generated"\n'
            "}\n"
            "RULES: Ground every name, date, and number strictly in the OCR TEXT. Do NOT invent missing fields or sensitive numbers."
        )

        res = self._run_interaction(
            prompt,
            system_instruction=(
                "You summarize OCR-extracted documents accurately. Strictly separate factual OCR observations "
                "from your AI summary and never hallucinate missing fields."
            ),
        )
        if not res["ok"]:
            return self._fallback_document_summary(
                ocr_text=ocr_text,
                extracted_fields=extracted_fields,
                document_type=document_type,
                status=res["status"],
                error=res.get("error"),
            )

        parsed = _safe_json_extract(res["text"])
        if not parsed:
            return self._fallback_document_summary(
                ocr_text=ocr_text,
                extracted_fields=extracted_fields,
                document_type=document_type,
                status="completed",
                ai_override_summary=res["text"][:1000],
            )

        return {
            "gemini_available": True,
            "status": "completed",
            "model": res.get("model_used") or self.model_name,
            "document_overview": str(parsed.get("document_overview") or "").strip(),
            "document_type": str(parsed.get("document_type") or document_type),
            "main_information": str(parsed.get("main_information") or "").strip(),
            "important_names": list(parsed.get("important_names") or []),
            "dates": list(parsed.get("dates") or []),
            "numbers": list(parsed.get("numbers") or []),
            "key_points": list(parsed.get("key_points") or []),
            "missing_or_unreadable_information": list(parsed.get("missing_or_unreadable_information") or []),
            "ai_summary": str(parsed.get("ai_summary") or parsed.get("document_overview") or "").strip(),
            "facts_vs_interpretation_note": "Extracted fields and raw text come directly from OCR; the summary above is Gemini AI interpretation.",
        }

    # ------------------------------------------------------------------
    # Deterministic Grounded Fallbacks (No Fabricated Claims)
    # ------------------------------------------------------------------

    def _fallback_image_analysis(
        self,
        ocr_text: str,
        filename: str,
        status: str,
        error: Optional[str] = None,
    ) -> Dict[str, Any]:
        words = (ocr_text or "").split()
        lines = [ln.strip() for ln in (ocr_text or "").splitlines() if ln.strip()]
        dates = list(dict.fromkeys(re.findall(r"\b(?:\d{1,2}[\/\-\.]\d{1,2}[\/\-\.](?:19|20)\d{2}|(?:19|20)\d{2}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2})\b", ocr_text or "")))
        numbers = list(dict.fromkeys(re.findall(r"\b[A-Z]{2,5}[-/]\d{3,10}|\b\d{6,12}\b", ocr_text or "")))
        reason = error or "GEMINI_API_KEY is not configured or the Gemini model is unreachable."
        user_notice = (
            f"Gemini AI visual analysis is currently unavailable ({reason}). "
            "Showing deterministic local OCR and pixel forensic heuristics only."
        )
        return {
            "gemini_available": False,
            "status": status,
            "model": f"{self.model_name} (unavailable-local-heuristics)",
            "error": error or reason,
            "user_message": user_notice,
            "objects_and_content": ["Uploaded visual asset", f"OCR detected {len(words)} word(s)"] if words else ["Uploaded visual asset"],
            "description": (
                f"Image '{filename}' processed via local OCR and forensic pixel pipeline "
                f"({len(words)} OCR words extracted)."
                + (f" ({error})" if error else "")
            ),
            "visible_text": ocr_text or "",
            "document_type": "Text-Bearing Image" if len(words) >= 5 else "General Image",
            "extracted_entities": {
                "names": [],
                "dates": dates[:6],
                "numbers": numbers[:6],
                "important_info": lines[:4],
            },
            "visual_inconsistencies": [],
            "editing_indicators": [],
            "authenticity_assessment": {
                "observed_evidence": [
                    f"Extracted {len(words)} words via local OCR." if words else "No machine-readable text detected by local OCR.",
                    "Pixel-level ELA, noise variance, and 2D-FFT spectral checks computed independently.",
                ],
                "possible_manipulation_indicators": [],
                "ai_generated_assessment": (
                    "Gemini multimodal assessment unavailable (configure GEMINI_API_KEY on backend); "
                    "refer to 2D-FFT spectral and ELA forensic panels for pixel-level indicators."
                ),
                "uncertain_or_inconclusive_findings": [
                    "Semantic visual scene assessment requires backend GEMINI_API_KEY.",
                    "Automated signals alone cannot conclusively confirm originality or AI synthesis.",
                ],
            },
            "limitations_disclaimer": GEMINI_AUTH_DISCLAIMER,
        }

    def _fallback_video_analysis(
        self,
        frames: List[Dict[str, Any]],
        video_meta: Dict[str, Any],
        filename: str,
        status: str,
        error: Optional[str] = None,
    ) -> Dict[str, Any]:
        observations = []
        collected_text: List[str] = []
        for f in frames[:12]:
            txt = str(f.get("visible_text") or "").strip()
            if txt:
                collected_text.append(txt)
            observations.append(
                {
                    "timestamp_sec": f.get("timestamp_sec", 0.0),
                    "observation": (
                        f"Frame #{f.get('frame_index', 0)} inspected; "
                        + (", ".join(f.get("reasons") or []) if f.get("reasons") else "no local frame anomaly flags.")
                    ),
                    "visible_text": txt,
                    "visual_inconsistencies": list(f.get("reasons") or []),
                }
            )
        reason = error or "GEMINI_API_KEY is not configured or the Gemini model is unreachable."
        user_notice = (
            f"Gemini AI video analysis is currently unavailable ({reason}). "
            "Showing sampled frame temporal and spectral heuristics only."
        )
        return {
            "gemini_available": False,
            "status": status,
            "model": f"{self.model_name} (unavailable-local-heuristics)",
            "error": error or reason,
            "user_message": user_notice,
            "video_summary": (
                f"Video '{filename}' ({video_meta.get('resolution', 'unknown')}, "
                f"{video_meta.get('duration_seconds', 0)}s) sampled across {len(frames)} frames."
                + (f" ({error})" if error else "")
            ),
            "objects_and_scenes": [f"Video stream {video_meta.get('resolution', '')} @ {video_meta.get('fps', '')} fps"],
            "visible_text_from_frames": list(dict.fromkeys(collected_text))[:10],
            "timestamp_observations": observations,
            "possible_visual_inconsistencies": [
                r for f in frames for r in (f.get("reasons") or [])
            ][:10],
            "authenticity_assessment": {
                "observed_evidence": [
                    f"Sampled {len(frames)} frames uniformly across {video_meta.get('duration_seconds', 0)}s timeline."
                ],
                "possible_manipulation_indicators": [
                    r for f in frames for r in (f.get("reasons") or [])
                ][:6],
                "ai_generated_assessment": (
                    "Gemini video scene synthesis unavailable (configure GEMINI_API_KEY on backend); "
                    "frame-level temporal and spectral heuristics evaluated locally."
                ),
                "uncertain_or_inconclusive_findings": [
                    "Sampled keyframes cannot conclusively determine authenticity or synthetic origin."
                ],
            },
            "limitations_disclaimer": GEMINI_AUTH_DISCLAIMER,
        }

    def _fallback_document_summary(
        self,
        ocr_text: str,
        extracted_fields: Dict[str, Any],
        document_type: str,
        status: str,
        error: Optional[str] = None,
        ai_override_summary: Optional[str] = None,
    ) -> Dict[str, Any]:
        words = (ocr_text or "").split()
        lines = [ln.strip() for ln in (ocr_text or "").splitlines() if len(ln.strip()) >= 6 and not ln.strip().startswith("--- Page")]
        dates = list(extracted_fields.get("dates") or [])
        names = [str(extracted_fields[k]) for k in ("applicant_name", "student_name", "customer_name", "seller_name") if extracted_fields.get(k)]
        numbers = [
            str(extracted_fields[k])
            for k in ("aadhaar_number", "pan_number", "passport_number", "document_number", "invoice_number", "registration_number", "seat_or_roll_number")
            if extracted_fields.get(k)
        ]

        if not words:
            overview = "No machine-readable text was extracted from this document."
            missing = ["No legible printed or handwritten text detected."]
        else:
            overview = (
                f"Document classified as {document_type} with {len(words)} extracted words "
                f"and {len(extracted_fields)} structured field(s)."
            )
            missing = []
            for check_key, label in [("applicant_name", "Person Name"), ("date_of_birth", "Date of Birth")]:
                if document_type == "Identity Document" and not extracted_fields.get(check_key):
                    missing.append(f"{label} not detected in OCR text.")

        reason = error or "GEMINI_API_KEY is not configured or the Gemini model is unreachable."
        user_notice = (
            f"Gemini AI document summarization is currently unavailable ({reason}). "
            "Showing OCR-grounded summary only."
        ) if not ai_override_summary else None
        return {
            "gemini_available": bool(ai_override_summary),
            "status": status,
            "model": self.model_name if ai_override_summary else f"{self.model_name} (unavailable-ocr-grounded)",
            "error": error or (None if ai_override_summary else reason),
            "user_message": user_notice,
            "document_overview": overview,
            "document_type": document_type,
            "main_information": " ".join(lines[:3])[:400] if lines else overview,
            "important_names": names,
            "dates": dates[:8],
            "numbers": numbers[:8],
            "key_points": lines[:5],
            "missing_or_unreadable_information": missing,
            "ai_summary": ai_override_summary or (
                f"{overview} "
                + ("Key highlights extracted directly from OCR text." if words else "Try uploading a clearer scan or enabling Gemini vision OCR.")
            ),
            "facts_vs_interpretation_note": "Extracted fields and raw text come directly from OCR; the summary is grounded strictly in extracted text.",
        }


gemini_ai_service = GeminiAIService()
