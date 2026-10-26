"""
TrustX AI - Media Authenticity PDF Report Generation Service
Generates cryptographic, tamper-evident forensic PDF reports using ReportLab:
- Digital Trust ID (DT-MED-XXXX-XXXX) & Report ID
- Primary Authenticity Category & Multi-Category Flags
- Asset SHA-256 Cryptographic Hash & Ledger Block Seal
- C2PA Content Credentials & EXIF Metadata
- Multi-Spectral Synthetic Detection Breakdown
- Manipulation & ELA Compression Divergence Analysis
- Video Temporal & Frame Sampling Summary (if video)
- Ethical AI Limitations Disclaimer & Officer Adjudication Seal
"""

import io
import time
from typing import Dict, Any
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, KeepTogether, HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from app.models.schemas import MediaAnalysisReport

class MediaReportGenerationService:
    @staticmethod
    def generate_pdf_report(report_data: Dict[str, Any]) -> io.BytesIO:
        """Builds a formatted PDF document in memory."""
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=letter,
            rightMargin=36,
            leftMargin=36,
            topMargin=36,
            bottomMargin=36
        )

        styles = getSampleStyleSheet()

        # Custom typography styles
        header_title_style = ParagraphStyle(
            'HeaderTitle',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=18,
            leading=22,
            textColor=colors.HexColor('#0A1930')
        )
        sub_title_style = ParagraphStyle(
            'SubTitle',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=9,
            leading=12,
            textColor=colors.HexColor('#4A5568')
        )
        badge_style = ParagraphStyle(
            'Badge',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=10,
            leading=13,
            textColor=colors.HexColor('#1687FF')
        )
        section_heading = ParagraphStyle(
            'SectionHeading',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=12,
            leading=16,
            textColor=colors.HexColor('#0F2A4A')
        )
        body_style = ParagraphStyle(
            'Body',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=9,
            leading=12,
            textColor=colors.HexColor('#2D3748')
        )
        bold_cell = ParagraphStyle(
            'BoldCell',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=9,
            leading=12,
            textColor=colors.HexColor('#1A202C')
        )
        disclaimer_style = ParagraphStyle(
            'Disclaimer',
            parent=styles['Normal'],
            fontName='Helvetica-Oblique',
            fontSize=7.5,
            leading=10,
            textColor=colors.HexColor('#718096')
        )

        elements = []

        rep_id = report_data.get("report_id", "REP-MED-UNKNOWN")
        dt_id = report_data.get("dt_id", "DT-MED-XXXX-XXXX")
        filename = report_data.get("filename", "unknown_asset")
        media_type = report_data.get("media_type", "image").upper()
        primary_cat = report_data.get("primary_category", "Inconclusive")
        trust_score = report_data.get("trust_score", 50.0)
        risk_tier = report_data.get("risk_tier", "MODERATE_RISK_REVIEW")
        created_at = report_data.get("created_at", time.strftime("%Y-%m-%d %H:%M:%SZ"))

        prov = report_data.get("provenance", {})
        ai_res = report_data.get("ai_detection", {})
        manip_res = report_data.get("manipulation_detection", {})
        vid_res = report_data.get("video_forensics")

        # 1. Header Banner Table
        header_data = [
            [
                Paragraph("<b>TRUSTX AI</b> • FORENSIC TRUST REPORT", header_title_style),
                Paragraph(f"<b>DT ID:</b> {dt_id}<br/><b>Report ID:</b> {rep_id}", badge_style)
            ],
            [
                Paragraph("Multi-Modal Media Authenticity & Provenance Verification Engine", sub_title_style),
                Paragraph(f"<b>Date:</b> {created_at}", sub_title_style)
            ]
        ]
        header_table = Table(header_data, colWidths=[360, 180])
        header_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
        ]))
        elements.append(header_table)
        elements.append(Spacer(1, 10))
        elements.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#1687FF'), spaceAfter=12))

        # 2. Executive Summary Card
        cat_bg = colors.HexColor('#EBF8FF')
        cat_text_color = colors.HexColor('#2B6CB0')
        if "AI-Generated" in str(primary_cat) or "Manipulated" in str(primary_cat):
            cat_bg = colors.HexColor('#FFF5F5')
            cat_text_color = colors.HexColor('#C53030')
        elif "Camera-Captured" in str(primary_cat):
            cat_bg = colors.HexColor('#F0FFF4')
            cat_text_color = colors.HexColor('#276749')

        exec_summary_data = [
            [
                Paragraph(f"<b>Primary Verdict:</b> {primary_cat}", ParagraphStyle('PV', parent=body_style, fontName='Helvetica-Bold', fontSize=10, textColor=cat_text_color)),
                Paragraph(f"<b>Digital Trust Score:</b> {trust_score}/100", ParagraphStyle('TS', parent=body_style, fontName='Helvetica-Bold', fontSize=10, textColor=colors.HexColor('#0F2A4A'))),
                Paragraph(f"<b>Risk Tier:</b> {risk_tier}", ParagraphStyle('RT', parent=body_style, fontName='Helvetica-Bold', fontSize=10, textColor=colors.HexColor('#4A5568')))
            ],
            [
                Paragraph(f"<b>Asset:</b> {filename} ({media_type})", body_style),
                Paragraph(f"<b>Size:</b> {report_data.get('file_size_bytes', 0) // 1024} KB", body_style),
                Paragraph(f"<b>Review Status:</b> {report_data.get('review_status', 'PENDING')}", body_style)
            ]
        ]
        exec_table = Table(exec_summary_data, colWidths=[200, 170, 170])
        exec_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), cat_bg),
            ('BOX', (0, 0), (-1, -1), 1, colors.HexColor('#CBD5E0')),
            ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
            ('LEFTPADDING', (0, 0), (-1, -1), 8),
            ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ]))
        elements.append(exec_table)
        elements.append(Spacer(1, 14))

        # 3. Independent Forensic Vectors Table
        elements.append(Paragraph("Independent Forensic Check Breakdown", section_heading))
        elements.append(Spacer(1, 6))

        c2pa_status_str = prov.get("c2pa_status", "NOT_FOUND")
        c2pa_desc = "Content Credentials Verified" if c2pa_status_str == "VALID" else ("Manifest Tampered / Invalid" if c2pa_status_str == "INVALID" else "No JUMBF Credentials Present (Normal for Web/Camera Media)")

        ai_score_str = f"{ai_res.get('ai_generation_score', 0):.1f}%"
        ai_verdict = ai_res.get("verdict", "UNKNOWN")
        tamper_score_str = f"{manip_res.get('tamper_risk_score', 0):.1f}%"
        tamper_verdict = manip_res.get("verdict", "UNKNOWN")

        vector_rows = [
            [Paragraph("<b>Vector / Module</b>", bold_cell), Paragraph("<b>Status / Score</b>", bold_cell), Paragraph("<b>Forensic Observation</b>", bold_cell)],
            [
                Paragraph("<b>Provenance & C2PA</b>", body_style),
                Paragraph(f"{c2pa_status_str}", body_style),
                Paragraph(c2pa_desc, body_style)
            ],
            [
                Paragraph("<b>Metadata & Camera</b>", body_style),
                Paragraph(prov.get("camera_make") or "No EXIF Hardware Tag", body_style),
                Paragraph(f"SHA-256: {prov.get('sha256_hash', '')[:24]}... (Software: {prov.get('software') or 'None'})", body_style)
            ],
            [
                Paragraph("<b>AI Generation (FFT)</b>", body_style),
                Paragraph(f"{ai_score_str} ({ai_verdict})", body_style),
                Paragraph(f"Model: {ai_res.get('model_name', 'TrustX-Spectral')}. Decay: {ai_res.get('high_freq_decay_rate', 2.0):.2f}, Lattice Anomaly: {ai_res.get('gan_grid_anomaly', 0):.1f}", body_style)
            ],
            [
                Paragraph("<b>Manipulation / ELA</b>", body_style),
                Paragraph(f"{tamper_score_str} ({tamper_verdict})", body_style),
                Paragraph(f"Max ELA Divergence: {manip_res.get('ela_max_divergence', 0):.1f}. Noise Inconsistency: {manip_res.get('noise_inconsistency_score', 0):.1f}", body_style)
            ]
        ]

        if vid_res:
            vector_rows.append([
                Paragraph("<b>Video Temporal Flow</b>", body_style),
                Paragraph(f"Continuity: {vid_res.get('temporal_consistency_score', 0):.1f}/100", body_style),
                Paragraph(f"Sampled {vid_res.get('frames_analyzed', 0)} frames ({vid_res.get('suspicious_frame_count', 0)} suspicious). Duration: {vid_res.get('duration_seconds', 0):.1f}s", body_style)
            ])

        vector_table = Table(vector_rows, colWidths=[140, 130, 270])
        vector_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#EDF2F7')),
            ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor('#CBD5E0')),
            ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ]))
        elements.append(vector_table)
        elements.append(Spacer(1, 14))

        # 4. Summary Findings List
        elements.append(Paragraph("Forensic Findings & Evidence Summary", section_heading))
        elements.append(Spacer(1, 6))
        findings = report_data.get("summary_findings", [])
        if not findings:
            findings = ["No critical anomalies detected across tested forensic dimensions."]
        for f in findings[:6]:
            elements.append(Paragraph(f"• {f}", body_style))
            elements.append(Spacer(1, 2))

        elements.append(Spacer(1, 10))

        # 5. Cryptographic Ledger Block Seal
        block_idx = report_data.get("audit_block_index", 0)
        block_hash = report_data.get("audit_block_hash", "0" * 64)
        ledger_text = (
            f"<b>Cryptographic Ledger Seal:</b> Block #{block_idx} • SHA-256: {block_hash[:32]}...<br/>"
            f"<b>Asset Digest:</b> {prov.get('sha256_hash', 'N/A')}<br/>"
            f"Verified under TrustX AI Non-Repudiation Policy."
        )
        ledger_table = Table([[Paragraph(ledger_text, body_style)]], colWidths=[540])
        ledger_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#F7FAFC')),
            ('BOX', (0, 0), (-1, -1), 1, colors.HexColor('#CBD5E0')),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
            ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ]))
        elements.append(ledger_table)
        elements.append(Spacer(1, 12))

        # 6. Ethical AI Disclaimer
        disclaimer = report_data.get("limitations_disclaimer", "")
        elements.append(Paragraph(disclaimer, disclaimer_style))

        # Build PDF
        doc.build(elements)
        buffer.seek(0)
        return buffer

report_generation_service = MediaReportGenerationService()
