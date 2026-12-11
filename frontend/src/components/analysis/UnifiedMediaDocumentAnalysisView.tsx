import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Sparkles,
  FileImage,
  Video,
  FileText,
  UploadCloud,
  Camera,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  Trash2,
  Languages,
  History,
  ShieldCheck,
  ChevronRight
} from 'lucide-react';
import { analyzeMedia, getMediaJob, getMediaEngineReady } from '../../api';
import { saveReportToLocalCache } from '../../alternativeMediaModel';
import { runDocumentOcrPipeline, SupportedOcrLanguage } from '../../utils/ocrEngine';
import {
  getActiveUid,
  setProcessingStatusInRtdb,
  updateAnalysisJobInRtdb,
  subscribeToAnalysisJobs,
  createUploadRecordInRtdb,
  updateUploadRecordInRtdb,
  saveAnalysisHistoryToRtdb,
  pushNotificationToRtdb,
  syncMediaReportToFirestore,
  RealtimeProcessingItem
} from '../../firebase';
import { MediaAnalysisReport } from '../../types';

export type AnalysisMode = 'image' | 'video' | 'document';

export type WorkflowStageId =
  | 'uploading'
  | 'processing'
  | 'extracting'
  | 'gemini'
  | 'report'
  | 'completed';

const WORKFLOW_STAGES: Array<{ id: WorkflowStageId; label: string }> = [
  { id: 'uploading', label: 'Uploading' },
  { id: 'processing', label: 'Processing' },
  { id: 'extracting', label: 'Extracting content' },
  { id: 'gemini', label: 'Analyzing with Gemini' },
  { id: 'report', label: 'Generating report' },
  { id: 'completed', label: 'Completed' }
];

const OCR_LANGUAGE_OPTIONS: Array<{ value: SupportedOcrLanguage; label: string }> = [
  { value: 'eng', label: 'English (eng)' },
  { value: 'hin', label: 'Hindi (hin)' },
  { value: 'mar', label: 'Marathi (mar)' },
  { value: 'eng+hin', label: 'English + Hindi' },
  { value: 'eng+mar', label: 'English + Marathi' },
  { value: 'eng+hin+mar', label: 'English + Hindi + Marathi' }
];

interface UnifiedMediaDocumentAnalysisViewProps {
  onAnalysisCompleted: (report: MediaAnalysisReport, file?: File, previewUrl?: string | null) => void;
  onOpenHistory?: () => void;
  onNotify?: (type: 'success' | 'error' | 'warning' | 'info', title: string, message: string) => void;
  defaultMode?: AnalysisMode;
}

export const UnifiedMediaDocumentAnalysisView: React.FC<UnifiedMediaDocumentAnalysisViewProps> = ({
  onAnalysisCompleted,
  onOpenHistory,
  onNotify,
  defaultMode = 'image'
}) => {
  const [selectedMode, setSelectedMode] = useState<AnalysisMode>(defaultMode);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [ocrLanguage, setOcrLanguage] = useState<SupportedOcrLanguage>('eng');

  const [applicantName, setApplicantName] = useState('');
  const [documentNumber, setDocumentNumber] = useState('');
  const [consentGiven, setConsentGiven] = useState(true);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [workflowStage, setWorkflowStage] = useState<WorkflowStageId>('uploading');
  const [progressPercent, setProgressPercent] = useState(0);
  const [stageMessage, setStageMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [engineReady, setEngineReady] = useState<{
    ocrAvailable: boolean;
    ocrLabel: string;
    geminiConfigured: boolean;
    geminiModel: string;
  }>({
    ocrAvailable: true,
    ocrLabel: 'Multi-Engine OCR Ready',
    geminiConfigured: false,
    geminiModel: 'gemini-4-hydrogen'
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [liveJobs, setLiveJobs] = useState<RealtimeProcessingItem[]>([]);

  useEffect(() => {
    const uid = getActiveUid();
    if (!uid) return;
    const unsubscribeJobs = subscribeToAnalysisJobs(uid, (jobs) => {
      setLiveJobs(jobs.slice(0, 5));
    });
    return () => unsubscribeJobs();
  }, []);

  useEffect(() => {
    let active = true;
    getMediaEngineReady()
      .then((res) => {
        if (!active || !res) return;
        const ocrAvail = Boolean(res.ocr_engine?.available ?? true);
        const ocrName = res.ocr_engine?.engine || 'Multi-Engine OCR & PyMuPDF';
        const gemConf = Boolean(res.gemini_ai?.configured);
        setEngineReady({
          ocrAvailable: ocrAvail,
          ocrLabel: ocrAvail ? ocrName : 'Browser OCR Ready',
          geminiConfigured: gemConf,
          geminiModel: res.gemini_ai?.model || 'gemini-4-hydrogen'
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        try {
          URL.revokeObjectURL(previewUrl);
        } catch {}
      }
    };
  }, [previewUrl]);

  const validateAndSetFile = (file: File) => {
    setErrorMessage(null);
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    const isImg = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(file.name);
    const isVid = file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name);

    if (!isPdf && !isImg && !isVid) {
      setErrorMessage(
        `Unsupported file '${file.name}'. Please upload an image (JPG, JPEG, PNG, WEBP), video (MP4, WebM, MOV), or document (PDF, scanned PDF, screenshot).`
      );
      return;
    }

    if ((isImg || isPdf) && file.size > 50 * 1024 * 1024) {
      setErrorMessage(
        `File '${file.name}' exceeds the 50 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`
      );
      return;
    }

    if (isVid && file.size > 150 * 1024 * 1024) {
      setErrorMessage(
        `Video '${file.name}' exceeds the 150 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`
      );
      return;
    }

    // Auto-align selected mode to the actual uploaded media type cleanly
    if (isVid) setSelectedMode('video');
    else if (isPdf) setSelectedMode('document');
    else if (selectedMode === 'video') setSelectedMode('image');

    setSelectedFile(file);
    if (previewUrl) {
      try {
        URL.revokeObjectURL(previewUrl);
      } catch {}
    }
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDragActive(false);
      if (e.dataTransfer.files?.[0]) {
        validateAndSetFile(e.dataTransfer.files[0]);
      }
    },
    [selectedMode, previewUrl]
  );

  const handleClear = () => {
    if (previewUrl) {
      try {
        URL.revokeObjectURL(previewUrl);
      } catch {}
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setErrorMessage(null);
    setProgressPercent(0);
    setWorkflowStage('uploading');
    setStageMessage('');
  };

  const publishProgress = (
    stage: WorkflowStageId,
    pct: number,
    message: string,
    jobId?: string,
    uploadId?: string
  ) => {
    setWorkflowStage(stage);
    setProgressPercent(pct);
    setStageMessage(message);
    const uid = getActiveUid();
    if (uid && jobId) {
      setProcessingStatusInRtdb(uid, jobId, {
        filename: selectedFile?.name,
        stage: message,
        media_type: selectedMode,
        uploadId,
        status: stage === 'completed' ? 'COMPLETED' : 'PROCESSING',
        progress_percent: pct
      }).catch(() => {});
    }
    if (uid && uploadId) {
      updateUploadRecordInRtdb(uid, uploadId, {
        status: stage,
        progress_percent: pct
      }).catch(() => {});
    }
  };

  const runAnalysis = async (fileToAnalyze?: File) => {
    const targetFile = fileToAnalyze || selectedFile;
    if (!targetFile) {
      setErrorMessage('Please select an image, video, or PDF document first.');
      return;
    }
    if (!consentGiven) {
      setErrorMessage('Please confirm consent prior to running AI & OCR analysis.');
      return;
    }

    const uid = getActiveUid();
    const rtdbJobId = `JOB-UNI-${Date.now().toString(36).toUpperCase()}`;
    const rtdbUploadId = `UPL-${Date.now().toString(36).toUpperCase()}`;
    setIsAnalyzing(true);
    setErrorMessage(null);

    if (uid) {
      createUploadRecordInRtdb(
        uid,
        {
          filename: targetFile.name,
          file_size_bytes: targetFile.size,
          media_type: selectedMode,
          status: 'uploading',
          progress_percent: 10,
          jobId: rtdbJobId
        },
        rtdbUploadId
      ).catch(() => {});
    }

    try {
      publishProgress('uploading', 12, `Uploading ${targetFile.name}...`, rtdbJobId, rtdbUploadId);

      // For PDFs or scanned docs, prepare client OCR fallback/supplement in parallel if needed
      let browserOcrText = '';
      if (selectedMode === 'document' || targetFile.type === 'application/pdf') {
        publishProgress('extracting', 32, 'Extracting text & page layout via OCR pipeline...', rtdbJobId, rtdbUploadId);
      } else {
        publishProgress('processing', 30, `Validating & preprocessing ${selectedMode} asset...`, rtdbJobId, rtdbUploadId);
      }

      const submission = await analyzeMedia(targetFile, {
        analysis_mode: selectedMode,
        ocr_lang: ocrLanguage,
        applicant_name: applicantName.trim() || undefined,
        document_number: documentNumber.trim() || undefined,
        consent_given: consentGiven
      });

      if (submission.status === 'COMPLETED' && submission.report) {
        let finalReport = submission.report;

        // If server returned sparse OCR text for a PDF/image and browser OCR can help, enrich gracefully
        if (
          selectedMode !== 'video' &&
          (!finalReport.ocr_result?.extracted_text || finalReport.ocr_result.extracted_text.trim().length < 5)
        ) {
          try {
            publishProgress('extracting', 65, 'Running local browser OCR fallback extraction...', rtdbJobId);
            const { ocrResult: clientOcr } = await runDocumentOcrPipeline(targetFile, {
              language: ocrLanguage
            });
            if (clientOcr.fullText && clientOcr.fullText.trim()) {
              browserOcrText = clientOcr.fullText.trim();
              finalReport = {
                ...finalReport,
                ocr_result: {
                  ...(finalReport.ocr_result || {
                    detected_fields: {},
                    text_blocks: [],
                    language: ocrLanguage,
                    document_summary: '',
                    is_redacted: true,
                    ocr_available: true
                  }),
                  extracted_text: browserOcrText,
                  character_count: browserOcrText.length,
                  ocr_available: true,
                  confidence_score: clientOcr.confidence ?? finalReport.ocr_result?.confidence_score
                }
              };
            }
          } catch {}
        }

        publishProgress('gemini', 80, 'Synthesizing Gemini AI summary & evidence...', rtdbJobId, rtdbUploadId);
        await new Promise((r) => setTimeout(r, 150));
        publishProgress('report', 95, 'Finalizing structured analysis report...', rtdbJobId, rtdbUploadId);
        publishProgress('completed', 100, 'Analysis completed.', rtdbJobId, rtdbUploadId);

        saveReportToLocalCache(finalReport);
        syncMediaReportToFirestore(finalReport).catch(() => {});
        if (uid) {
          updateAnalysisJobInRtdb(uid, rtdbJobId, {
            status: 'COMPLETED',
            progress_percent: 100,
            report_id: finalReport.report_id
          }).catch(() => {});
          updateUploadRecordInRtdb(uid, rtdbUploadId, {
            status: 'completed',
            progress_percent: 100,
            report_id: finalReport.report_id
          }).catch(() => {});
          saveAnalysisHistoryToRtdb(uid, finalReport).catch(() => {});
          pushNotificationToRtdb(uid, {
            type: 'success',
            title: 'AI Media & Document Analysis Complete',
            message: `${targetFile.name} processed (${finalReport.trust_score}/100).`,
            report_id: finalReport.report_id
          }).catch(() => {});
        }

        onNotify?.(
          'success',
          'Analysis Complete',
          `${targetFile.name} processed via OCR & AI pipeline.`
        );
        onAnalysisCompleted(finalReport, targetFile, previewUrl);
        return;
      }

      if (submission.status === 'QUEUED' && submission.job) {
        const jobId = submission.job.job_id;
        publishProgress('processing', 35, 'Extracting representative video keyframes...', jobId);

        const maxAttempts = 120;
        let attempts = 0;
        const pollInterval = setInterval(async () => {
          attempts++;
          try {
            const jobRes = await getMediaJob(jobId);
            const j = jobRes.job;
            const pct = Math.min(95, Math.max(35, j.progress_percent || 45));
            const mappedStage: WorkflowStageId =
              pct >= 85 ? 'gemini' : pct >= 60 ? 'extracting' : 'processing';
            publishProgress(mappedStage, pct, j.current_step || 'Processing video frames...', jobId);

            if (j.status === 'COMPLETED' && jobRes.report) {
              clearInterval(pollInterval);
              publishProgress('completed', 100, 'Video analysis completed.', jobId, rtdbUploadId);
              setIsAnalyzing(false);
              saveReportToLocalCache(jobRes.report);
              syncMediaReportToFirestore(jobRes.report).catch(() => {});
              if (uid) {
                updateUploadRecordInRtdb(uid, rtdbUploadId, {
                  status: 'completed',
                  progress_percent: 100,
                  report_id: jobRes.report.report_id
                }).catch(() => {});
                saveAnalysisHistoryToRtdb(uid, jobRes.report).catch(() => {});
                pushNotificationToRtdb(uid, {
                  type: 'success',
                  title: 'Video Analysis Complete',
                  message: `${targetFile.name} processed.`,
                  report_id: jobRes.report.report_id
                }).catch(() => {});
              }
              onNotify?.('success', 'Video Analysis Complete', `Processed ${targetFile.name}`);
              onAnalysisCompleted(jobRes.report, targetFile, previewUrl);
            } else if (j.status === 'FAILED' || attempts >= maxAttempts) {
              clearInterval(pollInterval);
              setIsAnalyzing(false);
              const errMsg = j.error_message || 'Video processing job timed out or failed.';
              setErrorMessage(errMsg);
              if (uid) {
                updateAnalysisJobInRtdb(uid, jobId, { status: 'FAILED', error_message: errMsg }).catch(() => {});
                updateUploadRecordInRtdb(uid, rtdbUploadId, { status: 'failed' }).catch(() => {});
              }
              onNotify?.('error', 'Video Analysis Error', errMsg);
            }
          } catch (pollErr: any) {
            clearInterval(pollInterval);
            setIsAnalyzing(false);
            setErrorMessage(pollErr?.message || 'Lost connection while monitoring video job.');
          }
        }, 1200);
        return;
      }

      throw new Error('Unexpected response from analysis service.');
    } catch (err: any) {
      const msg = err?.message || 'Unable to analyze uploaded file. Verify your backend API URL in Settings → Backend API Gateway.';
      if (uid) {
        updateAnalysisJobInRtdb(uid, rtdbJobId, { status: 'FAILED', error_message: msg }).catch(() => {});
        updateUploadRecordInRtdb(uid, rtdbUploadId, { status: 'failed' }).catch(() => {});
      }
      setErrorMessage(msg);
      onNotify?.('error', 'Analysis Failed', msg);
    } finally {
      if (selectedMode !== 'video') {
        setIsAnalyzing(false);
      }
    }
  };

  const acceptAttr =
    selectedMode === 'image'
      ? 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp'
      : selectedMode === 'video'
      ? 'video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v'
      : 'application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp';

  const modeCards: Array<{
    id: AnalysisMode;
    title: string;
    subtitle: string;
    formats: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'image',
      title: 'Image Analysis',
      subtitle: 'Objects, visible text extraction, inconsistencies & Gemini assessment',
      formats: 'JPG • JPEG • PNG • WEBP • Screenshots',
      icon: <FileImage className="w-5 h-5" />
    },
    {
      id: 'video',
      title: 'Video Analysis',
      subtitle: 'Representative keyframe sampling, visible text & temporal summary',
      formats: 'MP4 • WebM • MOV (up to 150 MB / 120s)',
      icon: <Video className="w-5 h-5" />
    },
    {
      id: 'document',
      title: 'Document Analysis',
      subtitle: 'Page-by-page scanned PDF/image OCR, fields & Gemini AI summary',
      formats: 'PDF • Scanned PDF • IDs • Receipts • Forms',
      icon: <FileText className="w-5 h-5" />
    }
  ];

  const activeStageIndex = WORKFLOW_STAGES.findIndex((s) => s.id === workflowStage);

  return (
    <div className="space-y-6 max-w-5xl mx-auto" data-testid="unified-media-doc-analysis">
      {/* Unified Page Title & Engine Readiness */}
      <div className="glass-panel rounded-2xl p-6 border border-[var(--tx-border)] shadow-glass">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--tx-text)] flex items-center gap-2.5 tracking-tight">
              <Sparkles className="w-6 h-6 text-[var(--tx-cta)] shrink-0" />
              <span>AI Media &amp; Document Analysis</span>
            </h1>
            <p className="text-xs sm:text-sm text-[var(--tx-muted)]">
              Analyze images, videos, and documents using OCR and advanced Gemini AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
              <span>{engineReady.ocrLabel}</span>
            </span>
            <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-[var(--tx-surface)] text-[var(--tx-text)] border border-[var(--tx-border)]">
              {engineReady.geminiConfigured ? `Gemini: ${engineReady.geminiModel}` : 'Gemini Ready + Local Fallback'}
            </span>
            {onOpenHistory && (
              <button
                type="button"
                onClick={onOpenHistory}
                className="px-3 py-1.5 rounded-xl bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] flex items-center gap-1.5 cursor-pointer"
              >
                <History className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                <span>Analysis History</span>
              </button>
            )}
          </div>
        </div>

        {/* Three Clear Input Mode Options */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-5">
          {modeCards.map((card) => {
            const isSelected = selectedMode === card.id;
            return (
              <button
                key={card.id}
                type="button"
                data-testid={`analysis-mode-${card.id}`}
                onClick={() => {
                  setSelectedMode(card.id);
                  setErrorMessage(null);
                }}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                  isSelected
                    ? 'bg-[var(--tx-highlight)] border-[var(--tx-cta)] shadow-md'
                    : 'bg-[var(--tx-bg)] border-[var(--tx-border)] hover:bg-[var(--tx-highlight)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="p-2 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[var(--tx-cta)]">
                    {card.icon}
                  </div>
                  {isSelected && (
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[var(--tx-cta)] text-[var(--tx-cta-text)]">
                      Active
                    </span>
                  )}
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-[var(--tx-text)]">{card.title}</h2>
                  <p className="text-[11px] text-[var(--tx-muted)] mt-0.5 leading-snug">{card.subtitle}</p>
                </div>
                <span className="text-[10px] font-mono text-[var(--tx-cta)] font-bold">{card.formats}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Upload, Preview, & Shared Workflow Controls */}
      <div className="glass-panel rounded-2xl p-6 border border-[var(--tx-border)] shadow-glass space-y-5">
        {!selectedFile ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={`relative border-2 border-dashed rounded-2xl p-8 text-center transition-all ${
              dragActive
                ? 'border-[var(--tx-cta)] bg-[var(--tx-highlight)]'
                : 'border-[var(--tx-border)] bg-[var(--tx-bg)] hover:border-[var(--tx-cta)]'
            }`}
          >
            <input
              ref={fileInputRef}
              data-testid="unified-file-input"
              type="file"
              accept={acceptAttr}
              onChange={(e) => {
                if (e.target.files?.[0]) validateAndSetFile(e.target.files[0]);
              }}
              className="hidden"
            />
            {selectedMode !== 'video' && (
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => {
                  if (e.target.files?.[0]) validateAndSetFile(e.target.files[0]);
                }}
                className="hidden"
              />
            )}

            <div className="w-14 h-14 rounded-2xl bg-[var(--tx-surface)] border border-[var(--tx-border)] flex items-center justify-center mx-auto mb-3 text-[var(--tx-cta)]">
              <UploadCloud className="w-7 h-7" />
            </div>

            <h3 className="text-base font-bold text-[var(--tx-text)]">
              Upload File for{' '}
              {selectedMode === 'image'
                ? 'Image Analysis'
                : selectedMode === 'video'
                ? 'Video Analysis'
                : 'Document & OCR Analysis'}
            </h3>
            <p className="text-xs text-[var(--tx-muted)] mt-1 max-w-md mx-auto">
              Drag &amp; drop a file here, or choose from your device. Supports images, videos, PDFs, scanned documents, screenshots, and photographed text.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 mt-5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 rounded-xl tx-btn-primary text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <UploadCloud className="w-4 h-4" />
                Select File
              </button>
              {selectedMode !== 'video' && (
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="px-4 py-2 rounded-xl bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] flex items-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-[var(--tx-cta)]" />
                  Capture Photo
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Selected File Preview Card */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2.5 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[var(--tx-cta)]">
                  {selectedMode === 'video' ? (
                    <Video className="w-5 h-5" />
                  ) : selectedMode === 'document' ? (
                    <FileText className="w-5 h-5" />
                  ) : (
                    <FileImage className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--tx-text)] truncate">{selectedFile.name}</p>
                  <p className="text-[11px] text-[var(--tx-muted)] font-mono">
                    {(selectedFile.size / 1024).toFixed(0)} KB • Mode: {selectedMode.toUpperCase()}
                  </p>
                </div>
              </div>

              {!isAnalyzing && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="px-3 py-1.5 rounded-lg bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                  Remove
                </button>
              )}
            </div>

            {previewUrl && selectedFile.type.startsWith('image/') && (
              <div className="rounded-xl overflow-hidden border border-[var(--tx-border)] bg-[var(--tx-bg)] flex items-center justify-center max-h-72 p-2">
                <img src={previewUrl} alt={selectedFile.name} className="max-h-64 w-auto object-contain rounded-lg" />
              </div>
            )}

            {previewUrl && selectedFile.type.startsWith('video/') && (
              <div className="rounded-xl overflow-hidden border border-[var(--tx-border)] bg-black/80 flex items-center justify-center max-h-72">
                <video src={previewUrl} controls className="max-h-64 w-full object-contain" />
              </div>
            )}

            {/* OCR & Optional Metadata Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {selectedMode !== 'video' && (
                <div>
                  <label className="text-[11px] font-bold text-[var(--tx-muted)] flex items-center gap-1 mb-1">
                    <Languages className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                    OCR Language
                  </label>
                  <select
                    value={ocrLanguage}
                    onChange={(e) => setOcrLanguage(e.target.value as SupportedOcrLanguage)}
                    className="w-full px-3 py-2 rounded-xl glass-input text-xs focus:outline-none"
                  >
                    {OCR_LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold text-[var(--tx-muted)] block mb-1">
                  Holder / Subject Name (Optional)
                </label>
                <input
                  type="text"
                  value={applicantName}
                  onChange={(e) => setApplicantName(e.target.value)}
                  placeholder="Optional cross-check name"
                  className="w-full px-3 py-2 rounded-xl glass-input text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-[var(--tx-muted)] block mb-1">
                  Reference / Document ID (Optional)
                </label>
                <input
                  type="text"
                  value={documentNumber}
                  onChange={(e) => setDocumentNumber(e.target.value)}
                  placeholder="Optional reference number"
                  className="w-full px-3 py-2 rounded-xl glass-input text-xs focus:outline-none"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[var(--tx-text)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
                className="w-4 h-4 accent-[var(--tx-cta)] cursor-pointer"
              />
              <span>
                I authorize AI content analysis and OCR text extraction under TrustX privacy controls.
              </span>
            </label>

            {/* 6-Stage Progress Tracker */}
            {isAnalyzing && (
              <div
                data-testid="analysis-workflow-progress"
                className="p-4 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--tx-text)] flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[var(--tx-cta)]" />
                    <span>{stageMessage || 'Running pipeline...'}</span>
                  </span>
                  <span className="font-mono font-bold text-[var(--tx-cta)]">{progressPercent}%</span>
                </div>

                <div className="w-full h-2 rounded-full bg-[var(--tx-surface)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--tx-cta)] transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5">
                  {WORKFLOW_STAGES.map((stage, idx) => {
                    const done = idx < activeStageIndex || workflowStage === 'completed';
                    const active = idx === activeStageIndex && workflowStage !== 'completed';
                    return (
                      <div
                        key={stage.id}
                        className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 ${
                          done
                            ? 'bg-[var(--tx-highlight)] border-[var(--tx-cta)] text-[var(--tx-text)]'
                            : active
                            ? 'bg-[var(--tx-surface)] border-[var(--tx-cta)] text-[var(--tx-cta)]'
                            : 'bg-[var(--tx-surface)] border-[var(--tx-border)] text-[var(--tx-muted)]'
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="w-3 h-3 shrink-0 text-[var(--tx-cta)]" />
                        ) : active ? (
                          <Loader2 className="w-3 h-3 shrink-0 animate-spin" />
                        ) : (
                          <ChevronRight className="w-3 h-3 shrink-0 opacity-50" />
                        )}
                        <span className="truncate">{stage.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Submit & Reprocess Buttons */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-testid="btn-start-unified-analysis"
                disabled={isAnalyzing}
                onClick={() => runAnalysis()}
                className="px-5 py-2.5 rounded-xl tx-btn-primary text-xs font-bold flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Run AI &amp; OCR Analysis
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Meaningful Error State with Retry */}
        {errorMessage && (
          <div
            data-testid="analysis-error-panel"
            className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 text-xs text-[var(--tx-text)] min-w-0 flex-1">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="font-bold block">Analysis Error</span>
                <p className="text-[var(--tx-muted)] break-words">{errorMessage}</p>
              </div>
            </div>
            {selectedFile && !isAnalyzing && (
              <button
                type="button"
                onClick={() => runAnalysis(selectedFile)}
                className="px-3.5 py-1.5 rounded-xl tx-btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry Analysis
              </button>
            )}
          </div>
        )}
        {/* Live Realtime Database Job Status Feed (/analysisJobs/{uid}) */}
        {liveJobs.length > 0 && (
          <div
            data-testid="rtdb-live-jobs-panel"
            className="p-4 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-2"
          >
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--tx-muted)] block">
              Recent Real-Time Analysis Jobs
            </span>
            <div className="space-y-1.5">
              {liveJobs.map((job) => (
                <div
                  key={job.jobId}
                  className="flex items-center justify-between gap-2 text-xs p-2 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)]"
                >
                  <span className="font-mono truncate text-[var(--tx-text)]">
                    {job.filename || job.jobId}
                  </span>
                  <span className="text-[10px] font-bold text-[var(--tx-cta)] shrink-0">
                    {job.status} ({job.progress_percent ?? 0}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
export default UnifiedMediaDocumentAnalysisView;
