"""
TrustX AI - Document & Media Intelligence Service
Provides automated document and visual content classification, local OCR extraction
(via Tesseract & pypdf), structured field identification, sensitive value redaction,
and concise human-readable document summarization.
"""

import io
import os
import re
import math
import shutil
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter, ExifTags
from typing import Dict, Any, List, Tuple, Optional

import pypdf
try:
    import pytesseract
    HAS_TESSERACT = True
except ImportError:
    HAS_TESSERACT = False

from app.models.schemas import OCRResult, OCRTextBlock

# Explicit Categories required by specification
CATEGORY_IDENTITY_DOC = "Identity document"
CATEGORY_CERTIFICATE = "Certificate or official document"
CATEGORY_RECEIPT = "Receipt or invoice"
CATEGORY_PHOTO = "General photograph"
CATEGORY_SCREENSHOT = "Screenshot"
CATEGORY_SCANNED = "Scanned document"
CATEGORY_UNCERTAIN = "Category uncertain"

class DocumentIntelligenceService:
    def __init__(self):
        self.tesseract_bin = shutil.which("tesseract")
        self.is_ocr_available = bool(HAS_TESSERACT and self.tesseract_bin)

    # -------------------------------------------------------------
    # Classification Logic
    # -------------------------------------------------------------

    def classify_visual_content(
        self,
        img_pil: Optional[Image.Image],
        extracted_text: str,
        file_format: str,
        exif_data: Optional[Dict[str, Any]] = None
    ) -> Tuple[str, float, str]:
        """
        Determines the likely visual content category using explainable multi-factor evidence:
        keyword semantics, aspect ratio, text density, color variance, and EXIF camera presence.
        Returns: (category, confidence, explanation)
        """
        text_lower = (extracted_text or "").lower()
        word_count = len(text_lower.split())

        # Keyword weights
        id_keywords = [
            "identity", "identification", "national id", "passport", "driving licence",
            "driver license", "license", "aadhaar", "dob", "date of birth", "sex", "gender",
            "pan card", "income tax department", "republic of", "government of", "election commission",
            "voter", "valid until", "expiry date", "issuing country", "citizenship", "permanent account number"
        ]
        cert_keywords = [
            "certificate", "certify", "awarded to", "degree of", "conferred upon",
            "diploma", "graduation", "attested", "registrar", "chancellor", "academic",
            "completion of", "honors", "charter", "accreditation"
        ]
        receipt_keywords = [
            "invoice", "receipt", "total", "subtotal", "tax", "gstin", "vat",
            "bill to", "amount due", "balance", "qty", "quantity", "unit price",
            "payment method", "cash", "credit card", "merchant", "pos terminal", "cashier"
        ]
        screenshot_keywords = [
            "battery", "wifi", "lte", "5g", "am", "pm", "settings", "messages", "browser",
            "search or enter url", "screenshot", "notification", "home bar", "swipe up"
        ]

        id_matches = sum(1 for kw in id_keywords if kw in text_lower)
        cert_matches = sum(1 for kw in cert_keywords if kw in text_lower)
        receipt_matches = sum(1 for kw in receipt_keywords if kw in text_lower)
        screenshot_matches = sum(1 for kw in screenshot_keywords if kw in text_lower)

        # Image visual metrics
        aspect_ratio = 1.0
        color_variance = 50.0
        is_exact_screen_ratio = False
        has_camera_hardware = False

        if exif_data:
            has_camera_hardware = bool(exif_data.get("make") or exif_data.get("model") or exif_data.get("lens"))

        if img_pil:
            w, h = img_pil.size
            aspect_ratio = round(max(w, h) / (min(w, h) + 1e-6), 3)
            # Screen ratios: 16:9 (~1.778), 19.5:9 (~2.167), 20:9 (~2.222), 16:10 (~1.60)
            if any(abs(aspect_ratio - r) < 0.05 for r in [1.778, 2.167, 2.222, 1.60, 1.333]):
                is_exact_screen_ratio = True

            # Convert to numpy for color / background evaluation
            try:
                rgb_arr = np.array(img_pil.convert("RGB"))
                color_variance = float(np.std(rgb_arr))
            except Exception:
                pass

        # 1. Identity Document Evidence
        if id_matches >= 2 or (id_matches >= 1 and 1.45 <= aspect_ratio <= 1.65):
            conf = min(0.96, 0.60 + (id_matches * 0.08) + (0.10 if (1.50 <= aspect_ratio <= 1.65) else 0.0))
            return (
                CATEGORY_IDENTITY_DOC,
                round(conf, 2),
                f"Identified {id_matches} identity credential keyword tokens with typical credential aspect ratio ({aspect_ratio:.2f})."
            )

        # 2. Receipt or Invoice Evidence
        if receipt_matches >= 2 or (receipt_matches >= 1 and ("$" in extracted_text or "₹" in extracted_text or "total" in text_lower)):
            conf = min(0.95, 0.62 + (receipt_matches * 0.07))
            return (
                CATEGORY_RECEIPT,
                round(conf, 2),
                f"Identified {receipt_matches} transactional/billing keyword indicators with itemized fiscal records."
            )

        # 3. Certificate or Official Document
        if cert_matches >= 2:
            conf = min(0.94, 0.65 + (cert_matches * 0.07))
            return (
                CATEGORY_CERTIFICATE,
                round(conf, 2),
                f"Identified {cert_matches} official accreditation and credential issuance phrases."
            )

        # 4. Screenshot Evidence
        if (screenshot_matches >= 2 or (is_exact_screen_ratio and word_count > 10 and not has_camera_hardware)):
            conf = min(0.92, 0.60 + (screenshot_matches * 0.09) + (0.12 if is_exact_screen_ratio else 0.0))
            return (
                CATEGORY_SCREENSHOT,
                round(conf, 2),
                f"Display layout matches mobile/desktop viewport ratio ({aspect_ratio:.2f}) with digital interface telemetry."
            )

        # 5. Scanned Document
        if word_count > 45 and color_variance < 35.0:
            conf = min(0.90, 0.60 + min(0.25, (word_count / 150.0)))
            return (
                CATEGORY_SCANNED,
                round(conf, 2),
                f"High document word density ({word_count} words) on uniform low-variance paper background."
            )

        # 6. General Photograph
        if has_camera_hardware or (word_count < 8 and color_variance > 45.0):
            conf = min(0.91, 0.65 + (0.15 if has_camera_hardware else 0.0))
            return (
                CATEGORY_PHOTO,
                round(conf, 2),
                "Natural color variance and low typographic text density consistent with photographic camera capture."
            )

        # 7. Uncertain Fallback
        return (
            CATEGORY_UNCERTAIN,
            0.42,
            "Document characteristics fall into borderline ambiguous distribution without dominant category markers."
        )

    # -------------------------------------------------------------
    # OCR & Information Extraction Logic
    # -------------------------------------------------------------

    def redact_sensitive_value(self, field_type: str, raw_value: str) -> str:
        """Applies privacy-preserving masking to sensitive national identifiers."""
        val = raw_value.strip()
        if not val:
            return val

        if field_type == "aadhaar":
            # 1234 5678 9012 -> XXXX-XXXX-9012
            digits = re.sub(r"\D", "", val)
            if len(digits) == 12:
                return f"XXXX-XXXX-{digits[-4:]}"
            return "XXXX-XXXX-" + val[-4:]

        elif field_type == "pan":
            # ABCDE1234F -> ABCDE****F
            if len(val) == 10:
                return f"{val[:5]}****{val[-1]}"
            return f"{val[:2]}****{val[-2:]}"

        elif field_type == "passport":
            # A1234567 -> A****567
            if len(val) >= 8:
                return f"{val[0]}****{val[-3:]}"
            return f"{val[:2]}****"

        elif field_type == "generic_id":
            if len(val) > 4:
                return f"{val[:2]}****{val[-2:]}"
            return "****"

        return val

    def extract_structured_fields(self, text: str) -> Tuple[Dict[str, Any], Dict[str, Any]]:
        """
        Extracts dates, IDs, names, and organizations.
        Returns: (redacted_fields, raw_fields)
        """
        redacted: Dict[str, Any] = {}
        raw: Dict[str, Any] = {}

        if not text:
            return redacted, raw

        # 1. Dates: DD/MM/YYYY, YYYY-MM-DD, DD-MM-YYYY
        date_pattern = r"\b(\d{2}[\/\-\.]\d{2}[\/\-\.]\d{4}|\d{4}[\/\-\.]\d{2}[\/\-\.]\d{2})\b"
        dates = re.findall(date_pattern, text)
        if dates:
            raw["dates"] = dates
            redacted["dates"] = dates

        # 2. Indian Aadhaar Number (12 digits with space/hyphen)
        aadhaar_match = re.search(r"\b(\d{4}[\s\-]\d{4}[\s\-]\d{4})\b", text)
        if aadhaar_match:
            raw_aadhaar = aadhaar_match.group(1)
            raw["aadhaar_number"] = raw_aadhaar
            redacted["aadhaar_number"] = self.redact_sensitive_value("aadhaar", raw_aadhaar)

        # 3. Indian PAN Card (5 uppercase letters, 4 numbers, 1 letter)
        pan_match = re.search(r"\b([A-Z]{5}[0-9]{4}[A-Z])\b", text)
        if pan_match:
            raw_pan = pan_match.group(1)
            raw["pan_number"] = raw_pan
            redacted["pan_number"] = self.redact_sensitive_value("pan", raw_pan)

        # 4. Passport Format (1 letter + 7 or 8 digits)
        passport_match = re.search(r"\b([A-Z][0-9]{7,8})\b", text)
        if passport_match:
            raw_pass = passport_match.group(1)
            raw["passport_number"] = raw_pass
            redacted["passport_number"] = self.redact_sensitive_value("passport", raw_pass)

        # 5. Extract Candidate Names (lines with "Name:" or "Holder:")
        name_match = re.search(r"(?:Name|Holder|Applicant|Officer|Issued\s+To)\s*[:\-]?\s*([A-Za-z\.\s]{3,35})", text, re.IGNORECASE)
        if name_match:
            raw_name = name_match.group(1).strip()
            # Clean trailing newline or extraneous words
            cleaned_name = raw_name.split("\n")[0].strip()
            if len(cleaned_name) >= 3:
                raw["applicant_name"] = cleaned_name
                redacted["applicant_name"] = cleaned_name

        # 6. Extract Issuer / Authority
        issuer_match = re.search(
            r"(Government\s+of\s+[A-Za-z\s]+|Unique\s+Identification\s+Authority\s+of\s+India|Income\s+Tax\s+Department|Ministry\s+of\s+[A-Za-z\s]+|Department\s+of\s+Motor\s+Vehicles|Election\s+Commission)",
            text,
            re.IGNORECASE
        )
        if issuer_match:
            raw["issuing_authority"] = issuer_match.group(1).strip()
            redacted["issuing_authority"] = raw["issuing_authority"]

        return redacted, raw

    def generate_document_summary(
        self,
        category: str,
        detected_fields: Dict[str, Any],
        word_count: int,
        ocr_confidence: Optional[float]
    ) -> str:
        """Produces a concise, readable document overview explaining what the file contains."""
        parts = []

        if category != CATEGORY_UNCERTAIN:
            parts.append(f"Visual classification indicates this file is a {category}.")
        else:
            parts.append("Visual content classification is inconclusive; multi-factor assessment recommended.")

        # Fields description
        field_descs = []
        if "applicant_name" in detected_fields:
            field_descs.append(f"holder name '{detected_fields['applicant_name']}'")
        if "aadhaar_number" in detected_fields:
            field_descs.append(f"Aadhaar credential ({detected_fields['aadhaar_number']})")
        if "pan_number" in detected_fields:
            field_descs.append(f"PAN identifier ({detected_fields['pan_number']})")
        if "passport_number" in detected_fields:
            field_descs.append(f"Passport identifier ({detected_fields['passport_number']})")
        if "dates" in detected_fields:
            d_count = len(detected_fields["dates"])
            field_descs.append(f"{d_count} chronological date {'entry' if d_count == 1 else 'entries'}")
        if "issuing_authority" in detected_fields:
            field_descs.append(f"issuer '{detected_fields['issuing_authority']}'")

        if field_descs:
            parts.append(f"Extracted key structured elements: {', '.join(field_descs)}.")
        elif word_count > 0:
            parts.append(f"Contains approximately {word_count} extracted textual words without prominent structured identity tokens.")
        else:
            parts.append("No readable text detected in asset stream.")

        if ocr_confidence is not None:
            parts.append(f"Estimated OCR recognition certainty: {ocr_confidence:.1f}%.")

        return " ".join(parts)

    def process_document(
        self,
        file_bytes: bytes,
        filename: str,
        mime_type: str,
        exif_data: Optional[Dict[str, Any]] = None
    ) -> Tuple[OCRResult, str, float, str]:
        """
        Executes end-to-end OCR text layer parsing, field extraction, visual categorization,
        and summary formulation.
        Returns: (ocr_result, visual_category, confidence, summary)
        """
        extracted_text = ""
        text_blocks: List[OCRTextBlock] = []
        overall_conf: Optional[float] = None
        img_for_classification: Optional[Image.Image] = None

        # Handle PDF documents
        if mime_type == "application/pdf" or file_bytes.startswith(b"%PDF"):
            try:
                reader = pypdf.PdfReader(io.BytesIO(file_bytes))
                pdf_texts = []
                for p_idx, page in enumerate(reader.pages[:10]):  # First 10 pages max
                    page_t = page.extract_text() or ""
                    if page_t.strip():
                        pdf_texts.append(page_t.strip())

                extracted_text = "\n\n".join(pdf_texts).strip()

                # If text layer exists
                if extracted_text:
                    overall_conf = 98.0  # Native vector PDF text
                    for w in extracted_text.split()[:150]:
                        text_blocks.append(OCRTextBlock(text=w, confidence=99.0))
                else:
                    # Scanned PDF: extract first embedded image for Tesseract OCR
                    if len(reader.pages) > 0 and len(reader.pages[0].images) > 0:
                        first_img = reader.pages[0].images[0]
                        img_for_classification = Image.open(io.BytesIO(first_img.data)).convert("RGB")
            except Exception:
                pass

        # Handle Image formats (or scanned PDF fallback)
        if not extracted_text:
            try:
                if img_for_classification is None:
                    img_for_classification = Image.open(io.BytesIO(file_bytes)).convert("RGB")

                # Pre-processing for OCR: Contrast enhancement
                w, h = img_for_classification.size
                proc_img = img_for_classification
                if w > 1600 or h > 1600:
                    proc_img = proc_img.copy()
                    proc_img.thumbnail((1600, 1600), Image.Resampling.LANCZOS)

                enhancer = ImageEnhance.Contrast(proc_img.convert("L"))
                enhanced_gray = enhancer.enhance(1.6)

                if self.is_ocr_available:
                    # Extract full text
                    extracted_text = pytesseract.image_to_string(enhanced_gray, timeout=8).strip()

                    # Extract block data with coordinates
                    try:
                        data = pytesseract.image_to_data(enhanced_gray, output_type=pytesseract.Output.DICT, timeout=8)
                        confidences = []
                        n_boxes = len(data.get("text", []))
                        for i in range(min(n_boxes, 200)):
                            word = (data["text"][i] or "").strip()
                            c = float(data["conf"][i]) if "conf" in data else -1.0
                            if word and c > 0:
                                confidences.append(c)
                                text_blocks.append(OCRTextBlock(
                                    text=word,
                                    box=[int(data["left"][i]), int(data["top"][i]), int(data["width"][i]), int(data["height"][i])],
                                    confidence=round(c, 1)
                                ))
                        if confidences:
                            overall_conf = round(float(np.mean(confidences)), 1)
                    except Exception:
                        pass
            except Exception:
                pass

        # Extract structured fields and redact
        redacted_fields, raw_fields = self.extract_structured_fields(extracted_text)

        # Visual Content Classification
        ext = os.path.splitext(filename)[1].lower()
        vis_cat, vis_conf, vis_expl = self.classify_visual_content(
            img_pil=img_for_classification,
            extracted_text=extracted_text,
            file_format=ext,
            exif_data=exif_data
        )

        word_count = len(extracted_text.split())
        summary = self.generate_document_summary(
            category=vis_cat,
            detected_fields=redacted_fields,
            word_count=word_count,
            ocr_confidence=overall_conf
        )

        ocr_res = OCRResult(
            extracted_text=extracted_text[:4000],  # Limit length for clean JSON transport
            character_count=len(extracted_text),
            detected_fields=redacted_fields,
            text_blocks=text_blocks[:100],  # Max 100 blocks
            language="eng",
            document_summary=summary,
            is_redacted=True,
            ocr_available=self.is_ocr_available,
            confidence_score=overall_conf
        )

        return ocr_res, vis_cat, vis_conf, summary

document_intelligence_service = DocumentIntelligenceService()
