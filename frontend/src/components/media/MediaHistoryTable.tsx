import React, { useState, useEffect } from 'react';
import {
  FileImage,
  Video,
  FileDown,
  Eye,
  Search,
  Filter,
  RefreshCw,
  Clock,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  ChevronRight,
  Database,
  Trash2,
  FileText
} from 'lucide-react';
import { getMediaHistory, getMediaReportPdfUrl, deleteMediaReport } from '../../api';
import { MediaAnalysisReport } from '../../types';

interface MediaHistoryTableProps {
  onSelectReport: (report: MediaAnalysisReport) => void;
  onNotify?: (type: 'success' | 'error' | 'warning' | 'info', title: string, message: string) => void;
}

export const MediaHistoryTable: React.FC<MediaHistoryTableProps> = ({
  onSelectReport,
  onNotify
}) => {
  const [reports, setReports] = useState<MediaAnalysisReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'image' | 'video' | 'document'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const fetchHistory = async () => {
    try {
      setIsRefreshing(true);
      const res = await getMediaHistory(
        100,
        typeFilter === 'all' ? undefined : typeFilter,
        searchQuery || undefined,
        categoryFilter === 'all' ? undefined : categoryFilter
      );
      setReports(res.reports || []);
    } catch (err: any) {
      if (onNotify) onNotify('error', 'History Error', err.message || 'Failed to fetch history.');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [typeFilter, categoryFilter]);

  const handleDelete = async (reportId: string, filename: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm(`Are you sure you want to permanently delete the forensic record for '${filename}'?`)) return;
    try {
      await deleteMediaReport(reportId);
      if (onNotify) onNotify('success', 'Report Deleted', `Report '${reportId}' removed.`);
      fetchHistory();
    } catch (err: any) {
      if (onNotify) onNotify('error', 'Delete Failed', err.message || 'Could not delete report.');
    }
  };

  const filteredReports = reports.filter((r) => {
    if (categoryFilter !== 'all') {
      const matchCat = (r.visual_category || '').toLowerCase() === categoryFilter.toLowerCase()
        || (r.primary_category || '').toLowerCase() === categoryFilter.toLowerCase();
      if (!matchCat) return false;
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      r.filename.toLowerCase().includes(q) ||
      r.dt_id.toLowerCase().includes(q) ||
      r.report_id.toLowerCase().includes(q) ||
      (r.analysis_id && r.analysis_id.toLowerCase().includes(q)) ||
      (r.visual_category && r.visual_category.toLowerCase().includes(q)) ||
      (r.defensible_status && r.defensible_status.toLowerCase().includes(q)) ||
      r.primary_category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      {/* Header & Controls */}
      <div className="glass-panel p-5 rounded-2xl border border-glass-border shadow-glass flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-[#21D4FD]" />
            Media Forensics Analysis History
          </h2>
          <p className="text-xs text-text-secondary mt-0.5">
            Tamper-evident record of all processed images and videos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Type Filter */}
          <div className="flex items-center gap-1 p-1 rounded-xl glass-card border border-glass-border">
            <button
              onClick={() => setTypeFilter('all')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                typeFilter === 'all' ? 'bg-[#21D4FD] text-slate-950 font-bold' : 'text-text-secondary hover:text-white'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setTypeFilter('image')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                typeFilter === 'image' ? 'bg-[#21D4FD] text-slate-950 font-bold' : 'text-text-secondary hover:text-white'
              }`}
            >
              Images
            </button>
            <button
              onClick={() => setTypeFilter('video')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                typeFilter === 'video' ? 'bg-[#21D4FD] text-slate-950 font-bold' : 'text-text-secondary hover:text-white'
              }`}
            >
              Videos
            </button>
            <button
              onClick={() => setTypeFilter('document')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                typeFilter === 'document' ? 'bg-[#21D4FD] text-slate-950 font-bold' : 'text-text-secondary hover:text-white'
              }`}
            >
              Docs
            </button>
          </div>

          {/* Visual Category Filter Dropdown */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl glass-card text-xs text-white border border-glass-border bg-slate-900/80 focus:outline-none focus:border-[#21D4FD]"
          >
            <option value="all">All Content Types</option>
            <option value="Identity document">Identity Document</option>
            <option value="Certificate or official document">Certificate / Official</option>
            <option value="Receipt or invoice">Receipt / Invoice</option>
            <option value="General photograph">General Photograph</option>
            <option value="Screenshot">Screenshot</option>
            <option value="Scanned document">Scanned Document</option>
          </select>

          <button
            onClick={fetchHistory}
            disabled={isRefreshing}
            className="p-2 rounded-xl glass-card text-text-secondary hover:text-white hover:border-[#21D4FD]/50 transition-colors"
            title="Refresh History"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#21D4FD]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 transform -translate-y-1/2 text-text-secondary" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by filename, DT ID (DT-MED-...), or report ID..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/60 border border-glass-border text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#21D4FD]"
        />
      </div>

      {/* Table Card */}
      <div className="glass-panel rounded-2xl border border-glass-border shadow-glass overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-text-secondary">
            Loading past forensics records...
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="p-12 text-center text-xs text-text-secondary space-y-2">
            <Clock className="w-8 h-8 mx-auto text-slate-600 mb-2" />
            <p className="font-semibold text-white">No Forensic Analyses Found</p>
            <p className="max-w-md mx-auto text-[11px]">
              {searchQuery ? 'No records match your query.' : 'Upload an image or video to generate a digital trust report.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/80 border-b border-glass-border text-text-secondary uppercase text-[10px] tracking-wider font-bold">
                <tr>
                  <th className="py-3 px-4">Asset / Type</th>
                  <th className="py-3 px-4">Digital Trust ID</th>
                  <th className="py-3 px-4">Primary Category</th>
                  <th className="py-3 px-4">Trust Score</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Analyzed At</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-glass-border/40">
                {filteredReports.map((r) => {
                  const isImg = r.media_type === 'image';
                  const isSyn = r.primary_category.includes('AI-Generated') || r.primary_category.includes('Synthetic');
                  const isMan = r.primary_category.includes('Manipulated');
                  const isCam = r.primary_category.includes('Camera-Captured');

                  const catClass = isSyn
                    ? 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                    : isMan
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                    : isCam
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                    : 'bg-amber-500/20 text-amber-300 border-amber-500/30';

                  return (
                    <tr
                      key={r.report_id}
                      onClick={() => onSelectReport(r)}
                      className="hover:bg-slate-900/50 transition-colors cursor-pointer group"
                    >
                      {/* Asset & Type */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-[#21D4FD]">
                            {r.media_type === 'video' ? (
                              <Video className="w-4 h-4" />
                            ) : r.media_type === 'document' || r.filename.toLowerCase().endsWith('.pdf') ? (
                              <FileText className="w-4 h-4" />
                            ) : (
                              <FileImage className="w-4 h-4" />
                            )}
                          </div>
                          <div>
                            <span className="font-bold text-white block group-hover:text-[#21D4FD] transition-colors">
                              {r.filename}
                            </span>
                            <span className="text-[10px] text-text-secondary font-mono">
                              {r.file_format} • {(r.file_size_bytes / 1024).toFixed(0)} KB
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Digital Trust ID */}
                      <td className="py-3 px-4 font-mono font-bold text-[#21D4FD]">
                        <div>{r.dt_id}</div>
                        {r.analysis_id && (
                          <div className="text-[9px] text-text-secondary font-mono font-normal">
                            {r.analysis_id}
                          </div>
                        )}
                      </td>

                      {/* Primary & Visual Category */}
                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border inline-block ${catClass}`}>
                            {r.primary_category}
                          </span>
                          {r.visual_category && (
                            <div className="text-[10px] text-cyan-300/80 font-semibold flex items-center gap-1">
                              <span>•</span>
                              <span>{r.visual_category}</span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Trust Score */}
                      <td className="py-3 px-4 font-extrabold text-white">
                        <span className={`font-mono ${
                          r.trust_score >= 75 ? 'text-emerald-400' : r.trust_score >= 50 ? 'text-amber-400' : 'text-rose-400'
                        }`}>
                          {r.trust_score}
                        </span>
                        <span className="text-[10px] text-text-secondary font-normal">/100</span>
                      </td>

                      {/* Review Status */}
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold glass-card text-slate-300 border border-glass-border">
                          {r.review_status}
                        </span>
                      </td>

                      {/* Analyzed At */}
                      <td className="py-3 px-4 text-[11px] text-text-secondary font-mono">
                        {r.created_at}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => onSelectReport(r)}
                            className="p-1.5 rounded-lg glass-card text-text-secondary hover:text-white hover:border-[#21D4FD]/50 transition-colors"
                            title="View Report"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#21D4FD]" />
                          </button>
                          <a
                            href={getMediaReportPdfUrl(r.report_id)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg glass-card text-text-secondary hover:text-white hover:border-emerald-500/50 transition-colors"
                            title="Download Signed PDF"
                          >
                            <FileDown className="w-3.5 h-3.5 text-emerald-400" />
                          </a>
                          <button
                            onClick={(e) => handleDelete(r.analysis_id || r.report_id, r.filename, e)}
                            className="p-1.5 rounded-lg glass-card text-text-secondary hover:text-rose-400 hover:border-rose-500/50 transition-colors"
                            title="Delete Report"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
