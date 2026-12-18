import React, { useMemo, useState } from 'react';
import { Share2, Copy, Check, QrCode, ExternalLink } from 'lucide-react';
import { buildQrMatrix } from '../../utils/qrSvg';

export interface ShareCredentialCardProps {
  /** Verification token (VTOK-...) or TrustX ID (TID-...). */
  token: string;
  /** Optional certificate ID query parameter. */
  certId?: string;
  /** Optional callback for toast notifications. */
  onNotify?: (type: 'success' | 'info' | 'error', title: string, message: string) => void;
}

/**
 * Share control with native mobile share sheet (Capacitor Share / navigator.share),
 * desktop copy-link fallback, scannable QR code SVG, and privacy notice.
 */
export const ShareCredentialCard: React.FC<ShareCredentialCardProps> = ({
  token,
  certId,
  onNotify,
}) => {
  const [copied, setCopied] = useState(false);

  const shareUrl = useMemo(() => {
    const cleanToken = encodeURIComponent(token.trim());
    const idSuffix = certId ? `?id=${encodeURIComponent(certId.trim())}` : '';
    const origin =
      typeof window !== 'undefined' &&
      window.location.origin &&
      /^https:\/\//i.test(window.location.origin) &&
      !/localhost|127\.0\.0\.1/i.test(window.location.origin)
        ? window.location.origin.replace(/\/+$/, '')
        : 'https://trustx-ai.web.app';
    return `${origin}/share/verify/${cleanToken}${idSuffix}`;
  }, [token, certId]);

  const qrMatrix = useMemo(() => buildQrMatrix(shareUrl), [shareUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      onNotify?.('info', 'Verification Link Copied', 'Shareable status link copied to clipboard.');
    } catch {
      onNotify?.('error', 'Copy Failed', 'Unable to access clipboard.');
    }
  };

  const handleShare = async () => {
    const sharePayload = {
      title: 'TrustX Verified Credential',
      text: 'Verify this TrustX credential status:',
      url: shareUrl,
    };

    try {
      const cap = (window as unknown as {
        Capacitor?: { Plugins?: { Share?: { share?: (opts: typeof sharePayload) => Promise<void> } } };
      }).Capacitor;
      if (cap?.Plugins?.Share?.share) {
        await cap.Plugins.Share.share(sharePayload);
        return;
      }
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share(sharePayload);
        return;
      }
    } catch {
      // Fall back to copy if share sheet dismissed or unavailable
    }
    await handleCopy();
  };

  const qrDim = qrMatrix.length;

  return (
    <div
      data-testid="share-credential-card"
      className="p-4 sm:p-5 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] flex flex-col sm:flex-row items-center gap-4"
    >
      <div className="p-2.5 rounded-xl bg-white border border-slate-200 shrink-0 shadow-sm">
        <svg
          width={120}
          height={120}
          viewBox={`-4 -4 ${qrDim + 8} ${qrDim + 8}`}
          role="img"
          aria-label={`QR code for verification link ${token}`}
          shapeRendering="crispEdges"
        >
          <rect x={-4} y={-4} width={qrDim + 8} height={qrDim + 8} fill="#FFFFFF" />
          {qrMatrix.map((row, r) =>
            row.map((dark, c) =>
              dark ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0F172A" /> : null
            )
          )}
        </svg>
      </div>

      <div className="flex-1 min-w-0 space-y-2.5 text-center sm:text-left">
        <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs font-extrabold">
          <QrCode className="w-4 h-4 text-[var(--tx-cta)]" aria-hidden="true" />
          <span>Share Verification Status</span>
        </div>

        <p className="text-[11px] text-[var(--tx-muted)]" data-testid="share-privacy-note">
          Anyone with this link can see your verification status, not your documents.
        </p>

        <div className="text-[11px] font-mono break-all px-3 py-1.5 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[var(--tx-text)]">
          {shareUrl}
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5">
          <button
            type="button"
            onClick={handleShare}
            className="min-h-[44px] px-4 py-2 rounded-full bg-[var(--tx-cta)] text-[var(--tx-cta-text)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tx-cta)]"
          >
            <Share2 className="w-4 h-4" aria-hidden="true" />
            <span>Share</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[44px] px-4 py-2 rounded-full bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tx-cta)]"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-500" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
            <span>{copied ? 'Link Copied' : 'Copy Link'}</span>
          </button>

          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-3 py-2 rounded-full border border-[var(--tx-border)] text-xs font-bold inline-flex items-center gap-1 hover:bg-[var(--tx-highlight)]"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Preview</span>
          </a>
        </div>
      </div>
    </div>
  );
};
