import React, { useState, useEffect } from 'react';
import { GlassCard } from '../ui/GlassCard';
import {
  Sliders,
  ShieldCheck,
  Save,
  RotateCcw,
  AlertTriangle,
  Lock,
  CheckCircle2,
  Info,
  Server,
  Smartphone,
  Download,
  Sun,
  Moon,
  Laptop,
  Monitor,
  Database,
  CloudUpload,
  Activity,
  Layers,
  RefreshCw,
  KeyRound,
  Radio,
  UserCheck,
  Mail
} from 'lucide-react';
import { UserProfile } from '../../types';
import {
  getApiBase,
  getCustomApiUrl,
  setCustomApiUrl,
  getStoredCases,
  getStoredAuditChain,
  getMediaEngineReady,
  verifyBackendAppCheck
} from '../../api';
import { useTheme } from '../../context/ThemeContext';
import {
  testFirestorePing,
  getFirestoreStats,
  bulkSyncCasesToFirestore,
  bulkSyncAuditChainToFirestore,
  getAppCheckStatus,
  getAppCheckTokenSafe,
  testRealtimeDbPing,
  testFirebaseAuthConnectivity,
  RTDB_DATABASE_URL,
  getFirebaseAuthStatus,
  getActiveUid,
  syncUserProfileToFirestore,
  syncUserProfileToRtdb,
  updateFirebaseUserDisplayName,
  sendUserEmailVerification,
  firebaseAuth,
  AppCheckTokenInspection
} from '../../firebase';

interface SettingsViewProps {
  config: any;
  onSaveConfig?: (newConfig: any) => void;
  viewportMode?: 'responsive' | 'mobile-sim';
  onViewportModeChange?: (mode: 'responsive' | 'mobile-sim') => void;
  userProfile?: UserProfile;
  onProfileUpdated?: (updated: Partial<UserProfile>) => void;
  rtdbConnected?: boolean;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  config,
  onSaveConfig,
  viewportMode = 'responsive',
  onViewportModeChange,
  userProfile,
  onProfileUpdated,
  rtdbConnected = false
}) => {
  const [profileName, setProfileName] = useState(userProfile?.name || '');
  const [profileDepartment, setProfileDepartment] = useState(userProfile?.department || 'Digital Trust Forensic Unit');
  const [profileStatusMsg, setProfileStatusMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [verifSending, setVerifSending] = useState(false);

  useEffect(() => {
    if (userProfile?.name) setProfileName(userProfile.name);
    if (userProfile?.department) setProfileDepartment(userProfile.department);
  }, [userProfile?.name, userProfile?.department]);
  const [weights, setWeights] = useState({
    doc: config?.weights?.document_forensics ?? 0.35,
    bio: config?.weights?.biometric_liveness ?? 0.35,
    ctx: config?.weights?.contextual_behavior ?? 0.15,
    meta: config?.weights?.metadata_integrity ?? 0.15
  });

  const [thresholds] = useState({
    fastTrack: config?.thresholds?.low_risk_fast_track ?? 80.0,
    moderateReview: config?.thresholds?.moderate_risk_review ?? 60.0,
    highRiskFlag: config?.thresholds?.high_risk_flag ?? 40.0
  });

  const [allowAutomatedRejection, setAllowAutomatedRejection] = useState(
    config?.hitl_policy?.allow_automated_rejection ?? false
  );

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [customUrl, setCustomUrl] = useState(getCustomApiUrl() || '');
  const [apiSaveMsg, setApiSaveMsg] = useState<string | null>(null);
  const [testingEndpoint, setTestingEndpoint] = useState<boolean>(false);
  const [endpointTestResult, setEndpointTestResult] = useState<{
    tested: boolean;
    success: boolean;
    backendActive?: boolean;
    details?: string;
  } | null>(null);
  const { theme, actualTheme, setTheme } = useTheme();

  // Cloud Firestore Synchronization State
  const [firestorePing, setFirestorePing] = useState<{
    tested: boolean;
    success: boolean;
    latencyMs?: number;
    error?: string;
  } | null>(null);
  const [firestoreSyncMsg, setFirestoreSyncMsg] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);
  const [firestoreLoading, setFirestoreLoading] = useState<boolean>(false);
  const [cloudStats, setCloudStats] = useState<{
    casesCount: number;
    auditCount: number;
    reportsCount: number;
    usersCount: number;
  } | null>(null);
  const [cloudStatsError, setCloudStatsError] = useState<string | null>(null);

  // Firebase App Check, Realtime Database, Auth & Custom Backend Verification State
  const [diagLoading, setDiagLoading] = useState<boolean>(false);
  const [appCheckTokenResult, setAppCheckTokenResult] = useState<AppCheckTokenInspection | null>(null);
  const [rtdbPingResult, setRtdbPingResult] = useState<{
    success: boolean;
    latencyMs: number;
    databaseUrl: string;
    serverTimestamp?: number;
    error?: string;
  } | null>(null);
  const [fbAuthResult, setFbAuthResult] = useState<{
    success: boolean;
    latencyMs: number;
    signedInUser: string | null;
    error?: string;
  } | null>(null);
  const [backendAppCheckResult, setBackendAppCheckResult] = useState<{
    verified: boolean;
    backendOnline: boolean;
    app_id?: string;
    expires_at?: number;
    error?: string;
  } | null>(null);

  const appCheckInfo = getAppCheckStatus();
  const fbAuthStatus = getFirebaseAuthStatus();

  const totalWeight = Number((weights.doc + weights.bio + weights.ctx + weights.meta).toFixed(2));

  const handleSave = () => {
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
    if (onSaveConfig) {
      onSaveConfig({
        weights: {
          document_forensics: weights.doc,
          biometric_liveness: weights.bio,
          contextual_behavior: weights.ctx,
          metadata_integrity: weights.meta
        },
        thresholds: {
          low_risk_fast_track: thresholds.fastTrack,
          moderate_risk_review: thresholds.moderateReview,
          high_risk_flag: thresholds.highRiskFlag
        },
        hitl_policy: {
          allow_automated_rejection: allowAutomatedRejection
        }
      });
    }
  };

  const handleReset = () => {
    setWeights({
      doc: 0.35,
      bio: 0.35,
      ctx: 0.15,
      meta: 0.15
    });
    setAllowAutomatedRejection(false);
  };

  const weightControls: Array<{
    key: keyof typeof weights;
    label: string;
    min: string;
    max: string;
  }> = [
    { key: 'doc', label: 'Document Forensics (w_doc)', min: '0.10', max: '0.60' },
    { key: 'bio', label: 'Biometric Liveness (w_bio)', min: '0.10', max: '0.60' },
    { key: 'ctx', label: 'Contextual Behavior (w_ctx)', min: '0.05', max: '0.40' },
    { key: 'meta', label: 'Metadata Integrity (w_meta)', min: '0.05', max: '0.40' }
  ];

  const thresholdRows = [
    {
      label: 'Fast-Track Threshold',
      subtitle: 'Direct pass without manual hold',
      value: `>= ${thresholds.fastTrack} pts`
    },
    {
      label: 'Moderate Risk Review',
      subtitle: 'Requires qualified officer sign-off',
      value: `>= ${thresholds.moderateReview} pts`
    },
    {
      label: 'High Risk Flag',
      subtitle: 'Elevated review & multi-officer escalation',
      value: `>= ${thresholds.highRiskFlag} pts`
    }
  ];

  const collectionCards = [
    {
      name: 'cases',
      value: cloudStats ? cloudStats.casesCount : cloudStatsError ? 'Error' : 'Not Loaded',
      subtitle: 'Adjudications & XAI'
    },
    {
      name: 'audit_ledger',
      value: cloudStats ? cloudStats.auditCount : cloudStatsError ? 'Error' : 'Not Loaded',
      subtitle: 'SHA-256 Ledger Blocks'
    },
    {
      name: 'media_reports',
      value: cloudStats ? cloudStats.reportsCount : cloudStatsError ? 'Error' : 'Not Loaded',
      subtitle: 'ELA & 2D-FFT Findings'
    },
    {
      name: 'users',
      value: cloudStats ? cloudStats.usersCount : cloudStatsError ? 'Error' : 'Not Loaded',
      subtitle: 'Officers & Analysts'
    }
  ];

  return (
    <div className="space-y-6">
      {/* User Profile, Email Verification & Real-Time Sync */}
      {userProfile && (
        <GlassCard className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--tx-border)] pb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--tx-highlight)] border border-[var(--tx-border)] flex items-center justify-center text-[var(--tx-cta)] shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[var(--tx-text)]">
                  Authenticated Operator Profile &amp; Real-Time Session
                </h3>
                <p className="text-xs text-[var(--tx-muted)]">
                  {userProfile.email} • Role: <strong className="text-[var(--tx-text)]">{userProfile.role}</strong> • Badge {userProfile.badgeId}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                rtdbConnected
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-300'
              }`}>
                {rtdbConnected ? 'RTDB Live Synced' : 'Realtime Offline / Local Cache'}
              </span>
              {firebaseAuth?.currentUser && (
                firebaseAuth.currentUser.emailVerified ? (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300">
                    Email Verified
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={verifSending}
                    onClick={async () => {
                      setVerifSending(true);
                      const res = await sendUserEmailVerification();
                      setProfileStatusMsg(
                        res.success
                          ? { text: 'Verification email dispatched via Firebase Authentication.' }
                          : { text: res.error || 'Unable to dispatch verification email.', isError: true }
                      );
                      setVerifSending(false);
                    }}
                    className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[var(--tx-cta)] text-[var(--tx-cta-text)] flex items-center gap-1 cursor-pointer disabled:opacity-60"
                  >
                    <Mail className="w-3 h-3" />
                    <span>{verifSending ? 'Sending...' : 'Verify Email'}</span>
                  </button>
                )
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label htmlFor="profile-full-name" className="block text-xs font-bold text-[var(--tx-text)] mb-1">
                Full Name
              </label>
              <input
                id="profile-full-name"
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-3 py-2 text-xs rounded-xl glass-input focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="profile-department" className="block text-xs font-bold text-[var(--tx-text)] mb-1">
                Department / Unit
              </label>
              <input
                id="profile-department"
                type="text"
                value={profileDepartment}
                onChange={(e) => setProfileDepartment(e.target.value)}
                placeholder="Department or organization unit"
                className="w-full px-3 py-2 text-xs rounded-xl glass-input focus:outline-none"
              />
            </div>
            <div>
              <button
                type="button"
                disabled={profileSaving || !profileName.trim()}
                onClick={async () => {
                  setProfileSaving(true);
                  setProfileStatusMsg(null);
                  const cleanName = profileName.trim();
                  const cleanDept = profileDepartment.trim() || 'Digital Trust Forensic Unit';
                  await updateFirebaseUserDisplayName(cleanName);
                  const syncRes = await syncUserProfileToFirestore({
                    email: userProfile.email,
                    full_name: cleanName,
                    department: cleanDept,
                    badge_id: userProfile.badgeId,
                    isUpdate: true
                  });
                  const uid = getActiveUid();
                  if (uid) {
                    await syncUserProfileToRtdb(uid, {
                      email: userProfile.email,
                      full_name: cleanName,
                      role: userProfile.role,
                      badge_id: userProfile.badgeId,
                      department: cleanDept
                    }).catch(() => {});
                  }
                  onProfileUpdated?.({ name: cleanName, department: cleanDept });
                  setProfileStatusMsg(
                    syncRes.success
                      ? { text: 'Profile updated and synchronized to Cloud Firestore.' }
                      : { text: syncRes.error || 'Updated locally; sign in to sync Firestore.', isError: !syncRes.success && Boolean(firebaseAuth?.currentUser) }
                  );
                  setProfileSaving(false);
                }}
                className="w-full px-4 py-2 rounded-xl tx-btn-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{profileSaving ? 'Saving...' : 'Update Profile'}</span>
              </button>
            </div>
          </div>

          {profileStatusMsg && (
            <div
              className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                profileStatusMsg.isError
                  ? 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-300'
                  : 'bg-[var(--tx-highlight)] border-[var(--tx-border)] text-[var(--tx-text)]'
              }`}
            >
              <span>{profileStatusMsg.text}</span>
            </div>
          )}
        </GlassCard>
      )}

      {/* Header Banner */}
      <GlassCard variant="glow-purple" className="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border-2 border-[var(--tx-border)] flex items-center justify-center shadow-sm shrink-0">
              <Sliders className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl font-extrabold text-[var(--tx-text)] tracking-tight">
                System Calibration &amp; Ethical Governance
              </h2>
              <p className="text-xs text-[var(--tx-muted)] mt-1 max-w-xl leading-relaxed">
                Tune multi-modal neural fusion coefficients and configure mandatory Human-in-the-Loop
                (HITL) review thresholds.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleReset}
              className="px-3.5 py-2 rounded-xl bg-[var(--tx-bg)] text-[var(--tx-text)] border border-[var(--tx-border)] text-xs font-semibold hover:bg-[var(--tx-highlight)] hover:text-[var(--tx-highlight-text)] transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 rounded-xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-[var(--tx-cta)] font-extrabold text-xs shadow-sm hover:opacity-90 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Policies</span>
            </button>
          </div>
        </div>

        {savedSuccess && (
          <div className="mt-4 p-3 rounded-xl bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-highlight-text)] text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Calibration policies successfully saved and applied to Trust Fusion Engine.</span>
          </div>
        )}
      </GlassCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Multi-Modal Weights */}
        <GlassCard className="p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[var(--tx-text)]">
                Multi-Modal Fusion Weights (Sum = 1.00)
              </h3>
              <p className="text-[11px] text-[var(--tx-muted)]">
                Relative contribution factor of each forensic vector to overall score
              </p>
            </div>
            <span
              className={`text-xs font-mono font-bold px-2.5 py-1 rounded-full border shrink-0 whitespace-nowrap ${
                totalWeight === 1.0
                  ? 'bg-[var(--tx-bg)] text-[var(--tx-text)] border-[var(--tx-border)]'
                  : 'bg-[var(--tx-warning)] text-[var(--tx-warning-text)] border-[var(--tx-border)]'
              }`}
            >
              Sum: {totalWeight.toFixed(2)}
            </span>
          </div>

          <div className="space-y-4">
            {weightControls.map((ctrl) => (
              <div
                key={ctrl.key}
                className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-1.5"
              >
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-[var(--tx-text)]">{ctrl.label}</span>
                  <strong className="text-[var(--tx-cta)] font-mono">
                    {Math.round(weights[ctrl.key] * 100)}%
                  </strong>
                </div>
                <input
                  type="range"
                  min={ctrl.min}
                  max={ctrl.max}
                  step="0.05"
                  value={weights[ctrl.key]}
                  onChange={(e) =>
                    setWeights({ ...weights, [ctrl.key]: parseFloat(e.target.value) })
                  }
                  className="w-full accent-[var(--tx-cta)]"
                />
              </div>
            ))}
          </div>
        </GlassCard>

        {/* Decision Thresholds & Ethical HITL */}
        <GlassCard className="p-6 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-[var(--tx-text)]">
              Ethical Human-in-the-Loop (HITL) Policies
            </h3>
            <p className="text-[11px] text-[var(--tx-muted)]">
              Safety guardrails preventing discriminatory automated rejection
            </p>
          </div>

          <div className="space-y-3 text-xs">
            {thresholdRows.map((row) => (
              <div
                key={row.label}
                className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] flex justify-between items-center gap-3"
              >
                <div>
                  <span className="font-semibold text-[var(--tx-text)] block">{row.label}</span>
                  <span className="text-[10px] text-[var(--tx-muted)]">{row.subtitle}</span>
                </div>
                <strong className="px-2.5 py-1 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[var(--tx-text)] font-mono text-xs shrink-0">
                  {row.value}
                </strong>
              </div>
            ))}

            {/* Strict Automated Rejection Guardrail */}
            <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="font-semibold text-[var(--tx-text)] block">
                  Automated Rejection Allowed
                </span>
                <span className="text-[10px] text-[var(--tx-muted)]">
                  IEEE P2863 recommendation: Keep strictly disabled
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={allowAutomatedRejection}
                  onChange={(e) => setAllowAutomatedRejection(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-[var(--tx-surface)] border border-[var(--tx-border)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[var(--tx-text)] after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[var(--tx-cta)] peer-checked:after:bg-[var(--tx-cta-text)]" />
              </label>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] text-xs text-[var(--tx-text)] flex items-center gap-2">
            <Lock className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
            <span>Policy changes are sealed into cryptographic ledger upon confirmation.</span>
          </div>
        </GlassCard>

        {/* Backend Gateway & Deployment Connectivity Card */}
        <GlassCard className="p-6 lg:col-span-2">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2.5 rounded-xl bg-[var(--tx-bg)] text-[var(--tx-cta)] border border-[var(--tx-border)]">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--tx-text)]">
                Backend API Gateway &amp; Telemetry
              </h3>
              <p className="text-xs text-[var(--tx-muted)]">
                Configure runtime endpoint connectivity between web interface and forensic analysis engines.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-4">
            <div className="p-4 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] flex flex-col justify-between">
              <div>
                <span className="text-xs font-semibold text-[var(--tx-muted)] block mb-1">
                  Active Execution Engine
                </span>
                <div className="flex items-center gap-2 mt-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--tx-cta)]" />
                  <span className="text-sm font-bold text-[var(--tx-text)]">
                    {getCustomApiUrl() || import.meta.env?.VITE_API_URL
                      ? 'Live Remote FastAPI Backend'
                      : 'Browser OCR & RTDB Sync (Backend Offline)'}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--tx-muted)] mt-2">
                  Active Base URL:{' '}
                  <code className="font-mono font-semibold text-[var(--tx-text)] break-all">{getApiBase()}</code>
                </p>
              </div>

              <div className="mt-3 pt-3 border-t border-[var(--tx-border)] flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={testingEndpoint}
                  onClick={async () => {
                    setTestingEndpoint(true);
                    setEndpointTestResult(null);
                    try {
                      const res = await getMediaEngineReady();
                      if (res.backend) {
                        setEndpointTestResult({
                          tested: true,
                          success: true,
                          backendActive: true,
                          details: `FastAPI Backend Online: ${res.ai_detection_engine?.active_model || '2D-FFT Multi-Spectral'}`
                        });
                      } else {
                        setEndpointTestResult({
                          tested: true,
                          success: false,
                          backendActive: false,
                          details: 'FastAPI Backend Offline — enter your Render HTTPS URL for live Gemini AI & biometric matching'
                        });
                      }
                    } catch (err: any) {
                      setEndpointTestResult({
                        tested: true,
                        success: false,
                        backendActive: false,
                        details: err.message || 'Connection test failed'
                      });
                    } finally {
                      setTestingEndpoint(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[var(--tx-cta)] text-[var(--tx-cta-text)] text-xs font-bold hover:opacity-90 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Activity className={`w-3.5 h-3.5 ${testingEndpoint ? 'animate-spin' : ''}`} />
                  <span>{testingEndpoint ? 'Testing...' : 'Test Diagnostic Ping'}</span>
                </button>

                {endpointTestResult && (
                  <span
                    className={`text-[11px] font-mono font-bold px-2.5 py-1 rounded border ${
                      endpointTestResult.success
                        ? 'bg-[var(--tx-highlight)] text-[var(--tx-highlight-text)] border-[var(--tx-border)]'
                        : 'bg-[var(--tx-warning)] text-[var(--tx-warning-text)] border-[var(--tx-border)]'
                    }`}
                  >
                    {endpointTestResult.details}
                  </span>
                )}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
              <span className="text-xs font-semibold text-[var(--tx-muted)] block mb-1">
                Custom FastAPI Backend URL
              </span>
              <div className="flex flex-wrap gap-2 mt-1">
                <input
                  type="text"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="e.g. https://trustx-ai-api.onrender.com/api"
                  className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-lg glass-input focus:outline-none font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    setCustomApiUrl(customUrl);
                    setApiSaveMsg(customUrl ? 'Custom API URL configured!' : 'Reset to default mode.');
                    setTimeout(() => setApiSaveMsg(null), 3000);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[var(--tx-cta)] text-[var(--tx-cta-text)] text-xs font-bold hover:opacity-90 transition-all cursor-pointer"
                >
                  Save
                </button>
                {customUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomUrl('');
                      setCustomApiUrl(null);
                      setApiSaveMsg('Cleared custom URL.');
                      setTimeout(() => setApiSaveMsg(null), 3000);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[var(--tx-text)] text-xs font-semibold hover:bg-[var(--tx-highlight)] hover:text-[var(--tx-highlight-text)] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Presets */}
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <span className="text-[10px] text-[var(--tx-muted)]">Presets:</span>
                <button
                  type="button"
                  onClick={() => setCustomUrl('http://localhost:8000/api')}
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[var(--tx-text)] hover:bg-[var(--tx-highlight)] hover:text-[var(--tx-highlight-text)] transition-colors cursor-pointer"
                >
                  http://localhost:8000/api
                </button>
                <button
                  type="button"
                  onClick={() => setCustomUrl('http://127.0.0.1:8000/api')}
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[var(--tx-text)] hover:bg-[var(--tx-highlight)] hover:text-[var(--tx-highlight-text)] transition-colors cursor-pointer"
                >
                  http://127.0.0.1:8000/api
                </button>
              </div>

              {apiSaveMsg && (
                <span className="text-[11px] text-[var(--tx-text)] mt-2 block font-semibold">
                  {apiSaveMsg} (Reload page to reconnect)
                </span>
              )}

              <p className="text-[10px] text-[var(--tx-muted)] mt-2 leading-relaxed">
                <Info className="w-3 h-3 inline mr-1 text-[var(--tx-cta)]" />
                Connect your Render Free Web Service HTTPS URL here (or set <code className="font-mono">VITE_API_URL</code>) for live Gemini image/video/document analysis and backend OCR. Firebase Auth and Realtime Database remain active on the free Spark plan; binary Firebase Storage is disabled under zero-billing mode.
              </p>
            </div>
          </div>
        </GlassCard>

        {/* Firebase App Check & Protected APIs Diagnostics */}
        <GlassCard className="p-6 lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-[var(--tx-bg)] text-[var(--tx-cta)] border border-[var(--tx-border)]">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-[var(--tx-text)]">
                    Firebase App Check &amp; Protected APIs
                  </h3>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border border-[var(--tx-border)] ${
                      appCheckInfo.initialized
                        ? 'bg-[var(--tx-highlight)] text-[var(--tx-highlight-text)]'
                        : 'bg-[var(--tx-warning)] text-[var(--tx-warning-text)]'
                    }`}
                  >
                    {appCheckInfo.initialized ? 'reCAPTCHA Enterprise Active' : 'Not Initialized'}
                  </span>
                </div>
                <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                  Live cryptographic attestation across Cloud Firestore (Enforced), Realtime Database (Enforced), Firebase Auth, and Custom Backend (`X-Firebase-AppCheck`). All checks report live results without simulation.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={diagLoading}
              onClick={async () => {
                setDiagLoading(true);
                const [tok, fsPing, rtPing, authPing, beCheck] = await Promise.all([
                  getAppCheckTokenSafe(true),
                  testFirestorePing(),
                  testRealtimeDbPing(),
                  testFirebaseAuthConnectivity(),
                  verifyBackendAppCheck()
                ]);
                setAppCheckTokenResult(tok);
                setFirestorePing({ tested: true, ...fsPing });
                setRtdbPingResult(rtPing);
                setFbAuthResult(authPing);
                setBackendAppCheckResult(beCheck);
                setDiagLoading(false);
              }}
              className="px-4 py-2 rounded-xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] font-bold text-xs flex items-center gap-2 shadow-sm hover:opacity-90 transition-all cursor-pointer disabled:opacity-50 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${diagLoading ? 'animate-spin' : ''}`} />
              <span>{diagLoading ? 'Running Live Checks...' : 'Run Full Live Diagnostics'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* 1. App Check Web Provider */}
            <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] flex flex-col justify-between gap-2">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)]">
                    App Check Token
                  </span>
                  <KeyRound className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                </div>
                <div className="text-xs font-bold text-[var(--tx-text)] mt-1">
                  {appCheckTokenResult
                    ? appCheckTokenResult.ok
                      ? 'Valid JWT Issued'
                      : 'Token Failed'
                    : appCheckInfo.initialized
                    ? 'Provider Ready'
                    : 'Unavailable'}
                </div>
                <div className="text-[10px] font-mono text-[var(--tx-muted)] mt-1 break-all">
                  Key: {appCheckInfo.siteKeyMasked}
                </div>
                {appCheckTokenResult && (
                  <div
                    className={`text-[10px] mt-1.5 break-words font-semibold px-2 py-1 rounded ${
                      appCheckTokenResult.ok
                        ? 'bg-[var(--tx-highlight)] text-[var(--tx-highlight-text)]'
                        : 'bg-[var(--tx-warning)] text-[var(--tx-warning-text)]'
                    }`}
                  >
                    {appCheckTokenResult.ok
                      ? `Token: ${appCheckTokenResult.tokenPreview}`
                      : appCheckTokenResult.error}
                  </div>
                )}
              </div>
              <button
                type="button"
                disabled={diagLoading}
                onClick={async () => {
                  setDiagLoading(true);
                  const res = await getAppCheckTokenSafe(true);
                  setAppCheckTokenResult(res);
                  setDiagLoading(false);
                }}
                className="mt-1 px-2.5 py-1 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[11px] font-semibold text-[var(--tx-text)] hover:bg-[var(--tx-highlight)] hover:text-[var(--tx-highlight-text)] transition-colors text-center cursor-pointer"
              >
                Fetch Token
              </button>
            </div>

            {/* 2. Realtime Database (Enforced) */}
            <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] flex flex-col justify-between gap-2">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)]">
                    Realtime DB (Enforced)
                  </span>
                  <Radio className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                </div>
                <div className="text-xs font-bold text-[var(--tx-text)] mt-1">
                  {rtdbPingResult
                    ? rtdbPingResult.success
                      ? `Verified (${rtdbPingResult.latencyMs}ms)`
                      : 'Rejected / Offline'
                    : 'Not Tested'}
                </div>
                <div className="text-[10px] font-mono text-[var(--tx-muted)] mt-1 break-all">
                  {RTDB_DATABASE_URL}
                </div>
                {rtdbPingResult && !rtdbPingResult.success && (
                  <div className="text-[10px] bg-[var(--tx-warning)] text-[var(--tx-warning-text)] font-semibold px-2 py-1 rounded mt-1.5 break-words">
                    {rtdbPingResult.error}
                  </div>
                )}
              </div>
              <button
                type="button"
                disabled={diagLoading}
                onClick={async () => {
                  setDiagLoading(true);
                  const res = await testRealtimeDbPing();
                  setRtdbPingResult(res);
                  setDiagLoading(false);
                }}
                className="mt-1 px-2.5 py-1 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[11px] font-semibold text-[var(--tx-text)] hover:bg-[var(--tx-highlight)] hover:text-[var(--tx-highlight-text)] transition-colors text-center cursor-pointer"
              >
                Test RTDB Ping
              </button>
            </div>

            {/* 3. Firebase Authentication (Preview) */}
            <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] flex flex-col justify-between gap-2">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)]">
                    Firebase Auth (Preview)
                  </span>
                  <Lock className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                </div>
                <div className="text-xs font-bold text-[var(--tx-text)] mt-1">
                  {fbAuthResult
                    ? fbAuthResult.success
                      ? `API Reachable (${fbAuthResult.latencyMs}ms)`
                      : 'Auth API Error'
                    : fbAuthStatus.signedIn
                    ? 'Signed In'
                    : 'Not Tested'}
                </div>
                <div className="text-[10px] font-mono text-[var(--tx-muted)] mt-1 truncate">
                  {fbAuthStatus.signedIn ? fbAuthStatus.email : 'identitytoolkit API'}
                </div>
                {fbAuthResult && !fbAuthResult.success && (
                  <div className="text-[10px] bg-[var(--tx-warning)] text-[var(--tx-warning-text)] font-semibold px-2 py-1 rounded mt-1.5 break-words">
                    {fbAuthResult.error}
                  </div>
                )}
              </div>
              <button
                type="button"
                disabled={diagLoading}
                onClick={async () => {
                  setDiagLoading(true);
                  const res = await testFirebaseAuthConnectivity();
                  setFbAuthResult(res);
                  setDiagLoading(false);
                }}
                className="mt-1 px-2.5 py-1 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[11px] font-semibold text-[var(--tx-text)] hover:bg-[var(--tx-highlight)] hover:text-[var(--tx-highlight-text)] transition-colors text-center cursor-pointer"
              >
                Test Auth API
              </button>
            </div>

            {/* 4. Custom Backend JWKS Verification */}
            <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] flex flex-col justify-between gap-2">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)]">
                    Custom Backend
                  </span>
                  <Server className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                </div>
                <div className="text-xs font-bold text-[var(--tx-text)] mt-1">
                  {backendAppCheckResult
                    ? backendAppCheckResult.verified
                      ? 'JWKS Verified (RS256)'
                      : backendAppCheckResult.backendOnline
                      ? 'Token Rejected'
                      : 'Backend Offline'
                    : 'Not Tested'}
                </div>
                <div className="text-[10px] font-mono text-[var(--tx-muted)] mt-1 truncate">
                  /api/security/app-check/verify
                </div>
                {backendAppCheckResult && (
                  <div
                    className={`text-[10px] mt-1.5 break-words font-semibold px-2 py-1 rounded ${
                      backendAppCheckResult.verified
                        ? 'bg-[var(--tx-highlight)] text-[var(--tx-highlight-text)]'
                        : 'bg-[var(--tx-warning)] text-[var(--tx-warning-text)]'
                    }`}
                  >
                    {backendAppCheckResult.verified
                      ? `App ID: ${backendAppCheckResult.app_id}`
                      : backendAppCheckResult.error}
                  </div>
                )}
              </div>
              <button
                type="button"
                disabled={diagLoading}
                onClick={async () => {
                  setDiagLoading(true);
                  const res = await verifyBackendAppCheck();
                  setBackendAppCheckResult(res);
                  setDiagLoading(false);
                }}
                className="mt-1 px-2.5 py-1 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[11px] font-semibold text-[var(--tx-text)] hover:bg-[var(--tx-highlight)] hover:text-[var(--tx-highlight-text)] transition-colors text-center cursor-pointer"
              >
                Verify Backend Token
              </button>
            </div>
          </div>
        </GlassCard>

        {/* Cloud Firestore Native & Data Sync */}
        <GlassCard className="p-6 lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-[var(--tx-bg)] text-[var(--tx-cta)] border border-[var(--tx-border)]">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-[var(--tx-text)]">
                    Cloud Firestore Native Database (App Check Enforced)
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--tx-highlight)] text-[var(--tx-highlight-text)] border border-[var(--tx-border)]">
                    Project: trustx-ai
                  </span>
                </div>
                <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                  Synchronize cases, audit chains, and forensic reports with Google Cloud Firestore Native. Counts reflect actual database queries.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={firestoreLoading}
                onClick={async () => {
                  setFirestoreLoading(true);
                  const ping = await testFirestorePing();
                  setFirestorePing({ tested: true, ...ping });
                  setFirestoreLoading(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-[var(--tx-warning)] text-[var(--tx-warning-text)] border border-[var(--tx-border)] text-xs font-bold hover:opacity-90 transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Test Ping</span>
              </button>

              <button
                type="button"
                disabled={firestoreLoading}
                onClick={async () => {
                  setFirestoreLoading(true);
                  setCloudStatsError(null);
                  const stats = await getFirestoreStats();
                  if (stats.connected) {
                    setCloudStats(stats);
                    setFirestoreSyncMsg({
                      text: `Fetched live cloud counts: ${stats.casesCount} cases, ${stats.auditCount} audit blocks, ${stats.reportsCount} reports, ${stats.usersCount} users.`,
                      isError: false
                    });
                  } else {
                    setCloudStats(null);
                    setCloudStatsError(stats.error || 'Unable to query Firestore');
                    setFirestoreSyncMsg({
                      text: `Firestore query failed: ${stats.error || 'Check App Check / security rules'}`,
                      isError: true
                    });
                  }
                  setFirestoreLoading(false);
                  setTimeout(() => setFirestoreSyncMsg(null), 6000);
                }}
                className="px-3 py-1.5 rounded-lg bg-[var(--tx-bg)] text-[var(--tx-text)] border border-[var(--tx-border)] text-xs font-semibold hover:bg-[var(--tx-highlight)] hover:text-[var(--tx-highlight-text)] transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${firestoreLoading ? 'animate-spin' : ''}`} />
                <span>Load Cloud Counts</span>
              </button>
            </div>
          </div>

          {/* Firestore Connection Badge & Ping Latency */}
          {firestorePing && (
            <div
              className={`p-3 rounded-xl mb-4 border text-xs font-semibold flex items-center justify-between ${
                firestorePing.success
                  ? 'bg-[var(--tx-highlight)] border-[var(--tx-border)] text-[var(--tx-highlight-text)]'
                  : 'bg-[var(--tx-warning)] border-[var(--tx-border)] text-[var(--tx-warning-text)]'
              }`}
            >
              <div className="flex items-center gap-2">
                {firestorePing.success ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {firestorePing.success
                    ? `Firestore Ping Nominal | Round-trip latency: ${firestorePing.latencyMs}ms | Database: projects/trustx-ai/databases/(default)`
                    : `Firestore Connection Error: ${firestorePing.error}`}
                </span>
              </div>
            </div>
          )}

          {/* Cloud Collections Overview */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            {collectionCards.map((col) => (
              <div
                key={col.name}
                className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]"
              >
                <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">
                  Collection: {col.name}
                </span>
                <span className="text-lg font-black text-[var(--tx-text)] mt-1 block">
                  {col.value}
                </span>
                <span className="text-[10px] text-[var(--tx-muted)]">{col.subtitle}</span>
              </div>
            ))}
          </div>

          {/* Bulk Sync Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--tx-border)]">
            <button
              type="button"
              disabled={firestoreLoading}
              onClick={async () => {
                setFirestoreLoading(true);
                const localCases = getStoredCases();
                const res = await bulkSyncCasesToFirestore(localCases);
                if (res.failed > 0 || (localCases.length > 0 && res.synced === 0)) {
                  setFirestoreSyncMsg({
                    text: `Sync failed for ${res.failed}/${localCases.length} cases (${res.synced} synced). ${res.lastError || 'Check App Check & Firestore rules.'}`,
                    isError: true
                  });
                } else {
                  setFirestoreSyncMsg({
                    text: `Verified synchronization of ${res.synced} case records to Cloud Firestore.`,
                    isError: false
                  });
                }
                setFirestoreLoading(false);
                setTimeout(() => setFirestoreSyncMsg(null), 6000);
              }}
              className="px-4 py-2 rounded-xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] font-bold text-xs flex items-center gap-2 shadow-sm hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              <CloudUpload className="w-4 h-4" />
              <span>Push Local Cases to Cloud ({getStoredCases().length})</span>
            </button>

            <button
              type="button"
              disabled={firestoreLoading}
              onClick={async () => {
                setFirestoreLoading(true);
                const localChain = getStoredAuditChain();
                const res = await bulkSyncAuditChainToFirestore(localChain);
                if (res.failed > 0 || (localChain.length > 0 && res.synced === 0)) {
                  setFirestoreSyncMsg({
                    text: `Audit sync failed for ${res.failed}/${localChain.length} blocks (${res.synced} synced). ${res.lastError || 'Check App Check & Firestore rules.'}`,
                    isError: true
                  });
                } else {
                  setFirestoreSyncMsg({
                    text: `Verified mirroring of ${res.synced} cryptographic audit blocks to Cloud Firestore.`,
                    isError: false
                  });
                }
                setFirestoreLoading(false);
                setTimeout(() => setFirestoreSyncMsg(null), 6000);
              }}
              className="px-4 py-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] text-[var(--tx-text)] hover:text-[var(--tx-highlight-text)] border border-[var(--tx-border)] font-semibold text-xs flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Layers className="w-4 h-4" />
              <span>Push Audit Ledger to Cloud ({getStoredAuditChain().length} Blocks)</span>
            </button>

            {firestoreSyncMsg && (
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-lg border flex items-center gap-1.5 ${
                  firestoreSyncMsg.isError
                    ? 'bg-[var(--tx-warning)] text-[var(--tx-warning-text)] border-[var(--tx-border)]'
                    : 'bg-[var(--tx-highlight)] text-[var(--tx-highlight-text)] border-[var(--tx-border)]'
                }`}
              >
                {firestoreSyncMsg.isError ? (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{firestoreSyncMsg.text}</span>
              </span>
            )}
          </div>
        </GlassCard>

        {/* Visual Appearance & Theme Selection */}
        <GlassCard className="p-6 lg:col-span-2">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="text-sm font-bold text-[var(--tx-text)]">
                Visual Theme &amp; Color Mode
              </h3>
              <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                Select your preferred warm amber or deep terracotta visual mode for the TrustX AI forensic workstation.
              </p>
            </div>
            <div className="text-xs font-mono text-[var(--tx-muted)]">
              Active:{' '}
              <strong className="text-[var(--tx-cta)] uppercase">{actualTheme} Mode</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Light Mode Card */}
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                theme === 'light'
                  ? 'bg-[var(--tx-highlight)] text-[var(--tx-highlight-text)] border-[var(--tx-cta)] shadow-sm'
                  : 'bg-[var(--tx-bg)] text-[var(--tx-text)] border-[var(--tx-border)] hover:bg-[var(--tx-highlight)] hover:text-[var(--tx-highlight-text)]'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-xl bg-[var(--tx-warning)] text-[var(--tx-warning-text)]">
                  <Sun className="w-5 h-5" />
                </div>
                {theme === 'light' && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--tx-cta)] text-[var(--tx-cta-text)]">
                    Active
                  </span>
                )}
              </div>
              <div>
                <h4 className="text-xs font-bold">Light Mode</h4>
                <p className="text-[11px] opacity-90 mt-1 leading-snug">
                  Warm cream and honey amber surface calibrated for clear daytime forensic inspection.
                </p>
              </div>
            </button>

            {/* Dark Mode Card */}
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                theme === 'dark'
                  ? 'bg-[var(--tx-highlight)] text-[var(--tx-highlight-text)] border-[var(--tx-cta)] shadow-sm'
                  : 'bg-[var(--tx-bg)] text-[var(--tx-text)] border-[var(--tx-border)] hover:bg-[var(--tx-highlight)] hover:text-[var(--tx-highlight-text)]'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)]">
                  <Moon className="w-5 h-5" />
                </div>
                {theme === 'dark' && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--tx-cta)] text-[var(--tx-cta-text)]">
                    Active
                  </span>
                )}
              </div>
              <div>
                <h4 className="text-xs font-bold">Dark Terracotta Mode</h4>
                <p className="text-[11px] opacity-90 mt-1 leading-snug">
                  Deep espresso-terracotta enclave with burnt-orange CTAs and warm peach legibility.
                </p>
              </div>
            </button>

            {/* System Mode Card */}
            <button
              type="button"
              onClick={() => setTheme('system')}
              className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                theme === 'system'
                  ? 'bg-[var(--tx-highlight)] text-[var(--tx-highlight-text)] border-[var(--tx-cta)] shadow-sm'
                  : 'bg-[var(--tx-bg)] text-[var(--tx-text)] border-[var(--tx-border)] hover:bg-[var(--tx-highlight)] hover:text-[var(--tx-highlight-text)]'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[var(--tx-text)]">
                  <Laptop className="w-5 h-5" />
                </div>
                {theme === 'system' && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--tx-cta)] text-[var(--tx-cta-text)]">
                    Auto ({actualTheme})
                  </span>
                )}
              </div>
              <div>
                <h4 className="text-xs font-bold">System Synchronized</h4>
                <p className="text-[11px] opacity-90 mt-1 leading-snug">
                  Automatically syncs with your operating system light and dark schedule.
                </p>
              </div>
            </button>
          </div>
        </GlassCard>

        {/* Android Native Workstation Application */}
        <GlassCard className="p-6 lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-[var(--tx-bg)] text-[var(--tx-cta)] border border-[var(--tx-border)]">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[var(--tx-text)]">
                  TrustX AI Android Application
                </h3>
                <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                  Native Android package (APK) compiled with camera document intake, liveness checks, and offline verification support.
                </p>
                <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-[var(--tx-muted)] font-mono">
                  <span>
                    Package: <strong className="text-[var(--tx-text)]">ai.trustx.app</strong>
                  </span>
                  <span>|</span>
                  <span>
                    Size: <strong className="text-[var(--tx-text)]">4.6 MB</strong>
                  </span>
                  <span>|</span>
                  <span>
                    Build: <strong className="text-[var(--tx-cta)]">v2.4 Debug</strong>
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
              <a
                href="/api/download/apk"
                download="trustx-ai-debug.apk"
                className="px-4 py-2.5 rounded-xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm hover:opacity-90 transition-all cursor-pointer"
                title="Direct APK Download from Backend API"
              >
                <Download className="w-4 h-4" />
                <span>Download APK</span>
              </a>
              <a
                href="/trustx-ai-app.zip"
                download="trustx-ai-app.zip"
                className="px-4 py-2.5 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] text-[var(--tx-text)] hover:text-[var(--tx-highlight-text)] border border-[var(--tx-border)] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                title="ZIP Archive containing APK for all platforms"
              >
                <Download className="w-4 h-4 text-[var(--tx-cta)]" />
                <span>Download ZIP</span>
              </a>
            </div>
          </div>
        </GlassCard>

        {/* Device Preview & Testing Sandbox */}
        {onViewportModeChange && (
          <GlassCard className="p-6 lg:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-[var(--tx-text)]">
                  Responsive Testing &amp; Device Simulator
                </h3>
                <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                  Internal testing control to preview the application layout in a simulated mobile device frame.
                </p>
              </div>

              <div className="flex items-center p-1 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] self-start sm:self-auto shrink-0">
                <button
                  type="button"
                  onClick={() => onViewportModeChange('responsive')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    viewportMode === 'responsive'
                      ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)] shadow-sm'
                      : 'text-[var(--tx-muted)] hover:text-[var(--tx-text)]'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>Desktop (Responsive)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onViewportModeChange('mobile-sim')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    viewportMode === 'mobile-sim'
                      ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)] shadow-sm'
                      : 'text-[var(--tx-muted)] hover:text-[var(--tx-text)]'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Mobile App Sim</span>
                </button>
              </div>
            </div>
          </GlassCard>
        )}
      </div>
    </div>
  );
};
