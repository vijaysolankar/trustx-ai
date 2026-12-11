import React, { useState } from 'react';
import {
  FileText,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Download,
  Copy,
  RefreshCw,
  Upload,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  Sparkles,
  Eye,
  Image as ImageIcon,
  CheckCircle2,
  Cpu,
  Layers,
  FileCode,
  Sliders,
  Info
} from 'lucide-react';
import {
  DocumentAnalysisReport,
  DocumentUnderstandingResult,
  OcrExtractionResult,
  OcrPageResult
} from '../../types';

interface OcrResultsWorkspaceProps {
  report: DocumentAnalysisReport | null;
  ocrResult: OcrExtractionResult | null;
  understanding: DocumentUnderstandingResult | null;
  originalFile: File | null;
  isProcessingOcr: boolean;
  onRetryOcr: () => void;
  onUploadAnother: () => void;
  onDeleteDocument: (docId: string) => void;
  onNotify?: (type: 'success' | 'error' | 'warning' | 'info', title: string, message: string) => void;
}

export const OcrResultsWorkspace: React.FC<OcrResultsWorkspaceProps> = ({
  report,
  ocrResult,
  understanding,
  originalFile,
  isProcessingOcr,
  onRetryOcr,
  onUploadAnother,
  onDeleteDocument,
  onNotify
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [previewMode, setPreviewMode] = useState<'original' | 'ela'>('original');
  const [isFullTextExpanded, setIsFullTextExpanded] = useState(true);
  const [expandedPages, setExpandedPages] = useState<Record<number, boolean>>({ 1: true });
  const [activeForensicTab, setActiveForensicTab] = useState<'signals' | 'pdf' | 'findings'>('signals');

  // Resolve unified OCR data from live browser extraction or persisted report
  const backendUnderstanding = report?.document_understanding as any;
  const resolvedDocType: string =
    understanding?.documentType ||
    backendUnderstanding?.document_type ||
    'General Document';

  const resolvedFields: Array<{ key: string; label: string; value: string }> =
    understanding?.extractedFields ||
    backendUnderstanding?.extracted_fields ||
    [];

  const resolvedSummary = understanding?.summary || {
    documentType: resolvedDocType,
    detectedInformation: resolvedFields,
    contentOverview:
      backendUnderstanding?.summary?.content_overview ||
      report?.ocr_findings?.document_summary ||
      'No readable text summary available.',
    importantInformation: backendUnderstanding?.summary?.important_information || [],
    isUncertain: Boolean(backendUnderstanding?.summary?.is_uncertain),
    uncertaintyNotes: backendUnderstanding?.summary?.uncertainty_notes || []
  };

  const resolvedImageUnderstanding = understanding?.imageUnderstanding ||
    (backendUnderstanding?.image_understanding
      ? {
          visualType: backendUnderstanding.image_understanding.visual_type,
          confidence: backendUnderstanding.image_understanding.confidence,
          description: backendUnderstanding.image_understanding.description,
          visualElements: backendUnderstanding.image_understanding.visual_elements || [],
          textPresent: Boolean(backendUnderstanding.image_understanding.text_present)
        }
      : null);

  const resolvedFullText: string =
    ocrResult?.fullText ?? report?.ocr_findings?.text ?? '';

  const resolvedPages: OcrPageResult[] =
    ocrResult?.pages ||
    (Array.isArray(report?.ocr_findings?.page_results)
      ? report!.ocr_findings!.page_results.map((p: any) => ({
          pageNumber: p.page_number ?? 1,
          method: p.method ?? 'ocr',
          status: p.status ?? 'completed',
          text: p.text ?? '',
          characterCount: p.character_count ?? (p.text?.length || 0),
          confidence: p.confidence ?? null,
          error: p.error ?? null
        }))
      : []);

  const totalPages = Math.max(1, ocrResult?.totalPages || resolvedPages.length || 1);
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const activePageObj = resolvedPages.find((p) => p.pageNumber === safePage);

  const previewSrc =
    previewMode === 'ela'
      ? report?.ela_heatmap_base64 || null
      : activePageObj?.previewUrl ||
        ocrResult?.previewUrls?.[safePage - 1] ||
        report?.preview_image_base64 ||
        null;

  const confidenceScore =
    ocrResult?.confidence ?? report?.ocr_findings?.confidence_score ?? null;
  const lowTokens = ocrResult?.lowConfidenceTokens || [];
  const failedPages = resolvedPages.filter((p) => p.status === 'failed');

  const notify = (type: 'success' | 'error' | 'warning' | 'info', title: string, msg: string) => {
    if (onNotify) onNotify(type, title, msg);
  };

  const handleCopyText = async () => {
    if (!resolvedFullText.trim()) {
      notify('warning', 'No Extracted Text', 'There is no extracted text to copy.');
      return;
    }
    try {
      await navigator.clipboard.writeText(resolvedFullText);
      notify('success', 'Copied OCR Text', 'Full extracted text copied to clipboard.');
    } catch {
      notify('error', 'Clipboard Error', 'Could not access clipboard.');
    }
  };

  const handleCopySummary = async () => {
    const lines = [
      `DOCUMENT SUMMARY`,
      `Document Type: ${resolvedSummary.documentType}`,
      ``,
      `Detected Information:`,
      ...resolvedSummary.detectedInformation.map((f: any) => `- ${f.label}: ${f.value}`),
      ``,
      `Content Overview:`,
      resolvedSummary.contentOverview,
      ...(resolvedSummary.importantInformation.length > 0
        ? [``, `Important Information:`, ...resolvedSummary.importantInformation.map((i: string) => `- ${i}`)]
        : [])
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      notify('success', 'Copied Summary', 'Structured document summary copied to clipboard.');
    } catch {
      notify('error', 'Clipboard Error', 'Could not copy summary.');
    }
  };

  const handleDownloadExtractedText = () => {
    if (!resolvedFullText.trim()) {
      notify('warning', 'No Extracted Text', 'There is no extracted text to download.');
      return;
    }
    const baseName = (originalFile?.name || report?.filename || 'trustx_document').replace(/\.[^.]+$/, '');
    const blob = new Blob([resolvedFullText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName}_ocr_text.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('success', 'Downloaded OCR Text', `Saved ${baseName}_ocr_text.txt`);
  };

  const handleDownloadOriginal = () => {
    if (originalFile) {
      const url = URL.createObjectURL(originalFile);
      const a = document.createElement('a');
      a.href = url;
      a.download = originalFile.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return;
    }
    if (previewSrc) {
      const a = document.createElement('a');
      a.href = previewSrc;
      a.download = `${report?.document_id || 'document'}_preview.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const togglePageAccordion = (pageNum: number) => {
    setExpandedPages((prev) => ({ ...prev, [pageNum]: !prev[pageNum] }));
  };

  return (
    <div className="space-y-6" data-testid="ocr-results-workspace">
      {/* Top User Actions Bar */}
      <div className="glass-panel rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-[200px] flex-1">
          <div className="w-8 h-8 rounded-xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-[var(--tx-text)] truncate">
              {originalFile?.name || report?.filename || 'Processed Document'}
            </div>
            <div className="text-[11px] text-[var(--tx-muted)] flex flex-wrap items-center gap-2">
              <span>{resolvedDocType}</span>
              <span>•</span>
              <span>{totalPages} {totalPages === 1 ? 'Page' : 'Pages'}</span>
              {ocrResult?.engineName && (
                <>
                  <span>•</span>
                  <span className="font-mono">{ocrResult.engineName}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyText}
            data-testid="btn-copy-ocr-text"
            className="px-3 py-1.5 rounded-xl glass-card-interactive text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
            <span>Copy Text</span>
          </button>

          <button
            type="button"
            onClick={handleCopySummary}
            data-testid="btn-copy-summary"
            className="px-3 py-1.5 rounded-xl glass-card-interactive text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
            <span>Copy Summary</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadExtractedText}
            data-testid="btn-download-ocr-text"
            className="px-3 py-1.5 rounded-xl glass-card-interactive text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
            <span>Download .txt</span>
          </button>

          {originalFile && (
            <button
              type="button"
              onClick={onRetryOcr}
              disabled={isProcessingOcr}
              data-testid="btn-retry-ocr"
              className="px-3 py-1.5 rounded-xl glass-card-interactive text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[var(--tx-cta)] ${isProcessingOcr ? 'animate-spin' : ''}`} />
              <span>Retry OCR</span>
            </button>
          )}

          <button
            type="button"
            onClick={onUploadAnother}
            data-testid="btn-upload-another"
            className="px-3 py-1.5 rounded-xl tx-btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Another</span>
          </button>

          {report?.document_id && (
            <button
              type="button"
              onClick={() => onDeleteDocument(report.document_id)}
              data-testid="btn-delete-document"
              className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-xs font-bold text-rose-600 dark:text-rose-300 flex items-center gap-1 cursor-pointer"
              title="Delete document record and uploaded file"
              aria-label="Delete document record"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Delete</span>
            </button>
          )}
        </div>
      </div>

      {/* Desktop Two-Column Workspace (Left: Document Preview | Right: Extracted Info, Summary & Analysis) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: A. DOCUMENT PREVIEW */}
        <div className="lg:col-span-5 min-w-0 space-y-4">
          <div className="glass-panel rounded-3xl p-4 sm:p-5 space-y-3" data-testid="document-preview-panel">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--tx-text)] flex items-center gap-2">
                <Eye className="w-4 h-4 text-[var(--tx-cta)]" />
                <span>Document Preview</span>
              </h2>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                <button
                  type="button"
                  onClick={() => setPreviewMode('original')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                    previewMode === 'original'
                      ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                      : 'text-[var(--tx-text)] hover:bg-[var(--tx-highlight)]'
                  }`}
                >
                  Original
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('ela')}
                  disabled={!report?.ela_heatmap_base64}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-40 ${
                    previewMode === 'ela'
                      ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                      : 'text-[var(--tx-text)] hover:bg-[var(--tx-highlight)]'
                  }`}
                >
                  ELA Heatmap
                </button>
              </div>
            </div>

            {/* Zoom & Download Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-xs">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(50, z - 25))}
                  aria-label="Zoom out"
                  className="p-1.5 rounded-lg hover:bg-[var(--tx-highlight)] text-[var(--tx-text)] cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono font-bold text-[11px] min-w-[42px] text-center text-[var(--tx-text)]">
                  {zoom}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(250, z + 25))}
                  aria-label="Zoom in"
                  className="p-1.5 rounded-lg hover:bg-[var(--tx-highlight)] text-[var(--tx-text)] cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(100)}
                  aria-label="Reset zoom"
                  className="p-1.5 rounded-lg hover:bg-[var(--tx-highlight)] text-[var(--tx-muted)] cursor-pointer"
                  title="Reset zoom"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              {(originalFile || previewSrc) && (
                <button
                  type="button"
                  onClick={handleDownloadOriginal}
                  className="px-2.5 py-1 rounded-lg hover:bg-[var(--tx-highlight)] text-[11px] font-bold text-[var(--tx-cta)] flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>Download</span>
                </button>
              )}
            </div>

            {/* Preview Viewport */}
            <div className="aspect-[4/5] sm:aspect-[4/4] rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] overflow-auto relative p-2">
              {previewSrc ? (
                <div className="min-w-full min-h-full grid place-items-center">
                  <img
                    src={previewSrc}
                    alt={previewMode === 'ela' ? 'ELA Thermal Heatmap' : `Document Page ${safePage}`}
                    style={
                      zoom === 100
                        ? undefined
                        : { width: `${zoom}%`, maxWidth: 'none' }
                    }
                    className={`object-contain rounded-lg transition-all duration-150 ${
                      zoom === 100 ? 'max-w-full max-h-full w-auto h-auto' : ''
                    }`}
                  />
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 text-[var(--tx-muted)] text-xs">
                  <FileText className="w-10 h-10 mx-auto mb-2 opacity-60" />
                  <span>Preview unavailable for this page or format</span>
                </div>
              )}
            </div>

            {/* Multi-Page PDF Navigation */}
            {totalPages > 1 && (
              <div
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-xs"
                data-testid="pdf-page-navigation"
              >
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="px-2.5 py-1 rounded-lg glass-card-interactive disabled:opacity-40 flex items-center gap-1 font-bold cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>

                <div className="text-center">
                  <span className="font-bold text-[var(--tx-text)]">
                    Page {safePage} of {totalPages}
                  </span>
                  {activePageObj && (
                    <span className="block text-[10px] text-[var(--tx-muted)]">
                      {activePageObj.method === 'native_pdf_text'
                        ? 'Native PDF Text'
                        : activePageObj.method === 'ocr'
                        ? 'Scanned Page OCR'
                        : 'Page Error'}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="px-2.5 py-1 rounded-lg glass-card-interactive disabled:opacity-40 flex items-center gap-1 font-bold cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: B. EXTRACTED INFO, C. SUMMARY, E. CONFIDENCE & IMAGE UNDERSTANDING */}
        <div className="lg:col-span-7 min-w-0 space-y-4">
          {/* E. OCR CONFIDENCE & UNCERTAINTY BANNER */}
          <div className="glass-panel rounded-3xl p-4 sm:p-5 space-y-3" data-testid="ocr-confidence-panel">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[var(--tx-text)] flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-[var(--tx-cta)]" />
                  <span>OCR Recognition &amp; Confidence</span>
                </h3>
                <p className="text-[11px] text-[var(--tx-muted)] mt-0.5">
                  {ocrResult?.characterCount ?? report?.ocr_findings?.character_count ?? resolvedFullText.length} characters •{' '}
                  {resolvedFullText.trim() ? resolvedFullText.trim().split(/\s+/).length : 0} words • Language:{' '}
                  <strong className="text-[var(--tx-text)]">
                    {ocrResult?.language || report?.ocr_findings?.language || 'eng'}
                  </strong>
                </p>
              </div>

              <div className="px-3 py-1.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-right">
                <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">
                  OCR Confidence
                </span>
                <span className="text-base font-extrabold text-[var(--tx-text)] font-mono">
                  {confidenceScore !== null ? `${confidenceScore.toFixed(1)}%` : 'N/A'}
                </span>
              </div>
            </div>

            {confidenceScore !== null && (
              <div className="w-full h-2 rounded-full bg-[var(--tx-bg)] border border-[var(--tx-border)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400 transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, confidenceScore))}%` }}
                />
              </div>
            )}

            {(resolvedSummary.isUncertain || ocrResult?.isHandwritingSuspected || failedPages.length > 0) && (
              <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-xs space-y-1">
                <div className="font-bold text-[var(--tx-text)] flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>Recognition Uncertainty Notice</span>
                </div>
                {resolvedSummary.uncertaintyNotes.map((note: string, idx: number) => (
                  <p key={idx} className="text-[11px] text-[var(--tx-text)] leading-relaxed">
                    {note}
                  </p>
                ))}
              </div>
            )}

            {lowTokens.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--tx-muted)] block">
                  Low-Confidence / Uncertain Tokens ({lowTokens.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {lowTokens.slice(0, 12).map((tok, i) => (
                    <span
                      key={`${tok.text}-${i}`}
                      className="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-400/35 text-[11px] font-mono text-[var(--tx-text)]"
                    >
                      {tok.text} <span className="opacity-70">({tok.confidence}%)</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* IMAGE CONTENT UNDERSTANDING (SEPARATE FROM OCR TEXT) */}
          {resolvedImageUnderstanding && (
            <div className="glass-panel rounded-3xl p-4 sm:p-5 space-y-2.5" data-testid="image-understanding-panel">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--tx-text)] flex items-center gap-2 min-w-0">
                  <ImageIcon className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
                  <span>Image Content Understanding</span>
                </h3>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] shrink-0 whitespace-nowrap">
                  {resolvedImageUnderstanding.visualType} ({Math.round(resolvedImageUnderstanding.confidence * 100)}%)
                </span>
              </div>
              <p className="text-xs text-[var(--tx-text)] leading-relaxed">
                {resolvedImageUnderstanding.description}
              </p>
              {resolvedImageUnderstanding.visualElements?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {resolvedImageUnderstanding.visualElements.map((el: string, idx: number) => (
                    <span
                      key={idx}
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-[var(--tx-bg)] border border-[var(--tx-border)] text-[var(--tx-muted)]"
                    >
                      {el}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* B. EXTRACTED INFORMATION CARDS */}
          <div className="glass-panel rounded-3xl p-4 sm:p-5 space-y-3" data-testid="extracted-fields-panel">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--tx-text)] flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
                <span>Extracted Information</span>
              </h3>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] shrink-0 whitespace-nowrap">
                {resolvedDocType}
              </span>
            </div>

            {resolvedFields.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {resolvedFields.map((field) => (
                  <div
                    key={field.key}
                    className="p-3 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-0.5 min-w-0"
                  >
                    <span className="text-[10px] uppercase font-bold tracking-wider text-[var(--tx-muted)] block">
                      {field.label}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-[var(--tx-text)] break-words block">
                      {field.value}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-xs text-[var(--tx-muted)]">
                No structured fields were reliably detected in the extracted text. Missing information is never invented.
              </div>
            )}
          </div>

          {/* C. DOCUMENT CONTENT SUMMARY */}
          <div className="glass-panel rounded-3xl p-4 sm:p-5 space-y-3" data-testid="document-summary-panel">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--tx-text)] flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
                <span>AI Document Summary</span>
              </h3>
              <span className="text-[10px] font-mono font-bold text-[var(--tx-muted)] shrink-0">
                Grounded in Extracted Text
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-2.5 text-xs">
              <div>
                <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">
                  Content Overview
                </span>
                <p className="text-[var(--tx-text)] mt-0.5 leading-relaxed">
                  {resolvedSummary.contentOverview}
                </p>
              </div>

              {resolvedSummary.importantInformation.length > 0 && (
                <div className="pt-2 border-t border-[var(--tx-border)]">
                  <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block mb-1">
                    Important Information Highlights
                  </span>
                  <ul className="space-y-1">
                    {resolvedSummary.importantInformation.map((item: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-1.5 text-[11px] text-[var(--tx-text)]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tx-cta)] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* INDEPENDENT DOCUMENT AUTHENTICITY ANALYSIS STAGE */}
          {report && (
            <div className="glass-navy rounded-3xl p-4 sm:p-5 space-y-4" data-testid="authenticity-analysis-panel">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-[var(--tx-text)] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
                    <span>Document Authenticity Analysis (Independent Stage)</span>
                  </h3>
                  <p className="text-[11px] text-[var(--tx-muted)] mt-0.5">
                    OCR only reads text and does not verify authenticity. Forensic checks evaluate structural and pixel integrity separately.
                  </p>
                </div>

                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] shrink-0 whitespace-nowrap">
                  {report.category}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="p-3 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                  <span className="text-[10px] text-[var(--tx-muted)] block">Authenticity Score</span>
                  <span className="text-base font-extrabold text-[var(--tx-text)] font-mono">
                    {report.authenticity_score}%
                  </span>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                  <span className="text-[10px] text-[var(--tx-muted)] block">Tamper Risk</span>
                  <span className="text-base font-extrabold text-[var(--tx-warning)] font-mono">
                    {report.tamper_risk_score}%
                  </span>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] col-span-2 sm:col-span-1">
                  <span className="text-[10px] text-[var(--tx-muted)] block">AI Synthetic Prob</span>
                  <span className="text-base font-extrabold text-[var(--tx-text)] font-mono">
                    {report.ai_generation_probability.toFixed(1)}%
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 border-b border-[var(--tx-border)] pb-2 overflow-x-auto">
                {[
                  { id: 'signals', label: 'Forensic Signals', icon: Layers },
                  { id: 'pdf', label: 'Structure & Metadata', icon: FileCode },
                  { id: 'findings', label: `Findings (${report.findings.length})`, icon: Sliders }
                ].map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveForensicTab(tab.id as any)}
                      className={`px-3 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        activeForensicTab === tab.id
                          ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                          : 'bg-[var(--tx-bg)] text-[var(--tx-text)] hover:bg-[var(--tx-highlight)]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {activeForensicTab === 'signals' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] min-w-0">
                    <span className="text-[10px] text-[var(--tx-muted)] block">ELA Max Divergence</span>
                    <strong className="font-mono text-sm">
                      {report.image_forensics?.ela_max_divergence?.toFixed(1) || '0.0'}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] min-w-0">
                    <span className="text-[10px] text-[var(--tx-muted)] block">Noise Variance Ratio</span>
                    <strong className="font-mono text-sm">
                      {report.image_forensics?.noise_inconsistency_ratio?.toFixed(2) || '1.00'}x
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] min-w-0">
                    <span className="text-[10px] text-[var(--tx-muted)] block">Copy-Move Cloning</span>
                    <strong className="text-sm">
                      {report.image_forensics?.copy_move_cloning_detected ? 'Detected' : 'None Detected'}
                    </strong>
                  </div>
                </div>
              )}

              {activeForensicTab === 'pdf' && (
                <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-xs space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-[11px] text-[var(--tx-muted)]">Document Format:</span>
                    <span className="font-mono font-bold truncate">{report.file_type}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[11px] text-[var(--tx-muted)]">Digital Signature:</span>
                    <span className="font-bold">
                      {report.structure_findings?.digital_signature_present ? 'Present' : 'Not Detected'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[11px] text-[var(--tx-muted)]">Incremental Updates:</span>
                    <span className="font-bold">
                      {report.structure_findings?.incremental_updates_detected ?? 0}
                    </span>
                  </div>
                </div>
              )}

              {activeForensicTab === 'findings' && (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {report.findings.map((f, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-xs"
                    >
                      <div className="font-bold flex items-center justify-between gap-2">
                        <span>{f.title}</span>
                        <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-[var(--tx-highlight)]">
                          {f.severity}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--tx-muted)] mt-0.5">{f.description}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-start gap-2 text-[11px] text-[var(--tx-muted)] pt-1">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--tx-cta)]" />
                <span>{report.limitations_disclaimer}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* BELOW: D. FULL OCR TEXT & EXPANDABLE PAGE-WISE SECTIONS */}
      <div className="glass-panel rounded-3xl p-4 sm:p-6 space-y-4" data-testid="full-ocr-text-panel">
        <button
          type="button"
          onClick={() => setIsFullTextExpanded((prev) => !prev)}
          className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[var(--tx-text)] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
              <span>Full Extracted OCR Text</span>
            </h3>
            <p className="text-[11px] text-[var(--tx-muted)] mt-0.5">
              Complete raw text extracted from the document in page order
            </p>
          </div>
          {isFullTextExpanded ? (
            <ChevronUp className="w-4 h-4 text-[var(--tx-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[var(--tx-muted)] shrink-0" />
          )}
        </button>

        {isFullTextExpanded && (
          <pre
            data-testid="full-ocr-text-content"
            className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-xs font-mono text-[var(--tx-text)] whitespace-pre-wrap break-words max-h-72 overflow-y-auto overflow-x-auto leading-relaxed"
          >
            {resolvedFullText.trim() || 'No readable text was detected in this document.'}
          </pre>
        )}

        {/* Page-wise Expandable Sections */}
        {resolvedPages.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-[var(--tx-border)]">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--tx-muted)]">
              Page-Wise Extraction Breakdown ({resolvedPages.length} {resolvedPages.length === 1 ? 'Page' : 'Pages'})
            </h4>

            <div className="space-y-2">
              {resolvedPages.map((pg) => {
                const isOpen = Boolean(expandedPages[pg.pageNumber]);
                return (
                  <div
                    key={pg.pageNumber}
                    className="rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => togglePageAccordion(pg.pageNumber)}
                      className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left text-xs cursor-pointer hover:bg-[var(--tx-highlight)] transition-colors"
                    >
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-bold text-[var(--tx-text)]">Page {pg.pageNumber}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
                          {pg.method === 'native_pdf_text'
                            ? 'Native PDF Text'
                            : pg.method === 'ocr'
                            ? 'OCR'
                            : 'Failed'}
                        </span>
                        <span className="text-[11px] text-[var(--tx-muted)] font-mono">
                          {pg.characterCount} chars
                          {pg.confidence !== null ? ` • ${pg.confidence.toFixed(1)}% conf` : ''}
                        </span>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-[var(--tx-muted)] shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[var(--tx-muted)] shrink-0" />
                      )}
                    </button>

                    {isOpen && (
                      <div className="px-4 pb-3 pt-1 border-t border-[var(--tx-border)]">
                        {pg.status === 'failed' ? (
                          <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-500 dark:text-rose-300">
                            Page {pg.pageNumber} OCR failed: {pg.error || 'Unknown page processing error.'}
                          </div>
                        ) : (
                          <pre className="text-xs font-mono text-[var(--tx-text)] whitespace-pre-wrap break-words max-h-48 overflow-y-auto overflow-x-auto leading-relaxed">
                            {pg.text.trim() || `No readable text detected on Page ${pg.pageNumber}.`}
                          </pre>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
