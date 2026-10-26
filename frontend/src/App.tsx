import React, { useState, useEffect, useRef } from 'react';
import {
  fetchHealth,
  fetchConfig,
  fetchCases,
  fetchDashboardSummary,
  updateConfig,
  submitCaseDecision,
  getCurrentUser,
  logoutUser,
  getAuthToken
} from './api';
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

// Case Management
import { CaseTable, CaseDetailModal } from './components/cases';

// Verification & Identity
import { VerificationForm, DigiLockerModal } from './components/verification';

// AI Document Forensics Core Module
import { DocumentAnalysisView } from './components/documents';

// AI Engines & Audit Ledger
import { AIEngineView, AuditChainViewer } from './components/ai';

// Application Views & Modals
import { ReportsView, SettingsView } from './components/views';

// Media Authenticity & Forensics
import { MediaUploadHub, MediaReportView, MediaHistoryTable } from './components/media';

// Dedicated Liquid-Glass Authentication Container
import { AuthContainer } from './components/auth';

// UI Primitives
import { ToastContainer, GlassCard, ExitConfirmModal, TrustXLogo, TrustXIntro } from './components/ui';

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

export function App() {
  // Authentication Lifecycle State (Requires email authentication)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return !!getAuthToken();
  });
  const [authChecking, setAuthChecking] = useState<boolean>(false);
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

  // Search and Alerts
  const [searchQuery, setSearchQuery] = useState('');
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isDigiLockerOpen, setIsDigiLockerOpen] = useState(false);

  // Toast Notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Current User Profile
  const [userProfile, setUserProfile] = useState<UserProfile>({
    name: 'Dr. Aria Chen',
    email: 'officer.chen@trustx.ai',
    role: 'Senior Trust Officer',
    badgeId: 'AUTH-9921',
    department: 'Digital Trust Forensic Unit',
    lastLogin: 'Active now'
  });

  // Security Alerts Feed
  const [alerts, setAlerts] = useState<AlertItem[]>([
    {
      id: 'alt-1',
      type: 'critical',
      title: 'High-Risk Document Anomaly',
      message: 'Marcus Thorne: ELA quantizer divergence detected on National ID header.',
      timestamp: '12m ago',
      caseId: 'CASE-MTHORNE'
    },
    {
      id: 'alt-2',
      type: 'warning',
      title: 'Screen Replay Artifact Flag',
      message: 'Specular reflection moiré pattern identified on portrait selfie.',
      timestamp: '34m ago',
      caseId: 'CASE-EVANCE'
    },
    {
      id: 'alt-3',
      type: 'success',
      title: 'Verification Successfully Certified',
      message: 'Multi-modal trust certified with SHA-256 block hash and DT ID.',
      timestamp: '1h ago',
      caseId: 'CASE-ACHEN'
    },
    {
      id: 'alt-4',
      type: 'info',
      title: 'DigiLocker Gateway Synced',
      message: 'Institutional attestation sandbox adapter online and ready.',
      timestamp: '2h ago'
    }
  ]);

  // Ref for primary scrollable container (called unconditionally at top level)
  const mainScrollRef = useRef<HTMLElement | null>(null);

  // Initial Auth & Session Verification & Data Load
  useEffect(() => {
    checkActiveSession();
    loadInitialData();
  }, []);

  // Automatically scroll to top on route / tab change (called unconditionally at top level)
  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [activeTab, mobileTab]);

  const checkActiveSession = async () => {
    const token = getAuthToken();
    if (!token) {
      setIsAuthenticated(false);
      return;
    }

    try {
      const me = await getCurrentUser();
      handleAuthUserSync(me);
      setIsAuthenticated(true);
    } catch (err) {
      console.warn('Existing token expired or invalid:', err);
      setIsAuthenticated(false);
    }
  };

  const handleAuthUserSync = (user: AuthUser) => {
    setUserProfile({
      name: user.full_name,
      email: user.email,
      role: (user.role as any) || 'Senior Trust Officer',
      badgeId: user.badge_id,
      department: user.department || 'Digital Trust Forensic Unit',
      lastLogin: user.last_login ? new Date(user.last_login).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Active now'
    });
  };

  const handleAuthSuccess = (user: AuthUser) => {
    handleAuthUserSync(user);
    setIsAuthenticated(true);
    addToast('success', 'Authentication Successful', `Welcome, ${user.full_name}. Forensic session verified.`);
    loadInitialData();
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch (err) {
      console.warn('Logout notice:', err);
    } finally {
      setIsAuthenticated(false);
      addToast('info', 'Session Terminated', 'You have been safely signed out.');
    }
  };

  const addToast = (type: ToastMessage['type'], title: string, message: string) => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const loadInitialData = async () => {
    setLoading(true);
    setBackendError(null);
    try {
      const [h, c, cs, dash] = await Promise.all([
        fetchHealth().catch((err) => {
          setBackendError(err.message || 'Unable to connect to TrustX AI backend');
          return null;
        }),
        fetchConfig().catch(() => null),
        fetchCases().catch(() => []),
        fetchDashboardSummary().catch(() => null)
      ]);
      setHealth(h);
      setConfig(c);
      setCases(cs);
      setDashboardSummary(dash);
    } catch (err: any) {
      setBackendError(err.message || 'Error communicating with forensic backend.');
    } finally {
      setLoading(false);
    }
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
      if (h) {
        setHealth(h);
        setBackendError(null);
      }
      if (dash) setDashboardSummary(dash);
      addToast('info', 'Queue Synchronized', `Fetched ${cs.length} cases from live database.`);
    } catch (err) {
      console.error('Refresh error:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSaveConfig = async (newConf: any) => {
    try {
      const res = await updateConfig(newConf);
      setConfig(res.config);
      addToast('success', 'Configuration Updated', 'Multi-modal fusion weights saved to backend.');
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
      c.assessment.risk_tier === 'CRITICAL_ANOMALY' ||
      c.assessment.risk_tier === 'HIGH_RISK_FLAG' ||
      c.status === 'REJECTED'
  ).length;

  // Average trust score calculation
  const avgTrustScore =
    cases.length > 0
      ? (cases.reduce((acc, c) => acc + (c.assessment?.digital_trust_score || 0), 0) / cases.length).toFixed(1)
      : '91.4';

  // Filtered cases for search in header
  const displayCases = searchQuery.trim()
    ? cases.filter((c) => {
        const q = searchQuery.toLowerCase();
        return (
          c.applicant_name.toLowerCase().includes(q) ||
          c.case_id.toLowerCase().includes(q) ||
          c.credential_type.toLowerCase().includes(q)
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

  // Render Loading Splash during session verification
  if (authChecking) {
    return (
      <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center bg-slate-50 dark:bg-[#06101F] text-slate-900 dark:text-white transition-colors duration-200">
        <div className="animate-pulse mb-4">
          <TrustXLogo variant="symbol" size="lg" theme="auto" />
        </div>
        <p className="text-xs text-slate-500 dark:text-text-secondary font-mono">Verifying Officer Clearance...</p>
      </div>
    );
  }

  // Render Authentication Experience when user explicitly signs out
  if (!isAuthenticated) {
    return (
      <div className="min-h-[100dvh] w-full flex flex-col bg-slate-50 dark:bg-[#06101F] text-slate-900 dark:text-[#F4F8FF] overflow-x-hidden overflow-y-auto transition-colors duration-200">
        {showIntro && <TrustXIntro onComplete={() => setShowIntro(false)} />}
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
        <AuthContainer
          onAuthSuccess={handleAuthSuccess}
          health={health}
        />
      </div>
    );
  }

  // Authenticated Workstation Render
  return (
    <div className="h-[100dvh] h-full w-full bg-slate-50 dark:bg-[#06101F] text-slate-900 dark:text-text-primary flex flex-col selection:bg-[#21D4FD] selection:text-slate-950 font-sans overflow-hidden transition-colors duration-200">
      {showIntro && <TrustXIntro onComplete={() => setShowIntro(false)} />}
      
      {/* Toast Notification Container */}
      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />

      {/* Backend Unavailable Warning Banner with Retry */}
      {backendError && (
        <div className="sticky top-0 z-50 px-4 py-2 bg-rose-950/90 border-b border-rose-500/40 text-rose-200 text-xs flex items-center justify-between backdrop-blur-md">
          <div className="flex items-center gap-2">
            <WifiOff className="w-4 h-4 text-rose-400 shrink-0" />
            <span>
              <strong>Backend Offline:</strong> {backendError}. Ensure FastAPI is running on port 8000.
            </span>
          </div>
          <button
            onClick={loadInitialData}
            className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 font-semibold text-[11px] text-rose-100 flex items-center gap-1 transition-colors"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Retry Connection</span>
          </button>
        </div>
      )}

      {/* VIEWPORT MODE: MOBILE SIMULATOR FRAME */}
      {viewportMode === 'mobile-sim' ? (
        <div className="min-h-[100dvh] flex flex-col items-center justify-center p-4 md:p-8 bg-[#030812]">
          {/* Top Simulator Banner */}
          <div className="w-full max-w-sm mb-4 flex items-center justify-between text-xs text-text-secondary">
            <span className="flex items-center gap-2 font-semibold text-white">
              <Smartphone className="w-4 h-4 text-[#21D4FD]" />
              Mobile App Simulator (390 x 844)
            </span>
            <button
              onClick={() => setViewportMode('responsive')}
              className="px-3 py-1 rounded-lg glass-card hover:text-white transition-all text-xs font-semibold"
            >
              Back to Desktop
            </button>
          </div>

          {/* Smartphone Frame Outer Shell */}
          <div className="w-full max-w-[390px] h-[810px] rounded-[48px] bg-[#0c1626] border-[10px] border-[#14233c] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_30px_rgba(33,212,253,0.15)] flex flex-col relative overflow-hidden">
            {/* Dynamic Island / Notch */}
            <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-28 h-5 bg-black rounded-full z-50 flex items-center justify-end pr-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
            </div>

            {/* Simulated Mobile Header */}
            <div className="pt-6">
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
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-4 pb-28 text-xs">
              
              {/* SCREEN 1: SIMPLIFIED MOBILE HOME OVERVIEW (Hierarchical Structure) */}
              {mobileTab === 'overview' && (
                <>
                  {/* 1. Welcome Message */}
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-extrabold text-white">
                        Welcome, {userProfile.name.split(' ')[0]}
                      </h2>
                      <p className="text-[10px] text-text-secondary">
                        {currentDateStr} • Shield Active
                      </p>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                      Online
                    </span>
                  </div>

                  {/* 2. Compact Trust Score Summary */}
                  <div className="p-4 rounded-2xl glass-panel border border-glass-border flex items-center justify-between shadow-lg">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider block">
                        Digital Trust Index
                      </span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-2xl font-extrabold text-white tracking-tight">
                          {avgTrustScore}
                        </span>
                        <span className="text-[11px] text-[#21D4FD] font-semibold">/ 100</span>
                      </div>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-md text-[9px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        Low Risk • High Assurance
                      </span>
                    </div>

                    <div className="w-14 h-14 rounded-full border-4 border-emerald-500/40 border-t-[#21D4FD] flex items-center justify-center">
                      <ShieldCheck className="w-6 h-6 text-[#21D4FD]" />
                    </div>
                  </div>

                  {/* 3. Four Compact Metric Cards (2x2 Grid) */}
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

                  {/* 4. Primary Quick Actions (3 Core Actions) */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary block px-1">
                      Quick Actions
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        onClick={() => handleMobileTabChange('intake')}
                        className="p-3 rounded-2xl glass-card flex flex-col items-center text-center hover:border-[#21D4FD]/50 transition-colors"
                      >
                        <ShieldCheck className="w-5 h-5 text-[#21D4FD] mb-1.5" />
                        <span className="text-[11px] font-bold text-white leading-tight">Start Intake</span>
                      </button>

                      <button
                        onClick={() => handleMobileTabChange('doc-forensics')}
                        className="p-3 rounded-2xl glass-card flex flex-col items-center text-center hover:border-[#21D4FD]/50 transition-colors"
                      >
                        <Layers className="w-5 h-5 text-purple-400 mb-1.5" />
                        <span className="text-[11px] font-bold text-white leading-tight">Doc Forensics</span>
                      </button>

                      <button
                        onClick={openDigiLocker}
                        className="p-3 rounded-2xl glass-card flex flex-col items-center text-center hover:border-[#21D4FD]/50 transition-colors"
                      >
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 mb-1.5" />
                        <span className="text-[11px] font-bold text-white leading-tight">DigiLocker</span>
                      </button>
                    </div>
                  </div>

                  {/* 5. Recent Cases (Concise 3 items) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">
                        Recent Cases
                      </span>
                      <button
                        onClick={() => handleMobileTabChange('cases')}
                        className="text-[10px] text-[#21D4FD] font-semibold hover:underline"
                      >
                        View All ({displayCases.length})
                      </button>
                    </div>

                    <div className="space-y-2">
                      {displayCases.slice(0, 3).map((c) => (
                        <div
                          key={c.case_id}
                          onClick={() => openCaseDetail(c)}
                          className="p-3 rounded-2xl glass-card flex items-center justify-between cursor-pointer hover:bg-slate-900/60 transition-colors"
                        >
                          <div>
                            <span className="font-bold text-white block text-xs">{c.applicant_name}</span>
                            <span className="text-[10px] text-text-secondary font-mono">
                              {c.case_id} • {c.credential_type}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                              c.status === 'APPROVED'
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : c.status === 'REJECTED'
                                ? 'bg-rose-500/20 text-rose-400'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}>
                              {c.status}
                            </span>
                            <span className="block text-[10px] font-bold text-white mt-1">
                              {c.assessment?.digital_trust_score?.toFixed(1) || '0.0'}%
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 6. Expandable Detection Details (Collapsible Section) */}
                  <div className="rounded-2xl glass-panel border border-glass-border overflow-hidden">
                    <button
                      onClick={() => setShowMobileDetectionDetails(!showMobileDetectionDetails)}
                      className="w-full p-3.5 flex items-center justify-between text-left cursor-pointer hover:bg-slate-900/40 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <Cpu className="w-4 h-4 text-[#21D4FD]" />
                        <span className="text-xs font-bold text-white">Detection Engine Diagnostics</span>
                      </div>
                      {showMobileDetectionDetails ? (
                        <ChevronUp className="w-4 h-4 text-text-secondary" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-text-secondary" />
                      )}
                    </button>

                    {showMobileDetectionDetails && (
                      <div className="p-3.5 pt-0 border-t border-glass-border/40">
                        <DetectionModules modules={dashboardSummary?.modules} />
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* SCREEN 2: MOBILE DOCUMENT FORENSICS */}
              {mobileTab === 'doc-forensics' && (
                <DocumentAnalysisView onNotify={addToast} />
              )}

              {/* SCREEN 3: MOBILE INTAKE */}
              {mobileTab === 'intake' && (
                <VerificationForm
                  onAssessmentCompleted={handleAssessmentCompleted}
                  onCancel={() => handleMobileTabChange('overview')}
                />
              )}

              {/* SCREEN 4: MOBILE CASES */}
              {mobileTab === 'cases' && (
                <CaseTable
                  cases={displayCases}
                  onSelectCase={openCaseDetail}
                  onRefresh={handleRefreshCases}
                  isRefreshing={isRefreshing}
                />
              )}

              {/* SCREEN 5: MOBILE AI ENGINE */}
              {mobileTab === 'ai-engine' && (
                <AIEngineView
                  onScenarioEvaluated={(c) => {
                    setCases((prev) => [c, ...prev]);
                    openCaseDetail(c);
                  }}
                  onRefreshCases={handleRefreshCases}
                />
              )}

              {/* SCREEN 6: MOBILE MORE */}
              {mobileTab === 'more' && (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-2xl glass-card border border-glass-border">
                    <div className="text-xs font-bold text-white">Security & Audit Services</div>
                    <div className="text-[10px] text-text-secondary mt-0.5">Choose an auxiliary management tool:</div>
                  </div>

                  <button
                    onClick={() => handleMobileTabChange('doc-forensics')}
                    className="w-full p-3.5 rounded-2xl glass-card flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5">
                      <Layers className="w-4 h-4 text-[#21D4FD]" />
                      <div>
                        <span className="text-xs font-bold text-white block">AI Document Forensics</span>
                        <span className="text-[10px] text-text-secondary">Upload PDF, ELA heatmaps & clone checks</span>
                      </div>
                    </div>
                    <span className="text-xs text-[#21D4FD] font-bold">Open →</span>
                  </button>

                  <button
                    onClick={() => {
                      navigateToTab('audit');
                    }}
                    className="w-full p-3.5 rounded-2xl glass-card flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5">
                      <Database className="w-4 h-4 text-emerald-400" />
                      <div>
                        <span className="text-xs font-bold text-white block">Cryptographic Audit Ledger</span>
                        <span className="text-[10px] text-text-secondary">Inspect immutable blockchain blocks</span>
                      </div>
                    </div>
                    <span className="text-xs text-emerald-400 font-bold">Open →</span>
                  </button>

                  <button
                    onClick={() => {
                      navigateToTab('reports');
                    }}
                    className="w-full p-3.5 rounded-2xl glass-card flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5">
                      <FileCheck2 className="w-4 h-4 text-purple-400" />
                      <div>
                        <span className="text-xs font-bold text-white block">Compliance Reports</span>
                        <span className="text-[10px] text-text-secondary">Regulatory audit summaries</span>
                      </div>
                    </div>
                    <span className="text-xs text-purple-400 font-bold">Open →</span>
                  </button>

                  <button
                    onClick={handleLogout}
                    className="w-full p-3.5 rounded-2xl glass-card border border-rose-500/30 text-rose-300 flex items-center justify-center gap-2 text-xs font-semibold hover:bg-rose-500/15 transition-colors"
                  >
                    <span>Sign Out Officer Session</span>
                  </button>
                </div>
              )}
            </div>

            {/* Floating Mobile Bottom Navigation */}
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
        <div className="flex-1 flex flex-col h-full w-full overflow-hidden min-h-0">
          {/* Desktop Top Header (renders on viewports >= 768px) */}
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

          {/* Mobile Top Header (renders on viewports < 768px) */}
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

          {/* Main App Container with Left Sidebar & Center Content */}
          <div className="flex-1 flex max-w-[1600px] w-full mx-auto min-h-0 overflow-hidden relative">
            
            {/* Desktop Left Glass Sidebar */}
            <DesktopSidebar
              activeTab={activeTab}
              onTabChange={navigateToTab}
              isCollapsed={isSidebarCollapsed}
              onToggleCollapse={toggleSidebarCollapse}
              pendingCasesCount={pendingCount}
            />

            {/* Central Workstation Content - THE SINGLE DEFINED SCROLLABLE CONTAINER */}
            <main
              ref={mainScrollRef}
              id="main-content"
              tabIndex={-1}
              className="flex-1 h-full px-4 lg:px-8 py-4 pb-32 md:pb-8 overflow-y-auto overflow-x-hidden overscroll-contain min-w-0 scroll-smooth focus:outline-none"
            >
              
              {/* TAB: OVERVIEW DASHBOARD */}
              {activeTab === 'overview' && (
                <>
                  {/* MOBILE VIEW (< 768px): Strict Clean Hierarchy requested in prompt */}
                  <div className="md:hidden space-y-4">
                    {/* 1. Welcome Message */}
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-base font-extrabold text-white">
                          Welcome, {userProfile.name.split(' ')[0]}
                        </h2>
                        <p className="text-[10px] text-text-secondary">
                          {currentDateStr} • Zero-Trust Shield Active
                        </p>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        Online
                      </span>
                    </div>

                    {/* 2. Small Trust Score Summary */}
                    <div className="p-4 rounded-2xl glass-panel border border-glass-border flex items-center justify-between shadow-lg">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider block">
                          Digital Trust Index
                        </span>
                        <div className="flex items-baseline gap-2 mt-1">
                          <span className="text-2xl font-extrabold text-white tracking-tight">
                            {avgTrustScore}
                          </span>
                          <span className="text-[11px] text-[#21D4FD] font-semibold">/ 100</span>
                        </div>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-md text-[9px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          Low Risk • High Assurance
                        </span>
                      </div>

                      <div className="w-14 h-14 rounded-full border-4 border-emerald-500/40 border-t-[#21D4FD] flex items-center justify-center">
                        <ShieldCheck className="w-6 h-6 text-[#21D4FD]" />
                      </div>
                    </div>

                    {/* 3. Four Compact Metric Cards (2x2 Grid) */}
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

                    {/* 4. Primary Quick Actions (3 Core Actions) */}
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary block px-1">
                        Primary Quick Actions
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          onClick={() => handleMobileTabChange('intake')}
                          className="p-3 rounded-2xl glass-card flex flex-col items-center text-center hover:border-[#21D4FD]/50 transition-colors"
                        >
                          <ShieldCheck className="w-5 h-5 text-[#21D4FD] mb-1.5" />
                          <span className="text-[11px] font-bold text-white leading-tight">Start Intake</span>
                        </button>

                        <button
                          onClick={() => handleMobileTabChange('doc-forensics')}
                          className="p-3 rounded-2xl glass-card flex flex-col items-center text-center hover:border-[#21D4FD]/50 transition-colors"
                        >
                          <Layers className="w-5 h-5 text-purple-400 mb-1.5" />
                          <span className="text-[11px] font-bold text-white leading-tight">Doc Forensics</span>
                        </button>

                        <button
                          onClick={openDigiLocker}
                          className="p-3 rounded-2xl glass-card flex flex-col items-center text-center hover:border-[#21D4FD]/50 transition-colors"
                        >
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 mb-1.5" />
                          <span className="text-[11px] font-bold text-white leading-tight">DigiLocker</span>
                        </button>
                      </div>
                    </div>

                    {/* 5. Recent Cases (Concise 3 items) */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">
                          Recent Cases
                        </span>
                        <button
                          onClick={() => handleMobileTabChange('cases')}
                          className="text-[10px] text-[#21D4FD] font-semibold hover:underline"
                        >
                          View All ({displayCases.length})
                        </button>
                      </div>

                      <div className="space-y-2">
                        {displayCases.slice(0, 3).map((c) => (
                          <div
                            key={c.case_id}
                            onClick={() => openCaseDetail(c)}
                            className="p-3 rounded-2xl glass-card flex items-center justify-between cursor-pointer hover:bg-slate-900/60 transition-colors"
                          >
                            <div>
                              <span className="font-bold text-white block text-xs">{c.applicant_name}</span>
                              <span className="text-[10px] text-text-secondary font-mono">
                                {c.case_id} • {c.credential_type}
                              </span>
                            </div>
                            <div className="text-right">
                              <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                                c.status === 'APPROVED'
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : c.status === 'REJECTED'
                                  ? 'bg-rose-500/20 text-rose-400'
                                  : 'bg-amber-500/20 text-amber-300'
                              }`}>
                                {c.status}
                              </span>
                              <span className="block text-[10px] font-bold text-white mt-1">
                                {c.assessment?.digital_trust_score?.toFixed(1) || '0.0'}%
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 6. Expandable Detection Details (Collapsible Section) */}
                    <div className="rounded-2xl glass-panel border border-glass-border overflow-hidden">
                      <button
                        onClick={() => setShowMobileDetectionDetails(!showMobileDetectionDetails)}
                        className="w-full p-3.5 flex items-center justify-between text-left cursor-pointer hover:bg-slate-900/40 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <Cpu className="w-4 h-4 text-[#21D4FD]" />
                          <span className="text-xs font-bold text-white">Detection Engine Diagnostics</span>
                        </div>
                        {showMobileDetectionDetails ? (
                          <ChevronUp className="w-4 h-4 text-text-secondary" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-text-secondary" />
                        )}
                      </button>

                      {showMobileDetectionDetails && (
                        <div className="p-3.5 pt-0 border-t border-glass-border/40">
                          <DetectionModules modules={dashboardSummary?.modules} />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* DESKTOP VIEW (>= 768px): Full Responsive Multi-Column Layout */}
                  <div className="hidden md:block space-y-6">
                    {/* Greeting & Date Strip */}
                    <div className="glass-card p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h1 className="text-xl md:text-2xl font-extrabold text-white tracking-tight">
                          Welcome back, {userProfile.name}
                        </h1>
                        <p className="text-xs text-text-secondary mt-0.5">
                          {currentDateStr} • Active Zero-Trust Forensic Enclave
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#06101F]/80 border border-glass-border text-xs">
                          <Lock className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-text-secondary">
                            Access Tier: <strong className="text-white">{userProfile.role}</strong>
                          </span>
                        </div>

                        <button
                          onClick={handleRefreshCases}
                          disabled={isRefreshing}
                          className="px-3.5 py-1.5 rounded-xl glass-card text-xs font-semibold text-text-secondary hover:text-white flex items-center gap-1.5 transition-all cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-primary' : ''}`} />
                          <span>Refresh Data</span>
                        </button>
                      </div>
                    </div>

                    {/* Symmetrical Row: Trust Score Index & 4 Metric Summary Cards */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                      <div className="lg:col-span-5 flex">
                        <div className="w-full">
                          <TrustScoreGauge cases={displayCases} />
                        </div>
                      </div>

                      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <MetricCard
                          title="Total Registered Cases"
                          value={totalCount}
                          subtitle="Authenticated identity transactions"
                          type="total"
                          trend={{ value: '+12.5%', isPositive: true }}
                          onClick={() => navigateToTab('cases')}
                        />
                        <MetricCard
                          title="Pending Review (HITL)"
                          value={pendingCount}
                          subtitle="Awaiting officer authorization"
                          type="pending"
                          trend={{ value: 'Active queue', isPositive: false }}
                          onClick={() => navigateToTab('cases')}
                        />
                        <MetricCard
                          title="Certified Verified"
                          value={approvedCount}
                          subtitle="Passed anti-spoofing threshold"
                          type="verified"
                          trend={{ value: '+98.4%', isPositive: true }}
                          onClick={() => navigateToTab('cases')}
                        />
                        <MetricCard
                          title="Flagged Anomalies"
                          value={flaggedCount}
                          subtitle="Spoofs, ELA divergence, synthetics"
                          type="flagged"
                          trend={{ value: '-3.2%', isPositive: true }}
                          onClick={() => navigateToTab('cases')}
                        />
                      </div>
                    </div>

                    {/* Trust Score 14-Day Trend Chart */}
                    <TrustTrendChart
                      cases={displayCases}
                      trendSeries={dashboardSummary?.trend_series}
                      isLoading={loading}
                    />

                    {/* Quick Action Cards */}
                    <QuickActions
                      onStartVerification={() => navigateToTab('intake')}
                      onOpenDigiLocker={openDigiLocker}
                      onUploadEvidence={() => navigateToTab('doc-forensics')}
                      onRunBenchmark={() => navigateToTab('ai-engine')}
                    />

                    {/* Active Detection Modules Grid */}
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

                    {/* Security Alerts and Live Intake Table Row */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <div className="lg:col-span-4">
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

                      <div className="lg:col-span-8">
                        <CaseTable
                          cases={displayCases.slice(0, 5)}
                          onSelectCase={openCaseDetail}
                          onRefresh={handleRefreshCases}
                          isRefreshing={isRefreshing}
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* TAB: MEDIA AUTHENTICITY (AI FORENSICS ENGINE MODULE) */}
              {activeTab === 'media-authenticity' && (
                selectedMediaReport ? (
                  <MediaReportView
                    report={selectedMediaReport}
                    onBack={closeMediaReport}
                    onUpdated={(up) => setSelectedMediaReport(up)}
                    onNotify={addToast}
                  />
                ) : (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between border-b border-glass-border pb-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={closeMediaReport}
                          className="px-4 py-2 rounded-xl text-xs font-bold bg-[#21D4FD] text-slate-950 shadow-md flex items-center gap-1.5"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Upload & Authenticate
                        </button>
                        <button
                          onClick={() => navigateToTab('media-history')}
                          className="px-4 py-2 rounded-xl text-xs font-semibold glass-card text-text-secondary hover:text-white flex items-center gap-1.5"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          View History
                        </button>
                      </div>
                    </div>
                    <MediaUploadHub
                      onAnalysisCompleted={openMediaReport}
                      onNotify={addToast}
                    />
                  </div>
                )
              )}

              {/* TAB: IMAGE FORENSICS */}
              {activeTab === 'image-forensics' && (
                <div className="space-y-6">
                  <div className="glass-panel p-4 rounded-2xl border border-glass-border">
                    <h2 className="text-sm font-bold text-white flex items-center gap-2">
                      <Layers className="w-4 h-4 text-cyan-400" />
                      Dedicated Image Forensics Suite
                    </h2>
                    <p className="text-xs text-text-secondary mt-0.5">
                      Direct image upload for multi-spectral Fourier analysis, ELA compression heatmaps, and cloning detection.
                    </p>
                  </div>
                  <MediaUploadHub
                    defaultMode="image"
                    onAnalysisCompleted={(rep) => {
                      openMediaReport(rep);
                      navigateToTab('media-authenticity');
                    }}
                    onNotify={addToast}
                  />
                </div>
              )}

              {/* TAB: VIDEO FORENSICS */}
              {activeTab === 'video-forensics' && (
                <div className="space-y-6">
                  <div className="glass-panel p-4 rounded-2xl border border-glass-border">
                    <h2 className="text-sm font-bold text-white flex items-center gap-2">
                      <Layers className="w-4 h-4 text-purple-400" />
                      Dedicated Video Authenticity Suite
                    </h2>
                    <p className="text-xs text-text-secondary mt-0.5">
                      Inspect frame sampling, temporal continuity, and suspicious timeline intervals.
                    </p>
                  </div>
                  <MediaUploadHub
                    defaultMode="video"
                    onAnalysisCompleted={(rep) => {
                      openMediaReport(rep);
                      navigateToTab('media-authenticity');
                    }}
                    onNotify={addToast}
                  />
                </div>
              )}

              {/* TAB: MEDIA FORENSICS HISTORY */}
              {activeTab === 'media-history' && (
                <MediaHistoryTable
                  onSelectReport={(rep) => {
                    openMediaReport(rep);
                    navigateToTab('media-authenticity');
                  }}
                  onNotify={addToast}
                />
              )}

              {/* TAB: AI DOCUMENT FORENSICS (DOCUMENT INTEGRITY MODULE) */}
              {activeTab === 'doc-forensics' && (
                <DocumentAnalysisView onNotify={addToast} />
              )}

              {/* TAB: INTAKE FORM */}
              {activeTab === 'intake' && (
                <VerificationForm
                  onAssessmentCompleted={handleAssessmentCompleted}
                  onCancel={() => handleBack()}
                />
              )}

              {/* TAB: CASE QUEUE */}
              {activeTab === 'cases' && (
                <CaseTable
                  cases={displayCases}
                  onSelectCase={openCaseDetail}
                  onRefresh={handleRefreshCases}
                  isRefreshing={isRefreshing}
                />
              )}

              {/* TAB: AI FORENSICS ENGINE */}
              {activeTab === 'ai-engine' && (
                <AIEngineView
                  onScenarioEvaluated={(c) => {
                    setCases((prev) => [c, ...prev]);
                    openCaseDetail(c);
                  }}
                  onRefreshCases={handleRefreshCases}
                />
              )}

              {/* TAB: AUDIT LEDGER */}
              {activeTab === 'audit' && (
                <AuditChainViewer />
              )}

              {/* TAB: COMPLIANCE REPORTS */}
              {activeTab === 'reports' && (
                <ReportsView cases={cases} />
              )}

              {/* TAB: SYSTEM SETTINGS */}
              {activeTab === 'settings' && (
                <SettingsView
                  config={config}
                  onSaveConfig={handleSaveConfig}
                  viewportMode={viewportMode}
                  onViewportModeChange={setViewportMode}
                />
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
        onClearAlerts={() => setAlerts([])}
      />

      {/* Case Detail Modal */}
      {selectedCase && (
        <CaseDetailModal
          caseRecord={selectedCase}
          onClose={closeCaseDetail}
          onSubmitDecision={handleSubmitDecision}
          onNotify={addToast}
        />
      )}

      {/* DigiLocker Simulation Modal */}
      <DigiLockerModal
        isOpen={isDigiLockerOpen}
        onClose={closeDigiLocker}
        onVerified={(res: any) => {
          addToast(
            res?.verification_status === 'VERIFIED' ? 'success' : 'error',
            'DigiLocker Result',
            `Status: ${res?.verification_status || 'COMPLETED'} • Match: ${res?.aadhaar_match_confidence || 98.5}%`
          );
        }}
      />

      {/* Exit Confirmation Pop-up Modal */}
      <ExitConfirmModal
        isOpen={isExitModalOpen}
        onClose={() => setIsExitModalOpen(false)}
        onConfirmExit={handleConfirmExit}
      />
    </div>
  );
}
export default App;
