import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  fetchHealth,
  fetchConfig,
  fetchCases,
  fetchDashboardSummary,
  updateConfig,
  submitCaseDecision,
  isApplicantRole,
  isOfficerRole,
  getHistoryCacheScopeUid
} from './api';
import { readHistorySnapshot } from './utils/historyCache';
import {
  getActiveUid,
  subscribeToUserCases,
  subscribeToRtdbNotifications,
  subscribeToRtdbUserSettings,
  saveUserSettingsToRtdb
} from './firebase';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  CaseRecord,
  HealthInfo,
  ReviewAction,
  RiskTier,
  AlertItem,
  UserProfile,
  ToastMessage,
  DetectionModule,
  DashboardSummary,
  AuthUser,
  MediaAnalysisReport
} from './types';

// Layout Components
import {
  DesktopHeader,
  DesktopSidebar,
  NavTab,
  MobileHeader,
  BottomNavigation,
  MobileTab,
  MobileDrawer,
  NotificationDrawer
} from './components/layout';

// Dashboard Components
import {
  TrustScoreGauge,
  MetricCard,
  TrustTrendChart,
  DetectionModules,
  QuickActions,
  RecentAlerts,
  ComplianceSecurity
} from './components/dashboard';

// Lazy-loaded Heavy Officer & Secondary Views (Code Splitting)
const CaseDetailModal = React.lazy(() => import('./components/cases/CaseDetailModal').then((m) => ({ default: m.CaseDetailModal })));
const OfficerVerificationsPanel = React.lazy(() => import('./components/cases/OfficerVerificationsPanel').then((m) => ({ default: m.OfficerVerificationsPanel })));
const OfficerEmailsPanel = React.lazy(() => import('./components/cases/OfficerEmailsPanel').then((m) => ({ default: m.OfficerEmailsPanel })));
const VerificationForm = React.lazy(() => import('./components/verification/VerificationForm').then((m) => ({ default: m.VerificationForm })));
const DigiLockerModal = React.lazy(() => import('./components/verification/DigiLockerModal').then((m) => ({ default: m.DigiLockerModal })));
const DocumentAnalysisView = React.lazy(() => import('./components/documents/DocumentAnalysisView').then((m) => ({ default: m.DocumentAnalysisView })));
const AIEngineView = React.lazy(() => import('./components/ai/AIEngineView').then((m) => ({ default: m.AIEngineView })));
const AuditChainViewer = React.lazy(() => import('./components/ai/AuditChainViewer').then((m) => ({ default: m.AuditChainViewer })));
const ReportsView = React.lazy(() => import('./components/views/ReportsView').then((m) => ({ default: m.ReportsView })));
const SettingsView = React.lazy(() => import('./components/views/SettingsView').then((m) => ({ default: m.SettingsView })));
const NotFoundPage = React.lazy(() => import('./components/views/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const MediaReportView = React.lazy(() => import('./components/media/MediaReportView').then((m) => ({ default: m.MediaReportView })));
const MediaHistoryTable = React.lazy(() => import('./components/media/MediaHistoryTable').then((m) => ({ default: m.MediaHistoryTable })));
const UnifiedMediaDocumentAnalysisView = React.lazy(() =>
  import('./components/analysis/UnifiedMediaDocumentAnalysisView').then((m) => ({ default: m.UnifiedMediaDocumentAnalysisView }))
);

// Lightweight Always-Needed Overview Components & Portal Shell
import { CaseTable } from './components/cases/CaseTable';
import { ApplicantPortal } from './components/applicant/ApplicantPortal';
import { PublicVerifyView } from './components/applicant/PublicVerifyView';
import { CommandPalette } from './components/layout/CommandPalette';

// Dedicated Liquid-Glass Authentication Container
import { AuthContainer } from './components/auth';

// UI Primitives
import { ToastContainer, GlassCard, ExitConfirmModal, TrustXLogo, TrustXIntro, AmbientBackground, CardSkeletonList, EmptyState, ErrorState, TierBadge, StatusBadge } from './components/ui';
import { OfflineBanner } from './components/ui/OfflineBanner';
import { LiquidGlassProvider } from './components/motion';

const LazyMotionDemoPage = React.lazy(() => import('./components/motion/MotionDemoPage'));

// Icons
import {
  ShieldCheck,
  Smartphone,
  Monitor,
  Sparkles,
  RefreshCw,
  Sliders,
  CheckCircle2,
  Calendar,
  Lock,
  ArrowRight,
  Layers,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  FileCheck2,
  ExternalLink,
  WifiOff,
  Cpu,
  Database
} from 'lucide-react';

function AppShell() {
  const {
    authStatus,
    isAuthenticated,
    authChecking,
    authError,
    profileError,
    userProfile,
    rtdbConnected,
    activeUid,
    completeAuthSession,
    updateLocalProfile,
    logout,
    retryAuth,
    retryProfileSync
  } = useAuth();
  const [casesError, setCasesError] = useState<string | null>(null);
  const [casesFromCache, setCasesFromCache] = useState<boolean>(false);
  const [casesCachedAt, setCasesCachedAt] = useState<string | null>(null);
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return sessionStorage.getItem('trustx_intro_seen') !== 'true';
    } catch {
      return false;
    }
  });

  // Navigation State & History Stack
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileTab, setMobileTab] = useState<MobileTab>('overview');
  const [navHistory, setNavHistory] = useState<NavTab[]>(['overview']);
  const [isExitModalOpen, setIsExitModalOpen] = useState(false);
  const lastBackPressRef = useRef<number>(0);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem('trustx_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleSidebarCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('trustx_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  // Mobile Dashboard Collapsible Detection Details
  const [showMobileDetectionDetails, setShowMobileDetectionDetails] = useState(false);

  // Viewport mode: natural responsive vs dedicated simulated mobile frame on desktop
  const [viewportMode, setViewportMode] = useState<'responsive' | 'mobile-sim'>('responsive');

  // Automatically reset viewportMode to 'responsive' on screens < 1024px to prevent nested device frames
  useEffect(() => {
    const handleResize = () => {
      if (typeof window !== 'undefined' && window.innerWidth < 1024 && viewportMode === 'mobile-sim') {
        setViewportMode('responsive');
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [viewportMode]);

  // Data State
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [selectedCase, setSelectedCase] = useState<CaseRecord | null>(null);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [config, setConfig] = useState<any>(null);
  const [dashboardSummary, setDashboardSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [selectedMediaReport, setSelectedMediaReport] = useState<MediaAnalysisReport | null>(null);
  const lastAnalyzedFileRef = useRef<File | null>(null);

  // Search and Alerts
  const [searchQuery, setSearchQuery] = useState('');
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [caseStatusFilterPreset, setCaseStatusFilterPreset] = useState<string>('ALL');
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isDigiLockerOpen, setIsDigiLockerOpen] = useState(false);

  useEffect(() => {
    const handleGlobalShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalShortcut);
    return () => window.removeEventListener('keydown', handleGlobalShortcut);
  }, []);

  // Toast Notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Real-time Firestore cases subscription per authenticated user
  const decisionInFlightRef = useRef<Set<string>>(new Set());

  // Dynamic Real-Time Alerts Feed derived from live cases and system gateway status
  const [customAlerts, setCustomAlerts] = useState<AlertItem[]>([]);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<Set<string>>(new Set());
  const alerts: AlertItem[] = useMemo(() => {
    const seenIds = new Set<string>();
    const seenKeys = new Set<string>();
    const result: AlertItem[] = [];
    const pushUnique = (item: AlertItem) => {
      if (dismissedAlertIds.has(item.id) || seenIds.has(item.id)) return;
      const key = `${item.type}:${item.title}:${item.caseId || item.message}`;
      if (seenKeys.has(key)) return;
      seenIds.add(item.id);
      seenKeys.add(key);
      result.push(item);
    };

    for (const a of customAlerts) pushUnique(a);
    for (const c of cases.slice(0, 8)) {
      const score = c.assessment?.digital_trust_score ?? 0;
      const tier = c.assessment?.risk_tier;
      if (c.status === 'REJECTED' || tier === 'CRITICAL_ANOMALY' || tier === 'HIGH_RISK_FLAG') {
        pushUnique({
          id: `live-alert-${c.case_id}`,
          type: 'critical',
          title: 'High-Risk Document / Identity Anomaly',
          message: `${c.applicant_name || c.case_id}: Trust score ${score.toFixed(1)} (${tier}).`,
          timestamp: c.created_at ? new Date(c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Live',
          caseId: c.case_id
        });
      } else if (c.status === 'APPROVED') {
        pushUnique({
          id: `live-alert-${c.case_id}`,
          type: 'success',
          title: 'Verification Successfully Certified',
          message: `${c.applicant_name || c.case_id}: Trust certified (${score.toFixed(1)}/100).`,
          timestamp: c.decision_timestamp ? new Date(c.decision_timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Live',
          caseId: c.case_id
        });
      }
    }
    if (health) {
      pushUnique({
        id: 'live-gateway-digilocker',
        type: 'info',
        title: 'DigiLocker Gateway Synced',
        message: 'Institutional attestation adapter status active and synchronized.',
        timestamp: 'Live'
      });
    }
    return result;
  }, [cases, health, customAlerts, dismissedAlertIds]);

  // Real-time Firestore cases + RTDB notifications & user settings subscriptions (Officer portal)
  const isApplicant = isApplicantRole(userProfile.role) || !isOfficerRole(userProfile.role);

  useEffect(() => {
    if (!isAuthenticated || isApplicant) return;

    const uid = getActiveUid() || activeUid;
    if (!uid) return;

    const unsubCases = subscribeToUserCases(uid, (liveCases) => {
      setCasesError(null);
      if (liveCases.length > 0) {
        setCases(liveCases);
      }
    });

    const unsubNotifs = subscribeToRtdbNotifications(uid, (items) => {
      if (items.length === 0) return;
      setCustomAlerts((prev) => {
        const map = new Map<string, AlertItem>();
        for (const existing of prev) map.set(existing.id, existing);
        for (const item of items.slice(0, 10)) {
          map.set(`rtdb-${item.notificationId}`, {
            id: `rtdb-${item.notificationId}`,
            type: (item.type === 'critical' || item.type === 'error' ? 'critical' : item.type === 'warning' ? 'warning' : item.type === 'success' ? 'success' : 'info') as AlertItem['type'],
            title: item.title,
            message: item.message,
            timestamp: item.createdAt ? new Date(Number(item.createdAt)).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Live'
          });
        }
        return Array.from(map.values()).slice(0, 15);
      });
    });

    const unsubSettings = subscribeToRtdbUserSettings(uid, (remoteSettings) => {
      if (remoteSettings && remoteSettings.weights) {
        setConfig((prev: any) => ({ ...(prev || {}), ...remoteSettings }));
      }
    });

    return () => {
      try {
        unsubCases();
        unsubNotifs();
        unsubSettings();
      } catch (err) {
        console.warn('[Realtime] Listener cleanup error:', err);
      }
    };
  }, [isAuthenticated, isApplicant, activeUid]);

  // Public verification route state (/verify or ?token=...)
  const [publicVerifyToken, setPublicVerifyToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const path = window.location.pathname || '';
    const params = new URLSearchParams(window.location.search || '');
    if (path.startsWith('/verify')) {
      const pathSeg = path.replace(/^\/verify\/?/, '').trim();
      return params.get('token') || params.get('id') || params.get('tid') || pathSeg || '';
    }
    return null;
  });

  // Enforce role-based URL path separation between Applicant Portal and Officer Portal
  useEffect(() => {
    if (typeof window === 'undefined' || !isAuthenticated || publicVerifyToken !== null) return;
    const path = window.location.pathname || '/';
    if (isApplicant) {
      if (path.startsWith('/officer')) {
        addToast('error', 'Access Denied', 'Applicant accounts cannot access Officer/Reviewer pages.');
      }
      if (!path.startsWith('/applicant')) {
        try {
          window.history.replaceState(window.history.state, '', '/applicant');
        } catch {}
      }
    } else if (!isApplicant && userProfile.role) {
      if (path.startsWith('/applicant')) {
        try {
          window.history.replaceState(window.history.state, '', '/officer');
        } catch {}
      }
    }
  }, [isAuthenticated, isApplicant, userProfile.role, publicVerifyToken]);

  // Ref for primary scrollable container (called unconditionally at top level)
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const lastAuthedLoadRef = useRef<string | null>(null);

  // Initial Data Load & cross-device session restore sync
  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      lastAuthedLoadRef.current = null;
      return;
    }
    const uidKey = `${isApplicant ? 'applicant' : 'officer'}:${activeUid || 'authenticated'}`;
    if (lastAuthedLoadRef.current !== uidKey) {
      lastAuthedLoadRef.current = uidKey;
      void loadPortalData(true, userProfile.role);
    }
  }, [isAuthenticated, isApplicant, activeUid, userProfile.role]);

  // Automatically scroll to top on route / tab change (called unconditionally at top level)
  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [activeTab, mobileTab]);

  const handleAuthSuccess = (user: AuthUser, portalRole?: 'applicant' | 'reviewer') => {
    const userIsApplicant =
      portalRole === 'applicant' || isApplicantRole(user.role);
    const normalizedUser: AuthUser = userIsApplicant && !isApplicantRole(user.role)
      ? { ...user, role: 'Applicant' }
      : user;
    completeAuthSession(normalizedUser);
    const nextUidKey = `${userIsApplicant ? 'applicant' : 'officer'}:${normalizedUser.id || 'authenticated'}`;
    lastAuthedLoadRef.current = nextUidKey;
    setIsMobileDrawerOpen(false);
    setSelectedCase(null);
    setSelectedMediaReport(null);
    if (!userIsApplicant) {
      setActiveTab('overview');
      setMobileTab('overview');
      setNavHistory(['overview']);
    }
    addToast('success', 'Authentication Successful', `Welcome, ${normalizedUser.full_name}. Session verified.`);
    void loadPortalData(true, normalizedUser.role);
  };

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      setCases([]);
      setSelectedCase(null);
      setSelectedMediaReport(null);
      setCustomAlerts([]);
      setCasesError(null);
      addToast('info', 'Session Terminated', 'You have been safely signed out.');
    }
  };

  const addToast = (type: ToastMessage['type'], title: string, message: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => {
      const isDuplicate = prev.some(
        (t) => t.type === type && t.title === title && t.message === message
      );
      if (isDuplicate) {
        return prev;
      }
      return [...prev, { id, type, title, message }];
    });
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const loadPortalData = async (authOverride?: boolean, roleOverride?: string) => {
    const effectiveAuth = authOverride ?? isAuthenticated;
    const effectiveRole = roleOverride ?? userProfile.role;
    const effectiveApplicant =
      effectiveRole.trim().toLowerCase() === 'applicant';

    setLoading(true);
    setBackendError(null);
    try {
      if (!effectiveAuth || effectiveApplicant) {
        const h = await fetchHealth().catch((err) => {
          setBackendError(err.message || 'Unable to connect to TrustX AI backend');
          return null;
        });
        setHealth(h);
        if (effectiveApplicant) {
          setCases([]);
          setConfig(null);
          setDashboardSummary(null);
        }
        return;
      }

      const [hRes, cRes, csRes, dashRes] = await Promise.allSettled([
        fetchHealth(),
        fetchConfig(),
        fetchCases(),
        fetchDashboardSummary()
      ]);

      if (hRes.status === 'fulfilled') {
        setHealth(hRes.value);
      } else {
        setBackendError(hRes.reason?.message || 'Unable to connect to TrustX AI backend');
        setHealth(null);
      }

      setConfig(cRes.status === 'fulfilled' ? cRes.value : null);

      if (csRes.status === 'fulfilled') {
        setCases(csRes.value);
        setCasesError(null);
        setCasesFromCache(false);
        setCasesCachedAt(null);
      } else {
        const msg = csRes.reason?.message || 'Could not load cases from backend.';
        setCasesError(msg);
        const snap = await readHistorySnapshot<CaseRecord>(getHistoryCacheScopeUid(), 'cases');
        if (snap && snap.items.length > 0) {
          setCases(snap.items);
          setCasesFromCache(true);
          setCasesCachedAt(snap.cachedAt);
        } else {
          setCasesFromCache(false);
        }
      }

      setDashboardSummary(dashRes.status === 'fulfilled' ? dashRes.value : null);
    } catch (err: any) {
      setBackendError(err.message || 'Error communicating with forensic backend.');
    } finally {
      setLoading(false);
    }
  };

  const loadInitialData = async () => {
    await loadPortalData();
  };

  const handleRefreshCases = async () => {
    setIsRefreshing(true);
    try {
      const [cs, h, dash] = await Promise.all([
        fetchCases(),
        fetchHealth().catch(() => null),
        fetchDashboardSummary().catch(() => null)
      ]);
      setCases(cs);
      setCasesError(null);
      setCasesFromCache(false);
      setCasesCachedAt(null);
      if (h) {
        setHealth(h);
        setBackendError(null);
      }
      if (dash) setDashboardSummary(dash);
      addToast('info', 'Queue Synchronized', `Fetched ${cs.length} cases from live database.`);
    } catch (err: any) {
      const msg = err?.message || 'Could not load cases from backend.';
      setCasesError(msg);
      addToast('error', 'Queue Refresh Failed', msg);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSaveConfig = async (newConf: any) => {
    try {
      const res = await updateConfig(newConf);
      setConfig(res.config);
      const uid = getActiveUid() || activeUid;
      if (uid) {
        saveUserSettingsToRtdb(uid, res.config || newConf).catch(() => {});
      }
      addToast('success', 'Configuration Updated', 'Multi-modal fusion weights saved to backend & RTDB.');
    } catch (err: any) {
      addToast('error', 'Update Failed', err.message || 'Could not update configuration');
    }
  };

  const handleSubmitDecision = async (
    caseId: string,
    decision: ReviewAction,
    reviewerId: string,
    reviewerNotes: string
  ) => {
    if (decisionInFlightRef.current.has(caseId)) {
      return;
    }
    decisionInFlightRef.current.add(caseId);
    try {
      const updated = await submitCaseDecision(caseId, decision, reviewerId, reviewerNotes);
      setSelectedCase(updated);
      setCases((prev) => prev.map((c) => (c.case_id === caseId ? updated : c)));
      const h = await fetchHealth().catch(() => null);
      if (h) setHealth(h);

      addToast(
        decision === 'APPROVED' ? 'success' : decision === 'REJECTED' ? 'error' : 'warning',
        'Decision Recorded',
        `Case ${caseId} updated to ${decision}. Sealed into cryptographic audit ledger.`
      );
    } finally {
      decisionInFlightRef.current.delete(caseId);
    }
  };

  const syncMobileTab = (tab: NavTab) => {
    if (
      tab === 'overview' ||
      tab === 'media-authenticity' ||
      tab === 'intake' ||
      tab === 'cases' ||
      tab === 'ai-engine'
    ) {
      setMobileTab(tab);
    } else {
      setMobileTab('more');
    }
  };

  const navigateToTab = (tab: NavTab) => {
    if (tab === activeTab) return;

    // Push new history state so browser Back button navigates back to previous tab
    try {
      const currentDepth = (window.history.state?.depth ?? 0) + 1;
      window.history.pushState({ trustx: true, tab, depth: currentDepth }, '');
    } catch {}

    setNavHistory((prev) => {
      if (prev[prev.length - 1] === tab) return prev;
      return [...prev, tab];
    });
    setActiveTab(tab);
    syncMobileTab(tab);
  };

  const openCaseDetail = (caseRecord: CaseRecord) => {
    try {
      const currentDepth = (window.history.state?.depth ?? 0) + 1;
      window.history.pushState(
        { trustx: true, tab: activeTab, overlay: 'case-detail', caseId: caseRecord.case_id, depth: currentDepth },
        ''
      );
    } catch {}
    setSelectedCase(caseRecord);
  };

  const closeCaseDetail = () => {
    if (window.history.state?.overlay === 'case-detail') {
      window.history.back();
    } else {
      setSelectedCase(null);
    }
  };

  const openMediaReport = (report: MediaAnalysisReport) => {
    try {
      const currentDepth = (window.history.state?.depth ?? 0) + 1;
      window.history.pushState(
        { trustx: true, tab: activeTab, overlay: 'media-report', reportId: report.report_id, depth: currentDepth },
        ''
      );
    } catch {}
    setSelectedMediaReport(report);
  };

  const closeMediaReport = () => {
    if (window.history.state?.overlay === 'media-report') {
      window.history.back();
    } else {
      setSelectedMediaReport(null);
    }
  };

  const openDigiLocker = () => {
    try {
      const currentDepth = (window.history.state?.depth ?? 0) + 1;
      window.history.pushState(
        { trustx: true, tab: activeTab, overlay: 'digilocker', depth: currentDepth },
        ''
      );
    } catch {}
    setIsDigiLockerOpen(true);
  };

  const closeDigiLocker = () => {
    if (window.history.state?.overlay === 'digilocker') {
      window.history.back();
    } else {
      setIsDigiLockerOpen(false);
    }
  };

  const openNotificationDrawer = () => {
    try {
      const currentDepth = (window.history.state?.depth ?? 0) + 1;
      window.history.pushState(
        { trustx: true, tab: activeTab, overlay: 'notifications', depth: currentDepth },
        ''
      );
    } catch {}
    setIsNotificationOpen(true);
  };

  const closeNotificationDrawer = () => {
    if (window.history.state?.overlay === 'notifications') {
      window.history.back();
    } else {
      setIsNotificationOpen(false);
    }
  };

  const openMobileDrawer = () => {
    try {
      const currentDepth = (window.history.state?.depth ?? 0) + 1;
      window.history.pushState(
        { trustx: true, tab: activeTab, overlay: 'mobile-drawer', depth: currentDepth },
        ''
      );
    } catch {}
    setIsMobileDrawerOpen(true);
  };

  const closeMobileDrawer = () => {
    if (window.history.state?.overlay === 'mobile-drawer') {
      window.history.back();
    } else {
      setIsMobileDrawerOpen(false);
    }
  };

  const handleAssessmentCompleted = (newCase: CaseRecord) => {
    setCases((prev) => [newCase, ...prev]);
    navigateToTab('cases');
    openCaseDetail(newCase);
    addToast(
      'success',
      'Verification Assessment Complete',
      `Processed ${newCase.applicant_name} (Trust Score: ${newCase.assessment.digital_trust_score.toFixed(1)}).`
    );
  };

  // Sync mobile tab changes to active desktop tab with history tracking
  const handleMobileTabChange = (mTab: MobileTab) => {
    if (mTab === 'more') {
      openMobileDrawer();
      return;
    }
    navigateToTab(mTab as NavTab);
  };

  // Maintain reference to current interactive states for hardware & popstate back handlers
  const appStateRef = useRef({
    isExitModalOpen,
    selectedCase,
    isDigiLockerOpen,
    isNotificationOpen,
    isMobileDrawerOpen,
    selectedMediaReport,
    activeTab,
    navHistory
  });

  useEffect(() => {
    appStateRef.current = {
      isExitModalOpen,
      selectedCase,
      isDigiLockerOpen,
      isNotificationOpen,
      isMobileDrawerOpen,
      selectedMediaReport,
      activeTab,
      navHistory
    };
  }, [
    isExitModalOpen,
    selectedCase,
    isDigiLockerOpen,
    isNotificationOpen,
    isMobileDrawerOpen,
    selectedMediaReport,
    activeTab,
    navHistory
  ]);

  const handleBack = () => {
    // If browser history has an entry pushed by TrustX AI, navigate back to let popstate fire
    if (window.history.state?.trustx && (window.history.state?.depth > 0 || window.history.state?.overlay)) {
      window.history.back();
      return;
    }

    const state = appStateRef.current;

    // 1. If Exit Modal is open, close it
    if (state.isExitModalOpen) {
      setIsExitModalOpen(false);
      return;
    }

    // 2. If Case Detail modal is open, close it
    if (state.selectedCase) {
      setSelectedCase(null);
      return;
    }

    // 3. If selected media report is open, close it
    if (state.selectedMediaReport) {
      setSelectedMediaReport(null);
      return;
    }

    // 4. If DigiLocker modal is open, close it
    if (state.isDigiLockerOpen) {
      setIsDigiLockerOpen(false);
      return;
    }

    // 5. If Notification drawer is open, close it
    if (state.isNotificationOpen) {
      setIsNotificationOpen(false);
      return;
    }

    // 6. If Mobile drawer is open, close it
    if (state.isMobileDrawerOpen) {
      setIsMobileDrawerOpen(false);
      return;
    }

    // 7. If we have nav history and can go back to previous tab
    if (state.navHistory.length > 1) {
      const updatedHistory = [...state.navHistory];
      updatedHistory.pop(); // remove current tab
      const previousTab = updatedHistory[updatedHistory.length - 1];
      setNavHistory(updatedHistory);
      setActiveTab(previousTab);
      syncMobileTab(previousTab);
      return;
    }

    // 8. If activeTab is not overview, go back to overview
    if (state.activeTab !== 'overview') {
      setActiveTab('overview');
      setMobileTab('overview');
      setNavHistory(['overview']);
      return;
    }

    // 9. Root page ('overview'): Double-back to exit logic
    const now = Date.now();
    if (now - lastBackPressRef.current < 2500) {
      lastBackPressRef.current = 0;
      setIsExitModalOpen(true);
    } else {
      lastBackPressRef.current = now;
      addToast('warning', 'Exit TrustX AI', 'Press back button again to exit the application.');
    }
  };

  const handleConfirmExit = async () => {
    setIsExitModalOpen(false);
    try {
      const { App: CapApp } = await import('@capacitor/app');
      await CapApp.exitApp();
      return;
    } catch {
      // Browser environment fallback
    }
    try {
      window.history.go(-2);
    } catch {
      window.close();
    }
    addToast('info', 'Session Exited', 'You have closed your TrustX AI session. You may safely close this tab.');
  };

  // Register native Android hardware back button and browser popstate event listeners
  useEffect(() => {
    let backListenerHandle: { remove: () => void } | null = null;

    const setupBackButton = async () => {
      try {
        const { App: CapApp } = await import('@capacitor/app');
        backListenerHandle = await CapApp.addListener('backButton', () => {
          handleBack();
        });
      } catch {
        // Pure web environment without Capacitor native bridge
      }
    };

    setupBackButton();

    const handlePopState = (event: PopStateEvent) => {
      const state = appStateRef.current;

      // 1. If Exit Modal is open, close it
      if (state.isExitModalOpen) {
        setIsExitModalOpen(false);
        return;
      }

      // 2. If Case Detail modal is open, dismiss it first
      if (state.selectedCase) {
        setSelectedCase(null);
        return;
      }

      // 3. If selected media report is open, dismiss it
      if (state.selectedMediaReport) {
        setSelectedMediaReport(null);
        return;
      }

      // 4. If DigiLocker modal is open, dismiss it
      if (state.isDigiLockerOpen) {
        setIsDigiLockerOpen(false);
        return;
      }

      // 5. If Notification drawer is open, dismiss it
      if (state.isNotificationOpen) {
        setIsNotificationOpen(false);
        return;
      }

      // 6. If Mobile drawer is open, dismiss it
      if (state.isMobileDrawerOpen) {
        setIsMobileDrawerOpen(false);
        return;
      }

      // 7. If history state has a destination tab, sync to it
      if (event.state?.tab && event.state.tab !== state.activeTab) {
        setActiveTab(event.state.tab);
        syncMobileTab(event.state.tab);
        setNavHistory((prev) => {
          const idx = prev.lastIndexOf(event.state.tab);
          if (idx !== -1) return prev.slice(0, idx + 1);
          return [event.state.tab];
        });
        return;
      }

      // 8. If internal navHistory has previous tabs, go to previous tab
      if (state.navHistory.length > 1) {
        const updatedHistory = [...state.navHistory];
        updatedHistory.pop();
        const previousTab = updatedHistory[updatedHistory.length - 1];
        setNavHistory(updatedHistory);
        setActiveTab(previousTab);
        syncMobileTab(previousTab);
        return;
      }

      // 9. If activeTab is not overview, go back to overview
      if (state.activeTab !== 'overview') {
        setActiveTab('overview');
        setMobileTab('overview');
        setNavHistory(['overview']);
        return;
      }

      // 10. Root page ('overview'): Double-back to exit logic
      const now = Date.now();
      if (now - lastBackPressRef.current < 2500) {
        lastBackPressRef.current = 0;
        setIsExitModalOpen(true);
      } else {
        lastBackPressRef.current = now;
        addToast('warning', 'Exit TrustX AI', 'Press back button again to exit the application.');
        try {
          window.history.pushState({ trustx: true, tab: 'overview', rootSentinel: true }, '');
        } catch {}
      }
    };

    // Initialize root history entry without creating duplicate stack entries
    try {
      if (!window.history.state || !window.history.state.trustx) {
        window.history.replaceState({ trustx: true, tab: 'overview', depth: 0 }, '');
      }
    } catch {}

    window.addEventListener('popstate', handlePopState);

    return () => {
      if (backListenerHandle) {
        backListenerHandle.remove();
      }
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const canGoBack =
    activeTab !== 'overview' ||
    navHistory.length > 1 ||
    !!selectedCase ||
    isDigiLockerOpen ||
    isNotificationOpen ||
    isMobileDrawerOpen ||
    !!selectedMediaReport;

  // Metric counts
  const totalCount = cases.length;
  const pendingCount = cases.filter((c) => c.status === 'PENDING').length;
  const approvedCount = cases.filter((c) => c.status === 'APPROVED').length;
  const flaggedCount = cases.filter(
    (c) =>
      c.assessment?.risk_tier === 'CRITICAL_ANOMALY' ||
      c.assessment?.risk_tier === 'HIGH_RISK_FLAG' ||
      c.status === 'REJECTED'
  ).length;

  // Average trust score calculation
  const avgTrustScore =
    cases.length > 0
      ? (cases.reduce((acc, c) => acc + (c.assessment?.digital_trust_score || 0), 0) / cases.length).toFixed(1)
      : '0.0';

  // Filtered cases for search in header
  const displayCases = searchQuery.trim()
    ? cases.filter((c) => {
        const q = searchQuery.toLowerCase();
        return (
          (c.applicant_name || '').toLowerCase().includes(q) ||
          (c.case_id || '').toLowerCase().includes(q) ||
          (c.credential_type || '').toLowerCase().includes(q)
        );
      })
    : cases;

  // Format current date
  const currentDateStr = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });

  // Known web routes vs 404 NotFoundPage
  if (typeof window !== 'undefined') {
    const p = window.location.pathname || '/';
    const knownPrefixes = ['/', '/officer', '/applicant', '/verify', '/share/verify', '/dev/motion', '/login', '/register', '/forgot-password', '/reset-password'];
    const isKnownRoute = knownPrefixes.some((prefix) => p === prefix || (prefix !== '/' && p.startsWith(prefix + '/')));
    if (!isKnownRoute && publicVerifyToken === null) {
      return (
        <React.Suspense fallback={<div className="p-8 text-xs">Loading...</div>}>
          <NotFoundPage
            onGoHome={() => {
              window.history.replaceState({}, '', '/');
              window.location.reload();
            }}
          />
        </React.Suspense>
      );
    }
  }

  // Public token / certificate verification endpoint view (/verify?token=...&tid=...)
  if (publicVerifyToken !== null) {
    return (
      <PublicVerifyView
        initialToken={publicVerifyToken}
        onBackToLogin={() => {
          setPublicVerifyToken(null);
          if (typeof window !== 'undefined') {
            try {
              window.history.replaceState(window.history.state, '', isAuthenticated ? (isApplicant ? '/applicant' : '/officer') : '/');
            } catch {}
          }
        }}
      />
    );
  }

  // Render Loading Splash during session verification
  if (authChecking) {
    return (
      <div
        data-testid="auth-loading-screen"
        className="min-h-[100dvh] w-full flex flex-col items-center justify-center relative bg-transparent text-[var(--tx-text)] transition-colors duration-200 px-4"
      >
        <AmbientBackground />
        <div className="relative z-10 glass-panel rounded-3xl p-8 border border-[var(--glass-border)] flex flex-col items-center max-w-sm w-full text-center shadow-xl">
          <div className="animate-pulse mb-4">
            <TrustXLogo variant="symbol" size="lg" theme="auto" />
          </div>
          <h2 className="text-sm font-bold text-[var(--tx-text)]">Restoring Encrypted Session</h2>
          <p className="text-xs text-[var(--tx-muted)] font-mono mt-1">
            Verifying cross-device Firebase persistence &amp; session profile...
          </p>
        </div>
      </div>
    );
  }

  // Render Network / Session Verification Failure Screen with Retry
  if (authStatus === 'error') {
    return (
      <div
        data-testid="auth-error-fallback"
        className="min-h-[100dvh] w-full flex flex-col items-center justify-center relative bg-transparent text-[var(--tx-text)] transition-colors duration-200 px-4"
      >
        <AmbientBackground />
        <div className="relative z-10 glass-panel rounded-3xl p-8 border border-[var(--glass-border)] max-w-md w-full text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6 text-amber-500" />
          </div>
          <h2 className="text-lg font-extrabold text-[var(--tx-text)]">Session Connection Interrupted</h2>
          <p className="text-xs text-[var(--tx-muted)] leading-relaxed">
            {authError || 'Could not reach authentication services within the timeout window.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={retryAuth}
              className="px-4 py-2 rounded-xl tx-btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry Authentication
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2 rounded-xl glass-card border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] cursor-pointer"
            >
              Return to Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render Authentication Experience when user explicitly signs out
  if (!isAuthenticated) {
    return (
      <div className="min-h-[100dvh] w-full flex flex-col relative bg-transparent text-[var(--tx-text)] overflow-x-hidden overflow-y-auto transition-colors duration-200">
        <AmbientBackground />
        <div className="relative z-10 flex-1 flex flex-col">
          {showIntro && <TrustXIntro onComplete={() => setShowIntro(false)} />}
          <ToastContainer
            toasts={toasts}
            onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
          />
          <AuthContainer
            onAuthSuccess={handleAuthSuccess}
            health={health}
            initialError={authError}
          />
        </div>
      </div>
    );
  }

  // Dedicated Applicant Portal (strictly isolated from Officer/Reviewer records)
  if (isApplicant) {
    return (
      <ApplicantPortal
        userProfile={userProfile}
        activeUid={activeUid}
        health={health}
        toasts={toasts}
        onDismissToast={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        onNotify={addToast}
        onLogout={handleLogout}
      />
    );
  }

  // Authenticated Officer / Reviewer Workstation Render (clean flat data shell)
  return (
    <div className="h-[100dvh] w-full relative tx-data-shell text-[var(--tx-text)] flex flex-col selection:bg-[var(--tx-cta)] selection:text-[var(--tx-cta-text)] font-sans overflow-hidden transition-colors duration-200">
      <a href="#main-content" className="tx-skip-link">
        Skip to main content
      </a>
      <OfflineBanner />
      
      {/* Toast Notification Container */}
      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />

      {/* Firestore Connection / Profile Sync Warning Banner with Retry */}
      {(profileError || casesError) && (
        <div
          data-testid="firestore-sync-error-banner"
          className="sticky top-0 z-30 px-4 py-2 bg-[var(--tx-highlight)] border-b border-[var(--tx-border)] text-[var(--tx-text)] text-xs flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="break-words">
              <strong>{casesFromCache ? 'Offline copy (may be outdated):' : 'Cloud Sync Notice:'}</strong>{' '}
              {profileError || casesError}
              {casesFromCache && casesCachedAt ? ` (Cached ${new Date(casesCachedAt).toLocaleString()})` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              retryProfileSync();
              handleRefreshCases();
            }}
            className="px-2.5 py-1 rounded-lg tx-btn-primary text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Retry Sync</span>
          </button>
        </div>
      )}

      {/* Backend Unavailable Warning Banner with Retry */}
      {backendError && (
        <div className="sticky top-0 z-30 px-4 py-2 bg-[var(--tx-warning)] border-b-2 border-[var(--tx-border)] text-[var(--tx-warning-text)] text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span className="break-words">
              <strong>Backend Offline:</strong> {backendError}. Ensure FastAPI is running on port 8000.
            </span>
          </div>
          <button
            type="button"
            onClick={loadInitialData}
            className="px-2.5 py-1 rounded-lg tx-btn-primary text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Retry Connection</span>
          </button>
        </div>
      )}

      {/* VIEWPORT MODE: MOBILE SIMULATOR FRAME */}
      {viewportMode === 'mobile-sim' ? (
        <div className="flex-1 min-h-0 overflow-y-auto relative z-10 flex flex-col items-center p-4 md:p-8 bg-transparent">
          {/* Top Simulator Banner */}
          <div className="w-full max-w-sm my-auto mb-4 flex items-center justify-between gap-2 text-xs text-[var(--tx-muted)]">
            <span className="flex items-center gap-2 font-bold text-[var(--tx-text)] min-w-0 truncate">
              <Smartphone className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
              <span className="truncate">Mobile App Simulator (390 x 844)</span>
            </span>
            <button
              type="button"
              onClick={() => setViewportMode('responsive')}
              className="px-3 py-1 rounded-lg glass-card hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] transition-all text-xs font-bold cursor-pointer shrink-0"
            >
              Back to Desktop
            </button>
          </div>

          {/* Smartphone Frame Outer Shell */}
          <div className="w-full max-w-[390px] h-[810px] shrink-0 rounded-[48px] bg-[var(--aurora-canvas-bg)] border-[10px] border-[var(--tx-border-strong)] shadow-2xl flex flex-col relative overflow-hidden">
            <AmbientBackground contained={true} />
            {/* Dynamic Island / Notch */}
            <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-28 h-5 bg-slate-900/90 border border-white/15 rounded-full z-30 flex items-center justify-end pr-2 pointer-events-none">
              <span className="w-2 h-2 rounded-full bg-[var(--tx-cta)]" />
            </div>

            {/* Simulated Mobile Header */}
            <div className="pt-6 relative z-30">
              <MobileHeader
                onOpenDrawer={openMobileDrawer}
                onNotificationClick={openNotificationDrawer}
                unreadAlertsCount={alerts.length}
                userProfile={userProfile}
                health={health}
                isSimulated={true}
                onRefreshHealth={loadInitialData}
                canGoBack={canGoBack}
                onBack={handleBack}
              />
            </div>

            {/* Scrollable Mobile App Body */}
            <div className="flex-1 relative z-10 overflow-y-auto overscroll-contain px-4 py-4 space-y-4 pb-28 text-xs">
              {mobileTab === 'overview' && (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h2 className="text-base font-extrabold text-[var(--tx-text)] truncate">
                        Welcome, {(userProfile.name || 'User').split(' ')[0]}
                      </h2>
                      <p className="text-[10px] text-[var(--tx-muted)] truncate">
                        {currentDateStr} • Shield Active
                      </p>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] shrink-0">
                      Online
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl glass-navy flex items-center justify-between shadow-sm">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] tracking-wider block">
                        Digital Trust Index
                      </span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-2xl font-extrabold text-[var(--tx-text)] tracking-tight">
                          {avgTrustScore}
                        </span>
                        <span className="text-[11px] text-[var(--tx-cta)] font-bold">/ 100</span>
                      </div>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-md text-[9px] font-bold bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
                        {cases.length > 0
                          ? `${cases.length} Verified Queue Record${cases.length === 1 ? '' : 's'}`
                          : 'No verification records found'}
                      </span>
                    </div>

                    <div className="w-14 h-14 rounded-full border-4 border-[var(--tx-border)] flex items-center justify-center bg-[var(--tx-bg)]">
                      <ShieldCheck className="w-6 h-6 text-[var(--tx-cta)]" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <MetricCard
                      title="Total Cases"
                      value={totalCount}
                      subtitle="Registered"
                      type="total"
                      onClick={() => handleMobileTabChange('cases')}
                    />
                    <MetricCard
                      title="Pending"
                      value={pendingCount}
                      subtitle="Awaiting Review"
                      type="pending"
                      onClick={() => handleMobileTabChange('cases')}
                    />
                    <MetricCard
                      title="Verified"
                      value={approvedCount}
                      subtitle="Certified Pass"
                      type="verified"
                      onClick={() => handleMobileTabChange('cases')}
                    />
                    <MetricCard
                      title="Flagged"
                      value={flaggedCount}
                      subtitle="Critical Risks"
                      type="flagged"
                      onClick={() => handleMobileTabChange('cases')}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--tx-muted)] block px-1">
                      Quick Actions
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        onClick={() => handleMobileTabChange('intake')}
                        className="p-3 rounded-2xl glass-card-interactive flex flex-col items-center text-center"
                      >
                        <ShieldCheck className="w-5 h-5 text-[var(--tx-cta)] mb-1.5" />
                        <span className="text-[11px] font-bold text-[var(--tx-text)] leading-tight">Start Intake</span>
                      </button>

                      <button
                        onClick={() => handleMobileTabChange('doc-forensics')}
                        className="p-3 rounded-2xl glass-card-interactive flex flex-col items-center text-center"
                      >
                        <Layers className="w-5 h-5 text-[var(--tx-cta)] mb-1.5" />
                        <span className="text-[11px] font-bold text-[var(--tx-text)] leading-tight">Doc Forensics</span>
                      </button>

                      <button
                        onClick={openDigiLocker}
                        className="p-3 rounded-2xl glass-card-interactive flex flex-col items-center text-center"
                      >
                        <CheckCircle2 className="w-5 h-5 text-[var(--tx-cta)] mb-1.5" />
                        <span className="text-[11px] font-bold text-[var(--tx-text)] leading-tight">DigiLocker</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--tx-muted)]">
                        Recent Cases
                      </span>
                      <button
                        onClick={() => handleMobileTabChange('cases')}
                        className="text-[10px] text-[var(--tx-cta)] font-bold hover:underline"
                      >
                        View All ({displayCases.length})
                      </button>
                    </div>

                    <div className="space-y-2">
                      {displayCases.slice(0, 3).map((c) => (
                        <div
                          key={c.case_id}
                          onClick={() => openCaseDetail(c)}
                          className="p-3 rounded-2xl glass-card-interactive flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-bold text-[var(--tx-text)] block text-xs truncate">{c.applicant_name}</span>
                            <span className="text-[10px] text-[var(--tx-muted)] font-mono block truncate">
                              {c.case_id} • {c.credential_type}
                            </span>
                          </div>
                          <div className="text-right shrink-0">
                            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border border-[var(--tx-border)] ${
                              c.status === 'APPROVED'
                                ? 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
                                : c.status === 'REJECTED'
                                ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                                : 'tx-badge-warning'
                            }`}>
                              {c.status}
                            </span>
                            <span className="block text-[10px] font-bold text-[var(--tx-text)] mt-1">
                              {c.assessment?.digital_trust_score?.toFixed(1) || '0.0'}%
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl glass-panel border border-[var(--tx-border)] overflow-hidden">
                    <button
                      onClick={() => setShowMobileDetectionDetails(!showMobileDetectionDetails)}
                      className="w-full p-3.5 flex items-center justify-between text-left cursor-pointer hover:bg-[var(--tx-highlight)] transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <Cpu className="w-4 h-4 text-[var(--tx-cta)]" />
                        <span className="text-xs font-bold text-[var(--tx-text)]">Detection Engine Diagnostics</span>
                      </div>
                      {showMobileDetectionDetails ? (
                        <ChevronUp className="w-4 h-4 text-[var(--tx-muted)]" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[var(--tx-muted)]" />
                      )}
                    </button>

                    {showMobileDetectionDetails && (
                      <div className="p-3.5 pt-0 border-t border-[var(--tx-border)]">
                        <DetectionModules modules={dashboardSummary?.modules} />
                      </div>
                    )}
                  </div>
                </>
              )}

              {mobileTab === 'media-authenticity' && (
                selectedMediaReport ? (
                  <MediaReportView
                    report={selectedMediaReport}
                    officerName={userProfile.name}
                    onBack={closeMediaReport}
                    onUpdated={(up) => setSelectedMediaReport(up)}
                    onNotify={addToast}
                  />
                ) : (
                  <UnifiedMediaDocumentAnalysisView
                    onAnalysisCompleted={(rep: MediaAnalysisReport) => {
                      openMediaReport(rep);
                    }}
                    onOpenHistory={() => navigateToTab('media-history')}
                    onNotify={addToast}
                  />
                )
              )}

              {mobileTab === 'doc-forensics' && (
                <DocumentAnalysisView onNotify={addToast} />
              )}

              {mobileTab === 'intake' && (
                <VerificationForm
                  onAssessmentCompleted={handleAssessmentCompleted}
                  onCancel={() => handleMobileTabChange('overview')}
                />
              )}

              {mobileTab === 'cases' && (
                <div className="space-y-4">
                  <OfficerVerificationsPanel
                    onNotify={addToast}
                    onUpdated={handleRefreshCases}
                  />
                  {casesError && displayCases.length === 0 ? (
                    <ErrorState
                      title="Could not load verification queue"
                      message={casesError}
                      onRetry={handleRefreshCases}
                      retryLabel="Retry"
                    />
                  ) : (
                    <CaseTable
                      cases={displayCases}
                      onSelectCase={openCaseDetail}
                      onRefresh={handleRefreshCases}
                      isRefreshing={isRefreshing}
                    />
                  )}
                </div>
              )}

              {mobileTab === 'ai-engine' && (
                <AIEngineView
                  onScenarioEvaluated={(c) => {
                    setCases((prev) => [c, ...prev]);
                    openCaseDetail(c);
                  }}
                  onRefreshCases={handleRefreshCases}
                />
              )}

              {mobileTab === 'more' && (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-2xl glass-card border border-[var(--tx-border)]">
                    <div className="text-xs font-bold text-[var(--tx-text)]">Security &amp; Audit Services</div>
                    <div className="text-[10px] text-[var(--tx-muted)] mt-0.5">Choose an auxiliary management tool:</div>
                  </div>

                  <button
                    onClick={() => handleMobileTabChange('doc-forensics')}
                    className="w-full p-3.5 rounded-2xl glass-card-interactive flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5">
                      <Layers className="w-4 h-4 text-[var(--tx-cta)]" />
                      <div>
                        <span className="text-xs font-bold text-[var(--tx-text)] block">AI Document Forensics</span>
                        <span className="text-[10px] text-[var(--tx-muted)]">Upload PDF, ELA heatmaps &amp; clone checks</span>
                      </div>
                    </div>
                    <span className="text-xs text-[var(--tx-cta)] font-bold">Open →</span>
                  </button>

                  <button
                    onClick={() => {
                      navigateToTab('audit');
                    }}
                    className="w-full p-3.5 rounded-2xl glass-card-interactive flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5">
                      <Database className="w-4 h-4 text-[var(--tx-cta)]" />
                      <div>
                        <span className="text-xs font-bold text-[var(--tx-text)] block">Cryptographic Audit Ledger</span>
                        <span className="text-[10px] text-[var(--tx-muted)]">Inspect immutable blockchain blocks</span>
                      </div>
                    </div>
                    <span className="text-xs text-[var(--tx-cta)] font-bold">Open →</span>
                  </button>

                  <button
                    onClick={() => {
                      navigateToTab('reports');
                    }}
                    className="w-full p-3.5 rounded-2xl glass-card-interactive flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5">
                      <FileCheck2 className="w-4 h-4 text-[var(--tx-cta)]" />
                      <div>
                        <span className="text-xs font-bold text-[var(--tx-text)] block">Compliance Reports</span>
                        <span className="text-[10px] text-[var(--tx-muted)]">Regulatory audit summaries</span>
                      </div>
                    </div>
                    <span className="text-xs text-[var(--tx-cta)] font-bold">Open →</span>
                  </button>

                  <button
                    onClick={handleLogout}
                    className="w-full p-3.5 rounded-2xl tx-btn-primary flex items-center justify-center gap-2 text-xs font-bold cursor-pointer"
                  >
                    <span>Sign Out Officer Session</span>
                  </button>
                </div>
              )}
            </div>

            <BottomNavigation
              activeTab={mobileTab}
              onTabChange={handleMobileTabChange}
              pendingCasesCount={pendingCount}
              isSimulated={true}
            />
          </div>
        </div>
      ) : (
        /* VIEWPORT MODE: FULL RESPONSIVE DESKTOP & MOBILE EXPERIENCE */
        <div className="flex-1 relative z-10 flex flex-col h-full w-full overflow-hidden min-h-0">
          <DesktopHeader
            health={health}
            onSelectCase={(c) => setSelectedCase(c)}
            onNotificationClick={openNotificationDrawer}
            unreadAlertsCount={alerts.length}
            userProfile={userProfile}
            onProfileClick={openMobileDrawer}
            onLogout={handleLogout}
            viewportMode={viewportMode}
            onViewportModeChange={setViewportMode}
            canGoBack={canGoBack}
            onBack={handleBack}
          />

          <MobileHeader
            onOpenDrawer={openMobileDrawer}
            onNotificationClick={openNotificationDrawer}
            unreadAlertsCount={alerts.length}
            userProfile={userProfile}
            health={health}
            onSelectCase={(c) => setSelectedCase(c)}
            onRefreshHealth={loadInitialData}
            canGoBack={canGoBack}
            onBack={handleBack}
          />

          <div className="flex-1 flex max-w-[1600px] w-full mx-auto min-h-0 overflow-hidden relative">
            <DesktopSidebar
              activeTab={activeTab}
              onTabChange={navigateToTab}
              isCollapsed={isSidebarCollapsed}
              onToggleCollapse={toggleSidebarCollapse}
              pendingCasesCount={pendingCount}
            />

            <main
              ref={mainScrollRef}
              id="main-content"
              tabIndex={-1}
              className="flex-1 h-full px-4 lg:px-8 py-4 pb-32 md:pb-8 overflow-y-auto overflow-x-hidden overscroll-contain min-w-0 scroll-smooth focus:outline-none"
            >
              {activeTab === 'overview' && (
                <>
                  {/* MOBILE VIEW (< 768px) */}
                  <div className="md:hidden space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-base font-extrabold text-[var(--tx-text)]">
                          Welcome, {(userProfile.name || 'Officer').split(' ')[0]}
                        </h2>
                        <p className="text-[10px] text-[var(--tx-muted)]">
                          {currentDateStr} • Zero-Trust Shield Active
                        </p>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
                        Online
                      </span>
                    </div>

                    <div className="p-4 rounded-2xl glass-navy flex items-center justify-between shadow-sm">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] tracking-wider block">
                          Digital Trust Index
                        </span>
                        <div className="flex items-baseline gap-2 mt-1">
                          <span className="text-2xl font-extrabold text-[var(--tx-text)] tracking-tight">
                            {avgTrustScore}
                          </span>
                          <span className="text-[11px] text-[var(--tx-cta)] font-bold">/ 100</span>
                        </div>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-md text-[9px] font-bold bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
                          {cases.length > 0
                            ? `${cases.length} Verified Queue Record${cases.length === 1 ? '' : 's'}`
                            : 'No verification records found'}
                        </span>
                      </div>

                      <div className="w-14 h-14 rounded-full border-4 border-[var(--tx-border)] flex items-center justify-center bg-[var(--tx-bg)]">
                        <ShieldCheck className="w-6 h-6 text-[var(--tx-cta)]" />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <MetricCard
                        title="Total Cases"
                        value={totalCount}
                        subtitle="Registered"
                        type="total"
                        onClick={() => handleMobileTabChange('cases')}
                      />
                      <MetricCard
                        title="Pending"
                        value={pendingCount}
                        subtitle="Awaiting Review"
                        type="pending"
                        onClick={() => handleMobileTabChange('cases')}
                      />
                      <MetricCard
                        title="Verified"
                        value={approvedCount}
                        subtitle="Certified Pass"
                        type="verified"
                        onClick={() => handleMobileTabChange('cases')}
                      />
                      <MetricCard
                        title="Flagged"
                        value={flaggedCount}
                        subtitle="Critical Risks"
                        type="flagged"
                        onClick={() => handleMobileTabChange('cases')}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--tx-muted)] block px-1">
                        Primary Quick Actions
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          onClick={() => handleMobileTabChange('intake')}
                          className="p-3 rounded-2xl glass-card-interactive flex flex-col items-center text-center"
                        >
                          <ShieldCheck className="w-5 h-5 text-[var(--tx-cta)] mb-1.5" />
                          <span className="text-[11px] font-bold text-[var(--tx-text)] leading-tight">Start Intake</span>
                        </button>

                        <button
                          onClick={() => handleMobileTabChange('doc-forensics')}
                          className="p-3 rounded-2xl glass-card-interactive flex flex-col items-center text-center"
                        >
                          <Layers className="w-5 h-5 text-[var(--tx-cta)] mb-1.5" />
                          <span className="text-[11px] font-bold text-[var(--tx-text)] leading-tight">Doc Forensics</span>
                        </button>

                        <button
                          onClick={openDigiLocker}
                          className="p-3 rounded-2xl glass-card-interactive flex flex-col items-center text-center"
                        >
                          <CheckCircle2 className="w-5 h-5 text-[var(--tx-cta)] mb-1.5" />
                          <span className="text-[11px] font-bold text-[var(--tx-text)] leading-tight">DigiLocker</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--tx-muted)]">
                          Recent Cases
                        </span>
                        <button
                          onClick={() => handleMobileTabChange('cases')}
                          className="text-[10px] text-[var(--tx-cta)] font-bold hover:underline"
                        >
                          View All ({displayCases.length})
                        </button>
                      </div>

                      <div className="space-y-2">
                        {displayCases.slice(0, 3).map((c) => (
                          <div
                            key={c.case_id}
                            onClick={() => openCaseDetail(c)}
                            className="p-3 rounded-2xl glass-card-interactive flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0 flex-1">
                              <span className="font-bold text-[var(--tx-text)] block text-xs truncate">{c.applicant_name}</span>
                              <span className="text-[10px] text-[var(--tx-muted)] font-mono block truncate">
                                {c.case_id} • {c.credential_type}
                              </span>
                            </div>
                            <div className="text-right shrink-0">
                              <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border border-[var(--tx-border)] ${
                                c.status === 'APPROVED'
                                  ? 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
                                  : c.status === 'REJECTED'
                                  ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                                  : 'tx-badge-warning'
                              }`}>
                                {c.status}
                              </span>
                              <span className="block text-[10px] font-bold text-[var(--tx-text)] mt-1">
                                {c.assessment?.digital_trust_score?.toFixed(1) || '0.0'}%
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-2xl glass-panel border border-[var(--tx-border)] overflow-hidden">
                      <button
                        onClick={() => setShowMobileDetectionDetails(!showMobileDetectionDetails)}
                        className="w-full p-3.5 flex items-center justify-between text-left cursor-pointer hover:bg-[var(--tx-highlight)] transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <Cpu className="w-4 h-4 text-[var(--tx-cta)]" />
                          <span className="text-xs font-bold text-[var(--tx-text)]">Detection Engine Diagnostics</span>
                        </div>
                        {showMobileDetectionDetails ? (
                          <ChevronUp className="w-4 h-4 text-[var(--tx-muted)]" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[var(--tx-muted)]" />
                        )}
                      </button>

                      {showMobileDetectionDetails && (
                        <div className="p-3.5 pt-0 border-t border-[var(--tx-border)]">
                          <DetectionModules modules={dashboardSummary?.modules} />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* DESKTOP VIEW (>= 768px) */}
                  <div className="hidden md:block space-y-6">
                    {/* Breadcrumbs & Quick Search Trigger */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[var(--tx-muted)]">
                        <span className="font-semibold text-[var(--tx-text)]">Officer Console</span>
                        <span aria-hidden="true">/</span>
                        <span>Work Queue &amp; Overview</span>
                        <span className="ml-2 px-2 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] text-[10px] font-semibold">
                          AI-assisted, human-decided
                        </span>
                      </nav>
                      <button
                        type="button"
                        onClick={() => setIsCommandPaletteOpen(true)}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border-strong)] text-xs font-medium text-[var(--tx-text)] flex items-center gap-2 cursor-pointer"
                      >
                        <span>Quick Search</span>
                        <kbd className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-[var(--tx-bg)] border border-[var(--tx-border)]">Ctrl+K</kbd>
                      </button>
                    </div>

                    <div className="glass-card p-5 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h1 className="text-xl md:text-2xl font-extrabold text-[var(--tx-text)] tracking-tight truncate">
                          Welcome back, {userProfile.name || 'TrustX Officer'}
                        </h1>
                        <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                          {currentDateStr} • Priority cases ordered by risk tier and age for human authorization
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-xs">
                          <Lock className="w-3.5 h-3.5 text-[var(--tx-cta)] shrink-0" aria-hidden="true" />
                          <span className="text-[var(--tx-muted)] whitespace-nowrap">
                            Role: <strong className="text-[var(--tx-text)]">{userProfile.role}</strong>
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={handleRefreshCases}
                          disabled={isRefreshing}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border-strong)] text-xs font-bold text-[var(--tx-text)] flex items-center gap-1.5 transition-all cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[var(--tx-cta)]' : ''}`} aria-hidden="true" />
                          <span>Refresh Queue</span>
                        </button>
                      </div>
                    </div>

                    {/* 1. OFFICER WORK QUEUE FIRST (sorted by risk & age) */}
                    <section aria-labelledby="work-queue-heading" className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 id="work-queue-heading" className="text-sm font-extrabold text-[var(--tx-text)]">
                          Priority Human-Review Work Queue ({pendingCount} Pending)
                        </h2>
                        <button
                          type="button"
                          onClick={() => {
                            setCaseStatusFilterPreset('PENDING');
                            navigateToTab('cases');
                          }}
                          className="text-xs font-bold text-[var(--tx-cta)] hover:underline cursor-pointer"
                        >
                          Open Full Queue →
                        </button>
                      </div>
                      {loading && cases.length === 0 ? (
                        <CardSkeletonList count={3} />
                      ) : casesError && displayCases.length === 0 ? (
                        <ErrorState
                          title="Could not load verification queue"
                          message={casesError}
                          onRetry={handleRefreshCases}
                          retryLabel="Retry"
                        />
                      ) : displayCases.length === 0 ? (
                        <EmptyState
                          title="Your verification queue is clear"
                          description="No cases are waiting right now. Start a manual verification intake or review historical records."
                          actionLabel="New Verification Intake"
                          onAction={() => navigateToTab('intake')}
                        />
                      ) : (
                        <CaseTable
                          cases={[...displayCases].sort((a, b) => {
                            const tierWeight: Record<string, number> = {
                              CRITICAL_ANOMALY: 4,
                              HIGH_RISK_FLAG: 3,
                              MODERATE_RISK_REVIEW: 2,
                              LOW_RISK_FAST_TRACK: 1,
                            };
                            const aPend = a.status === 'PENDING' ? 1 : 0;
                            const bPend = b.status === 'PENDING' ? 1 : 0;
                            if (bPend !== aPend) return bPend - aPend;
                            const diff = (tierWeight[b.assessment?.risk_tier] || 0) - (tierWeight[a.assessment?.risk_tier] || 0);
                            if (diff !== 0) return diff;
                            return String(a.created_at || '').localeCompare(String(b.created_at || ''));
                          }).slice(0, 5)}
                          onSelectCase={openCaseDetail}
                          onRefresh={handleRefreshCases}
                          isRefreshing={isRefreshing}
                        />
                      )}
                    </section>

                    {/* 2. CLICKABLE KPI METRICS + TRUST SCORE */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                      <div className="lg:col-span-5 flex min-w-0">
                        <div className="w-full min-w-0 flex">
                          <TrustScoreGauge cases={displayCases} />
                        </div>
                      </div>

                      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <MetricCard
                          title="Total Registered Cases"
                          value={totalCount}
                          subtitle="Click to view all cases"
                          type="total"
                          onClick={() => {
                            setCaseStatusFilterPreset('ALL');
                            navigateToTab('cases');
                          }}
                        />
                        <MetricCard
                          title="Pending Review (HITL)"
                          value={pendingCount}
                          subtitle="Click to filter pending queue"
                          type="pending"
                          onClick={() => {
                            setCaseStatusFilterPreset('PENDING');
                            navigateToTab('cases');
                          }}
                        />
                        <MetricCard
                          title="Certified Verified"
                          value={approvedCount}
                          subtitle="Click to filter approved cases"
                          type="verified"
                          onClick={() => {
                            setCaseStatusFilterPreset('APPROVED');
                            navigateToTab('cases');
                          }}
                        />
                        <MetricCard
                          title="Flagged Anomalies"
                          value={flaggedCount}
                          subtitle="Click to inspect escalated/flagged"
                          type="flagged"
                          onClick={() => {
                            setCaseStatusFilterPreset('ESCALATED');
                            navigateToTab('cases');
                          }}
                        />
                      </div>
                    </div>

                    {/* 3. TRENDS & MODULES */}
                    <TrustTrendChart
                      cases={displayCases}
                      trendSeries={dashboardSummary?.trend_series}
                      isLoading={loading}
                    />

                    <QuickActions
                      onStartVerification={() => navigateToTab('intake')}
                      onOpenDigiLocker={openDigiLocker}
                      onUploadEvidence={() => navigateToTab('doc-forensics')}
                      onRunBenchmark={() => navigateToTab('ai-engine')}
                    />

                    <DetectionModules
                      modules={dashboardSummary?.modules}
                      onModuleClick={(mod) => {
                        addToast(
                          'info',
                          mod.name,
                          `Engine: ${mod.engineName} • Status: ${mod.status} • Latency: ${mod.latency}`
                        );
                      }}
                    />

                    <div className="grid grid-cols-1 gap-6">
                      <RecentAlerts
                        alerts={alerts}
                        onAlertClick={(a) => {
                          if (a.caseId && cases.find((c) => c.case_id === a.caseId)) {
                            openCaseDetail(cases.find((c) => c.case_id === a.caseId)!);
                          } else {
                            openNotificationDrawer();
                          }
                        }}
                        onViewAllAlerts={openNotificationDrawer}
                      />
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'media-authenticity' && (
                <React.Suspense fallback={<CardSkeletonList count={4} />}>
                  {selectedMediaReport ? (
                    <MediaReportView
                      report={selectedMediaReport}
                      officerName={userProfile.name}
                      onBack={closeMediaReport}
                      onReprocess={() => {
                        closeMediaReport();
                      }}
                      onUpdated={(up) => setSelectedMediaReport(up)}
                      onNotify={addToast}
                    />
                  ) : (
                    <UnifiedMediaDocumentAnalysisView
                      onAnalysisCompleted={(rep, file) => {
                        if (file) lastAnalyzedFileRef.current = file;
                        openMediaReport(rep);
                      }}
                      onOpenHistory={() => navigateToTab('media-history')}
                      onNotify={addToast}
                    />
                  )}
                </React.Suspense>
              )}

              {/* TAB: MEDIA FORENSICS HISTORY */}
              {activeTab === 'media-history' && (
                <React.Suspense fallback={<CardSkeletonList count={3} />}>
                  <MediaHistoryTable
                    onSelectReport={(rep) => {
                      navigateToTab('media-authenticity');
                      openMediaReport(rep);
                    }}
                    onNotify={addToast}
                  />
                </React.Suspense>
              )}

              {/* TAB: AI DOCUMENT FORENSICS (DOCUMENT INTEGRITY MODULE) */}
              {activeTab === 'doc-forensics' && (
                <React.Suspense fallback={<CardSkeletonList count={3} />}>
                  <DocumentAnalysisView onNotify={addToast} />
                </React.Suspense>
              )}

              {/* TAB: INTAKE FORM */}
              {activeTab === 'intake' && (
                <React.Suspense fallback={<CardSkeletonList count={3} />}>
                  <VerificationForm
                    onAssessmentCompleted={handleAssessmentCompleted}
                    onCancel={() => handleBack()}
                  />
                </React.Suspense>
              )}

              {/* TAB: CASE QUEUE */}
              {activeTab === 'cases' && (
                <div className="space-y-6">
                  <React.Suspense fallback={<CardSkeletonList count={2} />}>
                    <OfficerVerificationsPanel
                      onNotify={addToast}
                      onUpdated={handleRefreshCases}
                    />
                  </React.Suspense>
                  {casesError && displayCases.length === 0 ? (
                    <div data-testid="cases-tab-error">
                      <ErrorState
                        title="Could not load verification cases"
                        message={casesError}
                        onRetry={handleRefreshCases}
                        retryLabel="Retry"
                      />
                    </div>
                  ) : (
                    <CaseTable
                      cases={displayCases}
                      onSelectCase={openCaseDetail}
                      onRefresh={handleRefreshCases}
                      isRefreshing={isRefreshing}
                      initialStatusFilter={caseStatusFilterPreset}
                    />
                  )}
                </div>
              )}

              {/* TAB: AI FORENSICS ENGINE */}
              {activeTab === 'ai-engine' && (
                <React.Suspense fallback={<CardSkeletonList count={3} />}>
                  <AIEngineView
                    onScenarioEvaluated={(c) => {
                      setCases((prev) => [c, ...prev]);
                      openCaseDetail(c);
                    }}
                    onRefreshCases={handleRefreshCases}
                  />
                </React.Suspense>
              )}

              {/* TAB: OFFICIAL EMAILS OUTBOX */}
              {activeTab === 'emails' && (
                <React.Suspense fallback={<CardSkeletonList count={3} />}>
                  <OfficerEmailsPanel onNotify={addToast} />
                </React.Suspense>
              )}

              {/* TAB: AUDIT LEDGER */}
              {activeTab === 'audit' && (
                <React.Suspense fallback={<CardSkeletonList count={3} />}>
                  <AuditChainViewer />
                </React.Suspense>
              )}

              {/* TAB: COMPLIANCE REPORTS */}
              {activeTab === 'reports' && (
                <React.Suspense fallback={<CardSkeletonList count={3} />}>
                  <ReportsView
                    cases={cases}
                    officerName={userProfile.name}
                    officerBadgeId={userProfile.badgeId}
                  />
                </React.Suspense>
              )}

              {/* TAB: SYSTEM SETTINGS */}
              {activeTab === 'settings' && (
                <React.Suspense fallback={<CardSkeletonList count={3} />}>
                  <SettingsView
                    config={config}
                    onSaveConfig={handleSaveConfig}
                    viewportMode={viewportMode}
                    onViewportModeChange={setViewportMode}
                    userProfile={userProfile}
                    onProfileUpdated={(updated) => updateLocalProfile(updated)}
                    rtdbConnected={rtdbConnected}
                  />
                </React.Suspense>
              )}

            </main>
          </div>

          {/* Floating Mobile Bottom Navigation for screens < 768px */}
          <BottomNavigation
            activeTab={mobileTab}
            onTabChange={handleMobileTabChange}
            pendingCasesCount={pendingCount}
          />
        </div>
      )}

      {/* Slide-out Mobile Navigation Drawer */}
      <MobileDrawer
        isOpen={isMobileDrawerOpen}
        onClose={closeMobileDrawer}
        activeTab={activeTab}
        onSelectTab={(tab) => {
          navigateToTab(tab);
        }}
        userProfile={userProfile}
        onOpenDigiLocker={openDigiLocker}
        onOpenBenchmarks={() => {
          navigateToTab('ai-engine');
        }}
        onLogout={handleLogout}
      />

      {/* Notification Drawer */}
      <NotificationDrawer
        isOpen={isNotificationOpen}
        onClose={closeNotificationDrawer}
        alerts={alerts}
        onSelectAlert={(a: AlertItem) => {
          if (a.caseId) {
            const found = cases.find((c) => c.case_id === a.caseId);
            if (found) {
              openCaseDetail(found);
            }
          }
          closeNotificationDrawer();
        }}
        onClearAlerts={() => {
          setCustomAlerts([]);
          setDismissedAlertIds((prev) => {
            const next = new Set(prev);
            for (const a of alerts) next.add(a.id);
            return next;
          });
        }}
        onDismissAlert={(id: string) => {
          setCustomAlerts((prev) => prev.filter((a) => a.id !== id));
          setDismissedAlertIds((prev) => new Set(prev).add(id));
        }}
      />

      {/* Global Cmd/Ctrl+K Command Palette */}
      <CommandPalette
        open={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        cases={cases}
        onSelectCase={openCaseDetail}
        onNavigateTab={navigateToTab}
      />

      {/* Case Detail Modal */}
      {selectedCase && (
        <React.Suspense fallback={<div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center"><CardSkeletonList count={2} /></div>}>
          <CaseDetailModal
            caseRecord={selectedCase}
            onClose={closeCaseDetail}
            onSubmitDecision={handleSubmitDecision}
            onNotify={addToast}
          />
        </React.Suspense>
      )}

      {/* DigiLocker Verification Modal */}
      {isDigiLockerOpen && (
        <React.Suspense fallback={null}>
          <DigiLockerModal
            isOpen={isDigiLockerOpen}
            onClose={closeDigiLocker}
            onVerified={(res: any) => {
              const matchStr =
                typeof res?.aadhaar_match_confidence === 'number'
                  ? ` • Match: ${res.aadhaar_match_confidence}%`
                  : '';
              addToast(
                res?.verification_status === 'VERIFIED' ? 'success' : 'error',
                'DigiLocker Result',
                `Status: ${res?.verification_status || 'COMPLETED'}${matchStr}`
              );
            }}
          />
        </React.Suspense>
      )}

      {/* Exit Confirmation Pop-up Modal */}
      <ExitConfirmModal
        isOpen={isExitModalOpen}
        onClose={() => setIsExitModalOpen(false)}
        onConfirmExit={handleConfirmExit}
      />
    </div>
  );
}

export function App() {
  if (import.meta.env.DEV && typeof window !== 'undefined' && window.location.pathname === '/dev/motion') {
    return (
      <React.Suspense fallback={<div className="p-8 text-xs">Loading motion playground...</div>}>
        <LazyMotionDemoPage />
      </React.Suspense>
    );
  }

  return (
    <LiquidGlassProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </LiquidGlassProvider>
  );
}
export default App;
