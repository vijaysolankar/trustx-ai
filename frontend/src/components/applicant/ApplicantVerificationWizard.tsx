import React, { useState, useRef, useEffect } from 'react';
import {
  User,
  FileText,
  ScanFace,
  Send,
  UploadCloud,
  Camera,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Save,
  RefreshCw,
  Video,
  VideoOff,
  ShieldCheck,
  Award,
  Copy,
  Layers
} from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';
import { VerifyButton, LivenessUnlock, MagneticSave, MotionControlState } from '../motion';
import {
  ApplicantVerificationRecord,
  DocumentUnderstandingResult,
  OcrExtractionResult,
  ToastMessage
} from '../../types';
import { saveVerificationDraft, submitApplicantVerification } from '../../api';
import { runDocumentOcrPipeline } from '../../utils/ocrEngine';

interface ApplicantVerificationWizardProps {
  applicantNameDefault?: string;
  applicantEmailDefault?: string;
  initialDraft?: ApplicantVerificationRecord | null;
  onSubmitted: (record: ApplicantVerificationRecord) => void;
  onDraftSaved?: (record: ApplicantVerificationRecord) => void;
  onNotify?: (type: ToastMessage['type'], title: string, message: string) => void;
  onCancel?: () => void;
}

type WizardStep = 'personal' | 'document' | 'selfie' | 'review' | 'submitted';

export const ApplicantVerificationWizard: React.FC<ApplicantVerificationWizardProps> = ({
  applicantNameDefault = '',
  applicantEmailDefault = '',
  initialDraft = null,
  onSubmitted,
  onDraftSaved,
  onNotify,
  onCancel
}) => {
  const [step, setStep] = useState<WizardStep>('personal');
  const [draftId, setDraftId] = useState<string | undefined>(initialDraft?.application_id);

  // Personal Info
  const [applicantName, setApplicantName] = useState(initialDraft?.applicant_name || applicantNameDefault);
  const [dateOfBirth, setDateOfBirth] = useState(initialDraft?.date_of_birth || '');
  const [gender, setGender] = useState(initialDraft?.gender || 'MALE');
  const [phone, setPhone] = useState(initialDraft?.phone || '');
  const [nationality, setNationality] = useState(initialDraft?.nationality || 'India');
  const [credentialType, setCredentialType] = useState(initialDraft?.credential_type || 'Aadhaar Card');
  const [documentNumber, setDocumentNumber] = useState('');
  const [consentGiven, setConsentGiven] = useState(Boolean(initialDraft?.consent_given));

  // Document & OCR
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docPreview, setDocPreview] = useState<string | null>(null);
  const [isDocPdf, setIsDocPdf] = useState(false);
  const [secondaryFile, setSecondaryFile] = useState<File | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrResult, setOcrResult] = useState<OcrExtractionResult | null>(null);
  const [understanding, setUnderstanding] = useState<DocumentUnderstandingResult | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);

  // Selfie & Camera Liveness
  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [livenessPromptIndex, setLivenessPromptIndex] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const livenessPrompts = [
    'Look directly into the camera with neutral lighting',
    'Hold steady with your entire face centered inside the frame'
  ];

  // Real interaction telemetry (no fake values)
  const formStartRef = useRef<number>(Date.now());
  const keystrokeTimesRef = useRef<number[]>([]);
  const pasteDetectedRef = useRef<boolean>(false);

  const [savingDraft, setSavingDraft] = useState(false);
  const [draftSavedJustNow, setDraftSavedJustNow] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<ApplicantVerificationRecord | null>(null);
  const [copiedTid, setCopiedTid] = useState(false);
  const [selfieInvalidMsg, setSelfieInvalidMsg] = useState<string | null>(null);
  const [docQualityNote, setDocQualityNote] = useState<{ ok: boolean; label: string } | null>(null);
  const [selfieQualityNote, setSelfieQualityNote] = useState<{ ok: boolean; label: string } | null>(null);
  const [resumedDraftBanner, setResumedDraftBanner] = useState(false);

  const WIZARD_DRAFT_KEY = 'trustx_applicant_wizard_draft_v1';

  useEffect(() => {
    if (initialDraft) return;
    try {
      const saved = localStorage.getItem(WIZARD_DRAFT_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') {
        if (parsed.applicantName && !applicantName) setApplicantName(String(parsed.applicantName));
        if (parsed.dateOfBirth && !dateOfBirth) setDateOfBirth(String(parsed.dateOfBirth));
        if (parsed.credentialType) setCredentialType(String(parsed.credentialType));
        if (parsed.nationality) setNationality(String(parsed.nationality));
        setResumedDraftBanner(true);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (step === 'submitted') {
      try {
        localStorage.removeItem(WIZARD_DRAFT_KEY);
      } catch {}
      return;
    }
    try {
      if (applicantName || dateOfBirth) {
        localStorage.setItem(
          WIZARD_DRAFT_KEY,
          JSON.stringify({ applicantName, dateOfBirth, credentialType, nationality })
        );
      }
    } catch {}
  }, [applicantName, dateOfBirth, credentialType, nationality, step]);

  const inspectImageQuality = (dataUrl: string, onDone: (note: { ok: boolean; label: string }) => void) => {
    if (typeof Image === 'undefined') return;
    const img = new Image();
    img.onload = () => {
      const minDim = Math.min(img.width || 0, img.height || 0);
      if (minDim > 0 && minDim < 320) {
        onDone({ ok: false, label: `Low resolution (${img.width}x${img.height}). Retake closer for sharper OCR.` });
      } else {
        onDone({ ok: true, label: `Clear framing (${img.width}x${img.height}) — ready for checks` });
      }
    };
    img.src = dataUrl;
  };

  const docInputRef = useRef<HTMLInputElement>(null);
  const secondaryInputRef = useRef<HTMLInputElement>(null);
  const selfieInputRef = useRef<HTMLInputElement>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const recordKeystroke = () => {
    keystrokeTimesRef.current.push(Date.now());
  };

  const computeKeystrokeJitter = (): number => {
    const times = keystrokeTimesRef.current;
    if (times.length < 3) return 55.0;
    const deltas: number[] = [];
    for (let i = 1; i < times.length; i++) {
      const d = times[i] - times[i - 1];
      if (d > 5 && d < 2000) deltas.push(d);
    }
    if (deltas.length < 2) return 55.0;
    const mean = deltas.reduce((a, b) => a + b, 0) / deltas.length;
    const variance = deltas.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / deltas.length;
    return Number(Math.min(180, Math.max(8, Math.sqrt(variance))).toFixed(1));
  };

  const validateStep1 = (): boolean => {
    if (!applicantName.trim() || applicantName.trim().length < 2) {
      setErrorMsg('Please enter your full legal name (minimum 2 characters).');
      return false;
    }
    if (!dateOfBirth.trim()) {
      setErrorMsg('Date of birth is required for document consistency verification.');
      return false;
    }
    if (!documentNumber.trim() || documentNumber.trim().length < 4) {
      setErrorMsg('Please enter your identity document reference number (minimum 4 characters).');
      return false;
    }
    if (!consentGiven) {
      setErrorMsg('You must confirm explicit consent for OCR, biometric matching, and liveness checks.');
      return false;
    }
    setErrorMsg(null);
    return true;
  };

  const handleSaveDraft = async () => {
    if (!applicantName.trim() || !documentNumber.trim()) {
      setErrorMsg('Enter your full name and document number before saving a draft.');
      return;
    }
    setSavingDraft(true);
    setErrorMsg(null);
    try {
      const draft = await saveVerificationDraft({
        application_id: draftId,
        applicant_name: applicantName.trim(),
        date_of_birth: dateOfBirth || undefined,
        gender,
        phone: phone || undefined,
        nationality: nationality || undefined,
        credential_type: credentialType,
        document_number: documentNumber.trim(),
        consent_given: consentGiven
      });
      setDraftId(draft.application_id);
      setDraftSavedJustNow(true);
      setTimeout(() => setDraftSavedJustNow(false), 2500);
      onDraftSaved?.(draft);
      onNotify?.('info', 'Draft Saved', `Application ${draft.application_id} saved as Draft.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to save draft.');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleDocumentSelected = async (file: File) => {
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    const isImg = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(file.name);
    if (!isPdf && !isImg) {
      setErrorMsg('Unsupported file format. Upload a JPG, PNG, WebP, or PDF document.');
      return;
    }

    setErrorMsg(null);
    setOcrError(null);
    setDocFile(file);
    setIsDocPdf(isPdf);
    setOcrResult(null);
    setUnderstanding(null);

    if (!isPdf) {
      const reader = new FileReader();
      reader.onload = () => {
        const res = reader.result as string;
        setDocPreview(res);
        inspectImageQuality(res, setDocQualityNote);
      };
      reader.readAsDataURL(file);
    } else {
      setDocPreview(null);
    }

    setOcrLoading(true);
    setOcrProgress(10);
    try {
      const res = await runDocumentOcrPipeline(file, {
        language: 'eng',
        onProgress: (upd) => setOcrProgress(upd.percent)
      });
      setOcrResult(res.ocrResult);
      setUnderstanding(res.understanding);
      setOcrProgress(100);
    } catch (err: any) {
      setOcrError(err?.message || 'Client OCR preview unavailable; backend OCR will still run on submission.');
    } finally {
      setOcrLoading(false);
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live camera API is unavailable in this browser. Please upload a clear selfie photo instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      streamRef.current = stream;
      setCameraActive(true);
      setLivenessPromptIndex(0);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch (err: any) {
      setCameraError(err?.message || 'Camera permission denied or no camera device detected. Use image upload below.');
      setCameraActive(false);
    }
  };

  const captureSelfieFromCamera = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const captured = new File([blob], `live_selfie_${Date.now()}.jpg`, { type: 'image/jpeg' });
        const capturedUrl = canvas.toDataURL('image/jpeg', 0.92);
        setSelfieFile(captured);
        setSelfiePreview(capturedUrl);
        inspectImageQuality(capturedUrl, setSelfieQualityNote);
        setLivenessPromptIndex(1);
        stopCamera();
      },
      'image/jpeg',
      0.92
    );
  };

  const handleSelfieUpload = (file: File) => {
    if (!file.type.startsWith('image/') && !/\.(jpg|jpeg|png|webp)$/i.test(file.name)) {
      const msg = 'Selfie must be an image file (JPG, PNG, or WebP).';
      setErrorMsg(msg);
      setSelfieInvalidMsg(msg);
      return;
    }
    if (file.size === 0) {
      const msg = 'Uploaded selfie file is empty. Please capture or choose a valid portrait photo.';
      setErrorMsg(msg);
      setSelfieInvalidMsg(msg);
      return;
    }
    setErrorMsg(null);
    setSelfieInvalidMsg(null);
    setSelfieFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      const res = reader.result as string;
      setSelfiePreview(res);
      inspectImageQuality(res, setSelfieQualityNote);
    };
    reader.readAsDataURL(file);
  };

  const resolvedLivenessState: MotionControlState = submitting
    ? 'loading'
    : selfieInvalidMsg
    ? 'error'
    : submittedRecord
    ? /pass|verified|live|genuine/i.test(submittedRecord.selfie_liveness_status || '')
      ? 'success'
      : 'error'
    : 'idle';

  const resolvedLivenessMessage = submitting
    ? 'Running backend biometric & passive 2D-FFT liveness screening...'
    : selfieInvalidMsg
    ? selfieInvalidMsg
    : submittedRecord
    ? submittedRecord.selfie_liveness_status
    : selfieFile
    ? `Portrait "${selfieFile.name}" attached. Backend passive liveness runs upon submission.`
    : 'Center your face clearly; passive liveness is verified by the backend on submission.';

  const handleFinalSubmit = async () => {
    if (!docFile || !selfieFile) {
      setErrorMsg('Both an identity document and a portrait selfie are required to submit.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const formData = new FormData();
      formData.append('document', docFile);
      formData.append('selfie', selfieFile);
      formData.append('applicant_name', applicantName.trim());
      formData.append('date_of_birth', dateOfBirth);
      formData.append('gender', gender);
      if (phone.trim()) formData.append('phone', phone.trim());
      if (nationality.trim()) formData.append('nationality', nationality.trim());
      formData.append('credential_type', credentialType);
      formData.append('document_number', documentNumber.trim());
      formData.append('consent_given', consentGiven ? 'true' : 'false');
      if (draftId) formData.append('application_id', draftId);
      if (secondaryFile) formData.append('secondary_document', secondaryFile);
      if (ocrResult?.fullText) {
        formData.append(
          'client_ocr_json',
          JSON.stringify({
            text: ocrResult.fullText,
            confidence: ocrResult.confidence
          })
        );
      }
      const elapsedSec = Math.max(3, Math.round((Date.now() - formStartRef.current) / 1000));
      formData.append('keystroke_jitter_ms', String(computeKeystrokeJitter()));
      formData.append('is_pasted', pasteDetectedRef.current ? 'true' : 'false');
      formData.append('form_time_seconds', String(elapsedSec));

      const result = await submitApplicantVerification(formData);
      setSubmittedRecord(result);
      setStep('submitted');
      onSubmitted(result);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Verification submission failed. Please verify your files and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Header */}
      <GlassCard className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[var(--tx-text)] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[var(--tx-cta)]" />
            <span>
              {initialDraft?.status === 'Action Required'
                ? 'Update & Resubmit Identity Verification'
                : 'Identity Verification Application'}
            </span>
          </h2>
          <p className="text-xs text-[var(--tx-muted)] mt-0.5">
            {applicantEmailDefault ? `Signed in as ${applicantEmailDefault} • ` : ''}
            Estimated time: ~3 minutes • Complete consent, document check, selfie capture &amp; submit for human review.
          </p>
          <p className="text-[11px] text-[var(--tx-muted)] mt-1">
            Privacy notice: We collect your ID details and selfie only to verify your identity. Automated checks are advisory only and final decisions are made by a human reviewer.
          </p>
        </div>
        {draftId && (
          <span className="px-3 py-1 rounded-xl bg-[var(--tx-highlight)] border border-[var(--tx-border)] font-mono text-xs font-bold shrink-0">
            Ref: {draftId}
          </span>
        )}
      </GlassCard>

      {resumedDraftBanner && (
        <div className="px-4 py-2.5 rounded-xl bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs flex items-center justify-between gap-2">
          <span>Restored your saved draft progress so you can pick up where you left off.</span>
          <button
            type="button"
            onClick={() => setResumedDraftBanner(false)}
            className="text-xs font-bold text-[var(--tx-cta)] hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Progress Stepper */}
      {step !== 'submitted' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { id: 'personal', label: '1. Personal Info', icon: User },
            { id: 'document', label: '2. ID & OCR Scan', icon: FileText },
            { id: 'selfie', label: '3. Selfie & Liveness', icon: ScanFace },
            { id: 'review', label: '4. Review & Submit', icon: Send }
          ].map((s, idx) => {
            const Icon = s.icon;
            const order = ['personal', 'document', 'selfie', 'review'];
            const currentIdx = order.indexOf(step);
            const active = step === s.id;
            const completed = idx < currentIdx;
            return (
              <div
                key={s.id}
                className={`p-3 rounded-xl border flex items-center gap-2 text-xs font-bold transition-all ${
                  active
                    ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border-[var(--tx-border)] shadow-sm'
                    : completed
                    ? 'bg-[var(--tx-highlight)] text-[var(--tx-text)] border-[var(--tx-border)]'
                    : 'bg-[var(--tx-surface)] text-[var(--tx-muted)] border-[var(--tx-border)]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{s.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {initialDraft?.status === 'Action Required' && initialDraft.applicant_feedback && (
        <div className="p-4 rounded-xl bg-amber-500/15 border border-amber-500/40 text-xs space-y-1">
          <div className="font-bold flex items-center gap-1.5 text-[var(--tx-text)]">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <span>Action Required Instructions</span>
          </div>
          <p className="text-[var(--tx-text)]">{initialDraft.applicant_feedback}</p>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[var(--tx-bg)] border-2 border-[var(--tx-cta)] text-xs font-semibold flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* STEP 1: PERSONAL INFORMATION */}
      {step === 'personal' && (
        <GlassCard className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="app-full-name" className="block text-xs font-bold mb-1.5">
                Full Legal Name (as on ID) *
              </label>
              <input
                id="app-full-name"
                type="text"
                value={applicantName}
                onChange={(e) => {
                  recordKeystroke();
                  setApplicantName(e.target.value);
                }}
                onPaste={() => {
                  pasteDetectedRef.current = true;
                }}
                placeholder="e.g. Priya Sharma"
                className="w-full px-3.5 py-2.5 text-xs rounded-xl glass-input focus:outline-none"
                required
              />
            </div>

            <div>
              <label htmlFor="app-dob" className="block text-xs font-bold mb-1.5">
                Date of Birth *
              </label>
              <input
                id="app-dob"
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl glass-input focus:outline-none"
                required
              />
            </div>

            <div>
              <label htmlFor="app-gender" className="block text-xs font-bold mb-1.5">
                Gender
              </label>
              <select
                id="app-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl glass-input focus:outline-none"
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div>
              <label htmlFor="app-phone" className="block text-xs font-bold mb-1.5">
                Phone Number (Optional)
              </label>
              <input
                id="app-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full px-3.5 py-2.5 text-xs rounded-xl glass-input focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="app-credential-type" className="block text-xs font-bold mb-1.5">
                Identity Document Type *
              </label>
              <select
                id="app-credential-type"
                value={credentialType}
                onChange={(e) => setCredentialType(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl glass-input focus:outline-none"
              >
                <option value="Aadhaar Card">Aadhaar Card</option>
                <option value="PAN Card">PAN Card</option>
                <option value="Passport">Passport</option>
                <option value="Driver License">Driver&apos;s License</option>
                <option value="National ID">National ID</option>
              </select>
            </div>

            <div>
              <label htmlFor="app-doc-number" className="block text-xs font-bold mb-1.5">
                Document Identification Number *
              </label>
              <input
                id="app-doc-number"
                type="text"
                value={documentNumber}
                onChange={(e) => {
                  recordKeystroke();
                  setDocumentNumber(e.target.value);
                }}
                onPaste={() => {
                  pasteDetectedRef.current = true;
                }}
                placeholder="Enter ID number on your document"
                className="w-full px-3.5 py-2.5 text-xs rounded-xl glass-input font-mono focus:outline-none"
                required
              />
            </div>
          </div>

          <label className="flex items-start gap-3 p-4 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] cursor-pointer">
            <input
              id="app-consent-check"
              type="checkbox"
              checked={consentGiven}
              onChange={(e) => setConsentGiven(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[var(--tx-cta)] shrink-0 cursor-pointer"
            />
            <span className="text-xs leading-relaxed">
              <strong>Explicit Consent &amp; Verification Scope:</strong> I consent to TrustX AI processing my identity
              document via OCR, checking biometric face similarity and passive liveness against my selfie, and issuing
              a cryptographic TrustX ID (TID) upon officer review.
            </span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex items-center gap-2">
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="px-4 py-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <MagneticSave
                state={savingDraft ? 'loading' : draftSavedJustNow ? 'success' : 'idle'}
                onClick={handleSaveDraft}
                idleLabel="Save Draft"
                savedLabel="Saved"
                collectionTag="Draft"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                if (validateStep1()) setStep('document');
              }}
              className="px-5 py-2.5 rounded-xl tx-btn-primary text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <span>Next: Upload Document &amp; OCR</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </GlassCard>
      )}

      {/* STEP 2: IDENTITY DOCUMENT UPLOAD & REAL OCR */}
      {step === 'document' && (
        <GlassCard className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Primary {credentialType} *</span>
                <span className="text-[10px] text-[var(--tx-muted)] font-mono">JPG, PNG, WEBP, PDF • max 25 MB</span>
              </div>
              <input
                ref={docInputRef}
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => e.target.files?.[0] && handleDocumentSelected(e.target.files[0])}
                className="hidden"
              />
              <div
                data-testid="applicant-doc-dropzone"
                role="button"
                tabIndex={0}
                aria-label={`Upload primary ${credentialType} document (JPG, PNG, WEBP, or PDF up to 25 MB)`}
                onClick={() => docInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    docInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  e.dataTransfer.files?.[0] && handleDocumentSelected(e.dataTransfer.files[0]);
                }}
                className="border-2 border-dashed border-[var(--tx-border)] rounded-xl p-4 min-h-[170px] flex flex-col items-center justify-center text-center cursor-pointer hover:bg-[var(--tx-highlight)] transition-colors"
              >
                {docPreview ? (
                  <div className="space-y-2">
                    <img src={docPreview} alt="Uploaded identity document preview" className="max-h-40 object-contain rounded-lg mx-auto" />
                    {docQualityNote && (
                      <div className={`text-[11px] font-semibold ${docQualityNote.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}`}>
                        {docQualityNote.label}
                      </div>
                    )}
                    <span className="inline-block text-[11px] font-bold text-[var(--tx-cta)] underline">Click to retake or replace</span>
                  </div>
                ) : isDocPdf && docFile ? (
                  <div className="space-y-1">
                    <FileText className="w-10 h-10 text-[var(--tx-cta)] mx-auto" />
                    <div className="text-xs font-bold truncate max-w-[220px]">{docFile.name}</div>
                  </div>
                ) : (
                  <>
                    <UploadCloud className="w-8 h-8 text-[var(--tx-cta)] mb-2" />
                    <span className="text-xs font-bold">Click or drag &amp; drop document</span>
                    <span className="text-[10px] text-[var(--tx-muted)] mt-1">Clear, glare-free front image or PDF</span>
                  </>
                )}
              </div>
            </div>

            {/* Real OCR Extraction Preview */}
            <div className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-[var(--tx-cta)]" />
                  Live OCR Extraction Analysis
                </span>
                {ocrLoading && <span className="text-[10px] font-mono text-[var(--tx-cta)]">{ocrProgress}%</span>}
              </div>

              {ocrLoading ? (
                <div className="py-10 text-center space-y-2 text-xs text-[var(--tx-muted)]">
                  <RefreshCw className="w-6 h-6 animate-spin text-[var(--tx-cta)] mx-auto" />
                  <p>Running real OCR extraction on uploaded document...</p>
                </div>
              ) : ocrResult ? (
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between p-2 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                    <span className="text-[var(--tx-muted)]">Detected Type:</span>
                    <strong>{understanding?.documentType || credentialType}</strong>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                    <span className="text-[var(--tx-muted)]">Extracted Characters:</span>
                    <strong className="font-mono">{ocrResult.characterCount}</strong>
                  </div>
                  {understanding?.extractedFields && understanding.extractedFields.length > 0 ? (
                    <div className="max-h-28 overflow-y-auto space-y-1 p-2 rounded-lg bg-[var(--tx-surface)] border border-[var(--tx-border)]">
                      {understanding.extractedFields.slice(0, 6).map((f, idx) => (
                        <div key={idx} className="flex justify-between gap-2 text-[11px]">
                          <span className="text-[var(--tx-muted)]">{f.label}:</span>
                          <span className="font-mono font-semibold truncate">{f.value}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-[var(--tx-muted)]">
                      Server-side multi-engine OCR will complete full field matching upon submission.
                    </p>
                  )}
                </div>
              ) : ocrError ? (
                <p className="text-xs text-[var(--tx-muted)] py-6">{ocrError}</p>
              ) : (
                <p className="text-xs text-[var(--tx-muted)] py-10 text-center">
                  Upload an identity document to inspect real extracted text and detected fields before proceeding.
                </p>
              )}

              <div className="pt-2 border-t border-[var(--tx-border)]">
                <input
                  ref={secondaryInputRef}
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setSecondaryFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => secondaryInputRef.current?.click()}
                  className="w-full py-2 px-3 rounded-xl bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[11px] font-bold cursor-pointer truncate"
                >
                  {secondaryFile ? `Supporting Doc: ${secondaryFile.name}` : '+ Attach Optional Supporting Document'}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep('personal')}
              className="px-4 py-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!docFile) {
                  setErrorMsg('Please upload your primary identity document first.');
                  return;
                }
                setErrorMsg(null);
                setStep('selfie');
              }}
              className="px-5 py-2.5 rounded-xl tx-btn-primary text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <span>Next: Selfie &amp; Liveness</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </GlassCard>
      )}

      {/* STEP 3: SELFIE CAPTURE & LIVENESS */}
      {step === 'selfie' && (
        <GlassCard className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-[var(--tx-cta)]" />
                  Live Camera Liveness Capture
                </span>
                {cameraActive ? (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="text-[11px] font-bold text-[var(--tx-cta)] flex items-center gap-1 cursor-pointer"
                  >
                    <VideoOff className="w-3.5 h-3.5" /> Stop Camera
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="px-2.5 py-1 rounded-lg bg-[var(--tx-cta)] text-[var(--tx-cta-text)] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" /> Enable Camera
                  </button>
                )}
              </div>

              {cameraActive ? (
                <div className="space-y-2.5">
                  <div className="rounded-xl overflow-hidden bg-slate-950 border border-[var(--tx-border)] aspect-video flex items-center justify-center">
                    <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--tx-highlight)] text-[11px] font-semibold text-center">
                    Liveness Guidance: {livenessPrompts[livenessPromptIndex]}
                  </div>
                  <button
                    type="button"
                    onClick={captureSelfieFromCamera}
                    className="w-full py-2.5 rounded-xl tx-btn-primary text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Capture Live Selfie</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <input
                    ref={selfieInputRef}
                    type="file"
                    accept="image/*"
                    capture="user"
                    onChange={(e) => e.target.files?.[0] && handleSelfieUpload(e.target.files[0])}
                    className="hidden"
                  />
                  <div
                    data-testid="applicant-selfie-dropzone"
                    role="button"
                    tabIndex={0}
                    aria-label="Upload or capture portrait selfie (JPG, PNG, or WEBP up to 25 MB)"
                    onClick={() => selfieInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        selfieInputRef.current?.click();
                      }
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.dataTransfer.files?.[0] && handleSelfieUpload(e.dataTransfer.files[0]);
                    }}
                    className="border-2 border-dashed border-[var(--tx-border)] rounded-xl p-4 min-h-[170px] flex flex-col items-center justify-center text-center cursor-pointer hover:bg-[var(--tx-highlight)] transition-colors"
                  >
                    {selfiePreview ? (
                      <div className="space-y-2">
                        <img src={selfiePreview} alt="Captured selfie preview" className="max-h-40 object-contain rounded-lg mx-auto" />
                        {selfieQualityNote && (
                          <div className={`text-[11px] font-semibold ${selfieQualityNote.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}`}>
                            {selfieQualityNote.label}
                          </div>
                        )}
                        <span className="inline-block text-[11px] font-bold text-[var(--tx-cta)] underline">Click to retake selfie</span>
                      </div>
                    ) : (
                      <>
                        <Camera className="w-8 h-8 text-[var(--tx-cta)] mb-2" />
                        <span className="text-xs font-bold">Upload or Drag &amp; Drop Portrait Selfie</span>
                        <span className="text-[10px] text-[var(--tx-muted)] mt-1">
                          JPG, PNG, WEBP • max 25 MB • Or click Enable Camera above
                        </span>
                      </>
                    )}
                  </div>
                  {cameraError && (
                    <p className="text-[11px] text-amber-500 font-medium">{cameraError}</p>
                  )}
                </div>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3 text-xs">
              <div className="font-bold flex items-center gap-1.5">
                <ScanFace className="w-4 h-4 text-[var(--tx-cta)]" />
                Biometric &amp; Passive Liveness Checks
              </div>
              <LivenessUnlock
                state={resolvedLivenessState}
                previewUrl={selfiePreview}
                statusMessage={resolvedLivenessMessage}
                onRetry={() => selfieInputRef.current?.click()}
              />
              <ul className="space-y-2 text-[11px] text-[var(--tx-muted)]">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tx-cta)] shrink-0 mt-0.5" />
                  <span>Compares your selfie portrait against the photo on your uploaded identity document.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tx-cta)] shrink-0 mt-0.5" />
                  <span>Screens for lighting glare and screen-replay artifacts to help confirm live capture. Automated scores are advisory only; a human officer makes every decision.</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setStep('document');
              }}
              className="px-4 py-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!selfieFile) {
                  setErrorMsg('Please capture or upload a portrait selfie before proceeding.');
                  return;
                }
                stopCamera();
                setErrorMsg(null);
                setStep('review');
              }}
              className="px-5 py-2.5 rounded-xl tx-btn-primary text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <span>Next: Review &amp; Submit</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </GlassCard>
      )}

      {/* STEP 4: REVIEW & SUBMIT */}
      {step === 'review' && (
        <GlassCard className="p-6 space-y-5">
          <h3 className="text-sm font-extrabold">Review Your Verification Package</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
              <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Full Name</span>
              <strong>{applicantName}</strong>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
              <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Date of Birth</span>
              <strong>{dateOfBirth}</strong>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
              <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Credential Type</span>
              <strong>{credentialType}</strong>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
              <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Document Number</span>
              <strong className="font-mono">{documentNumber}</strong>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
              <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Identity Document</span>
              <strong className="truncate block">{docFile?.name}</strong>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
              <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Selfie Portrait</span>
              <strong className="truncate block">{selfieFile?.name}</strong>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs">
            Submitting your request will run real OCR consistency checks, biometric face matching, and passive liveness
            screening, generate your unique <strong>TrustX ID (TID)</strong> and <strong>Verification Token</strong>,
            and route your application to an authorized Trust Officer for final review.
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep('selfie')}
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <VerifyButton
              state={submitting ? 'loading' : submittedRecord ? 'success' : errorMsg ? 'error' : 'idle'}
              onClick={handleFinalSubmit}
              idleLabel="Submit Verification Request"
              loadingLabel="Running Verification & Generating TID..."
              successLabel="Submitted"
              errorMessage={errorMsg || 'Verification submission failed. Please retry.'}
            />
          </div>
        </GlassCard>
      )}

      {/* STEP 5: SUBMITTED RESULT (NEVER CLAIMS VERIFIED UNTIL OFFICER APPROVES) */}
      {step === 'submitted' && submittedRecord && (
        <GlassCard className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--tx-border)] pb-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--tx-cta)]">
                Verification Request Submitted
              </span>
              <h3 className="text-lg font-extrabold mt-0.5">
                Status: {submittedRecord.status}
              </h3>
              <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                Your TrustX ID (TID) and Verification Token have been generated. Your application is now queued for authorized officer review.
              </p>
              <ol aria-label="Verification status timeline" className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
                <li className="px-2.5 py-1.5 rounded-lg bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200 font-semibold">1. Submitted</li>
                <li className="px-2.5 py-1.5 rounded-lg bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200 font-semibold">2. Under Human Review</li>
                <li className="px-2.5 py-1.5 rounded-lg bg-[var(--tx-bg)] border border-[var(--tx-border)] text-[var(--tx-muted)] font-medium">3. Verified / Action Required</li>
              </ol>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[var(--tx-highlight)] border border-[var(--tx-border)]">
              {submittedRecord.status}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
              <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] flex items-center gap-1">
                <Award className="w-3.5 h-3.5 text-[var(--tx-cta)]" /> TrustX ID (TID)
              </span>
              <div className="flex items-center justify-between gap-2 mt-1">
                <strong className="font-mono text-sm">{submittedRecord.tid || 'Pending'}</strong>
                {submittedRecord.tid && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(submittedRecord.tid!);
                      setCopiedTid(true);
                      setTimeout(() => setCopiedTid(false), 2000);
                    }}
                    className="p-1 rounded-lg hover:bg-[var(--tx-highlight)] cursor-pointer"
                    title="Copy TID"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {copiedTid && <span className="text-[10px] text-emerald-500">Copied</span>}
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
              <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Verification Token ID</span>
              <strong className="font-mono text-xs break-all mt-1 block">{submittedRecord.token_id || 'Pending'}</strong>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
              <span className="text-[10px] uppercase font-bold text-[var(--tx-muted)] block">Application ID</span>
              <strong className="font-mono text-xs mt-1 block">{submittedRecord.application_id}</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
              <span className="text-[10px] text-[var(--tx-muted)] block">Document Verification</span>
              <strong>{submittedRecord.document_verification_status}</strong>
            </div>
            <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
              <span className="text-[10px] text-[var(--tx-muted)] block">Selfie &amp; Liveness</span>
              <strong>{submittedRecord.selfie_liveness_status}</strong>
            </div>
            <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)]">
              <span className="text-[10px] text-[var(--tx-muted)] block">Reviewer Status</span>
              <strong>{submittedRecord.reviewer_status}</strong>
            </div>
          </div>

          {submittedRecord.consistency_checks && submittedRecord.consistency_checks.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold">Document &amp; Information Consistency Summary</div>
              <div className="overflow-x-auto rounded-xl border border-[var(--tx-border)]">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[var(--tx-bg)] border-b border-[var(--tx-border)] text-[11px]">
                      <th className="py-2 px-3">Field</th>
                      <th className="py-2 px-3">Submitted</th>
                      <th className="py-2 px-3">OCR Observed</th>
                      <th className="py-2 px-3">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {submittedRecord.consistency_checks.map((chk, idx) => (
                      <tr key={idx} className="border-t border-[var(--tx-border)]">
                        <td className="py-2 px-3 font-semibold">{chk.field_name}</td>
                        <td className="py-2 px-3 font-mono">{chk.expected_value}</td>
                        <td className="py-2 px-3 font-mono">{chk.observed_value || 'Not detected'}</td>
                        <td className="py-2 px-3 font-bold">{chk.match_status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {onCancel && (
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={onCancel}
                className="px-5 py-2.5 rounded-xl tx-btn-primary text-xs font-bold cursor-pointer"
              >
                Return to Applicant Dashboard
              </button>
            </div>
          )}
        </GlassCard>
      )}
    </div>
  );
};
