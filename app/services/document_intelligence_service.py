"""
TrustX AI - Document & Media Intelligence Service
Provides automated document and visual content classification, local OCR extraction
(via Tesseract & pypdf across all pages), multi-language (English, Hindi, Marathi) field
understanding, reliable age computation, sensitive value redaction, and structured
document summarization strictly grounded in extracted text.
"""

import io
import os
import re
import shutil
from datetime import date, datetime
import numpy as np
from PIL import Image, ImageEnhance
from typing import Dict, Any, List, Tuple, Optional

import pypdf
try:
    import pytesseract
    HAS_TESSERACT = True
except ImportError:
    HAS_TESSERACT = False

from app.models.schemas import OCRResult, OCRTextBlock
from app.services.ocr_pipeline_service import ocr_pipeline_service
from app.services.gemini_ai_service import gemini_ai_service

# Explicit visual content categories
CATEGORY_IDENTITY_DOC = "Identity document"
CATEGORY_CERTIFICATE = "Certificate or official document"
CATEGORY_RECEIPT = "Receipt or invoice"
CATEGORY_PHOTO = "General photograph"
CATEGORY_SCREENSHOT = "Screenshot"
CATEGORY_SCANNED = "Scanned document"
CATEGORY_UNCERTAIN = "Category uncertain"

# Dynamic document understanding types
DOC_TYPE_IDENTITY = "Identity Document"
DOC_TYPE_EDUCATIONAL = "Educational Document"
DOC_TYPE_CERTIFICATE = "Certificate"
DOC_TYPE_INVOICE = "Invoice / Receipt"
DOC_TYPE_GENERAL = "General Document"

_DEVANAGARI_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")


def _normalize_digits(value: str) -> str:
    return (value or "").translate(_DEVANAGARI_DIGITS)


def calculate_reliable_age(dob_str: Optional[str]) -> Optional[int]:
    """
    Calculate age in years ONLY when a valid, plausible calendar DOB is parsed.
    Returns None for ambiguous, future, or unparseable dates.
    """
    if not dob_str:
        return None

    clean = _normalize_digits(dob_str).strip()
    clean = re.sub(r"[,\.]", " ", clean)
    clean = re.sub(r"\s+", " ", clean)

    parsed: Optional[date] = None
    formats = [
        "%Y-%m-%d", "%Y/%m/%d", "%Y %m %d",
        "%d-%m-%Y", "%d/%m/%Y", "%d %m %Y",
        "%m-%d-%Y", "%m/%d/%Y",
        "%d %B %Y", "%d %b %Y", "%B %d %Y", "%b %d %Y",
    ]
    for fmt in formats:
        try:
            parsed = datetime.strptime(clean, fmt).date()
            break
        except ValueError:
            continue

    if parsed is None:
        m_dmy = re.search(r"\b(\d{1,2})[-/\.](\d{1,2})[-/\.](19\d{2}|20\d{2})\b", _normalize_digits(dob_str))
        if m_dmy:
            d, m, y = int(m_dmy.group(1)), int(m_dmy.group(2)), int(m_dmy.group(3))
            if 1 <= m <= 12 and 1 <= d <= 31:
                try:
                    parsed = date(y, m, d)
                except ValueError:
                    parsed = None
        if parsed is None:
            m_ymd = re.search(r"\b(19\d{2}|20\d{2})[-/\.](\d{1,2})[-/\.](\d{1,2})\b", _normalize_digits(dob_str))
            if m_ymd:
                y, m, d = int(m_ymd.group(1)), int(m_ymd.group(2)), int(m_ymd.group(3))
                if 1 <= m <= 12 and 1 <= d <= 31:
                    try:
                        parsed = date(y, m, d)
                    except ValueError:
                        parsed = None

    if parsed is None:
        return None

    today = date.today()
    if parsed > today or parsed.year < 1900:
        return None

    age = today.year - parsed.year - ((today.month, today.day) < (parsed.month, parsed.day))
    if age < 0 or age > 125:
        return None
    return age


class DocumentIntelligenceService:
    def __init__(self):
        self.tesseract_bin = shutil.which("tesseract")

    @property
    def is_ocr_available(self) -> bool:
        return bool(ocr_pipeline_service.get_status().get("available"))

    def _get_supported_tesseract_langs(self, requested_lang: str = "eng") -> str:
        """Resolve requested Tesseract language codes against installed traineddata."""
        if not (HAS_TESSERACT and shutil.which("tesseract")):
            return "eng"
        try:
            available = set(pytesseract.get_languages(config="") or ["eng"])
            parts = [p.strip() for p in requested_lang.split("+") if p.strip() in available]
            return "+".join(parts) if parts else ("eng" if "eng" in available else next(iter(available), "eng"))
        except Exception:
            return "eng"

    # -------------------------------------------------------------
    # Visual Content Classification (Distinct from OCR Text)
    # -------------------------------------------------------------

    def classify_visual_content(
        self,
        img_pil: Optional[Image.Image],
        extracted_text: str,
        file_format: str,
        exif_data: Optional[Dict[str, Any]] = None
    ) -> Tuple[str, float, str]:
        """
        Determine the visual content category independently of OCR completeness
        using multi-factor cues: keywords, aspect ratio, color variance, and EXIF.
        Returns: (category, confidence, explanation)
        """
        text_lower = (extracted_text or "").lower()
        word_count = len(text_lower.split())

        id_keywords = [
            "identity", "identification", "national id", "passport", "driving licence",
            "driver license", "license", "aadhaar", "dob", "date of birth", "sex", "gender",
            "pan card", "income tax department", "republic of", "government of", "election commission",
            "voter", "valid until", "expiry date", "issuing country", "citizenship", "permanent account number",
            "जन्म तारीख", "जन्म तिथि", "आधार", "पहचान पत्र", "ओळखपत्र", "भारत सरकार"
        ]
        cert_keywords = [
            "certificate", "certify", "awarded to", "degree of", "conferred upon",
            "diploma", "graduation", "attested", "registrar", "chancellor", "academic",
            "completion of", "honors", "charter", "accreditation", "marksheet", "university",
            "प्रमाणपत्र", "पदवी", "विद्यापीठ", "विश्वविद्यालय"
        ]
        receipt_keywords = [
            "invoice", "receipt", "total", "subtotal", "tax", "gstin", "vat",
            "bill to", "amount due", "balance", "qty", "quantity", "unit price",
            "payment method", "cash", "credit card", "merchant", "pos terminal", "cashier",
            "बीजक", "पावती", "रसीद", "कुल राशि"
        ]
        screenshot_keywords = [
            "battery", "wifi", "lte", "5g", "am", "pm", "settings", "messages", "browser",
            "search or enter url", "screenshot", "notification", "home bar", "swipe up"
        ]

        id_matches = sum(1 for kw in id_keywords if kw in text_lower)
        cert_matches = sum(1 for kw in cert_keywords if kw in text_lower)
        receipt_matches = sum(1 for kw in receipt_keywords if kw in text_lower)
        screenshot_matches = sum(1 for kw in screenshot_keywords if kw in text_lower)

        aspect_ratio = 1.0
        color_variance = 50.0
        is_exact_screen_ratio = False
        has_camera_hardware = False

        if exif_data:
            has_camera_hardware = bool(exif_data.get("make") or exif_data.get("model") or exif_data.get("lens"))

        if img_pil:
            w, h = img_pil.size
            aspect_ratio = round(max(w, h) / (min(w, h) + 1e-6), 3)
            if any(abs(aspect_ratio - r) < 0.05 for r in [1.778, 2.167, 2.222, 1.60, 1.333]):
                is_exact_screen_ratio = True
            try:
                rgb_arr = np.array(img_pil.convert("RGB"))
                color_variance = float(np.std(rgb_arr))
            except Exception:
                pass

        if id_matches >= 2 or (id_matches >= 1 and 1.45 <= aspect_ratio <= 1.65):
            conf = min(0.96, 0.60 + (id_matches * 0.08) + (0.10 if (1.50 <= aspect_ratio <= 1.65) else 0.0))
            return (
                CATEGORY_IDENTITY_DOC,
                round(conf, 2),
                f"Identified {id_matches} identity credential markers with credential aspect ratio ({aspect_ratio:.2f})."
            )

        if receipt_matches >= 2 or (receipt_matches >= 1 and ("$" in extracted_text or "₹" in extracted_text or "total" in text_lower)):
            conf = min(0.95, 0.62 + (receipt_matches * 0.07))
            return (
                CATEGORY_RECEIPT,
                round(conf, 2),
                f"Identified {receipt_matches} billing/transactional layout markers."
            )

        if cert_matches >= 2:
            conf = min(0.94, 0.65 + (cert_matches * 0.07))
            return (
                CATEGORY_CERTIFICATE,
                round(conf, 2),
                f"Identified {cert_matches} institutional certification/academic layout phrases."
            )

        if screenshot_matches >= 2 or (is_exact_screen_ratio and word_count > 10 and not has_camera_hardware):
            conf = min(0.92, 0.60 + (screenshot_matches * 0.09) + (0.12 if is_exact_screen_ratio else 0.0))
            return (
                CATEGORY_SCREENSHOT,
                round(conf, 2),
                f"Display geometry ({aspect_ratio:.2f}) matches digital screen capture without camera EXIF."
            )

        if word_count > 45 and color_variance < 35.0:
            conf = min(0.90, 0.60 + min(0.25, (word_count / 150.0)))
            return (
                CATEGORY_SCANNED,
                round(conf, 2),
                f"Uniform paper-like luminance variance with {word_count} detected words."
            )

        if has_camera_hardware or (word_count < 8 and color_variance > 35.0):
            conf = min(0.91, 0.65 + (0.15 if has_camera_hardware else 0.0))
            return (
                CATEGORY_PHOTO,
                round(conf, 2),
                "Continuous photographic tonal gradients with minimal machine-printed typography."
            )

        return (
            CATEGORY_UNCERTAIN,
            0.42,
            "Visual characteristics lack dominant category markers."
        )

    def build_image_understanding(
        self,
        img_pil: Optional[Image.Image],
        extracted_text: str,
        file_format: str,
        exif_data: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """Produce structured visual image understanding distinct from OCR results."""
        vis_cat, vis_conf, vis_expl = self.classify_visual_content(img_pil, extracted_text, file_format, exif_data)
        elements: List[str] = []
        if img_pil:
            w, h = img_pil.size
            elements.append(f"Resolution {w}x{h} px")
            elements.append("Landscape orientation" if w >= h else "Portrait orientation")
        word_count = len((extracted_text or "").split())
        if word_count > 0:
            elements.append(f"Embedded text region (~{word_count} words)")
        else:
            elements.append("No legible typography detected")

        return {
            "visual_type": vis_cat,
            "confidence": vis_conf,
            "description": vis_expl,
            "visual_elements": elements,
            "text_present": word_count > 0,
        }

    # -------------------------------------------------------------
    # Privacy-Preserving Redaction & Dynamic Field Extraction
    # -------------------------------------------------------------

    def redact_sensitive_value(self, field_type: str, raw_value: str) -> str:
        """Apply privacy-preserving masking to sensitive national identifiers."""
        val = raw_value.strip()
        if not val:
            return val

        if field_type == "aadhaar":
            digits = re.sub(r"\D", "", _normalize_digits(val))
            if len(digits) == 12:
                return f"XXXX-XXXX-{digits[-4:]}"
            return "XXXX-XXXX-" + val[-4:]

        if field_type == "pan":
            if len(val) == 10:
                return f"{val[:5]}****{val[-1]}"
            return f"{val[:2]}****{val[-2:]}"

        if field_type == "passport":
            if len(val) >= 8:
                return f"{val[0]}****{val[-3:]}"
            return f"{val[:2]}****"

        if field_type == "generic_id":
            if len(val) > 4:
                return f"{val[:2]}****{val[-2:]}"
            return "****"

        return val

    def detect_document_type(self, text: str) -> str:
        """Dynamically classify document domain from extracted text."""
        norm = _normalize_digits(text or "").lower()
        if not norm.strip():
            return DOC_TYPE_GENERAL

        edu_score = sum(1 for kw in [
            "university", "college", "marksheet", "grade card", "transcript", "semester",
            "cgpa", "sgpa", "roll no", "seat no", "examination", "marks obtained", "percentage",
            "passing year", "bachelor", "master", "course", "विद्यापीठ", "विश्वविद्यालय", "गुणपत्रक", "महाविद्यालय"
        ] if kw in norm)

        inv_score = sum(1 for kw in [
            "invoice", "tax invoice", "gstin", "subtotal", "total amount", "bill to",
            "seller", "cgst", "sgst", "igst", "vat", "receipt", "amount due", "बीजक", "पावती", "रसीद"
        ] if kw in norm)

        id_score = sum(1 for kw in [
            "aadhaar", "pan", "permanent account", "passport", "driving licence", "driver license",
            "national id", "voter", "election commission", "date of birth", "dob", "unique identification",
            "जन्म तारीख", "जन्म तिथि", "आधार", "पहचान", "ओळखपत्र"
        ] if kw in norm)

        cert_score = sum(1 for kw in [
            "certificate", "this is to certify", "hereby certified", "registration no", "issuing authority",
            "awarded to", "valid up to", "validity", "प्रमाणपत्र", "नोंदणी क्रमांक"
        ] if kw in norm)

        scores = [
            (DOC_TYPE_IDENTITY, id_score),
            (DOC_TYPE_EDUCATIONAL, edu_score),
            (DOC_TYPE_INVOICE, inv_score),
            (DOC_TYPE_CERTIFICATE, cert_score),
        ]
        best_type, best_score = max(scores, key=lambda x: x[1])
        return best_type if best_score >= 2 or (best_score == 1 and best_type in (DOC_TYPE_IDENTITY, DOC_TYPE_INVOICE)) else DOC_TYPE_GENERAL

    def extract_structured_fields(self, text: str) -> Tuple[Dict[str, Any], Dict[str, Any]]:
        """
        Backward-compatible structured field extractor returning (redacted_fields, raw_fields).
        Dynamically extracts Identity, Educational, Certificate, Invoice, and General fields
        without forcing irrelevant keys.
        """
        redacted: Dict[str, Any] = {}
        raw: Dict[str, Any] = {}

        if not text or not text.strip():
            return redacted, raw

        norm_text = _normalize_digits(text)
        doc_type = self.detect_document_type(text)

        # Common chronological dates
        date_pattern = r"\b(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.](?:19|20)\d{2}|(?:19|20)\d{2}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2})\b"
        dates = re.findall(date_pattern, norm_text)
        if dates:
            unique_dates = list(dict.fromkeys(dates))
            raw["dates"] = unique_dates
            redacted["dates"] = unique_dates

        # --- Identity patterns ---
        aadhaar_match = re.search(
            r"(?:Aadhaar|UIDAI|UID|आधार)\s*[:\-]?\s*(\d{4}[\s\-]?\d{4}[\s\-]?\d{4})\b|\b(\d{4}[\s\-]\d{4}[\s\-]\d{4})\b",
            norm_text,
            re.IGNORECASE,
        )
        if aadhaar_match:
            raw_aadhaar = aadhaar_match.group(1) or aadhaar_match.group(2)
            raw["aadhaar_number"] = raw_aadhaar
            redacted["aadhaar_number"] = self.redact_sensitive_value("aadhaar", raw_aadhaar)

        pan_match = re.search(r"\b([A-Z]{5}[0-9]{4}[A-Z])\b", norm_text)
        if pan_match:
            raw_pan = pan_match.group(1)
            raw["pan_number"] = raw_pan
            redacted["pan_number"] = self.redact_sensitive_value("pan", raw_pan)

        passport_match = re.search(r"\b([A-Z][0-9]{7,8})\b", norm_text)
        if passport_match:
            raw_pass = passport_match.group(1)
            raw["passport_number"] = raw_pass
            redacted["passport_number"] = self.redact_sensitive_value("passport", raw_pass)

        # Generic Document ID / Identification number (inline or line below label)
        doc_id_match = re.search(
            r"(?:Document\s*No\.?|Identification\s*No\.?|ID\s*(?:No\.?|Number)|Identifiant|Identity\s*No\.?)[^\n\r]{0,30}(?::|-|\n|\r\n)\s*([A-Z0-9][A-Z0-9\-/]{4,28})",
            norm_text,
            re.IGNORECASE,
        )
        if doc_id_match:
            raw_doc_id = doc_id_match.group(1).strip()
            if not any(kw in raw_doc_id.upper() for kw in ("IDENTIFIANT", "DOCUMENT", "NUMBER")):
                raw["document_id"] = raw_doc_id
                redacted["document_id"] = self.redact_sensitive_value("id", raw_doc_id)

        name_match = re.search(
            r"(?:Full\s*Name(?:\s*/\s*Nom\s*Complet)?|Student\s*Name|Customer\s*Name|Name|Holder|Applicant|Issued\s+To|नाव|नाम)\s*[:\-]\s*([^\n\r]{2,60})",
            text,
            re.IGNORECASE
        )
        if not name_match:
            name_match = re.search(
                r"(?:Full\s*Name(?:\s*/\s*Nom\s*Complet)?|Applicant\s*Name|Holder\s*Name)\s*(?:\r?\n)+\s*([A-Za-z][A-Za-z\s\.'\-]{2,60})",
                text,
                re.IGNORECASE
            )
        if name_match:
            cleaned_name = re.sub(r"\s{2,}.*$", "", name_match.group(1)).strip()
            if len(cleaned_name) >= 2:
                raw["applicant_name"] = cleaned_name
                redacted["applicant_name"] = cleaned_name
        else:
            mrz_name = re.search(r"[A-Z]{2,3}<([A-Z]+)<<([A-Z]+)", text)
            if mrz_name:
                cleaned_mrz = f"{mrz_name.group(1).title()} {mrz_name.group(2).title()}"
                raw["applicant_name"] = cleaned_mrz
                redacted["applicant_name"] = cleaned_mrz

        dob_match = re.search(
            r"(?:Date\s*of\s*Birth(?:\s*/\s*[^:\n\r]{1,20})?|D\.?O\.?B\.?|Birth\s*Date|जन्म\s*तारीख|जन्म\s*तिथि|जन्मदिनांक)\s*(?:[:\-]|\r?\n|\s)+\s*([0-9०-९]{1,4}[\/\-\.][0-9०-९]{1,2}[\/\-\.][0-9०-९]{2,4}|[0-9]{1,2}\s+[A-Za-z]{3,9}\s+(?:19|20)\d{2})",
            text,
            re.IGNORECASE
        )
        if dob_match:
            dob_val = _normalize_digits(dob_match.group(1).strip())
            raw["date_of_birth"] = dob_val
            redacted["date_of_birth"] = dob_val
            age = calculate_reliable_age(dob_val)
            if age is not None:
                raw["age"] = age
                redacted["age"] = age

        email_match = re.search(r"\b([A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,})\b", text)
        if email_match:
            raw["email"] = email_match.group(1).strip()
            redacted["email"] = email_match.group(1).strip()

        phone_match = re.search(
            r"(?:Phone|Tel|Mobile|Mob|Contact|फोन|मोबाईल)\s*[:\-]?\s*(\+?[0-9][0-9\-\s\(\)]{7,17}[0-9])",
            norm_text,
            re.IGNORECASE,
        )
        if phone_match:
            raw_phone = re.sub(r"\s+", " ", phone_match.group(1)).strip()
            raw["phone_number"] = raw_phone
            redacted["phone_number"] = raw_phone

        gender_match = re.search(
            r"(?:Gender|Sex|लिंग)\s*[:\-]?\s*(Male|Female|Other|Transgender|पुरुष|महिला|स्त्री|\bM\b|\bF\b)(?=\s|$|[,;])",
            text,
            re.IGNORECASE
        )
        if gender_match:
            g_val = gender_match.group(1).strip()
            raw["gender"] = g_val
            redacted["gender"] = g_val

        addr_match = re.search(
            r"(?:Address|Residence|पत्ता|पता)\s*[:\-]\s*([^\n\r]{6,140})",
            text,
            re.IGNORECASE
        )
        if addr_match:
            addr_val = addr_match.group(1).strip()
            raw["address"] = addr_val
            redacted["address"] = addr_val

        issue_match = re.search(
            r"(?:Issue\s*Date|Date\s*of\s*Issue|Issued\s*On|जारी\s*दिनांक)\s*[:\-]?\s*([0-9०-९]{1,4}[\/\-\.][0-9०-९]{1,2}[\/\-\.][0-9०-९]{2,4})",
            text,
            re.IGNORECASE
        )
        if issue_match:
            val = _normalize_digits(issue_match.group(1).strip())
            raw["issue_date"] = val
            redacted["issue_date"] = val

        expiry_match = re.search(
            r"(?:Expiry\s*Date|Valid\s*Until|Valid\s*Upto|Validity|वैधता)\s*[:\-]?\s*([0-9०-९]{1,4}[\/\-\.][0-9०-९]{1,2}[\/\-\.][0-9०-९]{2,4})",
            text,
            re.IGNORECASE
        )
        if expiry_match:
            val = _normalize_digits(expiry_match.group(1).strip())
            raw["expiry_date"] = val
            redacted["expiry_date"] = val

        issuer_match = re.search(
            r"(Government\s+of\s+[A-Za-z\s]+|Unique\s+Identification\s+Authority\s+of\s+India|Income\s+Tax\s+Department|Ministry\s+of\s+[A-Za-z\s]+|Election\s+Commission|भारत\s+सरकार|महाराष्ट्र\s+शासन)",
            text,
            re.IGNORECASE
        )
        if issuer_match:
            val = issuer_match.group(1).strip()
            raw["issuing_authority"] = val
            redacted["issuing_authority"] = val

        # --- Domain-specific fields ---
        if doc_type == DOC_TYPE_EDUCATIONAL:
            for key, pat in [
                ("university", r"(?:University|Board|विद्यापीठ|विश्वविद्यालय)\s*[:\-]\s*([^\n\r]{3,80})"),
                ("college_name", r"(?:College|Institute|School|महाविद्यालय)\s*[:\-]\s*([^\n\r]{3,80})"),
                ("course", r"(?:Course|Degree|Program|Stream|पाठ्यक्रम)\s*[:\-]\s*([^\n\r]{2,60})"),
                ("seat_or_roll_number", r"(?:Seat\s*No\.?|Roll\s*No\.?|Enrollment\s*No\.?|PRN)\s*[:\-]?\s*([A-Z0-9\-/]{3,24})"),
                ("marks", r"(?:Total\s*Marks|Marks\s*Obtained|Marks|CGPA|SGPA)\s*[:\-]?\s*([0-9०-९\.\/]{1,15})"),
                ("percentage", r"(?:Percentage|Result|Percent)\s*[:\-]?\s*([0-9०-९]{1,3}(?:\.[0-9०-९]{1,2})?\s*%)"),
                ("passing_year", r"(?:Passing\s*Year|Year\s*of\s*Passing|Exam\s*Year)\s*[:\-]?\s*((?:19|20)[0-9]{2})"),
            ]:
                m = re.search(pat, text, re.IGNORECASE)
                if m:
                    val = _normalize_digits(m.group(1).strip())
                    raw[key] = val
                    redacted[key] = val

        elif doc_type == DOC_TYPE_INVOICE:
            for key, pat in [
                ("invoice_number", r"(?:Invoice\s*No\.?|Invoice\s*#|Bill\s*No\.?|Receipt\s*No\.?)\s*[:\-]?\s*([A-Z0-9\-/]{3,28})"),
                ("seller_name", r"(?:Seller|Vendor|Merchant|From|Billed\s*By)\s*[:\-]\s*([^\n\r]{2,70})"),
                ("customer_name", r"(?:Customer|Bill\s*To|Client|Buyer)\s*[:\-]\s*([^\n\r]{2,70})"),
                ("invoice_date", r"(?:Invoice\s*Date|Bill\s*Date|Date)\s*[:\-]?\s*([0-9०-९]{1,4}[\/\-\.][0-9०-९]{1,2}[\/\-\.][0-9०-९]{2,4})"),
                ("total_amount", r"(?:Grand\s*Total|Total\s*Amount|Total|Amount\s*Due)\s*[:\-]?\s*((?:INR|USD|EUR|Rs\.?|₹|\$|€)?\s*[0-9०-९,]+(?:\.[0-9०-९]{1,2})?)"),
                ("tax_amount", r"(?:Tax\s*Amount|GST|CGST|SGST|VAT|Tax)\s*[:\-]?\s*((?:INR|USD|EUR|Rs\.?|₹|\$|€)?\s*[0-9०-९,]+(?:\.[0-9०-९]{1,2})?)"),
            ]:
                m = re.search(pat, text, re.IGNORECASE)
                if m:
                    val = _normalize_digits(m.group(1).strip())
                    raw[key] = val
                    redacted[key] = val

        elif doc_type == DOC_TYPE_CERTIFICATE:
            for key, pat in [
                ("certificate_type", r"(?:Certificate\s*Type|Title|Subject)\s*[:\-]\s*([^\n\r]{3,70})"),
                ("registration_number", r"(?:Registration\s*No\.?|Reg\.?\s*No\.?|Certificate\s*No\.?|Serial\s*No\.?)\s*[:\-]?\s*([A-Z0-9\-/]{3,28})"),
            ]:
                m = re.search(pat, text, re.IGNORECASE)
                if m:
                    val = _normalize_digits(m.group(1).strip())
                    raw[key] = val
                    redacted[key] = val

        return redacted, raw

    def generate_document_understanding(
        self,
        extracted_text: str,
        visual_category: str,
        detected_fields: Dict[str, Any],
        ocr_confidence: Optional[float],
        page_results: Optional[List[Dict[str, Any]]] = None,
        img_pil: Optional[Image.Image] = None,
        file_format: str = "",
        exif_data: Optional[Dict[str, Any]] = None,
        filename: str = "document",
        text_blocks: Optional[List[OCRTextBlock]] = None,
    ) -> Dict[str, Any]:
        """
        Synthesize full AI Document Understanding:
        - Document type classification
        - Clean display key-value map (only reliably extracted fields)
        - Grounded content summary (never invents missing values)
        - Separate image visual understanding
        - Low-confidence / handwriting uncertainty disclosures
        """
        doc_type = self.detect_document_type(extracted_text)
        word_count = len((extracted_text or "").split())
        char_count = len((extracted_text or "").strip())

        label_map = {
            "applicant_name": "Full Name",
            "date_of_birth": "Date of Birth",
            "age": "Age",
            "gender": "Gender",
            "phone_number": "Phone Number",
            "email": "Email Address",
            "address": "Address",
            "document_id": "Document ID",
            "aadhaar_number": "Aadhaar Number",
            "pan_number": "PAN Number",
            "passport_number": "Passport Number",
            "issue_date": "Issue Date",
            "expiry_date": "Expiry Date",
            "issuing_authority": "Issuing Authority",
            "university": "University",
            "college_name": "College / Institute",
            "course": "Course",
            "seat_or_roll_number": "Seat / Roll Number",
            "marks": "Marks / Grade",
            "percentage": "Percentage",
            "passing_year": "Passing Year",
            "invoice_number": "Invoice Number",
            "seller_name": "Seller Name",
            "customer_name": "Customer Name",
            "invoice_date": "Invoice Date",
            "total_amount": "Total Amount",
            "tax_amount": "Tax Amount",
            "certificate_type": "Certificate Type",
            "registration_number": "Registration Number",
        }

        structured_items: List[Dict[str, Any]] = []
        raw_lines = [ln.strip() for ln in (extracted_text or "").splitlines() if ln.strip()]
        for k, label in label_map.items():
            val = detected_fields.get(k)
            if val is not None and str(val).strip():
                display_val = f"{val} years" if k == "age" else str(val)
                val_str = str(val).strip()
                source_line = next(
                    (ln[:140] for ln in raw_lines if val_str.replace("*", "")[:4].lower() in ln.lower()),
                    None,
                )
                matched_conf = None
                if text_blocks:
                    confs = [
                        b.confidence for b in text_blocks
                        if b.confidence is not None and b.text and len(b.text) >= 2 and b.text.lower() in val_str.lower()
                    ]
                    if confs:
                        matched_conf = round(float(np.mean(confs)), 1)
                structured_items.append({
                    "key": k,
                    "label": label,
                    "value": display_val,
                    "source_text": source_line or ("Derived from Date of Birth" if k == "age" else display_val),
                    "confidence": matched_conf if matched_conf is not None else ocr_confidence,
                })

        if detected_fields.get("dates") and not any(i["key"] in ("date_of_birth", "issue_date", "expiry_date", "invoice_date") for i in structured_items):
            structured_items.append({
                "key": "dates",
                "label": "Detected Dates",
                "value": ", ".join(str(d) for d in detected_fields["dates"][:5]),
                "source_text": ", ".join(str(d) for d in detected_fields["dates"][:5]),
                "confidence": ocr_confidence,
            })

        # Important highlights grounded in extracted text
        highlights: List[str] = []
        if detected_fields.get("applicant_name"):
            highlights.append(f"Identified person name: {detected_fields['applicant_name']}")
        if detected_fields.get("dates"):
            highlights.append(f"Important dates detected: {', '.join(detected_fields['dates'][:4])}")
        for id_key, id_label in [("aadhaar_number", "Aadhaar"), ("pan_number", "PAN"), ("passport_number", "Passport"), ("invoice_number", "Invoice #"), ("registration_number", "Registration #"), ("seat_or_roll_number", "Roll/Seat #")]:
            if detected_fields.get(id_key):
                highlights.append(f"{id_label}: {detected_fields[id_key]}")

        # Key statement snippet from actual non-empty lines
        lines = [ln.strip() for ln in (extracted_text or "").splitlines() if len(ln.strip()) >= 8]
        if lines:
            highlights.append(f"Opening line: \"{lines[0][:120]}\"")

        # Content Overview grounded strictly in extracted evidence
        if char_count == 0:
            content_overview = (
                "No machine-readable text was extracted from this file. "
                "The image may contain no text, severe blur, or unsupported handwriting."
            )
        else:
            overview_parts = [f"This file was classified as a {doc_type} containing approximately {word_count} extracted words"]
            if structured_items:
                overview_parts[0] += f" with {len(structured_items)} reliably detected structured fields."
            else:
                overview_parts[0] += "."
            if ocr_confidence is not None:
                overview_parts.append(f"Overall OCR recognition confidence is {ocr_confidence:.1f}%.")
            content_overview = " ".join(overview_parts)

        is_low_confidence = ocr_confidence is not None and ocr_confidence < 65.0
        uncertainty_notes: List[str] = []
        if is_low_confidence:
            uncertainty_notes.append(
                f"OCR recognition confidence is relatively low ({ocr_confidence:.1f}%). Handwritten text, glare, or low resolution may cause character inaccuracies."
            )
        if page_results:
            failed_pages = [p["page_number"] for p in page_results if p.get("status") == "failed"]
            if failed_pages:
                uncertainty_notes.append(f"OCR/extraction failed on page(s): {', '.join(map(str, failed_pages))}.")

        image_understanding = self.build_image_understanding(
            img_pil=img_pil,
            extracted_text=extracted_text,
            file_format=file_format,
            exif_data=exif_data
        )

        gemini_summary = gemini_ai_service.summarize_ocr_document(
            ocr_text=extracted_text,
            extracted_fields={k: v for k, v in detected_fields.items() if not str(k).startswith("_")},
            document_type=doc_type,
            filename=filename,
        )

        return {
            "document_type": gemini_summary.get("document_type") or doc_type,
            "extracted_fields": structured_items,
            "summary": {
                "document_type": gemini_summary.get("document_type") or doc_type,
                "detected_information": structured_items,
                "content_overview": gemini_summary.get("document_overview") or content_overview,
                "important_information": highlights,
                "is_uncertain": is_low_confidence,
                "uncertainty_notes": uncertainty_notes,
                "ai_summary": gemini_summary.get("ai_summary") or content_overview,
                "main_information": gemini_summary.get("main_information") or content_overview,
                "important_names": gemini_summary.get("important_names") or [],
                "dates": gemini_summary.get("dates") or detected_fields.get("dates") or [],
                "numbers": gemini_summary.get("numbers") or [],
                "key_points": gemini_summary.get("key_points") or highlights,
                "missing_or_unreadable_information": gemini_summary.get("missing_or_unreadable_information") or [],
                "facts_vs_interpretation_note": gemini_summary.get("facts_vs_interpretation_note"),
                "gemini_available": gemini_summary.get("gemini_available", False),
                "gemini_status": gemini_summary.get("status", "fallback"),
            },
            "gemini_summary": gemini_summary,
            "image_understanding": image_understanding,
            "authenticity_note": (
                "OCR only reads and extracts text; it does not prove that a document is genuine. "
                "Authenticity verification is evaluated separately via forensic signals."
            ),
        }

    def generate_document_summary(
        self,
        category: str,
        detected_fields: Dict[str, Any],
        word_count: int,
        ocr_confidence: Optional[float]
    ) -> str:
        """Produce a concise, readable document overview explaining what the file contains."""
        parts = []

        if category != CATEGORY_UNCERTAIN:
            parts.append(f"Visual classification indicates this file is a {category}.")
        else:
            parts.append("Visual content classification is inconclusive; multi-factor assessment recommended.")

        field_descs = []
        if "applicant_name" in detected_fields:
            field_descs.append(f"holder name '{detected_fields['applicant_name']}'")
        if "age" in detected_fields:
            field_descs.append(f"age {detected_fields['age']}")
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

    def _ocr_image_pil(self, img: Image.Image, lang: str = "eng") -> Tuple[str, List[OCRTextBlock], Optional[float]]:
        """Run multi-engine OCR (RapidOCR ONNX / Tesseract / optional Vision & Gemini) on a single PIL Image."""
        res = ocr_pipeline_service.extract_text_from_image(img, lang=lang)
        blocks = [
            OCRTextBlock(
                text=str(b.get("text") or ""),
                box=b.get("box"),
                confidence=b.get("confidence"),
            )
            for b in (res.get("blocks") or [])[:120]
            if b.get("text")
        ]
        return str(res.get("text") or ""), blocks, res.get("confidence")

    def process_document(
        self,
        file_bytes: bytes,
        filename: str,
        mime_type: str,
        exif_data: Optional[Dict[str, Any]] = None,
        lang: str = "eng"
    ) -> Tuple[OCRResult, str, float, str]:
        """
        Execute end-to-end OCR text layer parsing across all pages, field extraction,
        visual categorization, and summary formulation.
        Returns: (ocr_result, visual_category, confidence, summary)
        """
        extracted_text = ""
        text_blocks: List[OCRTextBlock] = []
        overall_conf: Optional[float] = None
        img_for_classification: Optional[Image.Image] = None
        page_results: List[Dict[str, Any]] = []
        page_previews: List[str] = []
        engine_used = ocr_pipeline_service.get_status().get("active_engine", "RapidOCR")

        if mime_type == "application/pdf" or file_bytes.startswith(b"%PDF"):
            pdf_out = ocr_pipeline_service.extract_pdf(
                pdf_bytes=file_bytes,
                lang=lang,
                max_pages=50,
                render_previews=True,
            )
            extracted_text = str(pdf_out.get("text") or "")
            overall_conf = pdf_out.get("confidence")
            page_results = pdf_out.get("page_results") or []
            page_previews = pdf_out.get("preview_urls") or []
            img_for_classification = pdf_out.get("first_page_image")
            engine_used = str(pdf_out.get("engine_used") or engine_used)
            text_blocks = [
                OCRTextBlock(
                    text=str(b.get("text") or ""),
                    box=b.get("box"),
                    confidence=b.get("confidence"),
                )
                for b in (pdf_out.get("blocks") or [])[:120]
                if b.get("text")
            ]
        else:
            try:
                img_for_classification = Image.open(io.BytesIO(file_bytes)).convert("RGB")
                ocr_out = ocr_pipeline_service.extract_text_from_image(img_for_classification, lang=lang)
                extracted_text = str(ocr_out.get("text") or "")
                overall_conf = ocr_out.get("confidence")
                engine_used = str(ocr_out.get("engine_used") or engine_used)
                text_blocks = [
                    OCRTextBlock(
                        text=str(b.get("text") or ""),
                        box=b.get("box"),
                        confidence=b.get("confidence"),
                    )
                    for b in (ocr_out.get("blocks") or [])[:120]
                    if b.get("text")
                ]
            except Exception:
                pass

        redacted_fields, _ = self.extract_structured_fields(extracted_text)

        ext = os.path.splitext(filename)[1].lower()
        vis_cat, vis_conf, _ = self.classify_visual_content(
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

        understanding = self.generate_document_understanding(
            extracted_text=extracted_text,
            visual_category=vis_cat,
            detected_fields=redacted_fields,
            ocr_confidence=overall_conf,
            page_results=page_results,
            img_pil=img_for_classification,
            file_format=ext,
            exif_data=exif_data,
            filename=filename,
            text_blocks=text_blocks,
        )

        enriched_fields = dict(redacted_fields)
        if page_results:
            enriched_fields["_page_results"] = page_results
        if page_previews:
            enriched_fields["_page_previews"] = page_previews
        enriched_fields["_ocr_engine"] = engine_used
        enriched_fields["_understanding"] = understanding

        ocr_res = OCRResult(
            extracted_text=extracted_text[:12000],
            character_count=len(extracted_text),
            detected_fields=enriched_fields,
            text_blocks=text_blocks[:120],
            language=lang,
            document_summary=summary,
            is_redacted=True,
            ocr_available=self.is_ocr_available or bool(extracted_text),
            confidence_score=overall_conf
        )

        return ocr_res, vis_cat, vis_conf, summary


document_intelligence_service = DocumentIntelligenceService()
