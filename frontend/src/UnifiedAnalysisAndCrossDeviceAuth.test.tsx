// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import { UnifiedMediaDocumentAnalysisView } from './components/analysis';
import { DesktopSidebar } from './components/layout';
import { MediaReportView } from './components/media';
import * as api from './api';
import * as firebaseClient from './firebase';

describe('Cross-Device Auth Persistence, Unified AI Media & Document Analysis, and Navigation Cleanup', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
  });

  it('1. Configures browserLocalPersistence / browserSessionPersistence and handles unauthenticated state safely', async () => {
    await expect(firebaseClient.setAuthSessionPersistence(true)).resolves.toBeUndefined();
    await expect(firebaseClient.setAuthSessionPersistence(false)).resolves.toBeUndefined();

    const proc = (globalThis as any).process;
    const fs = proc.getBuiltinModule('node:fs');
    const path = proc.getBuiltinModule('node:path');
    const firebaseSrc = fs.readFileSync(path.resolve(proc.cwd(), 'src/firebase.ts'), 'utf8');
    expect(firebaseSrc).toContain('browserLocalPersistence');
    expect(firebaseSrc).toContain('browserSessionPersistence');

    const Probe: React.FC = () => {
      const { authStatus, authError, isAuthenticated } = useAuth();
      return (
        <div>
          <span data-testid="probe-status">{authStatus}</span>
          <span data-testid="probe-auth">{String(isAuthenticated)}</span>
          <span data-testid="probe-err">{authError || ''}</span>
        </div>
      );
    };

    vi.spyOn(firebaseClient, 'waitForAuthInit').mockResolvedValue(null);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <AuthProvider>
          <Probe />
        </AuthProvider>
      );
      await new Promise((r) => setTimeout(r, 30));
    });

    expect(container.querySelector('[data-testid="probe-status"]')?.textContent).toBe('unauthenticated');
    expect(container.querySelector('[data-testid="probe-auth"]')?.textContent).toBe('false');

    await act(async () => {
      root.unmount();
    });
  });

  it('2. Standalone Image Forensics and Video Forensics nav items are removed in DesktopSidebar and MobileDrawer', async () => {
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <MotionConfig reducedMotion="always">
          <DesktopSidebar
            activeTab="media-authenticity"
            onTabChange={vi.fn()}
            isCollapsed={false}
            onToggleCollapse={vi.fn()}
            pendingCasesCount={0}
          />
        </MotionConfig>
      );
    });

    const txt = container.textContent || '';
    expect(txt).toContain('AI Media & Doc Analysis');
    expect(txt).not.toContain('Image Forensics');
    expect(txt).not.toContain('Video Forensics');

    const proc = (globalThis as any).process;
    const fs = proc.getBuiltinModule('node:fs');
    const path = proc.getBuiltinModule('node:path');
    const drawerSrc = fs.readFileSync(path.resolve(proc.cwd(), 'src/components/layout/MobileDrawer.tsx'), 'utf8');
    expect(drawerSrc).toContain('AI Media & Document Analysis');
    expect(drawerSrc).not.toContain("'image-forensics'");
    expect(drawerSrc).not.toContain("'video-forensics'");

    await act(async () => {
      root.unmount();
    });
  });

  it('3. Unified AI Media & Document Analysis renders all 3 modes and rejects invalid file types with error banner', async () => {
    vi.spyOn(api, 'getMediaEngineReady').mockResolvedValue({
      status: 'ready',
      ocr_engine: { available: true, engine: 'RapidOCR ONNX & PyMuPDF' },
      gemini_ai: { configured: true, model: 'gemini-4-hydrogen' }
    });

    const onCompleted = vi.fn();
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <UnifiedMediaDocumentAnalysisView
          onAnalysisCompleted={onCompleted}
          onOpenHistory={vi.fn()}
          onNotify={vi.fn()}
        />
      );
      await new Promise((r) => setTimeout(r, 30));
    });

    const txt = container.textContent || '';
    expect(txt).toContain('AI Media & Document Analysis');
    expect(txt).toContain('Analyze images, videos, and documents using OCR and advanced Gemini AI.');
    expect(container.querySelector('[data-testid="analysis-mode-image"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="analysis-mode-video"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="analysis-mode-document"]')).not.toBeNull();
    expect(txt).not.toContain('OCR UNAVAILABLE');

    // Trigger invalid file rejection
    const input = container.querySelector('[data-testid="unified-file-input"]') as HTMLInputElement;
    const badFile = new File(['bad'], 'script.exe', { type: 'application/x-msdownload' });
    await act(async () => {
      Object.defineProperty(input, 'files', { value: [badFile], configurable: true });
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.querySelector('[data-testid="analysis-error-panel"]')?.textContent).toContain('Unsupported file');

    await act(async () => {
      root.unmount();
    });
  });

  it('4. MediaReportView renders Gemini AI card + masked OCR understanding fields safely without crashing on nested objects', async () => {
    const sampleReport: any = {
      report_id: 'REP-MED-9001',
      dt_id: 'DT-MED-9001',
      analysis_id: 'ANL-MED-9001',
      filename: 'credential_scan.jpg',
      media_type: 'image',
      file_format: 'JPEG',
      file_size_bytes: 20480,
      primary_category: 'Inconclusive / Requires Manual Review',
      multi_category_flags: [],
      visual_category: 'Identity document',
      visual_category_confidence: 92,
      trust_score: 84,
      risk_tier: 'LOW_RISK_FAST_TRACK',
      ai_detection: {
        model_name: 'TrustX-SpectralResNet-v1.2',
        model_version: '1.2.0',
        ai_generation_score: 12,
        verdict: 'LIKELY_ORGANIC',
        spectral_entropy: 0.8,
        high_freq_decay_rate: 2.1,
        checkerboard_artifact_score: 0,
        gan_grid_anomaly: 0,
        findings: ['No synthetic checkerboard grid observed.'],
        calibration_info: {},
        status: 'AVAILABLE'
      },
      manipulation_detection: {
        tamper_risk_score: 14,
        verdict: 'CLEAN',
        ela_max_divergence: 4.2,
        ela_anomaly_detected: false,
        noise_inconsistency_score: 6.1,
        splicing_detected: false,
        copy_move_clones_detected: false,
        cloned_regions_count: 0,
        findings: ['Consistent JPEG compression across regions.'],
        heatmap_description: 'ELA visualization baseline'
      },
      provenance: {
        c2pa_status: 'NOT_FOUND',
        has_c2pa_manifest: false,
        assertions: [],
        ai_declarations: [],
        exif_metadata: {},
        gps_coordinates_present: false,
        sha256_hash: 'a'.repeat(64),
        md5_hash: 'b'.repeat(32),
        metadata_anomalies: [],
        findings: ['No C2PA manifest found.']
      },
      ocr_result: {
        extracted_text: 'Full Name: Priya Sharma\nDate of Birth: 1995-05-20\nAadhaar: XXXX-XXXX-9012',
        character_count: 68,
        detected_fields: {
          applicant_name: 'Priya Sharma',
          date_of_birth: '1995-05-20',
          aadhaar_number: 'XXXX-XXXX-9012',
          _understanding: {
            document_type: 'Identity Document',
            extracted_fields: [
              {
                key: 'applicant_name',
                label: 'Full Name',
                value: 'Priya Sharma',
                source_text: 'Full Name: Priya Sharma',
                confidence: 97.5
              }
            ]
          },
          _page_results: [{ page_number: 1, status: 'completed' }]
        },
        text_blocks: [],
        language: 'eng',
        document_summary: 'Identity document for Priya Sharma.',
        is_redacted: true,
        ocr_available: true,
        confidence_score: 97.5
      },
      gemini_analysis: {
        gemini_available: true,
        status: 'completed',
        model: 'gemini-4-hydrogen',
        objects_and_content: ['ID Card', 'Portrait Photo'],
        description: 'Clear scan of an official identification credential.',
        authenticity_assessment: {
          observed_evidence: ['Sharp printed typography matching surface plane.'],
          possible_manipulation_indicators: [],
          ai_generated_assessment: 'No definitive AI generation signature observed; visual inspection alone is non-conclusive.',
          uncertain_or_inconclusive_findings: ['Cryptographic registry check required for issuer confirmation.']
        },
        limitations_disclaimer: 'Visual inspection alone cannot conclusively verify originality.'
      },
      summary_findings: ['Baseline checks completed.'],
      limitations_disclaimer: 'Advisory assessment only.',
      created_at: '2026-12-10T10:00:00Z',
      review_status: 'PENDING'
    };

    const root = createRoot(container);
    await act(async () => {
      root.render(
        <MediaReportView
          report={sampleReport}
          officerName="Officer Test"
          onBack={vi.fn()}
          onReprocess={vi.fn()}
          onNotify={vi.fn()}
        />
      );
    });

    const gemPanel = container.querySelector('[data-testid="gemini-analysis-panel"]');
    expect(gemPanel).not.toBeNull();
    expect(gemPanel?.textContent).toContain('Clear scan of an official identification credential.');
    expect(gemPanel?.textContent).toContain('Qualitative Authenticity Assessment');
    expect(container.textContent).toContain('Reprocess');
    expect(container.textContent).toContain('Download Report');
    expect(container.textContent).toContain('97.5% OCR conf');

    const ocrHeader = Array.from(container.querySelectorAll('h3')).find((h) =>
      h.textContent?.includes('Document Intelligence & OCR Text Layer')
    );
    expect(ocrHeader).toBeTruthy();
    await act(async () => {
      ocrHeader!.closest('div[class*="cursor-pointer"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(container.textContent).toContain('OCR Recognition Confidence');
    expect(container.querySelector('[data-testid="media-report-page-results"]')).not.toBeNull();

    await act(async () => {
      root.unmount();
    });
  });

  it('5. Configures explicit RTDB asia-southeast1 URL with getDatabase(app, url), CRUD/onValue/off APIs, and strict database.rules.json', () => {
    expect(firebaseClient.RTDB_DATABASE_URL).toBe(
      'https://trustx-ai-default-rtdb.asia-southeast1.firebasedatabase.app/'
    );
    expect(typeof firebaseClient.syncUserProfileToRtdb).toBe('function');
    expect(typeof firebaseClient.saveUserSettingsToRtdb).toBe('function');
    expect(typeof firebaseClient.saveAnalysisHistoryToRtdb).toBe('function');
    expect(typeof firebaseClient.createUploadRecordInRtdb).toBe('function');
    expect(typeof firebaseClient.updateUploadRecordInRtdb).toBe('function');
    expect(typeof firebaseClient.pushNotificationToRtdb).toBe('function');
    expect(typeof firebaseClient.setAnalysisJobInRtdb).toBe('function');
    expect(typeof firebaseClient.subscribeToAnalysisJobs).toBe('function');
    expect(typeof firebaseClient.subscribeToRtdbAnalysisHistory).toBe('function');

    const proc = (globalThis as any).process;
    const fs = proc.getBuiltinModule('node:fs');
    const path = proc.getBuiltinModule('node:path');
    const fbSrc = fs.readFileSync(path.resolve(proc.cwd(), 'src/firebase.ts'), 'utf8');
    expect(fbSrc).toContain('getDatabase(app, RTDB_DATABASE_URL)');
    expect(fbSrc).toContain('rtdbOff(');
    expect(fbSrc).toContain('rtdbPush(');
    expect(fbSrc).toContain('rtdbUpdate(');
    expect(fbSrc).toContain('rtdbSet(');

    const rulesRaw = fs.readFileSync(path.resolve(proc.cwd(), '..', 'database.rules.json'), 'utf8');
    const rules = JSON.parse(rulesRaw);
    expect(rules.rules['.read']).toBe(false);
    expect(rules.rules['.write']).toBe(false);
    expect(rules.rules.users['$uid']['.read']).toBe('auth != null && auth.uid === $uid');
    expect(rules.rules.users['$uid']['.write']).toBe('auth != null && auth.uid === $uid');
    expect(rules.rules.users['$uid'].profile).toBeDefined();
    expect(rules.rules.users['$uid'].settings).toBeDefined();
    expect(rules.rules.users['$uid'].analysisHistory).toBeDefined();
    expect(rules.rules.users['$uid'].uploads).toBeDefined();
    expect(rules.rules.users['$uid'].notifications).toBeDefined();
    expect(rules.rules.analysisJobs['$uid']['.read']).toBe('auth != null && auth.uid === $uid');
    expect(rules.rules.analysisJobs['$uid']['.write']).toBe('auth != null && auth.uid === $uid');
  });
});
