import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  ShieldPlus,
  Award,
  Mail,
  UserCheck,
  LogOut,
  RefreshCw,
  Download,
  Copy,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  FileText,
  ScanFace,
  ShieldCheck,
  Menu,
  X,
  ExternalLink,
  Printer
} from 'lucide-react';
import {
  ApplicantVerificationRecord,
  EmailOutboxItem,
  HealthInfo,
  ToastMessage,
  UserProfile
} from '../../types';
import {
  downloadVerificationCertificatePdf,
  fetchMyEmails,
  fetchMyVerifications,
  getHistoryCacheScopeUid
} from '../../api';
import { readHistorySnapshot } from '../../utils/historyCache';
import { getActiveUid, subscribeToApplicantVerifications } from '../../firebase';
import {
  CardSkeletonList,
  ErrorState,
  GlassCard,
  ThemeToggle,
  ToastContainer,
  TrustXLogo
} from '../ui';
import { OfflineBanner } from '../ui/OfflineBanner';
import { ApplicantVerificationWizard } from './ApplicantVerificationWizard';
import { PublicVerifyView } from './PublicVerifyView';
import { ShareCredentialCard } from './ShareCredentialCard';
import { LiquidTabs } from '../motion';

export type ApplicantTab = 'dashboard' | 'apply' | 'certificate' | 'emails' | 'profile';

interface ApplicantPortalProps {
  userProfile: UserProfile;
  activeUid: string | null;
  health: HealthInfo | null;
  toasts: ToastMessage[];
  onDismissToast: (id: string) => void;
  onNotify: (type: ToastMessage['type'], title: string, message: string) => void;
  onLogout: () => Promise<void>;
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'Verified':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40';
    case 'Rejected':
      return 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/40';
    case 'Action Required':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40';
    case 'Under Review':
    case 'Verification In Progress':
    case 'Submitted':
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40';
    default:
      return 'bg-[var(--tx-highlight)] text-[var(--tx-text)] border-[var(--tx-border)]';
  }
}

export const ApplicantPortal: React.FC<ApplicantPortalProps> = ({
  userProfile,
  activeUid,
  health,
  toasts,
  onDismissToast,
  onNotify,
  onLogout
}) => {
  const [activeTab, setActiveTab] = useState<ApplicantTab>('dashboard');
  const [verifications, setVerifications] = useState<ApplicantVerificationRecord[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<ApplicantVerificationRecord | null>(null);
  const [editingDraft, setEditingDraft] = useState<ApplicantVerificationRecord | null>(null);
  const [emails, setEmails] = useState<EmailOutboxItem[]>([]);
  const [smtpConfigured, setSmtpConfigured] = useState<boolean>(false);
  const [selectedEmail, setSelectedEmail] = useState<EmailOutboxItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fromOfflineCache, setFromOfflineCache] = useState(false);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [downloadingCert, setDownloadingCert] = useState(false);
  const [printingCert, setPrintingCert] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showVerifyLookup, setShowVerifyLookup] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [vRes, mRes] = await Promise.allSettled([fetchMyVerifications(), fetchMyEmails()]);
      const mailRes =
        mRes.status === 'fulfilled' ? mRes.value : { emails: [], count: 0, smtp_configured: false };

      if (vRes.status === 'fulfilled') {
        const vList = vRes.value;
        setFromOfflineCache(false);
        setCachedAt(null);
        if (vList.length > 0) {
          setVerifications(vList);
          setSelectedRecord((prev) =>
            prev ? vList.find((v) => v.application_id === prev.application_id) || vList[0] : vList[0]
          );
        } else {
          setVerifications([]);
          setSelectedRecord(null);
        }
      } else {
        const errMsg = vRes.reason?.message || 'Unable to load your verification history right now.';
        const snap = await readHistorySnapshot<ApplicantVerificationRecord>(
          getHistoryCacheScopeUid(),
          'verifications'
        );
        if (snap && snap.items.length > 0) {
          setVerifications(snap.items);
          setSelectedRecord((prev) =>
            prev ? snap.items.find((v) => v.application_id === prev.application_id) || snap.items[0] : snap.items[0]
          );
          setFromOfflineCache(true);
          setCachedAt(snap.cachedAt);
          setLoadError(`Offline copy (may be outdated): ${errMsg}`);
        } else {
          setFromOfflineCache(false);
          setLoadError(errMsg);
        }
      }
      setEmails(mailRes.emails || []);
      setSmtpConfigured(Boolean(mailRes.smtp_configured));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const uid = getActiveUid() || activeUid;
    if (!uid) return;
    const unsub = subscribeToApplicantVerifications(uid, (items) => {
      if (items.length > 0) {
        setVerifications((prev) => {
          // Merge backend records with real-time Firestore status updates
          const byId = new Map<string, ApplicantVerificationRecord>();
          for (const p of prev) byId.set(p.application_id, p);
          for (const raw of items) {
            const rec = raw as ApplicantVerificationRecord;
            if (rec.application_id) {
              byId.set(rec.application_id, { ...(byId.get(rec.application_id) || {}), ...rec });
            }
          }
          const merged = Array.from(byId.values()).sort((a, b) =>
            String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || ''))
          );
          setSelectedRecord((curr) =>
            curr ? merged.find((m) => m.application_id === curr.application_id) || merged[0] : merged[0]
          );
          return merged;
        });
      }
    });
    return () => unsub();
  }, [activeUid]);

  const handleCopy = (label: string, val: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleDownloadCertificate = async (record: ApplicantVerificationRecord) => {
    if (!record.certificate_eligible) {
      onNotify('warning', 'Certificate Unavailable', 'Certificate is issued only after authorized approval.');
      return;
    }
    setDownloadingCert(true);
    try {
      const blob = await downloadVerificationCertificatePdf(record.application_id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TrustX_Certificate_${record.tid || record.application_id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify('success', 'Certificate Downloaded', `Official PDF Certificate ${record.certificate_id} saved.`);
    } catch (err: any) {
      onNotify('error', 'Download Failed', err?.message || 'Unable to download verification certificate.');
    } finally {
      setDownloadingCert(false);
    }
  };

  const handlePrintCertificate = async (record: ApplicantVerificationRecord) => {
    if (!record.certificate_eligible) {
      onNotify('warning', 'Certificate Unavailable', 'Certificate printing is unlocked only after authorized approval.');
      return;
    }
    setPrintingCert(true);
    try {
      const blob = await downloadVerificationCertificatePdf(record.application_id);
      const url = URL.createObjectURL(blob);
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.src = url;
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          window.open(url, '_blank', 'noopener,noreferrer');
        }
        setTimeout(() => {
          iframe.remove();
          URL.revokeObjectURL(url);
        }, 60000);
      };
      document.body.appendChild(iframe);
      onNotify('info', 'Print Ready', `Prepared official certificate ${record.certificate_id || ''} for printing.`);
    } catch (err: any) {
      onNotify('error', 'Print Failed', err?.message || 'Unable to prepare verification certificate for print.');
    } finally {
      setPrintingCert(false);
    }
  };

  const activeApp = selectedRecord || verifications[0] || null;
  const displayTid = activeApp?.tid || userProfile.tid || 'Pending Submission';

  const navItems: Array<{ id: ApplicantTab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Applicant Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'apply', label: 'Identity Verification', icon: <ShieldPlus className="w-4 h-4" /> },
    { id: 'certificate', label: 'Certificate & Token', icon: <Award className="w-4 h-4" /> },
    { id: 'emails', label: 'Official Emails', icon: <Mail className="w-4 h-4" /> },
    { id: 'profile', label: 'My Profile', icon: <UserCheck className="w-4 h-4" /> }
  ];

  if (showVerifyLookup) {
    return (
      <PublicVerifyView
        initialToken={activeApp?.token_id || activeApp?.tid || ''}
        onBackToLogin={() => setShowVerifyLookup(false)}
      />
    );
  }

  return (
    <div
      data-testid="applicant-portal-shell"
      className="h-[100dvh] w-full relative tx-data-shell text-[var(--tx-text)] flex flex-col overflow-hidden"
    >
      <a href="#applicant-main-content" className="tx-skip-link">
        Skip to main content
      </a>
      <OfflineBanner />
      <ToastContainer toasts={toasts} onDismiss={onDismissToast} />

      {/* Header */}
      <header className="sticky top-0 z-40 shrink-0 w-full glass-panel border-b border-[var(--tx-border)] px-3 sm:px-6 py-2.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden min-w-[44px] min-h-[44px] rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] flex items-center justify-center cursor-pointer"
              aria-label="Open applicant menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <TrustXLogo variant="compact" size="md" theme="auto" />
            <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[var(--tx-highlight)] border border-[var(--tx-border)]">
              Applicant Portal
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-[11px] font-mono">
              <span className={`w-2 h-2 rounded-full ${health?.backend_healthy ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              <span>{health?.backend_healthy ? 'Live Verification Ready' : 'Offline Mode'}</span>
            </span>
            <ThemeToggle variant="compact" size="sm" />
            <button
              type="button"
              onClick={onLogout}
              className="px-3 py-1.5 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Layout */}
      <div className="relative z-10 flex-1 flex max-w-7xl w-full mx-auto min-h-0 overflow-hidden">
        {/* Desktop Applicant Sidebar */}
        <aside className="hidden md:flex w-64 shrink-0 flex-col py-4 pl-4 pr-2">
          <div className="glass-panel rounded-2xl h-full p-3 flex flex-col justify-between border border-[var(--glass-border)]">
            <div className="space-y-1.5">
              <div className="px-2 py-2 border-b border-[var(--tx-border)] mb-2">
                <div className="text-xs font-extrabold truncate">{userProfile.name || 'Applicant'}</div>
                <div className="text-[10px] text-[var(--tx-muted)] truncate">{userProfile.email}</div>
                <div className="mt-1.5 text-[10px] font-mono font-bold text-[var(--tx-cta)] truncate">
                  TID: {displayTid}
                </div>
              </div>

              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      isActive
                        ? 'tx-btn-primary shadow-sm'
                        : 'text-[var(--tx-text)] hover:bg-[var(--tx-highlight)]'
                    }`}
                  >
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-[10px] text-[var(--tx-muted)] space-y-1.5">
              <div className="font-bold text-[var(--tx-text)] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--tx-cta)] shrink-0" aria-hidden="true" />
                <span>AI-Assisted, Human-Decided</span>
              </div>
              <p>
                Your documents and biometrics are isolated to your account. Automated forensic checks provide advisory signals only — every final outcome is decided by a human reviewer.
              </p>
            </div>
          </div>
        </aside>

        {/* Scrollable Workspace */}
        <main
          id="applicant-main-content"
          className="flex-1 h-full overflow-y-auto overflow-x-hidden px-4 lg:px-6 py-4 pb-24 md:pb-8 space-y-5 min-w-0"
        >
          {activeTab === 'dashboard' && (
            <div className="space-y-5">
              <GlassCard className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-lg sm:text-xl font-extrabold">
                    Welcome, {userProfile.name || 'Applicant'}
                  </h1>
                  <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                    Track your identity verification status, TrustX ID (TID), verification token, and official certificate.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={loadData}
                    disabled={loading}
                    className="px-3 py-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDraft(null);
                      setActiveTab('apply');
                    }}
                    className="px-4 py-2 rounded-xl tx-btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldPlus className="w-4 h-4" />
                    <span>New Verification</span>
                  </button>
                </div>
              </GlassCard>

              {loadError && fromOfflineCache && verifications.length > 0 && (
                <div
                  role="status"
                  data-testid="applicant-offline-banner"
                  className="p-3.5 rounded-2xl border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <span className="font-semibold text-[var(--tx-text)]">
                    Offline copy (may be outdated){cachedAt ? ` • Last synced ${new Date(cachedAt).toLocaleString()}` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={loadData}
                    className="px-3 py-1 rounded-lg tx-btn-primary text-xs font-bold cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {loadError && verifications.length === 0 ? (
                <ErrorState
                  title="Unable to load your verification status"
                  message={loadError}
                  onRetry={loadData}
                  retryLabel="Retry loading"
                />
              ) : loading && verifications.length === 0 ? (
                <CardSkeletonList count={3} />
              ) : !activeApp ? (
                <GlassCard className="p-8 text-center space-y-3" data-testid="applicant-empty-state">
                  <FileText className="w-10 h-10 text-[var(--tx-muted)] mx-auto" />
                  <h2 className="text-base font-extrabold">No verification records found.</h2>
                  <p className="text-xs text-[var(--tx-muted)] max-w-md mx-auto">
                    You have not submitted an identity verification application yet. Start your verification to receive your unique TrustX ID (TID) and verification token.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDraft(null);
                      setActiveTab('apply');
                    }}
                    className="px-5 py-2.5 rounded-xl tx-btn-primary text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <ShieldPlus className="w-4 h-4" />
                    <span>Start Identity Verification</span>
                  </button>
                </GlassCard>
              ) : (
                <>
                  {/* Active Application Summary Card */}
                  <GlassCard className="p-5 sm:p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--tx-border)] pb-4">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)]">
                          Active Verification Application
                        </span>
                        <h2 className="text-base sm:text-lg font-extrabold flex items-center gap-2 flex-wrap mt-0.5">
                          <span>{activeApp.credential_type}</span>
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${getStatusBadgeClass(activeApp.status)}`}>
                            {activeApp.status}
                          </span>
                        </h2>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {(activeApp.status === 'Draft' || activeApp.status === 'Action Required') && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingDraft(activeApp);
                              setActiveTab('apply');
                            }}
                            className="px-4 py-2 rounded-xl tx-btn-primary text-xs font-bold cursor-pointer"
                          >
                            {activeApp.status === 'Draft' ? 'Continue Draft' : 'Update & Resubmit'}
                          </button>
                        )}
                        {activeApp.certificate_eligible && (
                          <>
                            <button
                              type="button"
                              disabled={printingCert}
                              onClick={() => handlePrintCertificate(activeApp)}
                              className="px-3.5 py-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              <Printer className="w-4 h-4 text-[var(--tx-cta)]" />
                              <span>{printingCert ? 'Preparing...' : 'Print Certificate'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={downloadingCert}
                              onClick={() => handleDownloadCertificate(activeApp)}
                              className="px-4 py-2 rounded-xl tx-btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              <Download className="w-4 h-4" />
                              <span>{downloadingCert ? 'Generating PDF...' : 'Download Certificate (PDF)'}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Core IDs Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                        <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">TrustX ID (TID)</span>
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <strong className="font-mono text-sm break-all">{activeApp.tid || 'Pending Submission'}</strong>
                          {activeApp.tid && (
                            <button
                              type="button"
                              onClick={() => handleCopy('tid', activeApp.tid!)}
                              className="p-1 rounded hover:bg-[var(--tx-highlight)] cursor-pointer"
                              aria-label="Copy TID"
                            >
                              {copiedKey === 'tid' ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                        <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Verification Token ID</span>
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <strong className="font-mono text-xs break-all">{activeApp.token_id || 'Pending Submission'}</strong>
                          {activeApp.token_id && (
                            <button
                              type="button"
                              onClick={() => handleCopy('token', activeApp.token_id!)}
                              className="p-1 rounded hover:bg-[var(--tx-highlight)] cursor-pointer"
                              aria-label="Copy Token ID"
                            >
                              {copiedKey === 'token' ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                        <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Application ID</span>
                        <strong className="font-mono text-xs block mt-1">{activeApp.application_id}</strong>
                      </div>
                    </div>

                    {/* Stage & Dates Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                        <span className="text-[10px] text-[var(--tx-muted)] flex items-center gap-1">
                          <FileText className="w-3 h-3 text-[var(--tx-cta)]" /> Document Verification
                        </span>
                        <strong className="block mt-1">{activeApp.document_verification_status}</strong>
                      </div>
                      <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                        <span className="text-[10px] text-[var(--tx-muted)] flex items-center gap-1">
                          <ScanFace className="w-3 h-3 text-[var(--tx-cta)]" /> Selfie &amp; Liveness
                        </span>
                        <strong className="block mt-1">{activeApp.selfie_liveness_status}</strong>
                      </div>
                      <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                        <span className="text-[10px] text-[var(--tx-muted)] flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3 text-[var(--tx-cta)]" /> Reviewer Status
                        </span>
                        <strong className="block mt-1">{activeApp.reviewer_status}</strong>
                      </div>
                      <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                        <span className="text-[10px] text-[var(--tx-muted)] flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[var(--tx-cta)]" /> Submission Date
                        </span>
                        <strong className="block mt-1 font-mono text-[11px]">{activeApp.submitted_at || 'Not submitted'}</strong>
                      </div>
                      <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                        <span className="text-[10px] text-[var(--tx-muted)] flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[var(--tx-cta)]" /> Last Updated
                        </span>
                        <strong className="block mt-1 font-mono text-[11px]">{activeApp.updated_at}</strong>
                      </div>
                    </div>

                    {activeApp.applicant_feedback && (
                      <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold">Reviewer Instructions</div>
                          <p className="mt-0.5">{activeApp.applicant_feedback}</p>
                        </div>
                      </div>
                    )}

                    {activeApp.token_id && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--tx-border)] text-xs">
                        <span className="text-[var(--tx-muted)]">
                          Public verification endpoint ready for relying parties.
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowVerifyLookup(true)}
                          className="text-[var(--tx-cta)] font-bold hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <span>Check Token Validity</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </GlassCard>

                  {/* Applications List */}
                  {verifications.length > 1 && (
                    <GlassCard className="p-5 space-y-3">
                      <h3 className="text-sm font-bold">Your Verification Applications ({verifications.length})</h3>
                      <div className="space-y-2">
                        {verifications.map((item) => (
                          <button
                            key={item.application_id}
                            type="button"
                            onClick={() => setSelectedRecord(item)}
                            className={`w-full p-3 rounded-xl border text-left flex flex-wrap items-center justify-between gap-2 transition-colors cursor-pointer ${
                              activeApp?.application_id === item.application_id
                                ? 'bg-[var(--tx-highlight)] border-[var(--tx-cta)]'
                                : 'bg-[var(--tx-bg)] border-[var(--tx-border)] hover:bg-[var(--tx-highlight)]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold">{item.credential_type} • {item.application_id}</div>
                              <div className="text-[11px] font-mono text-[var(--tx-muted)]">
                                TID: {item.tid || 'Draft'} • Updated {item.updated_at}
                              </div>
                            </div>
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getStatusBadgeClass(item.status)}`}>
                              {item.status}
                            </span>
                          </button>
                        ))}
                      </div>
                    </GlassCard>
                  )}
                </>
              )}
            </div>
          )}

          {activeTab === 'apply' && (
            <ApplicantVerificationWizard
              applicantNameDefault={userProfile.name}
              applicantEmailDefault={userProfile.email}
              initialDraft={editingDraft}
              onDraftSaved={(draft) => {
                setVerifications((prev) => [draft, ...prev.filter((v) => v.application_id !== draft.application_id)]);
                setSelectedRecord(draft);
              }}
              onSubmitted={(record) => {
                setVerifications((prev) => [record, ...prev.filter((v) => v.application_id !== record.application_id)]);
                setSelectedRecord(record);
                setEditingDraft(null);
                onNotify('success', 'Application Submitted', `TID ${record.tid} generated. Status: ${record.status}.`);
                fetchMyEmails().then((res) => setEmails(res.emails || [])).catch(() => {});
              }}
              onNotify={onNotify}
              onCancel={() => {
                setEditingDraft(null);
                setActiveTab('dashboard');
              }}
            />
          )}

          {activeTab === 'certificate' && (
            <div className="space-y-5">
              <GlassCard className="p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--tx-border)] pb-4">
                  <div>
                    <h2 className="text-lg font-extrabold flex items-center gap-2">
                      <Award className="w-5 h-5 text-[var(--tx-cta)]" />
                      <span>Official Digital Identity Verification Certificate</span>
                    </h2>
                    <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                      Certificates are issued strictly after authorized officer verification and approval.
                    </p>
                  </div>
                  {activeApp?.certificate_eligible && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={printingCert}
                        onClick={() => handlePrintCertificate(activeApp)}
                        className="px-3.5 py-2.5 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold flex items-center gap-2 cursor-pointer"
                      >
                        <Printer className="w-4 h-4 text-[var(--tx-cta)]" />
                        <span>{printingCert ? 'Preparing Print...' : 'Print Certificate'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={downloadingCert}
                        onClick={() => handleDownloadCertificate(activeApp)}
                        className="px-4 py-2.5 rounded-xl tx-btn-primary text-xs font-bold flex items-center gap-2 cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>{downloadingCert ? 'Preparing PDF...' : 'Download Official PDF Certificate'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {!activeApp ? (
                  <p className="text-xs text-[var(--tx-muted)]">No verification records found.</p>
                ) : activeApp.certificate_eligible ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                      <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Certificate ID</span>
                      <strong className="font-mono text-sm">{activeApp.certificate_id}</strong>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                      <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Verified Name</span>
                      <strong className="text-sm">{activeApp.applicant_name}</strong>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                      <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">TrustX ID (TID)</span>
                      <strong className="font-mono">{activeApp.tid}</strong>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                      <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Verification Token Reference</span>
                      <strong className="font-mono">{activeApp.token_id}</strong>
                    </div>
                    <div className="sm:col-span-2 p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                      <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Digital Integrity SHA-256 Hash</span>
                      <strong className="font-mono text-[11px] break-all">{activeApp.certificate_hash}</strong>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs flex items-start gap-2.5">
                    <Clock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold">Certificate Not Yet Issued</div>
                      <p className="mt-0.5 text-[var(--tx-muted)]">
                        Current application status is <strong>{activeApp.status}</strong>. Your official PDF certificate with QR verification code will be unlocked automatically once an authorized officer approves your verification.
                      </p>
                    </div>
                  </div>
                )}
              </GlassCard>

              {(activeApp?.token_id || activeApp?.tid) && (
                <ShareCredentialCard
                  token={activeApp.token_id || activeApp.tid || ''}
                  certId={activeApp.certificate_id || undefined}
                  onNotify={onNotify}
                />
              )}

              <PublicVerifyView
                embedded={true}
                initialToken={activeApp?.token_id || activeApp?.tid || ''}
                initialCertId={activeApp?.certificate_id || undefined}
              />
            </div>
          )}

          {activeTab === 'emails' && (
            <div className="space-y-4">
              <GlassCard className="p-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold flex items-center gap-2">
                    <Mail className="w-5 h-5 text-[var(--tx-cta)]" />
                    <span>Official TrustX AI Email Communications</span>
                  </h2>
                  <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                    Branded letterhead dispatches for registration, submission, document checks, and certification events.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadData}
                  className="px-3 py-2 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>
              </GlassCard>

              {loadError && (
                <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2" role="alert">
                  <span>{loadError}</span>
                  <button
                    type="button"
                    onClick={loadData}
                    className="px-2.5 py-1 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[11px] font-bold cursor-pointer shrink-0"
                  >
                    Retry
                  </button>
                </div>
              )}

              {!smtpConfigured && (
                <div
                  data-testid="email-delivery-pending-banner"
                  className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs flex items-start gap-2.5"
                >
                  <Clock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">SMTP Not Configured — Delivery Pending in Audit Outbox</div>
                    <p className="text-[var(--tx-muted)] mt-0.5">
                      Official TrustX AI letterhead emails are generated and preserved here with status{' '}
                      <span className="font-mono font-semibold">delivery_pending</span> until server{' '}
                      <span className="font-mono">SMTP_HOST</span> credentials are configured.
                    </p>
                  </div>
                </div>
              )}

              {emails.length === 0 ? (
                <GlassCard className="p-8 text-center text-xs text-[var(--tx-muted)]">
                  No email dispatches recorded for your account yet.
                </GlassCard>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-5 space-y-2">
                    {emails.map((mail) => (
                      <button
                        key={mail.email_id}
                        type="button"
                        onClick={() => setSelectedEmail(mail)}
                        className={`w-full p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                          selectedEmail?.email_id === mail.email_id
                            ? 'bg-[var(--tx-highlight)] border-[var(--tx-cta)]'
                            : 'glass-card hover:bg-[var(--tx-highlight)] border-[var(--tx-border)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                            {mail.verification_status || mail.event_type}
                          </span>
                          <span className="text-[10px] text-[var(--tx-muted)] font-mono">{mail.sent_at}</span>
                        </div>
                        <div className="text-xs font-bold mt-1.5">{mail.subject}</div>
                        <div className="text-[10px] text-[var(--tx-muted)] mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded font-mono font-semibold ${
                              mail.delivery_status === 'sent'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : mail.delivery_status === 'delivery_failed'
                                  ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {mail.delivery_status}
                          </span>
                          <span>
                            {mail.delivery_status === 'sent'
                              ? 'Delivered via SMTP'
                              : mail.delivery_status === 'delivery_failed'
                                ? 'Delivery Failed'
                                : 'Queued in Outbox'}
                          </span>
                          {mail.delivery_attempts && mail.delivery_attempts > 1
                            ? ` • Attempt #${mail.delivery_attempts}`
                            : ''}
                        </div>
                        {mail.last_error && (
                          <div className="text-[10px] text-red-600 dark:text-red-300 mt-1 truncate">
                            {mail.last_error}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                  <div className="lg:col-span-7">
                    <GlassCard className="p-4">
                      {selectedEmail ? (
                        <div className="space-y-3">
                          <div className="text-xs font-bold border-b border-[var(--tx-border)] pb-2">
                            {selectedEmail.subject}
                          </div>
                          <iframe
                            title={selectedEmail.subject}
                            srcDoc={selectedEmail.html_body}
                            sandbox=""
                            className="w-full h-[460px] rounded-xl border border-[var(--tx-border)] bg-white"
                          />
                        </div>
                      ) : (
                        <div className="py-16 text-center text-xs text-[var(--tx-muted)]">
                          Select an email notification on the left to view the official TrustX AI letterhead message.
                        </div>
                      )}
                    </GlassCard>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <GlassCard className="p-6 space-y-4 max-w-2xl">
              <h2 className="text-lg font-extrabold">Applicant Account Profile</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                  <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Full Name</span>
                  <strong className="text-sm">{userProfile.name}</strong>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                  <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Email Address</span>
                  <strong className="text-sm break-all">{userProfile.email}</strong>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                  <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Portal Role</span>
                  <strong>{userProfile.role}</strong>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                  <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">TrustX ID (TID)</span>
                  <strong className="font-mono">{displayTid}</strong>
                </div>
              </div>
              <div className="pt-2 border-t border-[var(--tx-border)] flex flex-wrap items-center justify-between gap-3">
                <ThemeToggle variant="segmented" size="sm" />
                <button
                  type="button"
                  onClick={onLogout}
                  className="px-4 py-2 rounded-xl tx-btn-primary text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </GlassCard>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Applicant mobile navigation"
        className="fixed bottom-0 inset-x-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom,0px),0.65rem)] pt-1 md:hidden flex justify-center pointer-events-none"
      >
        <div className="pointer-events-auto max-w-md w-full flex justify-center">
          <LiquidTabs
            ariaLabel="Applicant portal navigation"
            layout="compact"
            layoutId="applicant-bottom-nav-pill"
            activeTab={activeTab}
            onChange={setActiveTab}
            tabs={navItems.slice(0, 4).map((item) => ({
              id: item.id,
              label: item.id === 'dashboard' ? 'Home' : item.id === 'apply' ? 'Verify' : item.id === 'certificate' ? 'Cert' : 'Emails',
              icon: item.icon,
            }))}
            className="w-full justify-between shadow-xl"
          />
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-md flex">
          <div className="w-72 max-w-[85vw] h-full glass-panel border-r border-[var(--glass-border)] p-4 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--tx-border)]">
                <TrustXLogo variant="compact" size="sm" theme="auto" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg bg-[var(--tx-bg)] border border-[var(--tx-border)]"
                  aria-label="Close menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
                    activeTab === item.id ? 'tx-btn-primary' : 'hover:bg-[var(--tx-highlight)]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="w-full py-2.5 rounded-xl tx-btn-primary text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}
    </div>
  );
};
