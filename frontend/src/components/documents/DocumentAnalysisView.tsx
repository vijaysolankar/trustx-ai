import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Upload,
  FileText,
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
  HelpCircle,
  CheckCircle,
  Eye,
  Layers,
  Sparkles,
  Search,
  RefreshCw,
  Cpu,
  Fingerprint,
  Info,
  Calendar,
  FileCheck2,
  FileCode,
  Sliders,
  ChevronRight,
  ExternalLink,
  Copy,
  Award
} from 'lucide-react';
import { analyzeDocumentFile, fetchDocuments, fetchDocumentReport } from '../../api';
import { DocumentAnalysisReport, AuthenticityCategory } from '../../types';

interface DocumentAnalysisViewProps {
  onNotify?: (type: 'success' | 'error' | 'warning' | 'info', title: string, message: string) => void;
}

export const DocumentAnalysisView: React.FC<DocumentAnalysisViewProps> = ({ onNotify }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [currentReport, setCurrentReport] = useState<DocumentAnalysisReport | null>(null);
  const [recentReports, setRecentReports] = useState<DocumentAnalysisReport[]>([]);
  const [activeTab, setActiveTab] = useState<'forensics' | 'pdf' | 'ocr' | 'findings'>('forensics');
  const [viewMode, setViewMode] = useState<'side-by-side' | 'ela-only' | 'original-only'>('side-by-side');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadRecentDocuments();
  }, []);

  const loadRecentDocuments = async () => {
    try {
      const docs = await fetchDocuments(10);
      setRecentReports(docs);
    } catch (err) {
      console.error('Failed to load recent documents:', err);
    }
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelected(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelected = (file: File) => {
    const validExtensions = ['.pdf', '.jpg', '.jpeg', '.png'];
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!validExtensions.includes(ext)) {
      if (onNotify) {
        onNotify('error', 'Unsupported Format', 'Please upload a valid PDF, JPG, or PNG document.');
      }
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      if (onNotify) {
        onNotify('error', 'File Too Large', 'Maximum file size allowed is 25MB.');
      }
      return;
    }
    setSelectedFile(file);
    startAnalysis(file);
  };

  const startAnalysis = async (file: File) => {
    setIsAnalyzing(true);
    try {
      const report = await analyzeDocumentFile(file);
      setCurrentReport(report);
      setRecentReports((prev) => [report, ...prev.filter((r) => r.document_id !== report.document_id)]);
      if (onNotify) {
        onNotify('success', 'Analysis Completed', `${file.name} certified with verdict: ${report.category}`);
      }
    } catch (err: any) {
      if (onNotify) {
        onNotify('error', 'Analysis Failed', err.message || 'Forensic engine could not process document.');
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getCategoryBadge = (category: AuthenticityCategory) => {
    switch (category) {
      case 'Verified by Trusted Source':
        return {
          icon: <CheckCircle className="w-4 h-4 text-emerald-400" />,
          bg: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300',
          label: 'Verified by Trusted Source'
        };
      case 'No Significant Anomalies Detected':
        return {
          icon: <ShieldCheck className="w-4 h-4 text-[#21D4FD]" />,
          bg: 'bg-cyan-500/15 border-cyan-500/35 text-cyan-300',
          label: 'No Significant Anomalies Detected'
        };
      case 'Potentially Manipulated':
        return {
          icon: <AlertTriangle className="w-4 h-4 text-amber-400" />,
          bg: 'bg-amber-500/15 border-amber-500/35 text-amber-300',
          label: 'Potentially Manipulated'
        };
      case 'Potentially AI-Generated':
        return {
          icon: <Sparkles className="w-4 h-4 text-purple-400" />,
          bg: 'bg-purple-500/15 border-purple-500/35 text-purple-300',
          label: 'Potentially AI-Generated'
        };
      case 'Needs Human Review':
        return {
          icon: <HelpCircle className="w-4 h-4 text-orange-400" />,
          bg: 'bg-orange-500/15 border-orange-500/35 text-orange-300',
          label: 'Needs Human Review'
        };
      case 'Unable to Determine':
      default:
        return {
          icon: <AlertOctagon className="w-4 h-4 text-rose-400" />,
          bg: 'bg-rose-500/15 border-rose-500/35 text-rose-300',
          label: 'Unable to Determine'
        };
    }
  };

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      {/* Module Title Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-[#1687FF] to-[#21D4FD] p-0.5">
              <div className="w-full h-full p-1.5 rounded-[10px] bg-[#06101F]">
                <Cpu className="w-5 h-5 text-[#21D4FD]" />
              </div>
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                AI Document Authenticity & Forensics
              </h1>
              <p className="text-xs sm:text-sm text-text-secondary">
                Deep multi-modal inspection: PDF structure, thermal ELA heatmaps, block noise, copy-move clone detection & OCR.
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={loadRecentDocuments}
          className="self-start sm:self-auto px-3.5 py-1.5 rounded-xl glass-card text-xs text-text-secondary hover:text-white flex items-center gap-1.5 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Reload History</span>
        </button>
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
        className={`relative border-2 border-dashed rounded-3xl p-6 sm:p-8 text-center cursor-pointer transition-all duration-300 ${
          isDragging
            ? 'border-[#21D4FD] bg-[#21D4FD]/10 scale-[1.01]'
            : 'border-glass-border hover:border-[#21D4FD]/50 glass-panel hover:bg-slate-900/60'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              handleFileSelected(e.target.files[0]);
            }
          }}
        />

        <div className="flex flex-col items-center justify-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#1687FF]/20 to-[#21D4FD]/20 border border-[#21D4FD]/40 flex items-center justify-center shadow-[0_0_20px_rgba(33,212,253,0.2)]">
            {isAnalyzing ? (
              <RefreshCw className="w-7 h-7 text-[#21D4FD] animate-spin" />
            ) : (
              <Upload className="w-7 h-7 text-[#21D4FD]" />
            )}
          </div>
          <div>
            <p className="text-sm sm:text-base font-bold text-white">
              {isAnalyzing
                ? 'Performing Forensic Decomposition...'
                : 'Drop Identity Credential or Document Here'}
            </p>
            <p className="text-xs text-text-secondary mt-1">
              Supports Sovereign ID PDFs, Passports, Aadhaar, Driver Licenses, and High-Resolution Scans (PDF, JPG, PNG up to 25MB).
            </p>
          </div>
          <div className="flex items-center gap-2 pt-1 text-[11px] text-text-secondary">
            <span className="px-2 py-0.5 rounded-md bg-slate-800 border border-glass-border">PDF Magic Bytes</span>
            <span className="px-2 py-0.5 rounded-md bg-slate-800 border border-glass-border">ELA Thermal Map</span>
            <span className="px-2 py-0.5 rounded-md bg-slate-800 border border-glass-border">2D FFT Deepfake Check</span>
          </div>
        </div>
      </div>

      {/* Forensic Report Display */}
      {currentReport && (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="space-y-6"
        >
          {/* Verdict Summary Header Card */}
          <div className="glass-panel rounded-3xl p-5 sm:p-6 border border-glass-border shadow-xl relative overflow-hidden">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary mb-1">
                  <span className="font-mono text-[#21D4FD]">{currentReport.document_id}</span>
                  <span>•</span>
                  <span>{currentReport.filename}</span>
                  <span>•</span>
                  <span>{(currentReport.file_size_bytes / 1024).toFixed(1)} KB</span>
                  <div className="flex items-center gap-1.5 ml-0 sm:ml-2 bg-[#06101F] border border-[#21D4FD]/30 px-2 py-0.5 rounded-lg text-white font-mono text-[11px]">
                    <Award className="w-3.5 h-3.5 text-[#21D4FD]" />
                    <span className="text-[10px] text-text-secondary uppercase">DT ID:</span>
                    <span className="font-bold text-[#21D4FD]">
                      {currentReport.dt_id || `DT-${currentReport.document_id.replace(/^DOC-/, '').slice(0, 4)}-${currentReport.document_id.replace(/^DOC-/, '').slice(4, 8)}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const dtIdVal = currentReport.dt_id || `DT-${currentReport.document_id.replace(/^DOC-/, '').slice(0, 4)}-${currentReport.document_id.replace(/^DOC-/, '').slice(4, 8)}`;
                        navigator.clipboard.writeText(dtIdVal);
                        if (onNotify) onNotify('success', 'DT ID Copied', dtIdVal);
                      }}
                      className="p-0.5 hover:text-[#21D4FD] text-text-secondary transition-colors"
                      title="Copy Digital Trust ID"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 mt-2">
                  {(() => {
                    const badge = getCategoryBadge(currentReport.category);
                    return (
                      <div className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 font-bold text-xs sm:text-sm ${badge.bg}`}>
                        {badge.icon}
                        <span>{badge.label}</span>
                      </div>
                    );
                  })()}

                  <div className="px-3 py-1.5 rounded-xl glass-card text-xs flex items-center gap-1.5">
                    <span className="text-text-secondary">Authenticity:</span>
                    <span className="font-bold text-white text-sm">{currentReport.authenticity_score}%</span>
                  </div>

                  <div className="px-3 py-1.5 rounded-xl glass-card text-xs flex items-center gap-1.5">
                    <span className="text-text-secondary">Tamper Risk:</span>
                    <span className={`font-bold text-sm ${currentReport.tamper_risk_score > 50 ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {currentReport.tamper_risk_score}%
                    </span>
                  </div>

                  {currentReport.ai_generation_probability > 0 && (
                    <div className="px-3 py-1.5 rounded-xl glass-card text-xs flex items-center gap-1.5">
                      <span className="text-text-secondary">AI Synthetic Prob:</span>
                      <span className={`font-bold text-sm ${currentReport.ai_generation_probability > 50 ? 'text-purple-400' : 'text-text-secondary'}`}>
                        {currentReport.ai_generation_probability}%
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Action recommendation */}
              <div className="md:max-w-xs p-3 rounded-2xl bg-slate-900/70 border border-glass-border text-xs">
                <span className="text-[10px] uppercase font-bold text-[#21D4FD] tracking-wider block mb-1">
                  Recommended Action
                </span>
                <p className="text-slate-300 text-xs leading-relaxed">
                  {currentReport.recommended_action}
                </p>
              </div>
            </div>
          </div>

          {/* Visual Heatmap Comparison & Preview */}
          <div className="glass-panel rounded-3xl p-5 sm:p-6 border border-glass-border">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Eye className="w-4 h-4 text-[#21D4FD]" />
                  <span>Forensic Visual Inspection (ELA Thermal Analysis)</span>
                </h3>
                <p className="text-[11px] text-text-secondary mt-0.5">
                  Error Level Analysis highlights quantization and compression divergence between original sensor pixels and edited regions.
                </p>
              </div>

              {/* View Mode Toggle */}
              <div className="flex items-center gap-1 p-1 rounded-xl glass-card self-start sm:self-auto">
                <button
                  onClick={() => setViewMode('side-by-side')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    viewMode === 'side-by-side' ? 'bg-[#1687FF] text-white' : 'text-text-secondary hover:text-white'
                  }`}
                >
                  Side-by-Side
                </button>
                <button
                  onClick={() => setViewMode('ela-only')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    viewMode === 'ela-only' ? 'bg-[#1687FF] text-white' : 'text-text-secondary hover:text-white'
                  }`}
                >
                  ELA Thermal
                </button>
                <button
                  onClick={() => setViewMode('original-only')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    viewMode === 'original-only' ? 'bg-[#1687FF] text-white' : 'text-text-secondary hover:text-white'
                  }`}
                >
                  Original
                </button>
              </div>
            </div>

            {/* Images Container */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(viewMode === 'side-by-side' || viewMode === 'original-only') && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-text-secondary px-1">
                    <span>Source Document Render</span>
                    <span className="font-mono text-[10px]">RGB Stream</span>
                  </div>
                  <div className="aspect-[4/3] rounded-2xl bg-slate-950/80 border border-glass-border overflow-hidden flex items-center justify-center relative">
                    {currentReport.preview_image_base64 ? (
                      <img
                        src={currentReport.preview_image_base64}
                        alt="Document Preview"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="text-center p-6 text-text-secondary text-xs">
                        <FileText className="w-10 h-10 mx-auto mb-2 opacity-50" />
                        <span>Preview not available for this stream</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {(viewMode === 'side-by-side' || viewMode === 'ela-only') && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-text-secondary px-1">
                    <span className="text-[#21D4FD] font-semibold">ELA False-Color Thermal Divergence</span>
                    <span className="font-mono text-[10px] text-amber-400">High Contrast Heatmap</span>
                  </div>
                  <div className="aspect-[4/3] rounded-2xl bg-slate-950/80 border border-glass-border overflow-hidden flex items-center justify-center relative">
                    {currentReport.ela_heatmap_base64 ? (
                      <img
                        src={currentReport.ela_heatmap_base64}
                        alt="ELA Heatmap"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="text-center p-6 text-text-secondary text-xs">
                        <Layers className="w-10 h-10 mx-auto mb-2 opacity-50 text-[#21D4FD]" />
                        <span>Thermal ELA map generation completed without visual buffer</span>
                      </div>
                    )}
                    {currentReport.image_forensics.ela_anomaly_detected && (
                      <div className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-rose-500/80 text-white text-[10px] font-bold backdrop-blur-md">
                        Anomaly Gradient Detected
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Deep Forensic Tabs */}
          <div className="glass-panel rounded-3xl border border-glass-border overflow-hidden">
            {/* Tab Headers */}
            <div className="flex items-center border-b border-glass-border px-4 pt-2 overflow-x-auto">
              <button
                onClick={() => setActiveTab('forensics')}
                className={`py-3 px-4 text-xs font-bold border-b-2 transition-colors whitespace-nowrap flex items-center gap-2 ${
                  activeTab === 'forensics'
                    ? 'border-[#21D4FD] text-[#21D4FD]'
                    : 'border-transparent text-text-secondary hover:text-white'
                }`}
              >
                <Cpu className="w-4 h-4" />
                <span>Signal Metrics</span>
              </button>

              <button
                onClick={() => setActiveTab('pdf')}
                className={`py-3 px-4 text-xs font-bold border-b-2 transition-colors whitespace-nowrap flex items-center gap-2 ${
                  activeTab === 'pdf'
                    ? 'border-[#21D4FD] text-[#21D4FD]'
                    : 'border-transparent text-text-secondary hover:text-white'
                }`}
              >
                <FileCode className="w-4 h-4" />
                <span>Structure & Revisions</span>
              </button>

              <button
                onClick={() => setActiveTab('ocr')}
                className={`py-3 px-4 text-xs font-bold border-b-2 transition-colors whitespace-nowrap flex items-center gap-2 ${
                  activeTab === 'ocr'
                    ? 'border-[#21D4FD] text-[#21D4FD]'
                    : 'border-transparent text-text-secondary hover:text-white'
                }`}
              >
                <Fingerprint className="w-4 h-4" />
                <span>OCR & Field Verification</span>
              </button>

              <button
                onClick={() => setActiveTab('findings')}
                className={`py-3 px-4 text-xs font-bold border-b-2 transition-colors whitespace-nowrap flex items-center gap-2 ${
                  activeTab === 'findings'
                    ? 'border-[#21D4FD] text-[#21D4FD]'
                    : 'border-transparent text-text-secondary hover:text-white'
                }`}
              >
                <Sliders className="w-4 h-4" />
                <span>Structured Findings ({currentReport.findings.length})</span>
              </button>
            </div>

            {/* Tab Content */}
            <div className="p-5 sm:p-6">
              {activeTab === 'forensics' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-4 rounded-2xl glass-card space-y-1">
                    <span className="text-[11px] text-text-secondary">ELA Max Error Divergence</span>
                    <p className="text-lg font-bold text-white">
                      {currentReport.image_forensics.ela_max_divergence?.toFixed(1) || '0.0'}
                    </p>
                    <span className="text-[10px] text-text-secondary">Threshold: &gt; 42.0 indicates splicing</span>
                  </div>

                  <div className="p-4 rounded-2xl glass-card space-y-1">
                    <span className="text-[11px] text-text-secondary">Block Noise Inconsistency</span>
                    <p className="text-lg font-bold text-white">
                      {currentReport.image_forensics.noise_inconsistency_ratio?.toFixed(2) || '1.0'}x
                    </p>
                    <span className="text-[10px] text-text-secondary">Normal range: 1.0x to 1.8x</span>
                  </div>

                  <div className="p-4 rounded-2xl glass-card space-y-1">
                    <span className="text-[11px] text-text-secondary">Copy-Move Cloning</span>
                    <p className={`text-lg font-bold ${currentReport.image_forensics.copy_move_cloning_detected ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {currentReport.image_forensics.copy_move_cloning_detected ? 'Detected' : 'None Detected'}
                    </p>
                    <span className="text-[10px] text-text-secondary">
                      {currentReport.image_forensics.cloned_patches_count || 0} duplicate patches identified
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl glass-card space-y-1">
                    <span className="text-[11px] text-text-secondary">2D FFT Spectral Distribution</span>
                    <p className="text-lg font-bold text-white">
                      {currentReport.ai_generation_probability.toFixed(1)}%
                    </p>
                    <span className="text-[10px] text-text-secondary">Radial power synthetic artifact indicator</span>
                  </div>
                </div>
              )}

              {activeTab === 'pdf' && (
                <div className="space-y-4">
                  {Object.keys(currentReport.structure_findings).length === 0 ? (
                    <p className="text-xs text-text-secondary">No PDF structural layer (image input received).</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-4 rounded-2xl glass-card space-y-2 text-xs">
                        <span className="font-semibold text-[#21D4FD]">Header & Revision Info</span>
                        <div className="flex justify-between py-1 border-b border-glass-border/40">
                          <span className="text-text-secondary">Total Pages:</span>
                          <span className="font-bold text-white">{currentReport.structure_findings.page_count || 1}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-glass-border/40">
                          <span className="text-text-secondary">Incremental %%EOF Updates:</span>
                          <span className={`font-bold ${currentReport.structure_findings.incremental_updates_count > 1 ? 'text-amber-400' : 'text-white'}`}>
                            {currentReport.structure_findings.incremental_updates_count || 1}
                          </span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-glass-border/40">
                          <span className="text-text-secondary">Embedded JS Streams:</span>
                          <span className="font-bold text-white">{currentReport.structure_findings.embedded_javascript ? 'Present (Warning)' : 'None'}</span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-text-secondary">Digital Certificate:</span>
                          <span className="font-bold text-emerald-400">
                            {currentReport.structure_findings.digital_signature_present ? 'Cryptographically Sealed' : 'Unsigned'}
                          </span>
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl glass-card space-y-2 text-xs">
                        <span className="font-semibold text-purple-400">Metadata & Generator Tags</span>
                        <div className="flex justify-between py-1 border-b border-glass-border/40">
                          <span className="text-text-secondary">Producer:</span>
                          <span className="font-mono text-[11px] text-white truncate max-w-[200px]">
                            {currentReport.structure_findings.producer || 'Standard PDF Engine'}
                          </span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-glass-border/40">
                          <span className="text-text-secondary">Creation Date:</span>
                          <span className="font-mono text-[11px] text-white">
                            {currentReport.structure_findings.creation_date || 'N/A'}
                          </span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-glass-border/40">
                          <span className="text-text-secondary">Modification Date:</span>
                          <span className="font-mono text-[11px] text-white">
                            {currentReport.structure_findings.mod_date || 'N/A'}
                          </span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-text-secondary">Extracted Raster Images:</span>
                          <span className="font-bold text-white">{currentReport.structure_findings.image_count || 1}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'ocr' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-2xl glass-card">
                      <span className="text-[10px] uppercase font-bold text-text-secondary">National ID / Aadhaar</span>
                      <p className="text-sm font-mono font-bold text-[#21D4FD] mt-1">
                        {currentReport.ocr_findings.detected_fields?.aadhaar_number || 'None Identified'}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-2xl glass-card">
                      <span className="text-[10px] uppercase font-bold text-text-secondary">PAN Tax Card ID</span>
                      <p className="text-sm font-mono font-bold text-[#21D4FD] mt-1">
                        {currentReport.ocr_findings.detected_fields?.pan_number || 'None Identified'}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-2xl glass-card">
                      <span className="text-[10px] uppercase font-bold text-text-secondary">Passport Number</span>
                      <p className="text-sm font-mono font-bold text-[#21D4FD] mt-1">
                        {currentReport.ocr_findings.detected_fields?.passport_number || 'None Identified'}
                      </p>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-950/80 border border-glass-border">
                    <span className="text-xs font-semibold text-text-secondary block mb-2">
                      Extracted OCR Text Stream (Tesseract)
                    </span>
                    <pre className="text-xs font-mono text-slate-300 whitespace-pre-wrap max-h-48 overflow-y-auto leading-relaxed">
                      {currentReport.ocr_findings.text || 'No machine-readable typography detected.'}
                    </pre>
                  </div>
                </div>
              )}

              {activeTab === 'findings' && (
                <div className="space-y-2.5">
                  {currentReport.findings.map((f, idx) => {
                    const badgeStyles =
                      f.severity === 'critical'
                        ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                        : f.severity === 'warning'
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                        : f.severity === 'success'
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                        : 'border-blue-500/40 bg-blue-500/10 text-blue-300';

                    return (
                      <div
                        key={idx}
                        className={`p-3.5 rounded-2xl border ${badgeStyles} flex items-start justify-between gap-3`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold">{f.title}</span>
                            <span className="text-[9px] uppercase font-extrabold px-1.5 py-0.5 rounded bg-black/40">
                              {f.severity}
                            </span>
                          </div>
                          <p className="text-xs mt-1 text-slate-200/90 leading-relaxed">
                            {f.description}
                          </p>
                          <span className="text-[11px] font-mono text-slate-400 mt-1 block">
                            Evidence: {f.evidence}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Probabilistic Disclaimer */}
          <div className="p-4 rounded-2xl bg-slate-900/40 border border-glass-border/60 flex items-start gap-3 text-xs text-text-secondary">
            <Info className="w-4 h-4 shrink-0 text-[#21D4FD] mt-0.5" />
            <p className="leading-relaxed">
              {currentReport.limitations_disclaimer}
            </p>
          </div>
        </motion.div>
      )}

      {/* Recent Analyzed Documents History */}
      {recentReports.length > 0 && (
        <div className="glass-panel rounded-3xl p-5 border border-glass-border space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
            Recent Forensic Analysis Archive ({recentReports.length})
          </h3>
          <div className="divide-y divide-glass-border/40">
            {recentReports.map((item) => (
              <div
                key={item.document_id}
                onClick={() => setCurrentReport(item)}
                className={`py-3 px-2 flex items-center justify-between cursor-pointer rounded-xl hover:bg-slate-900/50 transition-colors ${
                  currentReport?.document_id === item.document_id ? 'bg-[#1687FF]/10' : ''
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center">
                    <FileText className="w-4 h-4 text-[#21D4FD]" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-white block">{item.filename}</span>
                    <span className="text-[10px] text-text-secondary font-mono">
                      {item.document_id} • Score: {item.authenticity_score}%
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-text-secondary hidden sm:inline">
                    {item.category}
                  </span>
                  <ChevronRight className="w-4 h-4 text-text-secondary" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
