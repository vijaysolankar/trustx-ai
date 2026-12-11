"""
TrustX AI - Official Email Letterhead & Notification Delivery Service
Renders branded TrustX AI letterhead HTML/plain-text emails for all verification lifecycle events
and delivers via standard SMTP (when configured) without paid third-party email billing.
"""

from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
import html
import json
import os
import smtplib
import threading
import time
import uuid
from typing import Any, Dict, List, Optional

from app.core.config import settings


EMAIL_EVENTS = {
    "account_registration": {
        "subject": "Welcome to TrustX AI – Applicant Account Registered",
        "title": "Applicant Account Registration Confirmation",
        "default_status": "Registered",
        "accent": "#6366F1",
        "instructions": (
            "Your TrustX AI account is now active. Sign in to the Applicant Portal to submit your "
            "personal information, upload your identity document, complete selfie and liveness checks, "
            "and track your verification status in real time."
        ),
    },
    "verification_submitted": {
        "subject": "TrustX AI – Verification Application Submitted",
        "title": "Identity Verification Application Received",
        "default_status": "Submitted",
        "accent": "#0EA5E9",
        "instructions": (
            "Your identity verification package has been submitted and assigned a unique TrustX ID (TID) "
            "and verification token reference. An authorized Trust Officer will review the OCR consistency, "
            "document integrity, and biometric liveness results shortly."
        ),
    },
    "document_verification_update": {
        "subject": "TrustX AI – Document Verification Status Update",
        "title": "Document Analysis & Consistency Update",
        "default_status": "Verification In Progress",
        "accent": "#7C3AED",
        "instructions": (
            "OCR extraction and document authenticity analysis have completed on your uploaded credential. "
            "Log in to your Applicant Portal dashboard to view your current verification progress."
        ),
    },
    "additional_info_required": {
        "subject": "TrustX AI – Action Required: Additional Information Needed",
        "title": "Additional Verification Evidence Required",
        "default_status": "Action Required",
        "accent": "#D97706",
        "instructions": (
            "A Trust Officer reviewed your submission and requested updated or clearer verification evidence. "
            "Please sign in to the Applicant Portal, review the action instructions, and re-submit the requested documents or selfie."
        ),
    },
    "verification_approved": {
        "subject": "TrustX AI – Identity Verification Approved",
        "title": "Digital Identity Verification Approved",
        "default_status": "Verified",
        "accent": "#059669",
        "instructions": (
            "Congratulations. Your identity verification application has passed all multi-modal checks and "
            "has been approved by an authorized Trust Officer. Your TrustX ID (TID) and Verification Token are now active."
        ),
    },
    "verification_rejected": {
        "subject": "TrustX AI – Verification Application Decision Notice",
        "title": "Identity Verification Not Approved",
        "default_status": "Rejected",
        "accent": "#DC2626",
        "instructions": (
            "After review, your verification application could not be approved. Please review the reason "
            "noted in your Applicant Portal or contact TrustX AI Support for guidance on submitting a corrected application."
        ),
    },
    "certificate_issued": {
        "subject": "TrustX AI – Official Digital Identity Verification Certificate Issued",
        "title": "Official Verification Certificate Issued",
        "default_status": "Verified",
        "accent": "#059669",
        "instructions": (
            "Your official DIGITAL IDENTITY VERIFICATION CERTIFICATE (PDF with QR verification code) has been issued "
            "and is ready for download in your Applicant Portal under Verification Certificate."
        ),
    },
}


class EmailService:
    def __init__(self, outbox_file=None):
        self.outbox_file = outbox_file or (settings.DATA_DIR / "email_outbox.json")
        self._lock = threading.Lock()
        self._ensure_store()

    def _ensure_store(self):
        os.makedirs(os.path.dirname(self.outbox_file), exist_ok=True)
        if not os.path.exists(self.outbox_file):
            with open(self.outbox_file, "w", encoding="utf-8") as f:
                json.dump([], f, indent=2)

    def _read_outbox(self) -> List[Dict[str, Any]]:
        self._ensure_store()
        try:
            with open(self.outbox_file, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return []

    def _write_outbox(self, items: List[Dict[str, Any]]):
        self._ensure_store()
        with open(self.outbox_file, "w", encoding="utf-8") as f:
            json.dump(items[-200:], f, indent=2)

    @staticmethod
    def render_letterhead_html(
        *,
        event_type: str,
        applicant_name: str,
        recipient_email: str,
        tid: Optional[str] = None,
        application_id: Optional[str] = None,
        verification_status: Optional[str] = None,
        issue_date: Optional[str] = None,
        instructions: Optional[str] = None,
        extra_details: Optional[Dict[str, str]] = None,
    ) -> Dict[str, str]:
        meta = EMAIL_EVENTS.get(event_type, EMAIL_EVENTS["verification_submitted"])
        safe_name = html.escape(applicant_name or "Applicant")
        safe_tid = html.escape(tid or "Pending Assignment")
        safe_app_id = html.escape(application_id or "N/A")
        safe_status = html.escape(verification_status or meta["default_status"])
        safe_date = html.escape(issue_date or time.strftime("%Y-%m-%d %H:%M UTC", time.gmtime()))
        safe_instructions = html.escape(instructions or meta["instructions"])
        safe_title = html.escape(meta["title"])
        accent = meta["accent"]
        portal_url = html.escape(settings.PUBLIC_APP_URL)
        support_email = html.escape(settings.SUPPORT_CONTACT_EMAIL)

        extra_rows_html = ""
        extra_text_lines = []
        if extra_details:
            for k, v in extra_details.items():
                if v:
                    ek = html.escape(str(k))
                    ev = html.escape(str(v))
                    extra_rows_html += (
                        f"<tr>"
                        f"<td style='padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:13px;font-weight:600;width:42%;'>{ek}</td>"
                        f"<td style='padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#0F172A;font-size:13px;font-family:monospace;'>{ev}</td>"
                        f"</tr>"
                    )
                    extra_text_lines.append(f"{k}: {v}")

        html_body = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{html.escape(meta['subject'])}</title>
</head>
<body style="margin:0;padding:0;background-color:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F1F5F9;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="640" cellspacing="0" cellpadding="0" style="max-width:640px;width:100%;background-color:#FFFFFF;border:1px solid #CBD5E1;border-radius:16px;overflow:hidden;box-shadow:0 10px 30px rgba(15,23,42,0.08);">
          <!-- Official Letterhead Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#0F172A 0%,#312E81 55%,#0E7490 100%);padding:24px 28px;color:#FFFFFF;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="width:42px;height:42px;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.28);border-radius:10px;text-align:center;vertical-align:middle;">
                          <svg width="26" height="26" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
                            <path d="M32 6 L54 15 V33 C54 46 44.5 55 32 59 C19.5 55 10 46 10 33 V15 L32 6 Z" fill="#38BDF8" fill-opacity="0.25" stroke="#38BDF8" stroke-width="3"/>
                            <path d="M23 32 L29 38 L42 25" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
                          </svg>
                        </td>
                        <td style="padding-left:12px;">
                          <div style="font-size:20px;font-weight:800;letter-spacing:-0.4px;color:#FFFFFF;">TrustX <span style="color:#38BDF8;">AI</span></div>
                          <div style="font-size:12px;color:#E0F2FE;font-weight:500;">TrustX AI – Digital Trust. Safer Tomorrow.</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span style="display:inline-block;padding:5px 11px;border-radius:999px;background-color:rgba(255,255,255,0.16);border:1px solid rgba(255,255,255,0.3);font-size:11px;font-weight:700;color:#FFFFFF;letter-spacing:0.4px;">
                      OFFICIAL NOTICE
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="height:4px;background:linear-gradient(90deg,#7C3AED 0%,#3B82F6 50%,#06B6D4 100%);"></td>
          </tr>

          <!-- Document Title & Salutation -->
          <tr>
            <td style="padding:28px 28px 18px 28px;">
              <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.8px;color:#6366F1;font-weight:700;margin-bottom:6px;">
                Official Verification Communication
              </div>
              <h1 style="margin:0 0 14px 0;font-size:20px;line-height:1.3;color:#0F172A;font-weight:800;">
                {safe_title}
              </h1>
              <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#334155;">
                Dear <strong>{safe_name}</strong>,
              </p>
              <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#334155;">
                {safe_instructions}
              </p>

              <!-- Structured Official Metadata Table -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #CBD5E1;border-radius:10px;border-collapse:separate;overflow:hidden;background-color:#F8FAFC;">
                <tr>
                  <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:13px;font-weight:600;width:42%;">Applicant Name</td>
                  <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#0F172A;font-size:13px;font-weight:700;">{safe_name}</td>
                </tr>
                <tr>
                  <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:13px;font-weight:600;">TrustX ID (TID)</td>
                  <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#0F172A;font-size:13px;font-family:monospace;font-weight:700;">{safe_tid}</td>
                </tr>
                <tr>
                  <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:13px;font-weight:600;">Application Reference</td>
                  <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#0F172A;font-size:13px;font-family:monospace;">{safe_app_id}</td>
                </tr>
                <tr>
                  <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:13px;font-weight:600;">Verification Status</td>
                  <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;">
                    <span style="display:inline-block;padding:3px 10px;border-radius:999px;background-color:{accent};color:#FFFFFF;font-size:12px;font-weight:700;">{safe_status}</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#475569;font-size:13px;font-weight:600;">Issue Date</td>
                  <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;color:#0F172A;font-size:13px;">{safe_date}</td>
                </tr>
                {extra_rows_html}
              </table>

              <div style="margin-top:22px;text-align:center;">
                <a href="{portal_url}" style="display:inline-block;padding:11px 22px;background:linear-gradient(135deg,#6366F1,#7C3AED);color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:700;border-radius:10px;">
                  Open TrustX AI Applicant Portal
                </a>
              </div>
            </td>
          </tr>

          <!-- Official Footer & Support Contact -->
          <tr>
            <td style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:18px 28px;">
              <div style="font-size:12px;font-weight:700;color:#0F172A;">
                TrustX AI – Digital Trust. Safer Tomorrow.
              </div>
              <div style="font-size:11px;color:#64748B;margin-top:4px;line-height:1.5;">
                Official Automated Verification Dispatch • Recipient: {html.escape(recipient_email)}<br />
                Confidentiality &amp; Document-Authenticity Notice: Keep private tokens secure and verify certificates exclusively via {portal_url}.<br />
                Support &amp; Verification Inquiries: <a href="mailto:{support_email}" style="color:#4F46E5;text-decoration:none;font-weight:600;">{support_email}</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""

        text_body = "\n".join(
            [
                "TrustX AI – Digital Trust. Safer Tomorrow.",
                f"=== {meta['title']} ===",
                "",
                f"Dear {applicant_name or 'Applicant'},",
                "",
                instructions or meta["instructions"],
                "",
                f"Applicant Name: {applicant_name or 'Applicant'}",
                f"TrustX ID (TID): {tid or 'Pending Assignment'}",
                f"Application Reference: {application_id or 'N/A'}",
                f"Verification Status: {verification_status or meta['default_status']}",
                f"Issue Date: {issue_date or time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime())}",
                *extra_text_lines,
                "",
                "Confidentiality & Document-Authenticity Notice: Verify certificates exclusively at TrustX AI.",
                f"Portal: {settings.PUBLIC_APP_URL}",
                f"Support Contact: {settings.SUPPORT_CONTACT_EMAIL}",
            ]
        )
        return {
            "subject": meta["subject"],
            "html": html_body,
            "text": text_body,
        }

    @staticmethod
    def _attempt_smtp_send(
        *,
        recipient_email: str,
        subject: str,
        html_body: str,
        text_body: str,
    ) -> tuple[str, str, Optional[str]]:
        if not settings.is_smtp_configured() or not recipient_email:
            return (
                "delivery_pending",
                "Delivery pending: SMTP_HOST not configured; email preserved in local audit outbox.",
                None,
            )
        try:
            msg = MIMEMultipart("alternative")
            msg["Subject"] = subject
            msg["From"] = f"{settings.SMTP_FROM_NAME} <{settings.SMTP_FROM_EMAIL}>"
            msg["To"] = recipient_email
            msg.attach(MIMEText(text_body, "plain", "utf-8"))
            msg.attach(MIMEText(html_body, "html", "utf-8"))

            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
                if settings.SMTP_USE_TLS:
                    server.starttls()
                if settings.SMTP_USERNAME and settings.SMTP_PASSWORD:
                    server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
                server.sendmail(settings.SMTP_FROM_EMAIL, [recipient_email], msg.as_string())
            return (
                "sent",
                f"Delivered via SMTP ({settings.SMTP_HOST}:{settings.SMTP_PORT}).",
                None,
            )
        except Exception as exc:
            err_msg = str(exc)
            return (
                "delivery_failed",
                f"SMTP delivery failed: {err_msg}",
                err_msg,
            )

    def send_event_email(
        self,
        *,
        event_type: str,
        recipient_email: str,
        applicant_name: str,
        applicant_uid: Optional[str] = None,
        tid: Optional[str] = None,
        application_id: Optional[str] = None,
        verification_status: Optional[str] = None,
        instructions: Optional[str] = None,
        extra_details: Optional[Dict[str, str]] = None,
    ) -> Dict[str, Any]:
        """Render an official letterhead email, deduplicate identical dispatches, send via SMTP if configured, and store in outbox."""
        now_ts = time.time()
        now_iso = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime(now_ts))
        effective_status = verification_status or EMAIL_EVENTS.get(event_type, {}).get("default_status")

        with self._lock:
            outbox = self._read_outbox()
            for existing in reversed(outbox):
                same_target = (
                    existing.get("event_type") == event_type
                    and (existing.get("recipient_email") or "").lower() == (recipient_email or "").lower()
                    and existing.get("application_id") == application_id
                    and existing.get("verification_status") == effective_status
                )
                if same_target:
                    # Deduplicate identical lifecycle dispatches emitted back-to-back or for one-time events
                    created_epoch = float(existing.get("created_epoch") or 0.0)
                    if (now_ts - created_epoch) < 120 or event_type in (
                        "account_registration",
                        "verification_approved",
                        "certificate_issued",
                    ):
                        return existing

        rendered = self.render_letterhead_html(
            event_type=event_type,
            applicant_name=applicant_name,
            recipient_email=recipient_email,
            tid=tid,
            application_id=application_id,
            verification_status=verification_status,
            issue_date=now_iso,
            instructions=instructions,
            extra_details=extra_details,
        )

        delivery_status, delivery_detail, last_error = self._attempt_smtp_send(
            recipient_email=recipient_email,
            subject=rendered["subject"],
            html_body=rendered["html"],
            text_body=rendered["text"],
        )

        record = {
            "email_id": f"EML-{uuid.uuid4().hex[:8].upper()}",
            "event_type": event_type,
            "recipient_email": recipient_email,
            "applicant_uid": applicant_uid,
            "applicant_name": applicant_name,
            "tid": tid,
            "application_id": application_id,
            "verification_status": effective_status,
            "subject": rendered["subject"],
            "html_body": rendered["html"],
            "text_body": rendered["text"],
            "delivery_status": delivery_status,
            "delivery_detail": delivery_detail,
            "delivery_attempts": 1,
            "last_error": last_error,
            "last_attempt_at": now_iso,
            "created_epoch": now_ts,
            "sent_at": now_iso,
        }

        with self._lock:
            outbox = self._read_outbox()
            outbox.append(record)
            self._write_outbox(outbox)

        return record

    def retry_pending_deliveries(self, email_id: Optional[str] = None) -> Dict[str, Any]:
        """Retry delivery_pending or delivery_failed outbox emails once SMTP is configured."""
        if not settings.is_smtp_configured():
            with self._lock:
                pending_count = sum(
                    1
                    for item in self._read_outbox()
                    if item.get("delivery_status") in ("delivery_pending", "delivery_failed", "smtp_not_configured")
                    and (not email_id or item.get("email_id") == email_id)
                )
            return {
                "smtp_configured": False,
                "attempted": 0,
                "sent": 0,
                "failed": 0,
                "pending_remaining": pending_count,
                "message": "SMTP_HOST is not configured; emails remain safely preserved as delivery_pending.",
            }

        now_iso = time.strftime("%Y-%m-%d %H:%M:%SZ", time.gmtime())
        attempted = 0
        sent = 0
        failed = 0

        with self._lock:
            outbox = self._read_outbox()
            for item in outbox:
                if email_id and item.get("email_id") != email_id:
                    continue
                if item.get("delivery_status") not in ("delivery_pending", "delivery_failed", "smtp_not_configured"):
                    continue
                attempted += 1
                new_status, new_detail, err_msg = self._attempt_smtp_send(
                    recipient_email=item.get("recipient_email", ""),
                    subject=item.get("subject", ""),
                    html_body=item.get("html_body", ""),
                    text_body=item.get("text_body", ""),
                )
                item["delivery_status"] = new_status
                item["delivery_detail"] = new_detail
                item["delivery_attempts"] = int(item.get("delivery_attempts") or 1) + 1
                item["last_error"] = err_msg
                item["last_attempt_at"] = now_iso
                if new_status == "sent":
                    item["sent_at"] = now_iso
                    sent += 1
                else:
                    failed += 1
            self._write_outbox(outbox)
            pending_remaining = sum(
                1
                for item in outbox
                if item.get("delivery_status") in ("delivery_pending", "delivery_failed", "smtp_not_configured")
            )

        return {
            "smtp_configured": True,
            "attempted": attempted,
            "sent": sent,
            "failed": failed,
            "pending_remaining": pending_remaining,
            "message": f"Retried {attempted} email(s): {sent} delivered, {failed} failed.",
        }

    def list_all_outbox(self, limit: int = 50) -> List[Dict[str, Any]]:
        with self._lock:
            outbox = self._read_outbox()
            return list(reversed(outbox[-limit:]))

    def list_emails_for_user(
        self,
        email: Optional[str] = None,
        uid: Optional[str] = None,
        limit: int = 30,
    ) -> List[Dict[str, Any]]:
        with self._lock:
            outbox = self._read_outbox()
            filtered = []
            for item in reversed(outbox):
                if uid and item.get("applicant_uid") == uid:
                    filtered.append(item)
                elif email and item.get("recipient_email", "").lower() == email.lower():
                    filtered.append(item)
                if len(filtered) >= limit:
                    break
            return filtered


email_service = EmailService()
