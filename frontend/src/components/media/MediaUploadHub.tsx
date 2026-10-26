import React, { useState, useRef, useCallback } from 'react';
import {
  UploadCloud,
  FileImage,
  Video,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ShieldAlert,
  Info,
  Clock,
  Sparkles,
  Camera,
  FileCheck,
  ChevronRight,
  Eye,
  Trash2,
  RefreshCw,
  X
} from 'lucide-react';
import { analyzeMedia, getMediaJob } from '../../api';
import { runAlternativeMediaModel, saveReportToLocalCache } from '../../alternativeMediaModel';
import { syncMediaReportToFirestore } from '../../firebase';
import { MediaAnalysisReport, MediaJobInfo } from '../../types';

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
  
  // Metadata fields
  const [applicantName, setApplicantName] = useState('');
  const [credentialType, setCredentialType] = useState('National ID');
  const [documentNumber, setDocumentNumber] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);

  // Analysis State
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
      setErrorMessage(`File exceeds maximum allowed size of 50MB (${(file.size / (1024*1024)).toFixed(1)}MB).`);
      return;
    }
    if (isVid && file.size > 150 * 1024 * 1024) {
      setErrorMessage(`Video exceeds maximum allowed size of 150MB (${(file.size / (1024*1024)).toFixed(1)}MB).`);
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
      // Step simulator for UI feedback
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
        // Poll asynchronous video job
        setCurrentStepMessage('Video queued. Analyzing sampled timeline frames...');
        const pollJob = async (jobId: string) => {
          let attempts = 0;
          const maxAttempts = 60; // 60s max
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
      console.warn('[MediaUploadHub] Direct analysis error encountered, engaging Alternative Model fallback:', err);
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
          syncMediaReportToFirestore(altRes.report).catch((e) => console.warn('[Firestore] Sync warning:', e));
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
      } catch (fallbackErr: any) {
        console.error('[MediaUploadHub] Alternative Model fallback also encountered error:', fallbackErr);
      }
      setIsAnalyzing(false);
      setErrorMessage(err.message || 'Failed to submit media asset for analysis.');
      // Keep error notification inline to avoid duplicate global floating toasts
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header Banner */}
      <div className="glass-panel p-6 rounded-2xl border border-glass-border shadow-glass">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-[#1687FF] via-[#21D4FD] to-purple-500 p-0.5 shadow-lg">
              <div className="w-full h-full rounded-[10px] bg-[#06101F] flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-[#21D4FD]" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black text-white tracking-tight">
                  Media Authenticity & Forensics Engine
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/20 text-[#21D4FD] border border-cyan-500/30">
                  TrustX v2.4
                </span>
              </div>
              <p className="text-xs text-text-secondary mt-0.5">
                Multi-spectral AI generation detection, ELA manipulation heatmaps, and C2PA Content Credentials verification.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1.5 rounded-xl glass-card text-[11px] font-semibold text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              C2PA & Spectral Active
            </span>
          </div>
        </div>
      </div>

      {/* Main Upload Container */}
      <div className="glass-panel p-6 rounded-2xl border border-glass-border shadow-glass space-y-6">
        
        {/* Dropzone */}
        {!selectedFile ? (
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`border-2 border-dashed rounded-2xl p-8 transition-all flex flex-col items-center justify-center text-center cursor-pointer ${
              dragActive
                ? 'border-[#21D4FD] bg-cyan-500/10 scale-[1.01]'
                : 'border-glass-border hover:border-[#21D4FD]/60 bg-[#06101F]/40'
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

            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#1687FF]/20 via-[#21D4FD]/20 to-purple-500/20 border border-[#21D4FD]/40 flex items-center justify-center mb-4 shadow-inner">
              <UploadCloud className="w-8 h-8 text-[#21D4FD] animate-pulse" />
            </div>

            <h3 className="text-base font-bold text-white mb-1">
              Drag & Drop Media Asset or Browse
            </h3>
            <p className="text-xs text-text-secondary max-w-md mb-4">
              Supported Formats: JPEG, PNG, WebP, PDF (Images & Documents up to 50MB) • MP4, WebM, MOV (Videos up to 150MB)
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#1687FF] to-[#21D4FD] text-slate-950 text-xs font-bold shadow-lg hover:brightness-110 transition-all flex items-center gap-2"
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
                className="px-4 py-2 rounded-xl glass-card border border-glass-border text-white text-xs font-semibold hover:border-[#21D4FD]/50 transition-all flex items-center gap-2"
              >
                <Camera className="w-4 h-4 text-[#21D4FD]" />
                Use Camera
              </button>
            </div>
          </div>
        ) : (
          /* File Preview Card */
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-glass-border">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-[#21D4FD]">
                  {mediaType === 'image' ? <FileImage className="w-6 h-6" /> : <Video className="w-6 h-6" />}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">{selectedFile.name}</h4>
                  <p className="text-[11px] text-text-secondary">
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • {selectedFile.type || 'Media Container'}
                  </p>
                </div>
              </div>

              {!isAnalyzing && (
                <button
                  type="button"
                  onClick={resetSelection}
                  className="p-2 rounded-xl glass-card text-rose-400 hover:text-rose-300 hover:border-rose-500/40 transition-colors flex items-center gap-1.5 text-xs font-semibold"
                >
                  <Trash2 className="w-4 h-4" />
                  Remove
                </button>
              )}
            </div>

            {/* Media Preview Box */}
            <div className="relative rounded-xl overflow-hidden border border-glass-border bg-black/40 flex items-center justify-center min-h-[220px] max-h-[380px]">
              {mediaType === 'image' && previewUrl && (
                <img
                  src={previewUrl}
                  alt="Upload preview"
                  className="max-h-[360px] w-auto object-contain rounded-lg"
                />
              )}
              {mediaType === 'video' && previewUrl && (
                <video
                  src={previewUrl}
                  controls
                  className="max-h-[360px] w-full rounded-lg"
                />
              )}
            </div>

            {/* Video warning note */}
            {mediaType === 'video' && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                <p className="text-xs text-amber-200/90 leading-relaxed">
                  <span className="font-bold">Notice on Video Processing:</span> Video stream sampling and temporal consistency analysis require decoding multiple frames across the timeline. Processing typically completes in 10-25 seconds via our background worker.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Identity Credential Cross-Check (Optional) */}
        <div className="p-4 rounded-xl glass-card border border-glass-border space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#21D4FD] flex items-center gap-2">
              <FileCheck className="w-4 h-4" />
              Applicant Cross-Check Information (Optional)
            </span>
            <span className="text-[10px] text-text-secondary">Corroborates claims vs visual evidence</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-text-secondary block mb-1">
                Applicant Full Name
              </label>
              <input
                type="text"
                value={applicantName}
                onChange={(e) => setApplicantName(e.target.value)}
                placeholder="e.g. Elena Vance"
                disabled={isAnalyzing}
                className="w-full px-3 py-2 rounded-xl bg-slate-900/60 border border-glass-border text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#21D4FD]"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-text-secondary block mb-1">
                Credential Type
              </label>
              <select
                value={credentialType}
                onChange={(e) => setCredentialType(e.target.value)}
                disabled={isAnalyzing}
                className="w-full px-3 py-2 rounded-xl bg-slate-900/60 border border-glass-border text-xs text-white focus:outline-none focus:border-[#21D4FD]"
              >
                <option value="National ID">National ID Card</option>
                <option value="Passport">Passport</option>
                <option value="Driver License">Driver's License</option>
                <option value="Live Video Interview">Live Video Verification</option>
                <option value="Digital Credential">Digital Credential Media</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-text-secondary block mb-1">
                Document / Record ID
              </label>
              <input
                type="text"
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                placeholder="e.g. ID-9281740-A"
                disabled={isAnalyzing}
                className="w-full px-3 py-2 rounded-xl bg-slate-900/60 border border-glass-border text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#21D4FD]"
              />
            </div>
          </div>
        </div>

        {/* Explicit Consent Checkbox */}
        <div className="p-4 rounded-xl bg-slate-900/80 border border-glass-border space-y-2">
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={consentGiven}
              onChange={(e) => setConsentGiven(e.target.checked)}
              disabled={isAnalyzing}
              className="mt-0.5 h-4 w-4 rounded border-glass-border text-[#21D4FD] focus:ring-[#21D4FD] bg-slate-800"
            />
            <div className="text-xs">
              <span className="font-bold text-white block">
                Explicit Consent for AI & Forensic Processing (Mandatory)
              </span>
              <span className="text-text-secondary text-[11px] leading-relaxed block mt-0.5">
                I hereby authorize TrustX AI to execute passive multi-spectral FFT analysis, Error Level Analysis (ELA), C2PA provenance extraction, and facial boundary inspections. No raw biometric records are shared externally; all operations conform to cryptographic non-repudiation and zero-trust data minimization guidelines.
              </span>
            </div>
          </label>
        </div>

        {/* Error Alert with accessible role, high contrast, and retry action */}
        {errorMessage && (
          <div
            role="alert"
            aria-live="assertive"
            className="p-4 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-300 dark:border-rose-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-rose-800 dark:text-rose-300"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-rose-500 dark:text-rose-400" />
              <div className="text-xs leading-relaxed">
                <span className="font-bold block text-rose-900 dark:text-rose-200">Validation or Analysis Error</span>
                <span className="text-rose-700 dark:text-rose-300">{errorMessage}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
              <button
                type="button"
                onClick={startAnalysis}
                disabled={isAnalyzing || !selectedFile || !consentGiven}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="p-1 rounded-lg text-rose-500 hover:text-rose-800 dark:text-rose-400 dark:hover:text-white transition-colors"
                aria-label="Dismiss error"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Analysis Progress */}
        {isAnalyzing && (
          <div className="p-4 rounded-xl glass-card border border-glass-border space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-white flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#21D4FD]" />
                {currentStepMessage || 'Forensic engine executing...'}
              </span>
              <span className="font-mono text-[#21D4FD] font-bold">{analysisProgress}%</span>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden border border-glass-border">
              <div
                className="h-full bg-gradient-to-r from-[#1687FF] via-[#21D4FD] to-emerald-400 transition-all duration-300 ease-out"
                style={{ width: `${analysisProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Action Button */}
        <div className="flex items-center justify-end gap-3 pt-2">
          {selectedFile && !isAnalyzing && (
            <button
              type="button"
              onClick={startAnalysis}
              disabled={!consentGiven}
              className={`px-6 py-3 rounded-xl font-bold text-xs shadow-xl transition-all flex items-center gap-2 ${
                consentGiven
                  ? 'bg-gradient-to-r from-[#1687FF] via-[#21D4FD] to-purple-500 text-slate-950 hover:brightness-110 active:scale-95'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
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
