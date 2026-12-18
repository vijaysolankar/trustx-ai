"""
TrustX AI - Official PDF Verification Certificate Generator
Generates tamper-evident, official PDF identity verification certificates
with TrustX AI letterhead, embedded vector logo, scannable QR verification code,
digital integrity SHA-256 hash, issuing authority seal, and verification scope disclaimer.
"""

import html
import io
from urllib.parse import urlencode
from reportlab.graphics.barcode import qr
from reportlab.graphics.shapes import Drawing, Polygon, Rect, String
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.core.config import settings
from app.models.schemas import CertificateRecord


def _build_trustx_logo_drawing() -> Drawing:
    """Vector TrustX AI shield logo for the certificate letterhead."""
    d = Drawing(44, 44)
    d.add(Rect(0, 0, 44, 44, rx=10, ry=10, fillColor=colors.HexColor("#1E1B4B"), strokeColor=colors.HexColor("#6366F1"), strokeWidth=1.5))
    # Shield polygon
    d.add(
        Polygon(
            [22, 37, 35, 31, 35, 19, 22, 8, 9, 19, 9, 31],
            fillColor=colors.HexColor("#38BDF8"),
            fillOpacity=0.28,
            strokeColor=colors.HexColor("#38BDF8"),
            strokeWidth=1.8,
        )
    )
    d.add(String(14.5, 19, "TX", fontName="Helvetica-Bold", fontSize=11, fillColor=colors.white))
    return d


def _build_qr_drawing(verify_url: str, size: int = 96) -> Drawing:
    """Build a crisp scannable QR code linking to the verification endpoint."""
    qr_widget = qr.QrCodeWidget(verify_url)
    bounds = qr_widget.getBounds()
    w = bounds[2] - bounds[0]
    h = bounds[3] - bounds[1]
    d = Drawing(size, size, transform=[size / w, 0, 0, size / h, 0, 0])
    d.add(qr_widget)
    return d


class CertificatePdfService:
    @staticmethod
    def build_verification_url(cert: CertificateRecord) -> str:
        base = settings.get_public_app_url().rstrip("/")
        qs = urlencode({"token": cert.token_id, "id": cert.certificate_id, "tid": cert.tid})
        return f"{base}/verify?{qs}"

    @staticmethod
    def generate_certificate_pdf(cert: CertificateRecord) -> io.BytesIO:
        """
        Render an official DIGITAL IDENTITY VERIFICATION CERTIFICATE PDF.
        Must only be invoked for a valid, officer-approved CertificateRecord.
        """
        if cert.verification_result != "VERIFIED" or cert.revoked:
            raise ValueError("Certificate cannot be generated for an unverified or revoked record.")

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            leftMargin=36,
            rightMargin=36,
            topMargin=30,
            bottomMargin=28,
            title=f"TrustX AI Certificate - {cert.certificate_id}",
            author="TrustX AI Verification Authority",
        )

        styles = getSampleStyleSheet()
        brand_style = ParagraphStyle(
            "BrandTitle",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=19,
            leading=23,
            textColor=colors.HexColor("#0F172A"),
        )
        tagline_style = ParagraphStyle(
            "Tagline",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=9.5,
            leading=12,
            textColor=colors.HexColor("#4F46E5"),
        )
        cert_title_style = ParagraphStyle(
            "CertTitle",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=17,
            leading=22,
            alignment=1,
            textColor=colors.HexColor("#1E1B4B"),
        )
        cert_sub_style = ParagraphStyle(
            "CertSub",
            parent=styles["Normal"],
            fontName="Helvetica",
            fontSize=9.5,
            leading=13,
            alignment=1,
            textColor=colors.HexColor("#475569"),
        )
        label_style = ParagraphStyle(
            "FieldLabel",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=11,
            textColor=colors.HexColor("#475569"),
        )
        value_style = ParagraphStyle(
            "FieldValue",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=10,
            leading=13,
            textColor=colors.HexColor("#0F172A"),
            splitLongWords=1,
        )
        mono_style = ParagraphStyle(
            "MonoValue",
            parent=styles["Normal"],
            fontName="Courier-Bold",
            fontSize=9.5,
            leading=12,
            textColor=colors.HexColor("#312E81"),
            splitLongWords=1,
        )
        body_style = ParagraphStyle(
            "BodyText",
            parent=styles["Normal"],
            fontName="Helvetica",
            fontSize=9,
            leading=13,
            textColor=colors.HexColor("#334155"),
            splitLongWords=1,
        )
        disclaimer_style = ParagraphStyle(
            "Disclaimer",
            parent=styles["Normal"],
            fontName="Helvetica-Oblique",
            fontSize=7.8,
            leading=10.5,
            textColor=colors.HexColor("#64748B"),
            splitLongWords=1,
        )

        elements = []

        # 1. Official TrustX AI Letterhead Header
        logo_drawing = _build_trustx_logo_drawing()
        header_tbl = Table(
            [
                [
                    logo_drawing,
                    Paragraph(
                        "<b>TrustX AI</b><br/><font size='9' color='#4F46E5'>TrustX AI – Digital Trust. Safer Tomorrow.</font>",
                        brand_style,
                    ),
                        Paragraph(
                            f"<b>STATUS:</b> <font color='#059669'>{html.escape(cert.verification_result)}</font><br/>"
                            f"<font size='8' color='#475569'>Certificate ID: {html.escape(cert.certificate_id)}</font>",
                            ParagraphStyle("RightHdr", parent=body_style, alignment=2),
                        ),
                ]
            ],
            colWidths=[54, 300, 169],
        )
        header_tbl.setStyle(
            TableStyle(
                [
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 2),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 2),
                ]
            )
        )
        elements.append(header_tbl)
        elements.append(Spacer(1, 8))
        elements.append(HRFlowable(width="100%", thickness=2.2, color=colors.HexColor("#6366F1"), spaceAfter=4))
        elements.append(HRFlowable(width="100%", thickness=1.0, color=colors.HexColor("#06B6D4"), spaceAfter=14))

        # 2. Certificate Title Banner
        title_box = Table(
            [
                [Paragraph("DIGITAL IDENTITY VERIFICATION CERTIFICATE", cert_title_style)],
                [
                    Paragraph(
                        "Issued pursuant to Multi-Modal Forensic Inspection, Biometric Liveness Screening &amp; Authorized Trust Officer Approval",
                        cert_sub_style,
                    )
                ],
            ],
            colWidths=[523],
        )
        title_box.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F5F3FF")),
                    ("BOX", (0, 0), (-1, -1), 1.2, colors.HexColor("#7C3AED")),
                    ("TOPPADDING", (0, 0), (-1, 0), 12),
                    ("BOTTOMPADDING", (0, 1), (-1, 1), 12),
                    ("LEFTPADDING", (0, 0), (-1, -1), 14),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 14),
                ]
            )
        )
        elements.append(title_box)
        elements.append(Spacer(1, 14))

        # 3. Holder & Credential Core Attestation Table
        details_rows = [
            [
                Paragraph("VERIFIED APPLICANT NAME", label_style),
                Paragraph(html.escape(cert.verified_name), value_style),
            ],
            [
                Paragraph("TRUSTX ID (TID)", label_style),
                Paragraph(html.escape(cert.tid), mono_style),
            ],
            [
                Paragraph("CERTIFICATE ID", label_style),
                Paragraph(html.escape(cert.certificate_id), mono_style),
            ],
            [
                Paragraph("VERIFICATION TOKEN REFERENCE", label_style),
                Paragraph(html.escape(cert.token_id), mono_style),
            ],
            [
                Paragraph("APPLICATION REFERENCE", label_style),
                Paragraph(html.escape(cert.application_id), mono_style),
            ],
            [
                Paragraph("CREDENTIAL TYPE", label_style),
                Paragraph(html.escape(cert.credential_type), value_style),
            ],
            [
                Paragraph("VERIFICATION RESULT", label_style),
                Paragraph("<font color='#059669'><b>VERIFIED (AUTHORIZED APPROVAL)</b></font>", value_style),
            ],
            [
                Paragraph("VERIFICATION DATE", label_style),
                Paragraph(html.escape(cert.verified_at or cert.issued_at), value_style),
            ],
            [
                Paragraph("CERTIFICATE ISSUE DATE", label_style),
                Paragraph(html.escape(cert.issued_at), value_style),
            ],
            [
                Paragraph("VERIFICATION SCOPE", label_style),
                Paragraph(html.escape(cert.verification_scope), body_style),
            ],
        ]
        details_tbl = Table(details_rows, colWidths=[185, 338])
        details_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F8FAFC")),
                    ("BACKGROUND", (1, 0), (1, -1), colors.white),
                    ("BOX", (0, 0), (-1, -1), 1.0, colors.HexColor("#CBD5E1")),
                    ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("TOPPADDING", (0, 0), (-1, -1), 6),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                    ("LEFTPADDING", (0, 0), (-1, -1), 10),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ]
            )
        )
        elements.append(details_tbl)
        elements.append(Spacer(1, 14))

        # 4. QR Verification Code & Digital Integrity Hash Panel
        verify_url = CertificatePdfService.build_verification_url(cert)
        qr_drawing = _build_qr_drawing(verify_url, size=94)

        safe_verify_url = html.escape(verify_url)
        safe_hash = html.escape(cert.integrity_hash)
        safe_audit_hash = html.escape(cert.audit_block_hash or "SEALED_IN_LEDGER")
        safe_token = html.escape(cert.token_id)
        safe_tid = html.escape(cert.tid)

        integrity_html = (
            f"<b>Cryptographic Integrity &amp; Authenticity Verification</b><br/>"
            f"<b>Certificate SHA-256 Digest:</b><br/>"
            f"<font face='Courier' size='8' color='#312E81'>{safe_hash}</font><br/>"
            f"<b>Audit Ledger Anchor:</b> <font face='Courier' size='8'>{safe_audit_hash}</font><br/>"
            f"<b>Verification URL:</b> <font face='Courier' size='7.5' color='#0369A1'>{safe_verify_url}</font><br/>"
            f"Scan the QR code or visit the verification endpoint with Token ID <b>{safe_token}</b> "
            f"or TID <b>{safe_tid}</b> to confirm live authenticity."
        )

        qr_panel = Table(
            [[qr_drawing, Paragraph(integrity_html, body_style)]],
            colWidths=[112, 411],
        )
        qr_panel.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F0F9FF")),
                    ("BOX", (0, 0), (-1, -1), 1.0, colors.HexColor("#0284C7")),
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("ALIGN", (0, 0), (0, 0), "CENTER"),
                    ("TOPPADDING", (0, 0), (-1, -1), 10),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
                    ("LEFTPADDING", (0, 0), (-1, -1), 10),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ]
            )
        )
        elements.append(qr_panel)
        elements.append(Spacer(1, 14))

        # 5. Authorized Issuing Authority Section
        authority_tbl = Table(
            [
                [
                    Paragraph(
                        f"<b>Authorized Issuing Authority</b><br/>"
                        f"{html.escape(cert.issuing_authority)}<br/>"
                        f"<font size='8' color='#475569'>Approved &amp; Sealed By: {html.escape(cert.issued_by)}</font>",
                        body_style,
                    ),
                    Paragraph(
                        f"<b>Electronic Attestation Seal</b><br/>"
                        f"<font face='Courier' size='8.5' color='#4F46E5'>TRUSTX-AUTHORITY-SEAL-VERIFIED</font><br/>"
                        f"<font size='8' color='#475569'>Issued: {html.escape(cert.issued_at)}</font>",
                        ParagraphStyle("SealRight", parent=body_style, alignment=2),
                    ),
                ]
            ],
            colWidths=[300, 223],
        )
        authority_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
                    ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor("#CBD5E1")),
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("TOPPADDING", (0, 0), (-1, -1), 9),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
                    ("LEFTPADDING", (0, 0), (-1, -1), 10),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ]
            )
        )
        elements.append(authority_tbl)
        elements.append(Spacer(1, 12))

        # 6. Footer & Scope Disclaimer
        elements.append(HRFlowable(width="100%", thickness=0.8, color=colors.HexColor("#CBD5E1"), spaceAfter=6))
        support_email = settings.get_smtp_config()["support_email"]
        elements.append(
            Paragraph(
                "<b>Authenticity Instructions:</b> Relying parties must independently verify this certificate by scanning "
                "the embedded QR code or querying the TrustX AI Verification Endpoint using the Certificate ID, TrustX ID (TID), "
                f"or Token Reference ({html.escape(cert.token_id)}). Support contact: {html.escape(support_email)}.",
                disclaimer_style,
            )
        )
        elements.append(Spacer(1, 4))
        elements.append(
            Paragraph(
                "<b>Verification Scope Disclaimer:</b> This certificate attests solely that the submitted identity credential "
                "and biometric portrait underwent automated OCR consistency, document forensics, passive liveness, and authorized "
                "TrustX Officer review at the time of issuance. It does not constitute a statutory government-issued identity document "
                "or sovereign legal attestation unless explicitly corroborated by an authorized government trust registry.",
                disclaimer_style,
            )
        )

        doc.build(elements)
        buffer.seek(0)
        return buffer


certificate_pdf_service = CertificatePdfService()
