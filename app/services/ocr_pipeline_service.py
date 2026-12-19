"""
TrustX AI - Multi-Engine OCR & Structured Extraction Pipeline
Combines:
1. Tesseract OCR (when binary is installed)
2. RapidOCR ONNX (local neural OCR engine, zero OS binary dependency)
3. Google Cloud Vision OCR (optional when GOOGLE_CLOUD_VISION_API_KEY is configured)
4. Gemini Visual Text Extraction (complementary engine when GEMINI_API_KEY is configured)
5. PyMuPDF (fitz) + pypdf for digital and page-by-page scanned PDF rendering & extraction

Never falsely reports OCR UNAVAILABLE when a real OCR engine is active, and never invents
missing extracted fields.
"""

import base64
import importlib.util
import io
import logging
import os
import re
import shutil
import threading
from datetime import date, datetime
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pypdf
import requests
from PIL import Image, ImageEnhance

from app.core.config import settings

logger = logging.getLogger(__name__)

HAS_PYTESSERACT = importlib.util.find_spec("pytesseract") is not None
HAS_PYMUPDF = importlib.util.find_spec("pymupdf") is not None
HAS_RAPIDOCR = importlib.util.find_spec("rapidocr_onnxruntime") is not None

_DEVANAGARI_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")


def _normalize_digits(val: str) -> str:
    return (val or "").translate(_DEVANAGARI_DIGITS)


def calculate_reliable_age(dob_str: Optional[str], reference_date: Optional[date] = None) -> Optional[int]:
    """Derive whole-year age ONLY from a valid calendar DOB and reference date."""
    if not dob_str or not str(dob_str).strip():
        return None
    clean = _normalize_digits(str(dob_str)).strip()
    clean_spaces = re.sub(r"[,\.]", " ", clean)
    clean_spaces = re.sub(r"\s+", " ", clean_spaces)

    parsed: Optional[date] = None
    formats = [
        "%Y-%m-%d", "%Y/%m/%d", "%Y %m %d",
        "%d-%m-%Y", "%d/%m/%Y", "%d %m %Y",
        "%m-%d-%Y", "%m/%d/%Y",
        "%d %B %Y", "%d %b %Y", "%B %d %Y", "%b %d %Y",
    ]
    for fmt in formats:
        try:
            parsed = datetime.strptime(clean_spaces, fmt).date()
            break
        except ValueError:
            continue

    if parsed is None:
        m_dmy = re.search(r"\b(\d{1,2})[-/\.](\d{1,2})[-/\.](19\d{2}|20\d{2})\b", clean)
        if m_dmy:
            d, m, y = int(m_dmy.group(1)), int(m_dmy.group(2)), int(m_dmy.group(3))
            if m > 12 >= d:
                d, m = m, d
            if 1 <= m <= 12 and 1 <= d <= 31:
                try:
                    parsed = date(y, m, d)
                except ValueError:
                    parsed = None
        if parsed is None:
            m_ymd = re.search(r"\b(19\d{2}|20\d{2})[-/\.](\d{1,2})[-/\.](\d{1,2})\b", clean)
            if m_ymd:
                y, m, d = int(m_ymd.group(1)), int(m_ymd.group(2)), int(m_ymd.group(3))
                if 1 <= m <= 12 and 1 <= d <= 31:
                    try:
                        parsed = date(y, m, d)
                    except ValueError:
                        parsed = None

    if parsed is None:
        return None
    ref = reference_date or date.today()
    if parsed > ref or parsed.year < 1900:
        return None
    age = ref.year - parsed.year - ((ref.month, ref.day) < (parsed.month, parsed.day))
    if age < 0 or age > 125:
        return None
    return age


class OcrPipelineService:
    """Reliable multi-engine OCR and PDF extraction service."""

    def __init__(self):
        self._rapid_ocr_lock = threading.Lock()
        self._rapid_ocr_engine: Any = None
        self._rapid_ocr_init_failed = False

    def get_tesseract_bin(self) -> Optional[str]:
        return shutil.which("tesseract")

    def _is_rapidocr_enabled(self) -> bool:
        # RapidOCR ONNX keeps ~250MB in RSS; on memory-constrained production containers
        # where Tesseract subprocess + Gemini Vision OCR are active, skip loading ONNX unless opted in.
        default_flag = "false" if (settings.APP_ENV == "production" and bool(self.get_tesseract_bin())) else "true"
        return os.getenv("ENABLE_RAPIDOCR", default_flag).lower() == "true"

    def _get_rapid_ocr(self):
        if not HAS_RAPIDOCR or self._rapid_ocr_init_failed or not self._is_rapidocr_enabled():
            return None
        if self._rapid_ocr_engine is not None:
            return self._rapid_ocr_engine
        with self._rapid_ocr_lock:
            if self._rapid_ocr_engine is None and not self._rapid_ocr_init_failed:
                try:
                    from rapidocr_onnxruntime import RapidOCR

                    self._rapid_ocr_engine = RapidOCR()
                except Exception as exc:
                    logger.warning("[TrustX OCR] RapidOCR initialization failed: %s", exc)
                    self._rapid_ocr_init_failed = True
                    return None
        return self._rapid_ocr_engine

    def get_status(self) -> Dict[str, Any]:
        tesseract_bin = self.get_tesseract_bin()
        tesseract_ready = bool(HAS_PYTESSERACT and tesseract_bin)
        rapidocr_ready = bool(HAS_RAPIDOCR and self._is_rapidocr_enabled() and not self._rapid_ocr_init_failed)
        vision_ready = settings.is_cloud_vision_configured()
        gemini_ready = settings.is_gemini_configured()
        any_ready = tesseract_ready or rapidocr_ready or vision_ready or gemini_ready

        engines: List[str] = []
        if tesseract_ready:
            engines.append("Tesseract OCR")
        if rapidocr_ready:
            engines.append("RapidOCR ONNX")
        if vision_ready:
            engines.append("Google Cloud Vision OCR")
        if gemini_ready:
            engines.append("Gemini Vision OCR")

        return {
            "available": any_ready,
            "status": "online" if any_ready else "unavailable",
            "active_engine": " + ".join(engines) if engines else "Unavailable",
            "engines_available": engines,
            "tesseract_installed": tesseract_ready,
            "tesseract_bin": tesseract_bin,
            "binary_path": tesseract_bin or "Not Found",
            "rapidocr_available": rapidocr_ready,
            "pymupdf_available": HAS_PYMUPDF,
            "pdf_engine": "PyMuPDF (fitz) + pypdf" if HAS_PYMUPDF else "pypdf",
            "cloud_vision_configured": vision_ready,
            "gemini_ocr_available": gemini_ready,
            "details": (
                f"Active OCR engines: {', '.join(engines)}"
                if engines
                else "No local or cloud OCR engines available."
            ),
        }

    def _preprocess_image(self, image: Image.Image) -> Image.Image:
        """Normalize resolution and contrast for optimal OCR accuracy."""
        img = image.convert("RGB")
        w, h = img.size
        max_dim = max(w, h)
        if max_dim < 700:
            scale = min(2.4, 1100.0 / max(max_dim, 1))
            img = img.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.Resampling.LANCZOS)
        elif max_dim > 1600:
            scale = 1600.0 / max_dim
            img = img.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.Resampling.LANCZOS)
        return img

    def _run_rapidocr(self, image: Image.Image) -> Tuple[str, List[Dict[str, Any]], Optional[float]]:
        engine = self._get_rapid_ocr()
        if engine is None:
            return "", [], None
        try:
            import pytesseract

            proc = self._preprocess_image(image)
            arr = np.array(proc)
            result, _ = engine(arr)
            if not result:
                # Retry with enhanced contrast grayscale -> RGB for faint scans
                enh = ImageEnhance.Contrast(proc.convert("L")).enhance(1.7).convert("RGB")
                result, _ = engine(np.array(enh))
            if not result:
                return "", [], None

            lines: List[str] = []
            blocks: List[Dict[str, Any]] = []
            confs: List[float] = []
            for item in result:
                if not item or len(item) < 3:
                    continue
                box_pts, text_str, score = item[0], str(item[1] or "").strip(), float(item[2] or 0.0)
                if not text_str:
                    continue
                lines.append(text_str)
                conf_pct = round(score * 100.0, 1) if score <= 1.0 else round(score, 1)
                confs.append(conf_pct)
                flat_box = None
                if isinstance(box_pts, list) and len(box_pts) >= 4:
                    try:
                        xs = [int(p[0]) for p in box_pts]
                        ys = [int(p[1]) for p in box_pts]
                        flat_box = [min(xs), min(ys), max(1, max(xs) - min(xs)), max(1, max(ys) - min(ys))]
                    except Exception:
                        flat_box = None
                blocks.append({"text": text_str, "box": flat_box, "confidence": conf_pct})

            avg_conf = round(float(np.mean(confs)), 1) if confs else None
            return "\n".join(lines).strip(), blocks, avg_conf
        except Exception as exc:
            logger.warning("[TrustX OCR] RapidOCR execution error: %s", exc)
            return "", [], None

    def _run_tesseract(self, image: Image.Image, lang: str = "eng") -> Tuple[str, List[Dict[str, Any]], Optional[float]]:
        tesseract_bin = self.get_tesseract_bin()
        if not (HAS_PYTESSERACT and tesseract_bin):
            return "", [], None
        try:
            import pytesseract

            proc = self._preprocess_image(image)
            enh = ImageEnhance.Contrast(proc.convert("L")).enhance(1.6)
            available = set(pytesseract.get_languages(config="") or ["eng"])
            parts = [p.strip() for p in lang.split("+") if p.strip() in available]
            resolved_lang = "+".join(parts) if parts else ("eng" if "eng" in available else next(iter(available), "eng"))

            extracted = pytesseract.image_to_string(enh, lang=resolved_lang, timeout=10).strip()
            blocks: List[Dict[str, Any]] = []
            confs: List[float] = []
            try:
                data = pytesseract.image_to_data(enh, lang=resolved_lang, output_type=pytesseract.Output.DICT, timeout=10)
                for i in range(min(len(data.get("text", [])), 300)):
                    w = (data["text"][i] or "").strip()
                    c = float(data["conf"][i]) if "conf" in data else -1.0
                    if w and c >= 0:
                        confs.append(c)
                        blocks.append({
                            "text": w,
                            "box": [int(data["left"][i]), int(data["top"][i]), int(data["width"][i]), int(data["height"][i])],
                            "confidence": round(c, 1),
                        })
            except Exception:
                pass
            avg_conf = round(float(np.mean(confs)), 1) if confs else None
            return extracted, blocks, avg_conf
        except Exception as exc:
            logger.warning("[TrustX OCR] Tesseract execution error: %s", exc)
            return "", [], None

    def _run_cloud_vision(self, image: Image.Image) -> Tuple[str, Optional[float]]:
        api_key = (os.getenv("GOOGLE_CLOUD_VISION_API_KEY") or settings.GOOGLE_CLOUD_VISION_API_KEY or "").strip()
        if not api_key:
            return "", None
        try:
            buf = io.BytesIO()
            image.convert("RGB").save(buf, format="JPEG", quality=92)
            b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
            resp = requests.post(
                f"https://vision.googleapis.com/v1/images:annotate?key={api_key}",
                json={
                    "requests": [
                        {
                            "image": {"content": b64},
                            "features": [{"type": "DOCUMENT_TEXT_DETECTION"}],
                        }
                    ]
                },
                timeout=12,
            )
            if resp.status_code != 200:
                return "", None
            data = resp.json()
            responses = data.get("responses") or []
            if not responses:
                return "", None
            full_ann = responses[0].get("fullTextAnnotation") or {}
            text = (full_ann.get("text") or "").strip()
            if not text:
                anns = responses[0].get("textAnnotations") or []
                if anns:
                    text = (anns[0].get("description") or "").strip()
            return text, (94.0 if text else None)
        except Exception as exc:
            logger.warning("[TrustX OCR] Cloud Vision fallback error: %s", exc)
            return "", None

    def extract_text_from_image(
        self,
        image: Image.Image,
        lang: str = "eng",
        allow_gemini_fallback: bool = True,
    ) -> Dict[str, Any]:
        """
        Run multi-engine OCR on a single PIL image:
        1. RapidOCR ONNX (if non-Latin/Devanagari requested and Tesseract has lang pack, prefer Tesseract first)
        2. Tesseract OCR (if installed)
        3. Google Cloud Vision OCR (if configured)
        4. Gemini visual text extraction (if configured and previous text is empty or low confidence)
        """
        use_tesseract_first = bool(
            self.get_tesseract_bin() and HAS_PYTESSERACT and any(code in lang for code in ("hin", "mar"))
        )

        text = ""
        blocks: List[Dict[str, Any]] = []
        confidence: Optional[float] = None
        engine_used = "None"

        if use_tesseract_first:
            text, blocks, confidence = self._run_tesseract(image, lang=lang)
            if text:
                engine_used = "Tesseract OCR"

        if not text:
            text, blocks, confidence = self._run_rapidocr(image)
            if text:
                engine_used = "RapidOCR ONNX"

        if not text and not use_tesseract_first:
            t_text, t_blocks, t_conf = self._run_tesseract(image, lang=lang)
            if t_text:
                text, blocks, confidence = t_text, t_blocks, t_conf
                engine_used = "Tesseract OCR"

        if not text and settings.is_cloud_vision_configured():
            v_text, v_conf = self._run_cloud_vision(image)
            if v_text:
                text, confidence = v_text, v_conf
                engine_used = "Google Cloud Vision OCR"

        # Complementary Gemini visual OCR when local OCR returned empty or very low confidence
        if allow_gemini_fallback and settings.is_gemini_configured():
            should_complement = (not text) or (confidence is not None and confidence < 62.0)
            if should_complement:
                from app.services.gemini_ai_service import gemini_ai_service

                buf = io.BytesIO()
                self._preprocess_image(image).save(buf, format="JPEG", quality=92)
                g_res = gemini_ai_service.extract_text_from_image(buf.getvalue(), mime_type="image/jpeg")
                g_text = (g_res.get("text") or "").strip()
                if g_text and len(g_text) > len(text):
                    text = g_text
                    confidence = 88.0
                    engine_used = "Gemini Vision OCR" if engine_used == "None" else f"{engine_used} + Gemini Vision"

        status_info = self.get_status()
        return {
            "text": text,
            "blocks": blocks,
            "confidence": confidence,
            "engine_used": engine_used if text else status_info["active_engine"],
            "ocr_available": status_info["available"] or bool(text),
        }

    def extract_pdf(
        self,
        pdf_bytes: bytes,
        lang: str = "eng",
        max_pages: int = 50,
        render_previews: bool = False,
    ) -> Dict[str, Any]:
        """
        Extract text from digital and scanned PDFs page-by-page.
        Uses PyMuPDF (fitz) for native text + high-DPI rasterization of scanned pages,
        falling back to pypdf when PyMuPDF is unavailable.
        """
        page_results: List[Dict[str, Any]] = []
        page_texts: List[str] = []
        page_confs: List[float] = []
        all_blocks: List[Dict[str, Any]] = []
        preview_urls: List[str] = []
        first_page_image: Optional[Image.Image] = None
        engines_used: List[str] = []

        if HAS_PYMUPDF:
            try:
                import pymupdf

                doc = pymupdf.open(stream=pdf_bytes, filetype="pdf")
                total_pages = min(len(doc), max_pages)
                for p_idx in range(total_pages):
                    page_num = p_idx + 1
                    try:
                        page = doc[p_idx]
                        native_text = (page.get_text("text") or "").strip()

                        # Render page image when needed for OCR or preview
                        pil_page: Optional[Image.Image] = None
                        need_render = len(native_text) < 18 or (render_previews and p_idx < 5) or first_page_image is None
                        if need_render:
                            pix = page.get_pixmap(matrix=pymupdf.Matrix(2.0, 2.0), alpha=False)
                            pil_page = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
                            if first_page_image is None:
                                first_page_image = pil_page
                            if render_previews and p_idx < 5:
                                thumb = pil_page.copy()
                                thumb.thumbnail((900, 1200), Image.Resampling.LANCZOS)
                                pbuf = io.BytesIO()
                                thumb.save(pbuf, format="JPEG", quality=80)
                                preview_urls.append(
                                    f"data:image/jpeg;base64,{base64.b64encode(pbuf.getvalue()).decode('utf-8')}"
                                )

                        if len(native_text) >= 18:
                            page_texts.append(f"--- Page {page_num} ---\n{native_text}")
                            page_confs.append(98.0)
                            engines_used.append("PyMuPDF Native Text")
                            page_results.append({
                                "page_number": page_num,
                                "method": "native_pdf_text",
                                "status": "completed",
                                "text": native_text,
                                "character_count": len(native_text),
                                "confidence": 98.0,
                            })
                            for w in native_text.split()[:40]:
                                if len(all_blocks) < 120:
                                    all_blocks.append({"text": w, "confidence": 99.0})
                        elif pil_page is not None:
                            ocr_out = self.extract_text_from_image(pil_page, lang=lang)
                            ocr_text = (ocr_out.get("text") or "").strip()
                            ocr_conf = ocr_out.get("confidence")
                            if ocr_out.get("engine_used"):
                                engines_used.append(ocr_out["engine_used"])
                            if ocr_text:
                                page_texts.append(f"--- Page {page_num} ---\n{ocr_text}")
                                if ocr_conf is not None:
                                    page_confs.append(ocr_conf)
                                all_blocks.extend((ocr_out.get("blocks") or [])[: max(0, 120 - len(all_blocks))])
                                page_results.append({
                                    "page_number": page_num,
                                    "method": "ocr",
                                    "status": "completed",
                                    "text": ocr_text,
                                    "character_count": len(ocr_text),
                                    "confidence": ocr_conf,
                                })
                            else:
                                page_results.append({
                                    "page_number": page_num,
                                    "method": "ocr",
                                    "status": "empty" if ocr_out.get("ocr_available") else "ocr_unavailable",
                                    "text": "",
                                    "character_count": 0,
                                    "confidence": None,
                                    "error": None if ocr_out.get("ocr_available") else "OCR engine unavailable.",
                                })
                    except Exception as page_exc:
                        page_results.append({
                            "page_number": page_num,
                            "method": "failed",
                            "status": "failed",
                            "text": "",
                            "character_count": 0,
                            "confidence": None,
                            "error": str(page_exc),
                        })
                doc.close()

                combined_text = "\n\n".join(page_texts).strip()
                avg_conf = round(float(np.mean(page_confs)), 1) if page_confs else None
                status_info = self.get_status()
                return {
                    "text": combined_text,
                    "blocks": all_blocks,
                    "confidence": avg_conf,
                    "page_results": page_results,
                    "total_pages": total_pages,
                    "preview_urls": preview_urls,
                    "first_page_image": first_page_image,
                    "engine_used": ", ".join(dict.fromkeys(engines_used)) or status_info["active_engine"],
                    "ocr_available": status_info["available"] or bool(combined_text),
                }
            except Exception as exc:
                logger.warning("[TrustX OCR] PyMuPDF PDF read failed, falling back to pypdf: %s", exc)

        # Fallback: pypdf native text + embedded raster images
        try:
            reader = pypdf.PdfReader(io.BytesIO(pdf_bytes))
            total_pages = min(len(reader.pages), max_pages)
            for p_idx in range(total_pages):
                page_num = p_idx + 1
                page = reader.pages[p_idx]
                native_text = (page.extract_text() or "").strip()
                if len(native_text) >= 18:
                    page_texts.append(f"--- Page {page_num} ---\n{native_text}")
                    page_confs.append(98.0)
                    page_results.append({
                        "page_number": page_num,
                        "method": "native_pdf_text",
                        "status": "completed",
                        "text": native_text,
                        "character_count": len(native_text),
                        "confidence": 98.0,
                    })
                else:
                    ocr_page_text = ""
                    ocr_page_conf: Optional[float] = None
                    for img_obj in page.images:
                        try:
                            pil_img = Image.open(io.BytesIO(img_obj.data)).convert("RGB")
                            if first_page_image is None:
                                first_page_image = pil_img
                            res = self.extract_text_from_image(pil_img, lang=lang)
                            if res.get("text"):
                                ocr_page_text = (ocr_page_text + "\n" + res["text"]).strip()
                                ocr_page_conf = res.get("confidence")
                        except Exception:
                            continue
                    if ocr_page_text:
                        page_texts.append(f"--- Page {page_num} ---\n{ocr_page_text}")
                        if ocr_page_conf is not None:
                            page_confs.append(ocr_page_conf)
                        page_results.append({
                            "page_number": page_num,
                            "method": "ocr",
                            "status": "completed",
                            "text": ocr_page_text,
                            "character_count": len(ocr_page_text),
                            "confidence": ocr_page_conf,
                        })
                    else:
                        page_results.append({
                            "page_number": page_num,
                            "method": "ocr",
                            "status": "empty",
                            "text": "",
                            "character_count": 0,
                            "confidence": None,
                        })
        except Exception as exc:
            page_results.append({
                "page_number": 1,
                "method": "failed",
                "status": "failed",
                "text": "",
                "character_count": 0,
                "confidence": None,
                "error": f"PDF parsing failed: {str(exc)}",
            })

        combined_text = "\n\n".join(page_texts).strip()
        avg_conf = round(float(np.mean(page_confs)), 1) if page_confs else None
        status_info = self.get_status()
        return {
            "text": combined_text,
            "blocks": all_blocks,
            "confidence": avg_conf,
            "page_results": page_results,
            "total_pages": len(page_results) or 1,
            "preview_urls": preview_urls,
            "first_page_image": first_page_image,
            "engine_used": status_info["active_engine"],
            "ocr_available": status_info["available"] or bool(combined_text),
        }


ocr_pipeline_service = OcrPipelineService()
