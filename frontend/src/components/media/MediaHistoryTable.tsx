import React, { useState, useEffect } from 'react';
import {
  FileImage,
  Video,
  FileDown,
  Eye,
  Search,
  RefreshCw,
  Clock,
  Trash2,
  FileText,
  AlertTriangle,
  WifiOff
} from 'lucide-react';
import { getMediaHistory, getMediaReportPdfUrl, deleteMediaReport, getHistoryCacheScopeUid } from '../../api';
import { getActiveUid, subscribeToUserMediaReports, subscribeToRtdbAnalysisHistory } from '../../firebase';
import { MediaAnalysisReport } from '../../types';
import { readHistorySnapshot } from '../../utils/historyCache';
import { ErrorState } from '../ui/primitives';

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
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fromOfflineCache, setFromOfflineCache] = useState(false);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'image' | 'video' | 'document'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const fetchHistory = async () => {
    try {
      setIsRefreshing(true);
      setLoadError(null);
      const res = await getMediaHistory(
        100,
        typeFilter === 'all' ? undefined : typeFilter,
        searchQuery || undefined,
        categoryFilter === 'all' ? undefined : categoryFilter
      );
      setReports(res.reports || []);
      setFromOfflineCache(false);
      setCachedAt(null);
    } catch (err: any) {
      const msg = err?.message || 'Could not load forensics history.';
      setLoadError(msg);
      const snap = await readHistorySnapshot<MediaAnalysisReport>(getHistoryCacheScopeUid(), 'media_reports');
      if (snap && snap.items.length > 0) {
        setReports(snap.items);
        setFromOfflineCache(true);
        setCachedAt(snap.cachedAt);
      } else {
        setFromOfflineCache(false);
      }
      if (onNotify) onNotify('error', 'History Error', msg);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchHistory();
    const uid = getActiveUid();
    if (!uid) return;
    const mergeReports = (incoming: MediaAnalysisReport[]) => {
      if (incoming.length === 0 || typeFilter !== 'all' || categoryFilter !== 'all' || searchQuery.trim()) {
        return;
      }
      setReports((prev) => {
        const byId = new Map<string, MediaAnalysisReport>();
        for (const r of prev) byId.set(r.report_id, r);
        for (const r of incoming) byId.set(r.report_id, r);
        return Array.from(byId.values()).sort((a, b) =>
          String(b.created_at || '').localeCompare(String(a.created_at || ''))
        );
      });
    };
    const unsubscribeFs = subscribeToUserMediaReports(uid, (liveReports) => {
      mergeReports(liveReports as MediaAnalysisReport[]);
    });
    const unsubscribeRtdb = subscribeToRtdbAnalysisHistory(uid, (rtdbReports) => {
      mergeReports(rtdbReports as MediaAnalysisReport[]);
    });
    return () => {
      unsubscribeFs();
      unsubscribeRtdb();
    };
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
      <div className="glass-panel p-5 rounded-2xl border border-[var(--tx-border)] shadow-glass flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-[var(--tx-text)] flex items-center gap-2">
            <Clock className="w-5 h-5 text-[var(--tx-cta)] shrink-0" />
            <span className="truncate">Media Forensics Analysis History</span>
          </h2>
          <p className="text-xs text-[var(--tx-muted)] mt-0.5">
            Tamper-evident record of all processed images and videos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] max-w-full">
            {(['all', 'image', 'video', 'document'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  typeFilter === t
                    ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                    : 'text-[var(--tx-text)] hover:bg-[var(--tx-highlight)]'
                }`}
              >
                {t === 'all' ? 'All' : t === 'image' ? 'Images' : t === 'video' ? 'Videos' : 'Docs'}
              </button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by content category"
            className="h-9 px-3 rounded-xl glass-input text-xs focus:outline-none cursor-pointer"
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
            type="button"
            onClick={fetchHistory}
            disabled={isRefreshing}
            className="h-9 w-9 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title="Refresh History"
            aria-label="Refresh history"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[var(--tx-cta)]' : ''}`} />
          </button>
        </div>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 transform -translate-y-1/2 text-[var(--tx-muted)] pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by filename, DT ID (DT-MED-...), or report ID..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-input text-xs focus:outline-none"
        />
      </div>

      {loadError && fromOfflineCache && (
        <div
          role="status"
          data-testid="media-history-offline-banner"
          className="glass-panel rounded-2xl p-3.5 border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div className="flex items-center gap-2 min-w-0">
            <WifiOff className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="font-semibold text-[var(--tx-text)]">
              Offline copy (may be outdated){cachedAt ? ` • Last synced ${new Date(cachedAt).toLocaleString()}` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={fetchHistory}
            className="px-3 py-1 rounded-lg tx-btn-primary text-xs font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      <div className="glass-panel rounded-2xl border border-[var(--tx-border)] shadow-glass overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-[var(--tx-muted)]">
            Loading past forensics records...
          </div>
        ) : loadError && reports.length === 0 ? (
          <div className="p-6" data-testid="media-history-error">
            <ErrorState
              title="Could not load forensic history"
              message={loadError}
              onRetry={fetchHistory}
              retryLabel="Retry"
            />
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="p-12 text-center text-xs text-[var(--tx-muted)] space-y-2">
            <Clock className="w-8 h-8 mx-auto mb-2 opacity-60" />
            <p className="font-bold text-[var(--tx-text)]">No Forensic Analyses Found</p>
            <p className="max-w-md mx-auto text-[11px]">
              {searchQuery ? 'No records match your query.' : 'Upload an image or video to generate a digital trust report.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--tx-bg)] border-b border-[var(--tx-border)] text-[var(--tx-text)] uppercase text-[10px] tracking-wider font-bold">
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
              <tbody className="divide-y divide-[color-mix(in_srgb,var(--tx-border)_40%,transparent)]">
                {filteredReports.map((r) => {
                  const isMan = r.primary_category.includes('Manipulated');
                  const isCam = r.primary_category.includes('Camera-Captured');

                  const catClass = isMan
                    ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border-[var(--tx-border)]'
                    : isCam
                    ? 'bg-[var(--tx-highlight)] text-[var(--tx-text)] border-[var(--tx-border)]'
                    : 'tx-badge-warning';

                  return (
                    <tr
                      key={r.report_id}
                      onClick={() => onSelectReport(r)}
                      className="hover:bg-[var(--tx-highlight)] transition-colors cursor-pointer group"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2 rounded-lg bg-[var(--tx-bg)] border border-[var(--tx-border)] text-[var(--tx-cta)] shrink-0">
                            {r.media_type === 'video' ? (
                              <Video className="w-4 h-4" />
                            ) : r.media_type === 'document' || r.filename.toLowerCase().endsWith('.pdf') ? (
                              <FileText className="w-4 h-4" />
                            ) : (
                              <FileImage className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-[var(--tx-text)] block truncate max-w-[220px]">{r.filename}</span>
                            <span className="text-[10px] text-[var(--tx-muted)] font-mono whitespace-nowrap">
                              {r.file_format} • {(r.file_size_bytes / 1024).toFixed(0)} KB
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 font-mono font-bold text-[var(--tx-cta)] whitespace-nowrap">
                        <div>{r.dt_id}</div>
                        {r.analysis_id && (
                          <div className="text-[9px] text-[var(--tx-muted)] font-mono font-normal">
                            {r.analysis_id}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border inline-block whitespace-nowrap ${catClass}`}>
                            {r.primary_category}
                          </span>
                          {r.visual_category && (
                            <div className="text-[10px] text-[var(--tx-muted)] font-semibold flex items-center gap-1 whitespace-nowrap">
                              <span>•</span>
                              <span>{r.visual_category}</span>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 font-extrabold text-[var(--tx-text)] whitespace-nowrap">
                        <span className="font-mono">{r.trust_score}</span>
                        <span className="text-[10px] text-[var(--tx-muted)] font-normal">/100</span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[var(--tx-bg)] text-[var(--tx-text)] border border-[var(--tx-border)] whitespace-nowrap">
                          {r.review_status}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-[11px] text-[var(--tx-muted)] font-mono whitespace-nowrap">
                        {r.created_at}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => onSelectReport(r)}
                            className="h-7 w-7 rounded-lg bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-cta)] inline-flex items-center justify-center transition-colors cursor-pointer"
                            title="View Report"
                            aria-label="View report"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <a
                            href={getMediaReportPdfUrl(r.report_id)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-7 w-7 rounded-lg bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] inline-flex items-center justify-center transition-colors"
                            title="Download Signed PDF"
                            aria-label="Download signed PDF"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={(e) => handleDelete(r.analysis_id || r.report_id, r.filename, e)}
                            className="h-7 w-7 rounded-lg bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-cta)] inline-flex items-center justify-center transition-colors cursor-pointer"
                            title="Delete Report"
                            aria-label="Delete report"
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
