"""
TrustX AI - Identity Verification & Cross-Field Consistency Engine
Determines whether user-entered claims agree with physical/digital identity documents,
facial biometric selfies, and authoritative trust sources (e.g. DigiLocker).

Enforces strict separation between:
1. Face Similarity (Biometric match between selfie & document portrait)
2. Liveness Integrity (Presentation attack defense against screens/prints/deepfakes)
3. Document Authenticity (Physical & image manipulation forensics)
4. Cross-Field Consistency (Agreement between user claims and extracted document text)
5. Authoritative Attestation (Official government trust anchor verification)
"""

import re
import uuid
import time
import math
from datetime import datetime, date
from typing import Dict, Any, List, Tuple, Optional
import numpy as np
from PIL import Image

from app.core.config import settings
from app.models.schemas import (
    FieldMatchStatus,
    FieldDiscrepancyType,
    FieldVerificationItem,
    CrossDocumentContradiction,
    VerificationDimensions,
    IdentityVerificationResult,
    DocumentForensicsResult,
    BiometricResult
)
from app.engines.doc_forensics import doc_forensics_engine
from app.engines.biometric_engine import biometric_engine

class IdentityVerificationEngine:
    def __init__(self):
        self.titles = {
            "dr", "mr", "mrs", "ms", "miss", "prof", "shri", "smt", "shrimati",
            "kumar", "kumari", "master", "doctor", "sir", "madam"
        }
        self.name_match_threshold = 0.85
        self.minor_typo_threshold = 0.88

    # ==================== STRING & LEVENSHTEIN DISTANCE ====================

    @staticmethod
    def levenshtein_distance(s1: str, s2: str) -> int:
        """Compute minimum edit distance between two strings."""
        if len(s1) < len(s2):
            return IdentityVerificationEngine.levenshtein_distance(s2, s1)
        if len(s2) == 0:
            return len(s1)

        previous_row = range(len(s2) + 1)
        for i, c1 in enumerate(s1):
            current_row = [i + 1]
            for j, c2 in enumerate(s2):
                insertions = previous_row[j + 1] + 1
                deletions = current_row[j] + 1
                substitutions = previous_row[j] + (c1 != c2)
                current_row.append(min(insertions, deletions, substitutions))
            previous_row = current_row

        return previous_row[-1]

    @staticmethod
    def string_similarity(s1: str, s2: str) -> float:
        """Compute normalized Levenshtein similarity ratio between 0.0 and 1.0."""
        if not s1 and not s2:
            return 1.0
        if not s1 or not s2:
            return 0.0
        max_len = max(len(s1), len(s2))
        dist = IdentityVerificationEngine.levenshtein_distance(s1, s2)
        return max(0.0, 1.0 - (dist / max_len))

    # ==================== FIELD NORMALIZATION HELPERS ====================

    def normalize_name(self, name: str) -> str:
        """
        Normalize name for robust cross-comparison:
        Strips salutations/titles, punctuation, collapses multiple whitespace,
        and standardizes lowercase tokens.
        """
        if not name:
            return ""
        # Remove punctuation except letters and spaces
        cleaned = re.sub(r"[^\w\s]", " ", name, flags=re.UNICODE).lower()
        tokens = cleaned.split()
        filtered = [t for t in tokens if t not in self.titles]
        return " ".join(filtered) if filtered else " ".join(tokens)

    def parse_date_flexible(self, date_val: Optional[str]) -> Optional[date]:
        """
        Flexibly parse diverse date formats into canonical calendar date:
        - YYYY-MM-DD, YYYY/MM/DD, YYYY.MM.DD
        - DD-MM-YYYY, DD/MM/YYYY, DD.MM.YYYY
        - MM-DD-YYYY, MM/DD/YYYY
        - DD Month YYYY, Month DD YYYY
        """
        if not date_val:
            return None

        clean_str = re.sub(r"[,\.]", " ", date_val.strip())
        clean_str = re.sub(r"\s+", " ", clean_str)

        date_formats = [
            "%Y-%m-%d", "%Y/%m/%d", "%Y %m %d",
            "%d-%m-%Y", "%d/%m/%Y", "%d %m %Y",
            "%m-%d-%Y", "%m/%d/%Y", "%m %d %Y",
            "%d %B %Y", "%d %b %Y",
            "%B %d %Y", "%b %d %Y",
            "%Y%m%d"
        ]

        for fmt in date_formats:
            try:
                dt = datetime.strptime(clean_str, fmt)
                return dt.date()
            except ValueError:
                continue

        # Regex fallback for year-first or day-first with separators
        y_match = re.search(r"\b(19\d{2}|20\d{2})[-/ ](\d{1,2})[-/ ](\d{1,2})\b", date_val)
        if y_match:
            try:
                y, m, d = int(y_match.group(1)), int(y_match.group(2)), int(y_match.group(3))
                return date(y, m, d)
            except ValueError:
                pass

        d_match = re.search(r"\b(\d{1,2})[-/ ](\d{1,2})[-/ ](19\d{2}|20\d{2})\b", date_val)
        if d_match:
            try:
                d, m, y = int(d_match.group(1)), int(d_match.group(2)), int(d_match.group(3))
                # Validate month/day sanity
                if m > 12 >= d:
                    d, m = m, d
                return date(y, m, d)
            except ValueError:
                pass

        return None

    def normalize_identifier(self, id_val: Optional[str]) -> str:
        """Strip non-alphanumeric separators and convert to uppercase."""
        if not id_val:
            return ""
        return re.sub(r"[\s\-_/:]", "", id_val.strip()).upper()

    # ==================== FIELD COMPARISON ROUTINES ====================

    def compare_names(self, claimed: str, observed: Optional[str]) -> Tuple[FieldMatchStatus, float, FieldDiscrepancyType, str]:
        """
        Compare user-entered name with document OCR extracted name.
        Handles titles, inverted word order, middle name omission, and transliteration typos.
        """
        if not observed or not observed.strip():
            return (
                FieldMatchStatus.MISSING,
                0.0,
                FieldDiscrepancyType.UNREADABLE_OR_OCCLUDED,
                "Applicant name was not detected in document OCR extraction."
            )

        norm_claimed = self.normalize_name(claimed)
        norm_observed = self.normalize_name(observed)

        if not norm_claimed or not norm_observed:
            return (
                FieldMatchStatus.INCONCLUSIVE,
                0.5,
                FieldDiscrepancyType.UNREADABLE_OR_OCCLUDED,
                "Insufficient textual tokens for conclusive name verification."
            )

        # 1. Exact match after title/space normalization
        if norm_claimed == norm_observed:
            return (
                FieldMatchStatus.MATCH,
                1.0,
                FieldDiscrepancyType.EXACT_MATCH if claimed.strip() == observed.strip() else FieldDiscrepancyType.NORMALIZED_EQUIVALENT,
                "Exact name match confirmed after standardizing formatting and titles."
            )

        claimed_tokens = norm_claimed.split()
        observed_tokens = norm_observed.split()

        # 2. Token set equivalence (reversed word order: e.g. "Chen Aria" vs "Aria Chen")
        if set(claimed_tokens) == set(observed_tokens):
            return (
                FieldMatchStatus.MATCH,
                0.98,
                FieldDiscrepancyType.PARTIAL_TOKEN_MATCH,
                "Complete name token match with inverted word sequence (e.g. Surname, Given Name)."
            )

        # 3. Subset / Middle name omission (e.g. "Elena Vance" vs "Elena Marie Vance")
        if set(claimed_tokens).issubset(set(observed_tokens)):
            return (
                FieldMatchStatus.MATCH,
                0.92,
                FieldDiscrepancyType.PARTIAL_TOKEN_MATCH,
                f"Core claimed name tokens ({norm_claimed}) present on credential with additional middle name/initials."
            )

        if set(observed_tokens).issubset(set(claimed_tokens)):
            return (
                FieldMatchStatus.MATCH,
                0.90,
                FieldDiscrepancyType.PARTIAL_TOKEN_MATCH,
                "Credential displays primary name tokens with user-entered additional initial/middle name."
            )

        # 4. Levenshtein string similarity on token-sorted string
        sorted_claimed = " ".join(sorted(claimed_tokens))
        sorted_observed = " ".join(sorted(observed_tokens))
        sim = self.string_similarity(sorted_claimed, sorted_observed)

        # Minor typo / phonetic transliteration
        if sim >= self.minor_typo_threshold:
            dist = self.levenshtein_distance(sorted_claimed, sorted_observed)
            return (
                FieldMatchStatus.MATCH,
                round(sim, 3),
                FieldDiscrepancyType.MINOR_TYPO_OR_TRANSLITERATION,
                f"High-confidence match with minor phonetic/spelling variation ({dist} character difference)."
            )

        if sim >= 0.70:
            return (
                FieldMatchStatus.INCONCLUSIVE,
                round(sim, 3),
                FieldDiscrepancyType.PARTIAL_TOKEN_MATCH,
                f"Partial name correspondence (Similarity: {sim*100:.1f}%). Requires human officer review to confirm identity."
            )

        return (
            FieldMatchStatus.MISMATCH,
            round(sim, 3),
            FieldDiscrepancyType.CRITICAL_VALUE_MISMATCH,
            f"Significant name discrepancy: Claimed '{claimed}' does not correspond to credential '{observed}'."
        )

    def compare_dates(self, claimed: Optional[str], observed: Optional[str]) -> Tuple[FieldMatchStatus, float, FieldDiscrepancyType, str]:
        """
        Compare claimed date against extracted document date.
        Handles format differences, day/month transpositions, and exact calendar dates.
        """
        if not claimed or not claimed.strip():
            return (
                FieldMatchStatus.INCONCLUSIVE,
                0.5,
                FieldDiscrepancyType.NONE,
                "No expected date of birth was submitted by applicant."
            )

        if not observed or not observed.strip():
            return (
                FieldMatchStatus.MISSING,
                0.0,
                FieldDiscrepancyType.UNREADABLE_OR_OCCLUDED,
                "Date of birth could not be located in document OCR stream."
            )

        parsed_claimed = self.parse_date_flexible(claimed)
        parsed_observed = self.parse_date_flexible(observed)

        if parsed_claimed and parsed_observed:
            if parsed_claimed == parsed_observed:
                is_exact_str = claimed.strip() == observed.strip()
                return (
                    FieldMatchStatus.MATCH,
                    1.0,
                    FieldDiscrepancyType.EXACT_MATCH if is_exact_str else FieldDiscrepancyType.DATE_FORMAT_VARIATION,
                    f"Verified calendar date match: {parsed_claimed.isoformat()}."
                )

            # Check potential Day / Month swap ambiguity (e.g. 05-11-1998 vs 11-05-1998)
            if (
                parsed_claimed.year == parsed_observed.year and
                parsed_claimed.month == parsed_observed.day and
                parsed_claimed.day == parsed_observed.month
            ):
                return (
                    FieldMatchStatus.INCONCLUSIVE,
                    0.80,
                    FieldDiscrepancyType.DATE_FORMAT_VARIATION,
                    f"Ambiguous day/month format transposition ({parsed_claimed.isoformat()} vs {parsed_observed.isoformat()}). Officer sign-off recommended."
                )

            # Year discrepancy is a critical mismatch
            if parsed_claimed.year != parsed_observed.year:
                diff_years = abs(parsed_claimed.year - parsed_observed.year)
                return (
                    FieldMatchStatus.MISMATCH,
                    0.20,
                    FieldDiscrepancyType.CRITICAL_VALUE_MISMATCH,
                    f"Critical birth year discrepancy: Claimed {parsed_claimed.year} vs Document {parsed_observed.year} ({diff_years}-year age divergence)."
                )

            return (
                FieldMatchStatus.MISMATCH,
                0.40,
                FieldDiscrepancyType.CRITICAL_VALUE_MISMATCH,
                f"Date discrepancy: Claimed {parsed_claimed.isoformat()} vs Credential {parsed_observed.isoformat()}."
            )

        # Fallback string comparison if date could not be parsed into calendar object
        s_claimed = re.sub(r"[^\d]", "", claimed)
        s_observed = re.sub(r"[^\d]", "", observed)
        sim = self.string_similarity(s_claimed, s_observed)
        if sim >= 0.90:
            return (
                FieldMatchStatus.MATCH,
                round(sim, 2),
                FieldDiscrepancyType.DATE_FORMAT_VARIATION,
                f"Numeric date sequence matches ({claimed} ≈ {observed})."
            )

        return (
            FieldMatchStatus.INCONCLUSIVE,
            round(sim, 2),
            FieldDiscrepancyType.UNREADABLE_OR_OCCLUDED,
            f"Unresolved date formatting between '{claimed}' and '{observed}'."
        )

    def compare_identifiers(self, claimed: str, observed: Optional[str]) -> Tuple[FieldMatchStatus, float, FieldDiscrepancyType, str]:
        """
        Compare document numbers (Passport, National ID, Aadhaar, PAN).
        Handles masking (e.g. XXXX-XXXX-1234), spacing, and transposition checks.
        """
        if not observed or not observed.strip():
            return (
                FieldMatchStatus.MISSING,
                0.0,
                FieldDiscrepancyType.UNREADABLE_OR_OCCLUDED,
                "Credential document number not extracted by OCR."
            )

        norm_claimed = self.normalize_identifier(claimed)
        norm_observed = self.normalize_identifier(observed)

        if not norm_claimed or not norm_observed:
            return (
                FieldMatchStatus.INCONCLUSIVE,
                0.0,
                FieldDiscrepancyType.UNREADABLE_OR_OCCLUDED,
                "Identifier string empty after normalization."
            )

        # Exact normalized match
        if norm_claimed == norm_observed:
            return (
                FieldMatchStatus.MATCH,
                1.0,
                FieldDiscrepancyType.EXACT_MATCH if claimed.strip() == observed.strip() else FieldDiscrepancyType.NORMALIZED_EQUIVALENT,
                "Exact identifier match confirmed."
            )

        # Masked ID support (e.g. UIDAI masked Aadhaar "XXXXXXXX1234")
        if "X" in norm_claimed or "*" in norm_claimed:
            suffix_match = re.search(r"(\d{4})$", norm_claimed)
            if suffix_match and norm_observed.endswith(suffix_match.group(1)):
                return (
                    FieldMatchStatus.MATCH,
                    0.95,
                    FieldDiscrepancyType.NORMALIZED_EQUIVALENT,
                    f"Masked identifier suffix '...{suffix_match.group(1)}' verified against credential."
                )

        if "X" in norm_observed or "*" in norm_observed:
            suffix_match = re.search(r"(\d{4})$", norm_observed)
            if suffix_match and norm_claimed.endswith(suffix_match.group(1)):
                return (
                    FieldMatchStatus.MATCH,
                    0.95,
                    FieldDiscrepancyType.NORMALIZED_EQUIVALENT,
                    f"Credential displays authorized masked number matching claimed suffix '...{suffix_match.group(1)}'."
                )

        # Substring containment (e.g. Document number inside longer MRZ string)
        if norm_claimed in norm_observed:
            return (
                FieldMatchStatus.MATCH,
                0.95,
                FieldDiscrepancyType.NORMALIZED_EQUIVALENT,
                f"Claimed document number '{norm_claimed}' found within credential identifier string."
            )

        # Check for single adjacent transposition
        sim = self.string_similarity(norm_claimed, norm_observed)
        if len(norm_claimed) == len(norm_observed):
            diff_indices = [i for i in range(len(norm_claimed)) if norm_claimed[i] != norm_observed[i]]
            if len(diff_indices) == 2 and abs(diff_indices[0] - diff_indices[1]) == 1:
                i, j = diff_indices
                if norm_claimed[i] == norm_observed[j] and norm_claimed[j] == norm_observed[i]:
                    return (
                        FieldMatchStatus.MISMATCH,
                        0.75,
                        FieldDiscrepancyType.MINOR_TYPO_OR_TRANSLITERATION,
                        f"Single-digit transposition detected between claimed '{norm_claimed}' and observed '{norm_observed}'."
                    )

        if sim >= 0.85:
            dist = self.levenshtein_distance(norm_claimed, norm_observed)
            return (
                FieldMatchStatus.MISMATCH,
                round(sim, 2),
                FieldDiscrepancyType.MINOR_TYPO_OR_TRANSLITERATION,
                f"Identifier discrepancy with high character overlap ({dist} character delta)."
            )

        return (
            FieldMatchStatus.MISMATCH,
            round(sim, 2),
            FieldDiscrepancyType.CRITICAL_VALUE_MISMATCH,
            f"Document number mismatch: Claimed '{claimed}' does not match credential '{observed}'."
        )

    # ==================== OCR FIELD EXTRACTION ENHANCEMENT ====================

    def extract_fields_from_ocr(self, ocr_dict: Dict[str, Any], doc_type: str = "National ID") -> Dict[str, Optional[str]]:
        """
        Extract structured identity fields from raw OCR text using context heuristics.
        """
        text = ocr_dict.get("text", "") or ""
        detected = ocr_dict.get("detected_fields", {}) or {}

        extracted: Dict[str, Optional[str]] = {
            "name": None,
            "dob": None,
            "id_number": None,
            "gender": None,
            "expiry_date": None
        }

        # 1. Date of Birth
        dates = detected.get("dates", [])
        if dates:
            extracted["dob"] = dates[0]
            if len(dates) > 1:
                extracted["expiry_date"] = dates[1]
        else:
            # Fallback regex for DOB pattern (handles OCR variations like DOB1994-08-14, Doe / DOB / Birth / D.O.B)
            dob_match = re.search(r"(?:dob|birth|born|doe|d\.o\.b)[:\s\-]*([0-9]{1,4}[-/.][0-9]{1,2}[-/.][0-9]{1,4})", text, re.IGNORECASE)
            if dob_match:
                extracted["dob"] = dob_match.group(1)
            else:
                any_date = re.search(r"(?:\b|(?<=[A-Za-z]))(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4})\b", text)
                if any_date:
                    extracted["dob"] = any_date.group(1)

        # 2. Document Number (handles same-line AND next-line RapidOCR outputs)
        if detected.get("aadhaar_number"):
            extracted["id_number"] = detected["aadhaar_number"]
        elif detected.get("pan_number"):
            extracted["id_number"] = detected["pan_number"]
        elif detected.get("passport_number"):
            extracted["id_number"] = detected["passport_number"]
        else:
            id_prefix_match = re.search(
                r"(?:id\s*n[o0a]|id\s*num(?:ber)?|doc(?:ument)?\s*n[o0a]\.?[^\n\r]{0,20}|card\s*n[o0a]|identifiant)\s*(?:[:\-]|\r?\n)+\s*([A-Za-z0-9\-]{5,25})",
                text,
                re.IGNORECASE,
            )
            if id_prefix_match and not any(w in id_prefix_match.group(1).upper() for w in ("IDENTIFIANT", "DOCUMENT", "NUMBER")):
                extracted["id_number"] = id_prefix_match.group(1).strip()
            else:
                id_match = re.search(r"\b([A-Za-z]{2,4}[-\s]?[0-9]{5,12}[-\s]?[A-Za-z0-9]?)\b", text)
                if id_match:
                    extracted["id_number"] = id_match.group(1).strip()

        # 3. Name Extraction (handles same-line, next-line labels like FULL NAME/NOM COMPLET\nELENA VANCE, and MRZ fallback)
        name_match = re.search(r"(?:name|given names?|full name(?:\s*/\s*nom\s*complet)?)\s*[:\-]+\s*([A-Za-z\t \.\-]{2,45})", text, re.IGNORECASE)
        if not name_match:
            name_match = re.search(
                r"(?:full name(?:\s*/\s*nom\s*complet)?|given names?|applicant name)\s*(?:\r?\n)+\s*([A-Za-z][A-Za-z \.\-]{2,45})",
                text,
                re.IGNORECASE,
            )
        if name_match:
            candidate = name_match.group(1).split("\n")[0].strip()
            # If RapidOCR joined FIRSTLAST with MRZ below (e.g. ELENAVANCE + LUM<ELENA<<VANCE), recover spaced form
            if " " not in candidate and "<" in text:
                mrz_m = re.search(r"[A-Z]{2,3}<([A-Z]+)<<([A-Z]+)", text)
                if mrz_m and f"{mrz_m.group(1)}{mrz_m.group(2)}".lower() == candidate.lower():
                    candidate = f"{mrz_m.group(1).title()} {mrz_m.group(2).title()}"
            extracted["name"] = candidate
        else:
            mrz_m = re.search(r"[A-Z]{2,3}<([A-Z]+)<<([A-Z]+)", text)
            if mrz_m:
                extracted["name"] = f"{mrz_m.group(1).title()} {mrz_m.group(2).title()}"
            else:
                lines = [l.strip() for l in text.split("\n") if len(l.strip()) > 3]
                for l in lines:
                    if not re.search(r"(republic|identity|card|driver|license|national|government|department|authority|citizen|ministry|full name|document|birth)", l, re.I):
                        if re.match(r"^[A-Za-z\s\.\-]{4,35}$", l):
                            extracted["name"] = l
                            break

        # 4. Gender
        gender_match = re.search(r"\b(?:gender|sex)[:\s]*([MF]|MALE|FEMALE)\b", text, re.IGNORECASE)
        if gender_match:
            extracted["gender"] = gender_match.group(1).upper()

        return extracted

    # ==================== IMAGE QUALITY & INTEGRITY CHECKS ====================

    def evaluate_image_quality(self, image: Image.Image) -> Dict[str, Any]:
        """
        Assess resolution, focus/blur, exposure, and glare to ensure
        unreliable OCR or face matching is not misclassified as deliberate fraud.
        """
        w, h = image.size
        megapixels = round((w * h) / 1_000_000.0, 2)
        gray = np.array(image.convert("L"), dtype=np.float32)

        # True discrete Laplacian sharpness variance (second derivatives: d2/dx2 + d2/dy2)
        gy, gx = np.gradient(gray)
        gyy, _ = np.gradient(gy)
        _, gxx = np.gradient(gx)
        laplacian = gxx + gyy
        laplacian_var = float(np.var(laplacian))

        # Mean luminance & contrast
        mean_lum = float(np.mean(gray))
        contrast = float(np.std(gray))
        high_saturated_ratio = float(np.mean(gray >= 253.0))

        # Determine qualitative verdict
        is_blurry = laplacian_var < 50.0
        is_underexposed = mean_lum < 40.0
        is_overexposed = mean_lum > 248.0 or high_saturated_ratio > 0.25
        is_low_res = (w < 400 or h < 300)

        quality_score = 100.0
        findings = []

        if is_blurry:
            quality_score -= 30.0
            findings.append("Motion blur or softened focus detected on document image.")
        if is_low_res:
            quality_score -= 25.0
            findings.append(f"Low image resolution ({w}x{h} px) impairs OCR legibility.")
        if is_underexposed:
            quality_score -= 20.0
            findings.append("Insufficient document illumination (underexposed capture).")
        elif is_overexposed:
            quality_score -= 20.0
            findings.append("High specular flash reflection or overexposure detected.")

        if quality_score >= 80.0:
            verdict = "EXCELLENT"
        elif quality_score >= 60.0:
            verdict = "ACCEPTABLE"
        else:
            verdict = "POOR_QUALITY_UNRELIABLE"

        return {
            "resolution": f"{w}x{h}",
            "megapixels": megapixels,
            "sharpness_variance": round(laplacian_var, 1),
            "mean_luminance": round(mean_lum, 1),
            "contrast_std": round(contrast, 1),
            "quality_score": round(max(0.0, quality_score), 1),
            "quality_verdict": verdict,
            "quality_findings": findings
        }

    # ==================== CROSS-DOCUMENT CONTRADICTION CHECK ====================

    def cross_check_documents(
        self,
        primary_fields: Dict[str, Any],
        secondary_fields: Optional[Dict[str, Any]] = None,
        digilocker_fields: Optional[Dict[str, Any]] = None
    ) -> Tuple[List[CrossDocumentContradiction], Dict[str, str]]:
        """
        Cross-check related documents for contradictions and establish source provenance.
        """
        contradictions: List[CrossDocumentContradiction] = []
        provenance: Dict[str, str] = {}

        for k, v in primary_fields.items():
            if v:
                provenance[k] = "Primary Identity Document (OCR)"

        # Check secondary document contradictions
        if secondary_fields:
            for field, sec_val in secondary_fields.items():
                if not sec_val:
                    continue
                prim_val = primary_fields.get(field)
                provenance[f"secondary_{field}"] = "Secondary Verification Document"

                if prim_val:
                    if field == "dob":
                        p_date = self.parse_date_flexible(prim_val)
                        s_date = self.parse_date_flexible(sec_val)
                        if p_date and s_date and p_date != s_date:
                            contradictions.append(CrossDocumentContradiction(
                                field_name="Date of Birth",
                                source_a="Primary Document",
                                value_a=prim_val,
                                source_b="Secondary Document",
                                value_b=sec_val,
                                contradiction_severity="CRITICAL",
                                detail=f"Birth date mismatch between credentials: {p_date.isoformat()} vs {s_date.isoformat()}."
                            ))
                    elif field == "name":
                        sim = self.string_similarity(self.normalize_name(prim_val), self.normalize_name(sec_val))
                        if sim < 0.70:
                            contradictions.append(CrossDocumentContradiction(
                                field_name="Applicant Name",
                                source_a="Primary Document",
                                value_a=prim_val,
                                source_b="Secondary Document",
                                value_b=sec_val,
                                contradiction_severity="CRITICAL",
                                detail=f"Name inconsistency between primary and supporting document ('{prim_val}' vs '{sec_val}')."
                            ))

        # Check DigiLocker official attestation contradictions
        if digilocker_fields:
            for field, d_val in digilocker_fields.items():
                if not d_val:
                    continue
                provenance[f"digilocker_{field}"] = "DigiLocker Certified Attestation"
                prim_val = primary_fields.get(field)
                if prim_val:
                    if field == "dob":
                        p_date = self.parse_date_flexible(prim_val)
                        d_date = self.parse_date_flexible(d_val)
                        if p_date and d_date and p_date != d_date:
                            contradictions.append(CrossDocumentContradiction(
                                field_name="Date of Birth",
                                source_a="Physical Document OCR",
                                value_a=prim_val,
                                source_b="DigiLocker MeitY Record",
                                value_b=d_val,
                                contradiction_severity="CRITICAL",
                                detail=f"Physical document OCR contradicts government digital attestation ({p_date.isoformat()} vs {d_date.isoformat()})."
                            ))
                    elif field == "name":
                        sim = self.string_similarity(self.normalize_name(prim_val), self.normalize_name(d_val))
                        if sim < 0.75:
                            contradictions.append(CrossDocumentContradiction(
                                field_name="Applicant Name",
                                source_a="Physical Document OCR",
                                value_a=prim_val,
                                source_b="DigiLocker MeitY Record",
                                value_b=d_val,
                                contradiction_severity="CRITICAL",
                                detail=f"Physical document name '{prim_val}' does not match official digital record '{d_val}'."
                            ))
                    elif field == "id_number":
                        norm_p = self.normalize_identifier(prim_val)
                        norm_d = self.normalize_identifier(d_val)
                        if norm_p and norm_d and norm_p != norm_d and not (norm_p.endswith(norm_d[-4:]) or norm_d.endswith(norm_p[-4:])):
                            contradictions.append(CrossDocumentContradiction(
                                field_name="Document Identifier",
                                source_a="Physical Document OCR",
                                value_a=prim_val,
                                source_b="DigiLocker MeitY Record",
                                value_b=d_val,
                                contradiction_severity="CRITICAL",
                                detail=f"Physical document ID '{prim_val}' contradicts official digital registry identifier '{d_val}'."
                            ))

        # Check secondary document vs DigiLocker official attestation contradictions
        if secondary_fields and digilocker_fields:
            for field, d_val in digilocker_fields.items():
                if not d_val:
                    continue
                sec_val = secondary_fields.get(field)
                if sec_val:
                    if field == "dob":
                        s_date = self.parse_date_flexible(sec_val)
                        d_date = self.parse_date_flexible(d_val)
                        if s_date and d_date and s_date != d_date:
                            contradictions.append(CrossDocumentContradiction(
                                field_name="Date of Birth",
                                source_a="Secondary Document",
                                value_a=sec_val,
                                source_b="DigiLocker MeitY Record",
                                value_b=d_val,
                                contradiction_severity="CRITICAL",
                                detail=f"Secondary credential birth date contradicts official digital attestation ({s_date.isoformat()} vs {d_date.isoformat()})."
                            ))
                    elif field == "name":
                        sim = self.string_similarity(self.normalize_name(sec_val), self.normalize_name(d_val))
                        if sim < 0.70:
                            contradictions.append(CrossDocumentContradiction(
                                field_name="Applicant Name",
                                source_a="Secondary Document",
                                value_a=sec_val,
                                source_b="DigiLocker MeitY Record",
                                value_b=d_val,
                                contradiction_severity="CRITICAL",
                                detail=f"Secondary document name '{sec_val}' contradicts official registry name '{d_val}'."
                            ))

        return contradictions, provenance

    # ==================== MAIN VERIFICATION ORCHESTRATOR ====================

    def verify_identity(
        self,
        claimed_name: str,
        credential_type: str,
        claimed_document_number: str,
        doc_image: Image.Image,
        selfie_image: Image.Image,
        claimed_dob: Optional[str] = None,
        claimed_gender: Optional[str] = None,
        consent_given: bool = True,
        secondary_image: Optional[Image.Image] = None,
        digilocker_data: Optional[Dict[str, Any]] = None,
        case_id: Optional[str] = None,
        doc_pdf_bytes: Optional[bytes] = None,
        doc_text_override: Optional[str] = None,
        secondary_text_override: Optional[str] = None
    ) -> IdentityVerificationResult:
        """
        Execute end-to-end Identity Verification and Cross-Field Consistency analysis.
        """
        v_id = f"VERIFY-{uuid.uuid4().hex[:8].upper()}"
        active_case_id = case_id or f"CASE-{uuid.uuid4().hex[:8].upper()}"
        now_iso = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())

        # 1. Document Quality Assessment
        img_quality = self.evaluate_image_quality(doc_image)

        # 2. Extract Document Forensics & OCR
        doc_forensic_raw = doc_forensics_engine.analyze_document(doc_image)

        # Check PDF structure and digital signatures if PDF bytes provided
        digital_sig_found = False
        if doc_pdf_bytes and (doc_pdf_bytes.startswith(b"%PDF-") or b"/ByteRange" in doc_pdf_bytes):
            try:
                pdf_struct, pdf_findings, _ = doc_forensics_engine.analyze_pdf_structure(doc_pdf_bytes)
                if pdf_struct.get("digital_signature_present"):
                    digital_sig_found = True
                    doc_forensic_raw["tamper_risk_score"] = min(doc_forensic_raw["tamper_risk_score"], 15.0)
            except Exception:
                pass

        ocr_raw, ocr_findings = doc_forensics_engine.extract_ocr_and_validate_fields(doc_image)
        if doc_text_override:
            ocr_raw["text"] = (ocr_raw.get("text", "") + "\n" + doc_text_override).strip()
            ocr_raw["character_count"] = len(ocr_raw["text"])

        extracted_fields = self.extract_fields_from_ocr(ocr_raw, credential_type)

        # 3. Biometric Verification & Liveness
        bio_raw = biometric_engine.evaluate_biometrics(doc_image, selfie_image)

        # 4. Compare Cross-Fields
        field_items: List[FieldVerificationItem] = []

        # Name Field
        obs_name = extracted_fields.get("name")
        status, sim, disc_type, explanation = self.compare_names(claimed_name, obs_name)
        field_items.append(FieldVerificationItem(
            field_name="Full Name",
            expected_value=claimed_name,
            observed_value=obs_name,
            normalized_expected=self.normalize_name(claimed_name),
            normalized_observed=self.normalize_name(obs_name) if obs_name else None,
            match_status=status,
            similarity_score=sim,
            discrepancy_type=disc_type,
            evidence_source="Primary Document OCR",
            explanation=explanation,
            confidence=0.92 if img_quality["quality_verdict"] != "POOR_QUALITY_UNRELIABLE" else 0.65
        ))

        # Document Number Field
        obs_id = extracted_fields.get("id_number")
        status, sim, disc_type, explanation = self.compare_identifiers(claimed_document_number, obs_id)
        field_items.append(FieldVerificationItem(
            field_name="Document Identifier",
            expected_value=claimed_document_number,
            observed_value=obs_id,
            normalized_expected=self.normalize_identifier(claimed_document_number),
            normalized_observed=self.normalize_identifier(obs_id) if obs_id else None,
            match_status=status,
            similarity_score=sim,
            discrepancy_type=disc_type,
            evidence_source="Primary Document OCR",
            explanation=explanation,
            confidence=0.94 if obs_id else 0.50
        ))

        # Date of Birth Field (if claimed or found)
        obs_dob = extracted_fields.get("dob")
        if claimed_dob or obs_dob:
            status, sim, disc_type, explanation = self.compare_dates(claimed_dob, obs_dob)
            field_items.append(FieldVerificationItem(
                field_name="Date of Birth",
                expected_value=claimed_dob or "Not Provided",
                observed_value=obs_dob,
                normalized_expected=str(self.parse_date_flexible(claimed_dob)) if claimed_dob else None,
                normalized_observed=str(self.parse_date_flexible(obs_dob)) if obs_dob else None,
                match_status=status,
                similarity_score=sim,
                discrepancy_type=disc_type,
                evidence_source="Primary Document OCR",
                explanation=explanation,
                confidence=0.90 if obs_dob else 0.40
            ))

        # Gender Field (if claimed or found)
        obs_gender = extracted_fields.get("gender")
        if claimed_gender or obs_gender:
            g_claimed = (claimed_gender or "").upper()
            g_obs = (obs_gender or "").upper()
            g_match = (g_claimed[0] == g_obs[0]) if (g_claimed and g_obs) else False
            field_items.append(FieldVerificationItem(
                field_name="Gender",
                expected_value=claimed_gender or "Not Specified",
                observed_value=obs_gender,
                normalized_expected=g_claimed,
                normalized_observed=g_obs,
                match_status=FieldMatchStatus.MATCH if g_match else (FieldMatchStatus.MISSING if not obs_gender else FieldMatchStatus.MISMATCH),
                similarity_score=1.0 if g_match else 0.0,
                discrepancy_type=FieldDiscrepancyType.EXACT_MATCH if g_match else FieldDiscrepancyType.CRITICAL_VALUE_MISMATCH,
                evidence_source="Primary Document OCR",
                explanation="Gender matches between declaration and credential." if g_match else "Gender value discrepancy.",
                confidence=0.88
            ))

        # Secondary document cross-check if provided
        sec_extracted = None
        if secondary_image or secondary_text_override:
            sec_ocr = {"text": "", "character_count": 0, "detected_fields": {}}
            if secondary_image:
                sec_ocr, _ = doc_forensics_engine.extract_ocr_and_validate_fields(secondary_image)
            if secondary_text_override:
                sec_ocr["text"] = (sec_ocr.get("text", "") + "\n" + secondary_text_override).strip()
            sec_extracted = self.extract_fields_from_ocr(sec_ocr, "Secondary Document")

        # DigiLocker cross-check
        dl_fields = None
        if digilocker_data:
            dl_ret = digilocker_data.get("returned_fields") or {}
            dl_fields = {
                "name": dl_ret.get("name") or digilocker_data.get("name"),
                "dob": dl_ret.get("dob") or digilocker_data.get("dob"),
                "id_number": digilocker_data.get("document_number") or digilocker_data.get("id_number")
            }

        contradictions, provenance = self.cross_check_documents(
            primary_fields=extracted_fields,
            secondary_fields=sec_extracted,
            digilocker_fields=dl_fields
        )

        if digital_sig_found:
            provenance["digital_signature"] = "Sovereign / Issuer Cryptographic PKCS#7 Signature"

        # 5. Field Match Counts
        total_fields = len(field_items)
        matched_cnt = sum(1 for f in field_items if f.match_status == FieldMatchStatus.MATCH)
        mismatched_cnt = sum(1 for f in field_items if f.match_status == FieldMatchStatus.MISMATCH)
        missing_cnt = sum(1 for f in field_items if f.match_status == FieldMatchStatus.MISSING)
        inconclusive_cnt = sum(1 for f in field_items if f.match_status == FieldMatchStatus.INCONCLUSIVE)

        match_rate = round(matched_cnt / total_fields, 2) if total_fields > 0 else 0.0

        # 6. Separate 5 Dimensions of Verification
        face_conf = bio_raw["biometric_match_confidence"]
        liveness_score = 100.0 - bio_raw["liveness_risk_score"]
        doc_authenticity = 100.0 - doc_forensic_raw["tamper_risk_score"]
        consistency_score = round(match_rate * 100.0, 1)

        dl_present = bool(digilocker_data and digilocker_data.get("signature_valid"))

        dimensions = VerificationDimensions(
            face_similarity_score=face_conf,
            face_match_verdict=(
                "Inconclusive (Image Quality Degraded - Retake Advised)" if bio_raw.get("is_poor_quality")
                else ("Confident Biometric Match" if face_conf >= 75.0 else ("Borderline / Uncertain Match" if face_conf >= 55.0 else "Biometric Facial Discrepancy"))
            ),
            liveness_integrity_score=liveness_score,
            liveness_verdict=bio_raw["passive_liveness_verdict"],
            document_authenticity_score=doc_authenticity,
            document_forensic_verdict=(
                "Authentic Sovereign Credential (Digital Signature Verified)" if digital_sig_found
                else ("Tamper-Free Document Integrity" if doc_authenticity >= 75.0 else "Suspected Forensic Manipulation")
            ),
            cross_field_consistency_score=consistency_score,
            consistency_verdict="Full Cross-Field Consistency" if match_rate == 1.0 else (f"{mismatched_cnt} Field Mismatches Detected" if mismatched_cnt > 0 else "Partial OCR Text Agreement"),
            authoritative_attestation_present=dl_present or digital_sig_found,
            authoritative_attestation_status=(
                "DigiLocker Certified Attestation" if dl_present
                else ("PKCS#7 Cryptographic Signature Verified" if digital_sig_found else "Authoritative Attestation Not Configured")
            )
        )

        # 7. Ethical Rule-Based Risk & Review Actions
        requires_review = False
        review_reasons: List[str] = []
        risk_findings: List[str] = []
        risk_impact = 0.0

        if not consent_given:
            requires_review = True
            review_reasons.append("Applicant legal biometric consent was not explicitly confirmed.")
            risk_findings.append("Missing mandatory identity assessment consent.")
            risk_impact -= 25.0

        if ocr_raw.get("ocr_available") is False:
            requires_review = True
            review_reasons.append("Server OCR engines could not extract readable text from this credential; manual document inspection required.")
            risk_findings.append("OCR extraction unavailable for this asset; manual document inspection required.")
            risk_impact -= 10.0

        if img_quality["quality_verdict"] == "POOR_QUALITY_UNRELIABLE":
            requires_review = True
            review_reasons.append("Poor document visual quality / low resolution prevents conclusive OCR.")
            risk_findings.append("Document image quality degraded; re-capture recommended.")
            risk_impact -= 6.0

        if mismatched_cnt > 0:
            requires_review = True
            mismatch_fields = [f.field_name for f in field_items if f.match_status == FieldMatchStatus.MISMATCH]
            review_reasons.append(f"Field mismatch on: {', '.join(mismatch_fields)}.")
            risk_findings.append(f"Discrepancy detected across {mismatched_cnt} claimed attributes.")
            # Calibrated deduction without double-counting
            risk_impact -= min(22.0, mismatched_cnt * 12.0)

        if len(contradictions) > 0:
            requires_review = True
            review_reasons.append(f"Contradiction detected between {len(contradictions)} evidence sources.")
            risk_findings.append("Conflicting claims between physical credential and corroborating record.")
            risk_impact -= 15.0

        if missing_cnt > 0 and img_quality["quality_verdict"] != "POOR_QUALITY_UNRELIABLE":
            review_reasons.append("Certain claimed identity fields were omitted or unidentifiable on document.")
            risk_findings.append(f"{missing_cnt} fields missing from OCR extraction.")
            risk_impact -= 5.0

        # Positive bonus if all fields agree cleanly and quality is high
        if match_rate == 1.0 and img_quality["quality_verdict"] != "POOR_QUALITY_UNRELIABLE":
            risk_impact += 3.0
            risk_findings.append("100% agreement between declared identity and physical document.")

        # Determine actionable recommendation
        if mismatched_cnt >= 2 or (mismatched_cnt >= 1 and doc_authenticity < 60.0):
            recommended_action = "MANDATORY_OFFICER_REVIEW_DISCREPANCY"
            requires_review = True
        elif img_quality["quality_verdict"] == "POOR_QUALITY_UNRELIABLE":
            recommended_action = "REQUEST_CLEARER_CREDENTIAL_IMAGE"
        elif len(contradictions) > 0:
            recommended_action = "INVESTIGATE_EVIDENCE_CONTRADICTIONS"
        elif requires_review:
            recommended_action = "QUALIFIED_SUPERVISOR_SIGN_OFF"
        else:
            recommended_action = "FAST_TRACK_VERIFICATION_CERTIFIED"

        # Generate TKYC Digital Trust ID (DT ID)
        clean_id_suffix = active_case_id.replace("CASE-", "").replace("VERIFY-", "")[:8]
        if len(clean_id_suffix) >= 8:
            dt_id = f"DT-{clean_id_suffix[:4]}-{clean_id_suffix[4:8]}"
        else:
            dt_id = f"DT-{uuid.uuid4().hex[:4].upper()}-{uuid.uuid4().hex[4:8].upper()}"

        return IdentityVerificationResult(
            verification_id=v_id,
            dt_id=dt_id,
            case_id=active_case_id,
            timestamp=now_iso,
            consent_recorded=consent_given,
            consent_timestamp=now_iso if consent_given else None,
            dimensions=dimensions,
            field_results=field_items,
            overall_field_match_rate=match_rate,
            total_fields_checked=total_fields,
            matched_fields_count=matched_cnt,
            mismatched_fields_count=mismatched_cnt,
            missing_fields_count=missing_cnt,
            inconclusive_fields_count=inconclusive_cnt,
            contradictions=contradictions,
            field_provenance=provenance,
            image_quality=img_quality,
            risk_impact_score=round(risk_impact, 1),
            risk_findings=risk_findings,
            requires_human_review=requires_review,
            review_reasons=review_reasons,
            recommended_action=recommended_action
        )

identity_verification_engine = IdentityVerificationEngine()
