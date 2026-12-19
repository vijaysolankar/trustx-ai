import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Upload,
  FileText,
  RefreshCw,
  Cpu,
  ChevronRight,
  Languages,
  AlertTriangle,
  Trash2,
  ShieldCheck,
  WifiOff
} from 'lucide-react';
import { analyzeDocumentFile, deleteDocumentReport, fetchDocuments, getHistoryCacheScopeUid } from '../../api';
import { readHistorySnapshot } from '../../utils/historyCache';
import { ErrorState } from '../ui/primitives';
import {
  getActiveUid,
  setProcessingStatusInRtdb,
  subscribeToRtdbAnalysisHistory,
  subscribeToUserDocuments
} from '../../firebase';
import {
  DocumentAnalysisReport,
  DocumentUnderstandingResult,
  OcrExtractionResult
} from '../../types';
import {
  OcrProgressUpdate,
  runDocumentOcrPipeline,
  SupportedOcrLanguage,
  validateDocumentFile
} from '../../utils/ocrEngine';
import { OcrResultsWorkspace } from './OcrResultsWorkspace';

interface DocumentAnalysisViewProps {
  onNotify?: (type: 'success' | 'error' | 'warning' | 'info', title: string, message: string) => void;
}

const OCR_LANGUAGE_OPTIONS: Array<{ value: SupportedOcrLanguage; label: string }> = [
  { value: 'eng', label: 'English (eng)' },
  { value: 'hin', label: 'Hindi (hin)' },
  { value: 'mar', label: 'Marathi (mar)' },
  { value: 'eng+hin', label: 'English + Hindi' },
  { value: 'eng+mar', label: 'English + Marathi' },
  { value: 'eng+hin+mar', label: 'English + Hindi + Marathi' }
];

export const DocumentAnalysisView: React.FC<DocumentAnalysisViewProps> = ({ onNotify }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [ocrLanguage, setOcrLanguage] = useState<SupportedOcrLanguage>('eng');
  const [progress, setProgress] = useState<OcrProgressUpdate | null>(null);
  const [pipelineError, setPipelineError] = useState<string | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [ocrResult, setOcrResult] = useState<OcrExtractionResult | null>(null);
  const [understanding, setUnderstanding] = useState<DocumentUnderstandingResult | null>(null);
  const [currentReport, setCurrentReport] = useState<DocumentAnalysisReport | null>(null);
  const [recentReports, setRecentReports] = useState<DocumentAnalysisReport[]>([]);
  const [historyLoading, setHistoryLoading] = useState<boolean>(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyFromCache, setHistoryFromCache] = useState<boolean>(false);
  const [historyCachedAt, setHistoryCachedAt] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadRecentDocuments();
    const uid = getActiveUid();
    if (!uid) return;
    const mergeDocs = (incoming: DocumentAnalysisReport[]) => {
      if (incoming.length === 0) return;
      setRecentReports((prev) => {
        const byId = new Map<string, DocumentAnalysisReport>();
        for (const r of prev) byId.set(r.document_id, r);
        for (const r of incoming) {
          if (r.document_id) byId.set(r.document_id, r);
        }
        return Array.from(byId.values())
          .sort((a, b) => String(b.analyzed_at || '').localeCompare(String(a.analyzed_at || '')))
          .slice(0, 10);
      });
    };
    const unsubscribeFs = subscribeToUserDocuments(uid, (liveDocs) => {
      mergeDocs(liveDocs as DocumentAnalysisReport[]);
    });
    const unsubscribeRtdb = subscribeToRtdbAnalysisHistory(uid, (rtdbItems) => {
      const mapped: DocumentAnalysisReport[] = rtdbItems
        .filter((item) => item.document_id || item.media_type === 'document' || item.media_type === 'image')
        .map((item) => ({
          document_id: String(item.document_id || item.report_id || item.analysis_id),
          dt_id: String(item.dt_id || ''),
          case_id: String(item.case_id || item.report_id || ''),
          filename: String(item.filename || 'document'),
          file_type: String(item.file_format || 'application/pdf'),
          file_size_bytes: Number(item.file_size_bytes || 0),
          category: (item.primary_category || 'Needs Human Review') as any,
          authenticity_score: Number(item.trust_score ?? 0),
          tamper_risk_score: Number(item.tamper_risk_score ?? 0),
          ai_generation_probability: Number(item.ai_generation_probability ?? 0),
          is_ai_generated_suspect: Boolean(item.is_ai_generated_suspect),
          is_tampered_suspect: Boolean(item.is_tampered_suspect),
          structure_findings: item.structure_findings || {},
          image_forensics: item.image_forensics || {},
          ocr_findings: item.ocr_result
            ? {
                text: item.extracted_text || item.ocr_result.extracted_text || '',
                character_count: item.ocr_result.character_count || 0,
                confidence_score: item.ocr_result.confidence_score ?? null,
                language: item.ocr_result.language || 'eng',
                detected_fields: item.ocr_result.detected_fields || {},
                document_summary: item.document_summary || item.ocr_result.document_summary || '',
                ocr_available: Boolean(item.ocr_result.ocr_available),
                ocr_status: item.ocr_result.ocr_available ? 'AVAILABLE' : 'UNAVAILABLE'
              }
            : { text: item.extracted_text || '', ocr_available: Boolean(item.extracted_text) },
          document_understanding: item.document_understanding || null,
          source_verification: item.source_verification || {},
          findings: Array.isArray(item.summary_findings)
            ? item.summary_findings.map((s: any) =>
                typeof s === 'string' ? { title: s, severity: 'info', description: s } : s
              )
            : [],
          recommended_action: String(item.defensible_status || 'Review in Workspace'),
          limitations_disclaimer: 'Synced from Firebase Realtime Database history.',
          model_version: 'rtdb-sync',
          analyzed_at: String(item.created_at || new Date().toISOString())
        }));
      mergeDocs(mapped);
    });
    return () => {
      unsubscribeFs();
      unsubscribeRtdb();
    };
  }, []);

  const loadRecentDocuments = async () => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const docs = await fetchDocuments(10);
      setRecentReports(docs);
      setHistoryFromCache(false);
      setHistoryCachedAt(null);
    } catch (err: any) {
      const msg = err?.message || 'Could not load recent document history.';
      setHistoryError(msg);
      const snap = await readHistorySnapshot<DocumentAnalysisReport>(getHistoryCacheScopeUid(), 'documents');
      if (snap && snap.items.length > 0) {
        setRecentReports(snap.items.slice(0, 10));
        setHistoryFromCache(true);
        setHistoryCachedAt(snap.cachedAt);
      } else {
        setHistoryFromCache(false);
      }
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelected(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelected = async (file: File) => {
    setPipelineError(null);
    const validation = await validateDocumentFile(file);
    if (!validation.valid) {
      const msg = validation.error || 'Please upload a valid JPG, JPEG, PNG, WEBP, or PDF file.';
      setPipelineError(msg);
      if (onNotify) {
        onNotify('error', 'Invalid Document', msg);
      }
      return;
    }

    setSelectedFile(file);
    await startFullDocumentPipeline(file, ocrLanguage);
  };

  const startFullDocumentPipeline = async (file: File, lang: SupportedOcrLanguage) => {
    if (isAnalyzing) return;
    const activeUid = getActiveUid();
    const jobKey = `doc_${Date.now()}`;
    setIsAnalyzing(true);
    setPipelineError(null);
    setProgress({
      stage: 'validating',
      percent: 4,
      message: `Starting automatic OCR & understanding for ${file.name}...`
    });
    if (activeUid) {
      setProcessingStatusInRtdb(activeUid, jobKey, {
        status: 'PROCESSING',
        stage: 'validating',
        progress_percent: 4,
        filename: file.name,
        updatedAt: new Date().toISOString()
      }).catch((err) => console.warn('[RTDB] Progress init warning:', err));
    }

    let extractedOcr: OcrExtractionResult | null = null;
    let extractedUnderstanding: DocumentUnderstandingResult | null = null;

    try {
      // Stage 1-4: Real Browser OCR / PDF.js Extraction + AI Document Understanding
      const ocrBundle = await runDocumentOcrPipeline(file, {
        language: lang,
        onProgress: (upd) => {
          setProgress(upd);
          if (activeUid && (upd.percent === 100 || upd.percent % 25 === 0 || upd.stage === 'understanding')) {
            setProcessingStatusInRtdb(activeUid, jobKey, {
              status: upd.percent === 100 ? 'COMPLETED' : 'PROCESSING',
              stage: upd.stage,
              progress_percent: upd.percent,
              filename: file.name,
              updatedAt: new Date().toISOString()
            }).catch((err) => console.warn('[RTDB] Progress update warning:', err));
          }
        }
      });
      extractedOcr = ocrBundle.ocrResult;
      extractedUnderstanding = ocrBundle.understanding;
      setOcrResult(extractedOcr);
      setUnderstanding(extractedUnderstanding);
    } catch (ocrErr: any) {
      const msg = ocrErr?.message || 'OCR text extraction failed.';
      setPipelineError(msg);
      if (onNotify) {
        onNotify('error', 'OCR Extraction Failed', msg);
      }
      setIsAnalyzing(false);
      setProgress(null);
      return;
    }

    // Stage 5: Independent Document Authenticity Analysis
    try {
      setProgress({
        stage: 'understanding',
        percent: 95,
        message: 'Running independent document authenticity & ELA forensic checks...'
      });
      const report = await analyzeDocumentFile(file, {
        ocrLang: lang,
        clientOcr: extractedOcr,
        understanding: extractedUnderstanding,
        previewBase64: extractedOcr.previewUrls?.[0]
      });
      setCurrentReport(report);
      setRecentReports((prev) => [report, ...prev.filter((r) => r.document_id !== report.document_id)]);
      if (onNotify) {
        onNotify(
          'success',
          'OCR & Document Analysis Complete',
          `Extracted ${extractedOcr.characterCount} chars (${extractedUnderstanding.documentType}). Authenticity: ${report.category}.`
        );
      }
    } catch (err: any) {
      const msg = err?.message || 'Authenticity engine encountered an error, but OCR results remain available.';
      setPipelineError(msg);
      if (onNotify) {
        onNotify('warning', 'Forensic Warning', msg);
      }
    } finally {
      setIsAnalyzing(false);
      setProgress(null);
    }
  };

  const handleRetryOcr = async () => {
    if (!selectedFile) return;
    await startFullDocumentPipeline(selectedFile, ocrLanguage);
  };

  const handleUploadAnother = () => {
    setSelectedFile(null);
    setOcrResult(null);
    setUnderstanding(null);
    setCurrentReport(null);
    setPipelineError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    try {
      await deleteDocumentReport(docId);
      setRecentReports((prev) => prev.filter((r) => r.document_id !== docId));
      if (currentReport?.document_id === docId) {
        setCurrentReport(null);
        setOcrResult(null);
        setUnderstanding(null);
        setSelectedFile(null);
      }
      if (onNotify) {
        onNotify('success', 'Document Deleted', 'Document record and temporary upload were removed.');
      }
    } catch (err: any) {
      if (onNotify) {
        onNotify('error', 'Delete Failed', err?.message || 'Could not delete document record.');
      }
    }
  };

  const handleSelectArchivedReport = (item: DocumentAnalysisReport) => {
    setSelectedFile(null);
    setOcrResult(null);
    setUnderstanding(null);
    setPipelineError(null);
    setCurrentReport(item);
  };

  const hasResults = Boolean(ocrResult || currentReport);

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 rounded-xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-[var(--tx-border)] shrink-0">
            <Cpu className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--tx-text)] tracking-tight">
              AI Document OCR, Understanding &amp; Forensics
            </h1>
            <p className="text-xs sm:text-sm text-[var(--tx-muted)]">
              Automatic text extraction (JPG, PNG, WEBP, digital &amp; scanned PDFs), structured field understanding, summary, and independent authenticity checks.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl glass-panel text-xs">
            <Languages className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
            <label htmlFor="ocr-language-select" className="sr-only">
              OCR Language
            </label>
            <select
              id="ocr-language-select"
              data-testid="ocr-language-select"
              value={ocrLanguage}
              onChange={(e) => setOcrLanguage(e.target.value as SupportedOcrLanguage)}
              className="bg-transparent text-xs font-bold text-[var(--tx-text)] focus:outline-none cursor-pointer"
            >
              {OCR_LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={loadRecentDocuments}
            className="px-3.5 py-1.5 rounded-xl glass-card-interactive text-xs font-bold text-[var(--tx-text)] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reload History</span>
          </button>
        </div>
      </div>

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleFileDrop}
        onClick={() => fileInputRef.current?.click()}
        data-testid="document-upload-dropzone"
        className={`relative border-2 border-dashed rounded-3xl p-6 sm:p-8 text-center cursor-pointer transition-all duration-300 glass-panel ${
          isDragging
            ? 'border-[var(--tx-cta)] bg-[var(--tx-highlight)] scale-[1.01]'
            : 'border-[var(--tx-border-strong)] hover:border-[var(--tx-cta)]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp,application/pdf"
          data-testid="document-file-input"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              handleFileSelected(e.target.files[0]);
            }
          }}
        />

        <div className="flex flex-col items-center justify-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-[var(--tx-border)] flex items-center justify-center shadow-lg">
            {isAnalyzing ? (
              <RefreshCw className="w-7 h-7 animate-spin" />
            ) : (
              <Upload className="w-7 h-7" />
            )}
          </div>
          <div className="min-w-0 max-w-full">
            <p className="text-sm sm:text-base font-bold text-[var(--tx-text)] break-words">
              {isAnalyzing
                ? progress?.message || 'Processing Document OCR & Understanding...'
                : 'Drop Document or Image Here for Automatic OCR & Analysis'}
            </p>
            <p className="text-xs text-[var(--tx-muted)] mt-1">
              Supports JPG, JPEG, PNG, WEBP, Digital &amp; Scanned Multi-Page PDFs, ID Cards, Certificates, Invoices, and Document Photos (up to 25MB).
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-[11px] text-[var(--tx-text)] font-bold">
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--tx-bg)] border border-[var(--tx-border)]">
              Auto OCR (Eng / Hin / Mar)
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--tx-bg)] border border-[var(--tx-border)]">
              PDF.js Multi-Page
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--tx-bg)] border border-[var(--tx-border)]">
              AI Field &amp; Summary
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--tx-bg)] border border-[var(--tx-border)] flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-[var(--tx-cta)]" />
              Separate Authenticity Forensics
            </span>
          </div>
        </div>
      </div>

      {/* Live Progress Bar */}
      {isAnalyzing && progress && (
        <div
          className="glass-panel rounded-2xl p-4 space-y-2"
          role="status"
          data-testid="ocr-progress-banner"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--tx-text)]">
            <span className="min-w-0 flex-1 truncate">{progress.message}</span>
            <span className="font-mono shrink-0">{progress.percent}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-[var(--tx-bg)] border border-[var(--tx-border)] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-400 transition-all duration-300"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>
      )}

      {/* Error & Retry Banner */}
      {pipelineError && (
        <div
          role="alert"
          data-testid="ocr-error-banner"
          className="glass-panel rounded-2xl p-4 border-rose-400/50 bg-rose-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-start gap-2.5 text-[var(--tx-text)] min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1 break-words">
              <span className="font-bold block">Document Processing Notice</span>
              <span className="text-[var(--tx-muted)]">{pipelineError}</span>
            </div>
          </div>
          {selectedFile && (
            <button
              type="button"
              onClick={handleRetryOcr}
              className="px-3.5 py-1.5 rounded-xl tx-btn-primary text-xs font-bold flex items-center gap-1.5 shrink-0 self-end sm:self-center cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry OCR</span>
            </button>
          )}
        </div>
      )}

      {/* OCR, Understanding & Forensics Results Workspace */}
      {hasResults && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <OcrResultsWorkspace
            report={currentReport}
            ocrResult={ocrResult}
            understanding={understanding}
            originalFile={selectedFile}
            isProcessingOcr={isAnalyzing}
            onRetryOcr={handleRetryOcr}
            onUploadAnother={handleUploadAnother}
            onDeleteDocument={handleDeleteDocument}
            onNotify={onNotify}
          />
        </motion.div>
      )}

      {/* History Error / Offline Read-Only Cache Banner */}
      {historyError && recentReports.length === 0 && !historyLoading && (
        <div data-testid="document-history-error">
          <ErrorState
            title="Could not load document history"
            message={historyError}
            onRetry={loadRecentDocuments}
            retryLabel="Retry"
          />
        </div>
      )}

      {historyError && historyFromCache && (
        <div
          role="status"
          data-testid="document-history-offline-banner"
          className="glass-panel rounded-2xl p-3.5 border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div className="flex items-center gap-2 min-w-0">
            <WifiOff className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="font-semibold text-[var(--tx-text)]">
              Offline copy (may be outdated){historyCachedAt ? ` • Last synced ${new Date(historyCachedAt).toLocaleString()}` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={loadRecentDocuments}
            className="px-3 py-1 rounded-lg tx-btn-primary text-xs font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Recent Processed Documents Archive */}
      {recentReports.length > 0 && (
        <div className="glass-panel rounded-3xl p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--tx-muted)]">
            Recent Document OCR &amp; Forensic Archive ({recentReports.length})
          </h3>
          <div className="divide-y divide-[var(--tx-border)]">
            {recentReports.map((item) => (
              <div
                key={item.document_id}
                onClick={() => handleSelectArchivedReport(item)}
                className={`py-3 px-2.5 flex items-center justify-between gap-2 cursor-pointer rounded-xl hover:bg-[var(--tx-highlight)] transition-colors ${
                  currentReport?.document_id === item.document_id ? 'bg-[var(--tx-highlight)]' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[var(--tx-bg)] border border-[var(--tx-border)] flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4 text-[var(--tx-cta)]" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-[var(--tx-text)] block truncate">
                      {item.filename}
                    </span>
                    <span className="text-[10px] text-[var(--tx-muted)] font-mono block truncate">
                      {item.document_id} • Authenticity: {item.authenticity_score}% •{' '}
                      {item.ocr_findings?.character_count ?? item.ocr_findings?.text?.length ?? 0} OCR chars
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-semibold text-[var(--tx-muted)] hidden sm:inline">
                    {item.category}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteDocument(item.document_id);
                    }}
                    aria-label={`Delete ${item.filename}`}
                    className="p-1.5 rounded-lg hover:bg-rose-500/20 text-[var(--tx-muted)] hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <ChevronRight className="w-4 h-4 text-[var(--tx-muted)]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
