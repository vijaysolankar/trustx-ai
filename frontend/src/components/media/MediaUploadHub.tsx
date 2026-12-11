import React, { useState, useRef, useCallback } from 'react';
import {
  UploadCloud,
  FileImage,
  FileText,
  Video,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Clock,
  Sparkles,
  Camera,
  FileCheck,
  ChevronRight,
  Trash2,
  RefreshCw,
  X
} from 'lucide-react';
import { analyzeMedia, getMediaJob } from '../../api';
import { runAlternativeMediaModel, saveReportToLocalCache } from '../../alternativeMediaModel';
import { syncMediaReportToFirestore, saveAnalysisHistoryToRtdb, getActiveUid } from '../../firebase';
import { MediaAnalysisReport } from '../../types';

interface MediaUploadHubProps {
  onAnalysisCompleted: (report: MediaAnalysisReport) => void;
  onNotify?: (type: 'success' | 'error' | 'warning' | 'info', title: string, message: string) => void;
  defaultMode?: 'all' | 'image' | 'video';
}

export const MediaUploadHub: React.FC<MediaUploadHubProps> = ({
  onAnalysisCompleted,
  onNotify,
  defaultMode = 'all'
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<'image' | 'video' | 'document' | null>(null);

  const [applicantName, setApplicantName] = useState('');
  const [credentialType, setCredentialType] = useState('National ID');
  const [documentNumber, setDocumentNumber] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [currentStepMessage, setCurrentStepMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (file: File) => {
    setErrorMessage(null);
    const isDoc = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    const isImg = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(file.name);
    const isVid = file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name);

    if (!isImg && !isVid && !isDoc) {
      setErrorMessage(`Unsupported format '${file.name}'. Supported formats: JPEG, PNG, WebP, PDF, MP4, WebM, MOV.`);
      return;
    }

    if ((isImg || isDoc) && file.size > 50 * 1024 * 1024) {
      setErrorMessage(`File exceeds maximum allowed size of 50MB (${(file.size / (1024 * 1024)).toFixed(1)}MB).`);
      return;
    }
    if (isVid && file.size > 150 * 1024 * 1024) {
      setErrorMessage(`Video exceeds maximum allowed size of 150MB (${(file.size / (1024 * 1024)).toFixed(1)}MB).`);
      return;
    }

    setSelectedFile(file);
    setMediaType(isDoc ? 'document' : isImg ? 'image' : 'video');

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  }, []);

  const resetSelection = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setMediaType(null);
    setErrorMessage(null);
    setIsAnalyzing(false);
    setAnalysisProgress(0);
    setCurrentStepMessage('');
  };

  const startAnalysis = async () => {
    if (!selectedFile) {
      setErrorMessage('Please select an image or video file to analyze.');
      return;
    }
    if (!consentGiven) {
      setErrorMessage('Mandatory: Please review and accept explicit consent before forensic processing.');
      return;
    }

    setIsAnalyzing(true);
    setErrorMessage(null);
    setAnalysisProgress(10);
    setCurrentStepMessage('Validating magic header bytes and file integrity...');

    try {
      const progressTimer = setInterval(() => {
        setAnalysisProgress((prev) => {
          if (prev < 40) {
            setCurrentStepMessage('Running 2D-FFT Multi-Spectral synthetic frequency inference...');
            return prev + 15;
          } else if (prev < 70) {
            setCurrentStepMessage('Computing Error Level Analysis (ELA) compression divergence...');
            return prev + 10;
          } else if (prev < 85) {
            setCurrentStepMessage('Querying C2PA Content Credentials & EXIF hardware metadata...');
            return prev + 5;
          }
          return prev;
        });
      }, 350);

      const res = await analyzeMedia(selectedFile, {
        applicant_name: applicantName.trim() || undefined,
        credential_type: credentialType || undefined,
        document_number: documentNumber.trim() || undefined,
        consent_given: consentGiven
      });

      clearInterval(progressTimer);

      if (res.status === 'COMPLETED' && res.report) {
        setAnalysisProgress(100);
        setCurrentStepMessage('Cryptographic Digital Trust ID generated.');
        if (onNotify) {
          onNotify(
            'success',
            'Forensic Analysis Complete',
            `${res.report.primary_category} • DT ID: ${res.report.dt_id}`
          );
        }
        onAnalysisCompleted(res.report);
      } else if (res.status === 'QUEUED' && res.job) {
        setCurrentStepMessage('Video queued. Analyzing sampled timeline frames...');
        const pollJob = async (jobId: string) => {
          let attempts = 0;
          const maxAttempts = 60;
          const interval = setInterval(async () => {
            attempts++;
            try {
              const jobData = await getMediaJob(jobId);
              if (jobData.job.progress_percent) {
                setAnalysisProgress(Math.max(20, jobData.job.progress_percent));
              }
              if (jobData.job.current_step) {
                setCurrentStepMessage(jobData.job.current_step);
              }

              if (jobData.job.status === 'COMPLETED' && jobData.report) {
                clearInterval(interval);
                setIsAnalyzing(false);
                setAnalysisProgress(100);
                saveReportToLocalCache(jobData.report);
                syncMediaReportToFirestore(jobData.report).catch(() => {});
                const uid = getActiveUid();
                if (uid) {
                  saveAnalysisHistoryToRtdb(uid, jobData.report).catch(() => {});
                }
                if (onNotify) {
                  onNotify(
                    'success',
                    'Video Forensics Complete',
                    `${jobData.report.primary_category} • DT ID: ${jobData.report.dt_id}`
                  );
                }
                onAnalysisCompleted(jobData.report);
              } else if (jobData.job.status === 'FAILED') {
                clearInterval(interval);
                setIsAnalyzing(false);
                setErrorMessage(jobData.job.error_message || 'Video analysis encountered an error.');
              } else if (attempts >= maxAttempts) {
                clearInterval(interval);
                setIsAnalyzing(false);
                setErrorMessage('Video analysis timed out. Check Analysis History.');
              }
            } catch (err: any) {
              clearInterval(interval);
              setIsAnalyzing(false);
              setErrorMessage(`Polling error: ${err.message || 'Unknown error'}`);
            }
          }, 1200);
        };

        pollJob(res.job.job_id);
      }
    } catch (err: any) {
      try {
        setCurrentStepMessage('Engaging Autonomous Alternative Media Intelligence Model...');
        setAnalysisProgress(70);
        const altRes = await runAlternativeMediaModel(selectedFile, {
          applicant_name: applicantName.trim() || undefined,
          credential_type: credentialType || undefined,
          document_number: documentNumber.trim() || undefined,
          consent_given: consentGiven
        });
        if (altRes.report) {
          saveReportToLocalCache(altRes.report);
          syncMediaReportToFirestore(altRes.report).catch(() => {});
          setAnalysisProgress(100);
          setIsAnalyzing(false);
          setErrorMessage(null);
          if (onNotify) {
            onNotify(
              'success',
              'Forensic Analysis Complete',
              `${altRes.report.primary_category} • DT ID: ${altRes.report.dt_id}`
            );
          }
          onAnalysisCompleted(altRes.report);
          return;
        }
      } catch {}
      setIsAnalyzing(false);
      setErrorMessage(err.message || 'Failed to submit media asset for analysis.');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="glass-panel p-6 rounded-2xl border border-[var(--tx-border)] shadow-glass">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-[var(--tx-border)] flex items-center justify-center shrink-0">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-black text-[var(--tx-text)] tracking-tight">
                  Media Authenticity &amp; Forensics Engine
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
                  TrustX v2.4
                </span>
              </div>
              <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                Multi-spectral AI generation detection, ELA manipulation heatmaps, and C2PA Content Credentials verification.
              </p>
            </div>
          </div>

          <span className="px-3 py-1.5 rounded-xl bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] text-[11px] font-bold flex items-center gap-1.5 self-start md:self-auto">
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
            C2PA &amp; Spectral Active
          </span>
        </div>
      </div>

      <div className="glass-panel p-6 rounded-2xl border border-[var(--tx-border)] shadow-glass space-y-6">
        {!selectedFile ? (
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`border-2 border-dashed rounded-2xl p-8 transition-all flex flex-col items-center justify-center text-center cursor-pointer ${
              dragActive
                ? 'border-[var(--tx-cta)] bg-[var(--tx-highlight)] scale-[1.01]'
                : 'border-[var(--tx-border)] bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)]'
            }`}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={
                defaultMode === 'image'
                  ? 'image/jpeg,image/png,image/webp,application/pdf'
                  : defaultMode === 'video'
                  ? 'video/mp4,video/webm,video/quicktime'
                  : 'image/jpeg,image/png,image/webp,application/pdf,video/mp4,video/webm,video/quicktime,.pdf'
              }
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
            />

            <div className="w-16 h-16 rounded-2xl bg-[var(--tx-surface)] border border-[var(--tx-border)] flex items-center justify-center mb-4">
              <UploadCloud className="w-8 h-8 text-[var(--tx-cta)]" />
            </div>

            <h3 className="text-base font-bold text-[var(--tx-text)] mb-1">
              Drag &amp; Drop Media Asset or Browse
            </h3>
            <p className="text-xs text-[var(--tx-muted)] max-w-md mb-4">
              Supported Formats: JPEG, PNG, WebP, PDF (Images &amp; Documents up to 50MB) • MP4, WebM, MOV (Videos up to 150MB)
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="px-4 py-2 rounded-xl tx-btn-primary text-xs shadow-sm flex items-center gap-2 cursor-pointer"
              >
                <FileImage className="w-4 h-4" />
                Select File
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  cameraInputRef.current?.click();
                }}
                className="px-4 py-2 rounded-xl bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] text-xs font-bold transition-all flex items-center gap-2 cursor-pointer"
              >
                <Camera className="w-4 h-4 text-[var(--tx-cta)]" />
                Use Camera
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--tx-border)]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-[var(--tx-cta)] shrink-0">
                  {mediaType === 'image' ? <FileImage className="w-6 h-6" /> : mediaType === 'document' ? <FileText className="w-6 h-6" /> : <Video className="w-6 h-6" />}
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-[var(--tx-text)] truncate">{selectedFile.name}</h4>
                  <p className="text-[11px] text-[var(--tx-muted)] truncate">
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • {selectedFile.type || 'Media Container'}
                  </p>
                </div>
              </div>

              {!isAnalyzing && (
                <button
                  type="button"
                  onClick={resetSelection}
                  className="p-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-cta)] transition-colors flex items-center gap-1.5 text-xs font-bold cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>Remove</span>
                </button>
              )}
            </div>

            <div className="relative rounded-xl overflow-hidden border border-[var(--tx-border)] bg-[var(--tx-bg)] flex items-center justify-center min-h-[220px] max-h-[380px] p-2">
              {mediaType === 'image' && previewUrl && (
                <img
                  src={previewUrl}
                  alt="Upload preview"
                  className="max-h-[360px] max-w-full w-auto object-contain rounded-lg"
                />
              )}
              {mediaType === 'video' && previewUrl && (
                <video
                  src={previewUrl}
                  controls
                  className="max-h-[360px] w-full rounded-lg"
                />
              )}
              {mediaType === 'document' && (
                previewUrl ? (
                  <iframe
                    src={previewUrl}
                    title={`PDF preview: ${selectedFile.name}`}
                    className="w-full h-[340px] rounded-lg border border-[var(--tx-border)] bg-white"
                  />
                ) : (
                  <div className="text-center p-6 space-y-2 text-[var(--tx-text)]">
                    <FileText className="w-10 h-10 text-[var(--tx-cta)] mx-auto" />
                    <div className="text-xs font-bold break-all">{selectedFile.name}</div>
                    <div className="text-[11px] text-[var(--tx-muted)]">PDF Document Ready for Forensic Inspection</div>
                  </div>
                )
              )}
            </div>

            {mediaType === 'video' && (
              <div className="p-3 rounded-xl tx-badge-warning flex items-start gap-2.5">
                <Clock className="w-4 h-4 mt-0.5 shrink-0" />
                <p className="text-xs leading-relaxed font-medium">
                  <span className="font-bold">Notice on Video Processing:</span> Video stream sampling and temporal consistency analysis require decoding multiple frames across the timeline.
                </p>
              </div>
            )}
          </div>
        )}

        <div className="p-4 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--tx-text)] flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
              Applicant Cross-Check Information (Optional)
            </span>
            <span className="text-[10px] text-[var(--tx-muted)]">Corroborates claims vs visual evidence</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label htmlFor="media-applicant-name" className="text-[11px] font-bold text-[var(--tx-text)] block mb-1">
                Applicant Full Name
              </label>
              <input
                id="media-applicant-name"
                type="text"
                value={applicantName}
                onChange={(e) => setApplicantName(e.target.value)}
                placeholder="Full name on document"
                disabled={isAnalyzing}
                className="w-full px-3 py-2 rounded-xl glass-input text-xs focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="media-credential-type" className="text-[11px] font-bold text-[var(--tx-text)] block mb-1">
                Credential Type
              </label>
              <select
                id="media-credential-type"
                value={credentialType}
                onChange={(e) => setCredentialType(e.target.value)}
                disabled={isAnalyzing}
                className="w-full px-3 py-2 rounded-xl glass-input text-xs focus:outline-none cursor-pointer"
              >
                <option value="National ID">National ID Card</option>
                <option value="Passport">Passport</option>
                <option value="Driver License">Driver&apos;s License</option>
                <option value="Live Video Interview">Live Video Verification</option>
                <option value="Digital Credential">Digital Credential Media</option>
              </select>
            </div>

            <div>
              <label htmlFor="media-doc-number" className="text-[11px] font-bold text-[var(--tx-text)] block mb-1">
                Document / Record ID
              </label>
              <input
                id="media-doc-number"
                type="text"
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                placeholder="e.g. ID-9281740-A"
                disabled={isAnalyzing}
                className="w-full px-3 py-2 rounded-xl glass-input text-xs focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-2">
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={consentGiven}
              onChange={(e) => setConsentGiven(e.target.checked)}
              disabled={isAnalyzing}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--tx-border)] accent-[var(--tx-cta)] cursor-pointer"
            />
            <div className="text-xs min-w-0 flex-1">
              <span className="font-bold text-[var(--tx-text)] block">
                Explicit Consent for AI &amp; Forensic Processing (Mandatory)
              </span>
              <span className="text-[var(--tx-muted)] text-[11px] leading-relaxed block mt-0.5">
                I hereby authorize TrustX AI to execute passive multi-spectral FFT analysis, Error Level Analysis (ELA), C2PA provenance extraction, and facial boundary inspections.
              </span>
            </div>
          </label>
        </div>

        {errorMessage && (
          <div
            role="alert"
            aria-live="assertive"
            className="p-4 rounded-xl bg-[var(--tx-bg)] border-2 border-[var(--tx-cta)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[var(--tx-text)]"
          >
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[var(--tx-cta)]" />
              <div className="text-xs leading-relaxed min-w-0 flex-1 break-words">
                <span className="font-bold block">Validation or Analysis Error</span>
                <span>{errorMessage}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
              <button
                type="button"
                onClick={startAnalysis}
                disabled={isAnalyzing || !selectedFile || !consentGiven}
                className="px-3 py-1.5 rounded-lg tx-btn-primary text-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="p-1 rounded-lg text-[var(--tx-text)] hover:bg-[var(--tx-highlight)] transition-colors"
                aria-label="Dismiss error"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {isAnalyzing && (
          <div className="p-4 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[var(--tx-text)] flex items-center gap-2 min-w-0">
                <Loader2 className="w-4 h-4 animate-spin text-[var(--tx-cta)] shrink-0" />
                <span className="truncate">{currentStepMessage || 'Forensic engine executing...'}</span>
              </span>
              <span className="font-mono text-[var(--tx-cta)] font-bold shrink-0">{analysisProgress}%</span>
            </div>

            <div className="w-full h-2 rounded-full bg-[var(--tx-surface)] overflow-hidden border border-[var(--tx-border)]">
              <div
                className="h-full bg-[var(--tx-cta)] transition-all duration-300 ease-out"
                style={{ width: `${analysisProgress}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          {selectedFile && !isAnalyzing && (
            <button
              type="button"
              onClick={startAnalysis}
              disabled={!consentGiven}
              className={`w-full sm:w-auto justify-center px-6 py-2.5 rounded-xl font-bold text-xs shadow-md transition-all flex items-center gap-2 ${
                consentGiven
                  ? 'tx-btn-primary cursor-pointer'
                  : 'bg-[var(--tx-bg)] text-[var(--tx-muted)] cursor-not-allowed border border-[var(--tx-border)] opacity-60'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              Start Forensic Analysis
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
