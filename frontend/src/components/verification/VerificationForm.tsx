import React, { useState, useRef } from 'react';
import { GlassCard } from '../ui/GlassCard';
import {
  UploadCloud,
  FileText,
  Camera,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  RefreshCw,
  Sparkles,
  Sliders,
  User,
  Lock,
  Layers,
  ScanFace,
  FileCheck2,
  Copy,
  Award
} from 'lucide-react';
import { CaseRecord, ReviewAction } from '../../types';
import { submitAssessment, submitCaseDecision } from '../../api';

interface VerificationFormProps {
  onAssessmentCompleted: (newCase: CaseRecord) => void;
  onCancel?: () => void;
}

type WorkflowStep = 'personal_info' | 'document_upload' | 'selfie_liveness' | 'processing' | 'results';

interface ValidationErrors {
  applicantName?: string;
  dateOfBirth?: string;
  documentNumber?: string;
  consentGiven?: string;
  docFile?: string;
  selfieFile?: string;
}

export const VerificationForm: React.FC<VerificationFormProps> = ({
  onAssessmentCompleted,
  onCancel
}) => {
  const [currentStep, setCurrentStep] = useState<WorkflowStep>('personal_info');

  // Step 1: Personal Information
  const [applicantName, setApplicantName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('MALE');
  const [credentialType, setCredentialType] = useState('National ID');
  const [documentNumber, setDocumentNumber] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);

  // Step 2: Document Evidence
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docPreview, setDocPreview] = useState<string | null>(null);
  const [isDocPdf, setIsDocPdf] = useState(false);
  const [isDocDragging, setIsDocDragging] = useState(false);

  const [secondaryDocFile, setSecondaryDocFile] = useState<File | null>(null);
  const [secondaryDocPreview, setSecondaryDocPreview] = useState<string | null>(null);
  const [isSecondaryDocDragging, setIsSecondaryDocDragging] = useState(false);

  const [useDigiLocker, setUseDigiLocker] = useState(false);
  const [digiLockerDocId, setDigiLockerDocId] = useState('');

  // Step 3: Selfie & Liveness
  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null);
  const [isSelfieDragging, setIsSelfieDragging] = useState(false);

  const [keystrokeJitter, setKeystrokeJitter] = useState(58.0);
  const [isPasted, setIsPasted] = useState(false);
  const [copiedDtId, setCopiedDtId] = useState(false);

  // Validation & Processing
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [processingStage, setProcessingStage] = useState('Initializing forensics...');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resultCase, setResultCase] = useState<CaseRecord | null>(null);

  // Human Review Station State in Results View
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [reviewerDecisionSubmitted, setReviewerDecisionSubmitted] = useState<ReviewAction | null>(null);
  const [isSubmittingDecision, setIsSubmittingDecision] = useState(false);

  const docInputRef = useRef<HTMLInputElement>(null);
  const secondaryDocInputRef = useRef<HTMLInputElement>(null);
  const selfieInputRef = useRef<HTMLInputElement>(null);

  const processDocFile = (file: File) => {
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isImg = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(file.name);
    if (!isPdf && !isImg) {
      setValidationErrors((prev) => ({
        ...prev,
        docFile: 'Unsupported file type. Please drop or select a JPG, PNG, WebP, or PDF credential.'
      }));
      return;
    }

    setValidationErrors((prev) => ({ ...prev, docFile: undefined }));
    setErrorMessage(null);
    setDocFile(file);
    if (isPdf) {
      setIsDocPdf(true);
      setDocPreview(null);
    } else {
      setIsDocPdf(false);
      const reader = new FileReader();
      reader.onload = () => setDocPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleDocChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processDocFile(e.target.files[0]);
    }
  };

  const processSecondaryDocFile = (file: File) => {
    setSecondaryDocFile(file);
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      const reader = new FileReader();
      reader.onload = () => setSecondaryDocPreview(reader.result as string);
      reader.readAsDataURL(file);
    } else {
      setSecondaryDocPreview(null);
    }
  };

  const handleSecondaryDocChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processSecondaryDocFile(e.target.files[0]);
    }
  };

  const processSelfieFile = (file: File) => {
    const isImg = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(file.name);
    if (!isImg) {
      setValidationErrors((prev) => ({
        ...prev,
        selfieFile: 'Selfie must be an image file (JPG, PNG, or WebP).'
      }));
      return;
    }
    setValidationErrors((prev) => ({ ...prev, selfieFile: undefined }));
    setErrorMessage(null);
    setSelfieFile(file);
    const reader = new FileReader();
    reader.onload = () => setSelfiePreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSelfieChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processSelfieFile(e.target.files[0]);
    }
  };

  const validateStep1 = (): boolean => {
    const nextErrors: ValidationErrors = {};
    if (!applicantName.trim() || applicantName.trim().length < 2) {
      nextErrors.applicantName = 'Applicant full legal name is required (minimum 2 characters).';
    }
    if (!dateOfBirth.trim()) {
      nextErrors.dateOfBirth = 'Date of birth is required for OCR cross-field matching.';
    }
    if (!documentNumber.trim() || documentNumber.trim().length < 4) {
      nextErrors.documentNumber = 'Valid document reference number is required (minimum 4 characters).';
    }
    if (!consentGiven) {
      nextErrors.consentGiven = 'Explicit statutory biometric consent must be confirmed before continuing.';
    }

    setValidationErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setErrorMessage('Please resolve the highlighted applicant intake validation errors below.');
      return false;
    }
    setErrorMessage(null);
    return true;
  };

  const validateStep2 = (): boolean => {
    if (!docFile) {
      setValidationErrors((prev) => ({
        ...prev,
        docFile: 'Primary identity credential upload is required before proceeding to selfie liveness.'
      }));
      setErrorMessage('Please upload or drop the primary identity credential file.');
      return false;
    }
    setValidationErrors((prev) => ({ ...prev, docFile: undefined }));
    setErrorMessage(null);
    return true;
  };

  const handleExecuteVerification = async () => {
    if (isSubmitting) return;
    const nextErrors: ValidationErrors = {};
    if (!docFile) {
      nextErrors.docFile = 'Primary credential document is missing.';
    }
    if (!selfieFile) {
      nextErrors.selfieFile = 'Portrait selfie image is required for biometric matching and passive liveness.';
    }
    if (!consentGiven) {
      nextErrors.consentGiven = 'Explicit statutory biometric consent must be recorded before processing.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setValidationErrors(nextErrors);
      setErrorMessage('Please provide both the credential document, portrait selfie, and statutory consent.');
      return;
    }

    setValidationErrors({});
    setErrorMessage(null);
    setIsSubmitting(true);
    setCurrentStep('processing');
    setUploadProgress(15);
    setProcessingStage('Analyzing document structure & ELA compression variance...');

    try {
      const formData = new FormData();
      formData.append('document', docFile!);
      formData.append('selfie', selfieFile!);
      formData.append('applicant_name', applicantName);
      formData.append('date_of_birth', dateOfBirth);
      formData.append('gender', gender);
      formData.append('credential_type', credentialType);
      formData.append('document_number', documentNumber);
      formData.append('consent_given', consentGiven ? 'true' : 'false');
      formData.append('keystroke_jitter_ms', keystrokeJitter.toString());
      formData.append('is_pasted', isPasted ? 'true' : 'false');
      formData.append('form_time_seconds', isPasted ? '4.0' : '26.0');

      if (secondaryDocFile) {
        formData.append('secondary_document', secondaryDocFile);
      }
      if (useDigiLocker && digiLockerDocId) {
        formData.append('digilocker_document_number', digiLockerDocId);
      }

      setTimeout(() => {
        setUploadProgress(40);
        setProcessingStage('Extracting document OCR fields & normalizing name/dates...');
      }, 700);

      setTimeout(() => {
        setUploadProgress(65);
        setProcessingStage('Performing facial cosine feature matching & 2D FFT passive liveness...');
      }, 1400);

      setTimeout(() => {
        setUploadProgress(85);
        setProcessingStage('Cross-checking evidence consistency & sovereign attestation...');
      }, 2100);

      const createdCase = await submitAssessment(formData);

      setUploadProgress(100);
      setProcessingStage('Multi-modal digital trust synthesis complete.');

      setTimeout(() => {
        setIsSubmitting(false);
        setResultCase(createdCase);
        setCurrentStep('results');
      }, 600);
    } catch (err: any) {
      setIsSubmitting(false);
      setCurrentStep('selfie_liveness');
      setErrorMessage(err.message || 'Verification assessment failed. Please inspect input files.');
    }
  };

  const handleReviewDecision = async (decision: ReviewAction) => {
    if (!resultCase) return;
    setIsSubmittingDecision(true);
    try {
      const updated = await submitCaseDecision(
        resultCase.case_id,
        decision,
        'OFFICER-STATION-01',
        reviewerNotes || `Officer determined ${decision} following cross-field forensic review.`
      );
      setResultCase(updated);
      setReviewerDecisionSubmitted(decision);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to submit review decision');
    } finally {
      setIsSubmittingDecision(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Workflow Navigation Header */}
      <div className="glass-card p-5 md:p-6 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-[var(--tx-border)] flex items-center justify-center shadow-sm shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold text-[var(--tx-text)] tracking-tight flex items-center gap-2 flex-wrap">
              <span>Applicant Identity Intake &amp; Consistency Engine</span>
              <span className="text-[10px] px-2 py-0.5 font-bold uppercase rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
                v2.5
              </span>
            </h2>
            <p className="text-xs text-[var(--tx-muted)] mt-0.5">
              5-dimensional verification: Biometrics, Liveness, Document Forensics, Field Consistency, and Sovereign Attestation.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-bold text-[var(--tx-text)] bg-[var(--tx-highlight)] border border-[var(--tx-border)] px-3 py-1.5 rounded-xl flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[var(--tx-cta)]" />
            TKYC Digital Trust ID (DT ID)
          </span>
        </div>
      </div>

      {/* Step Indicator Progress Bar */}
      {currentStep !== 'processing' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { id: 'personal_info', label: '1. Personal Info', icon: User },
            { id: 'document_upload', label: '2. Identity Document', icon: FileText },
            { id: 'selfie_liveness', label: '3. Selfie & Liveness', icon: ScanFace },
            { id: 'results', label: '4. Detailed Results', icon: FileCheck2 }
          ].map((s) => {
            const Icon = s.icon;
            const isActive = currentStep === s.id;
            const isCompleted =
              (s.id === 'personal_info' && currentStep !== 'personal_info') ||
              (s.id === 'document_upload' && (currentStep === 'selfie_liveness' || currentStep === 'results')) ||
              (s.id === 'selfie_liveness' && currentStep === 'results');

            return (
              <div
                key={s.id}
                className={`p-3 rounded-xl border flex items-center gap-2.5 transition-all ${
                  isActive
                    ? 'bg-[var(--tx-cta)] border-[var(--tx-border)] text-[var(--tx-cta-text)] shadow-sm'
                    : isCompleted
                    ? 'bg-[var(--tx-highlight)] border-[var(--tx-border)] text-[var(--tx-text)]'
                    : 'bg-[var(--tx-surface)] border-[var(--tx-border)] text-[var(--tx-text)]'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border border-[var(--tx-border)] ${
                    isActive
                      ? 'bg-[var(--tx-bg)] text-[var(--tx-cta)]'
                      : isCompleted
                      ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                      : 'bg-[var(--tx-bg)] text-[var(--tx-text)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs font-bold truncate">{s.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[var(--tx-bg)] border-2 border-[var(--tx-cta)] text-[var(--tx-text)] text-xs font-semibold flex items-center gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 text-[var(--tx-cta)]" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* ==================== STEP 1: PERSONAL INFORMATION ==================== */}
      {currentStep === 'personal_info' && (
        <GlassCard className="p-6 space-y-6">
          <div className="border-b border-[var(--tx-border)] pb-3">
            <h3 className="text-sm font-bold text-[var(--tx-text)] flex items-center gap-2">
              <User className="w-4 h-4 text-[var(--tx-cta)]" />
              Step 1: Collect User-Entered Attributes &amp; Statutory Consent
            </h3>
            <p className="text-xs text-[var(--tx-muted)] mt-1">
              Enter the applicant declaration exactly as expected. These fields will be rigorously cross-compared
              against the extracted document OCR tokens.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <div>
              <label htmlFor="intake-applicant-name" className="block text-xs font-bold text-[var(--tx-text)] mb-1.5">
                Applicant Full Name <span className="text-[var(--tx-cta)]">*</span>
              </label>
              <input
                id="intake-applicant-name"
                type="text"
                value={applicantName}
                onChange={(e) => {
                  setApplicantName(e.target.value);
                  if (validationErrors.applicantName) {
                    setValidationErrors((prev) => ({ ...prev, applicantName: undefined }));
                  }
                }}
                required
                aria-invalid={!!validationErrors.applicantName}
                className={`w-full px-3.5 py-2.5 text-xs rounded-xl glass-input focus:outline-none ${
                  validationErrors.applicantName ? '!border-2 !border-[var(--tx-cta)]' : ''
                }`}
                placeholder="Enter full legal name as on ID document"
              />
              {validationErrors.applicantName ? (
                <p role="alert" className="text-[11px] font-bold text-[var(--tx-cta)] mt-1">
                  {validationErrors.applicantName}
                </p>
              ) : (
                <span className="text-[10px] text-[var(--tx-muted)] mt-1 block">
                  Normalized against titles, punctuation, and name sequences.
                </span>
              )}
            </div>

            <div>
              <label htmlFor="intake-dob" className="block text-xs font-bold text-[var(--tx-text)] mb-1.5">
                Date of Birth <span className="text-[var(--tx-cta)]">*</span>
              </label>
              <div className="relative">
                <input
                  id="intake-dob"
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => {
                    setDateOfBirth(e.target.value);
                    if (validationErrors.dateOfBirth) {
                      setValidationErrors((prev) => ({ ...prev, dateOfBirth: undefined }));
                    }
                  }}
                  required
                  aria-invalid={!!validationErrors.dateOfBirth}
                  className={`w-full px-3.5 py-2.5 text-xs rounded-xl glass-input focus:outline-none ${
                    validationErrors.dateOfBirth ? '!border-2 !border-[var(--tx-cta)]' : ''
                  }`}
                />
              </div>
              {validationErrors.dateOfBirth ? (
                <p role="alert" className="text-[11px] font-bold text-[var(--tx-cta)] mt-1">
                  {validationErrors.dateOfBirth}
                </p>
              ) : (
                <span className="text-[10px] text-[var(--tx-muted)] mt-1 block">
                  Compared flexibly against ISO, slash, and European date standards.
                </span>
              )}
            </div>

            <div>
              <label htmlFor="intake-gender" className="block text-xs font-bold text-[var(--tx-text)] mb-1.5">
                Gender Declaration
              </label>
              <select
                id="intake-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl glass-input focus:outline-none"
              >
                <option value="MALE">Male (M)</option>
                <option value="FEMALE">Female (F)</option>
                <option value="OTHER">Other / Non-Binary</option>
              </select>
            </div>

            <div>
              <label htmlFor="intake-credential-type" className="block text-xs font-bold text-[var(--tx-text)] mb-1.5">
                Credential Type <span className="text-[var(--tx-cta)]">*</span>
              </label>
              <select
                id="intake-credential-type"
                value={credentialType}
                onChange={(e) => setCredentialType(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl glass-input focus:outline-none"
              >
                <option value="National ID">National ID Card</option>
                <option value="Passport">International Passport</option>
                <option value="Driver License">Driver&apos;s License</option>
                <option value="Aadhaar Card">Aadhaar Identity Document</option>
                <option value="Resident Permit">Permanent Resident Permit</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="intake-doc-number" className="block text-xs font-bold text-[var(--tx-text)] mb-1.5">
                Document Reference Number <span className="text-[var(--tx-cta)]">*</span>
              </label>
              <input
                id="intake-doc-number"
                type="text"
                value={documentNumber}
                onChange={(e) => {
                  setDocumentNumber(e.target.value);
                  setDigiLockerDocId(e.target.value);
                  if (validationErrors.documentNumber) {
                    setValidationErrors((prev) => ({ ...prev, documentNumber: undefined }));
                  }
                }}
                required
                aria-invalid={!!validationErrors.documentNumber}
                className={`w-full px-3.5 py-2.5 text-xs rounded-xl glass-input focus:outline-none font-mono ${
                  validationErrors.documentNumber ? '!border-2 !border-[var(--tx-cta)]' : ''
                }`}
                placeholder="Enter document / ID serial number"
              />
              {validationErrors.documentNumber ? (
                <p role="alert" className="text-[11px] font-bold text-[var(--tx-cta)] mt-1">
                  {validationErrors.documentNumber}
                </p>
              ) : (
                <span className="text-[10px] text-[var(--tx-muted)] mt-1 block">
                  Masked identifiers (UIDAI XXXX-XXXX-1234) and transposition detection supported.
                </span>
              )}
            </div>
          </div>

          {/* Statutory Consent Box */}
          <div
            className={`p-4 rounded-xl bg-[var(--tx-bg)] border space-y-2 ${
              validationErrors.consentGiven ? 'border-2 border-[var(--tx-cta)]' : 'border-[var(--tx-border)]'
            }`}
          >
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                id="consentCheck"
                checked={consentGiven}
                onChange={(e) => {
                  setConsentGiven(e.target.checked);
                  if (validationErrors.consentGiven) {
                    setValidationErrors((prev) => ({ ...prev, consentGiven: undefined }));
                  }
                }}
                className="mt-1 w-4 h-4 shrink-0 rounded accent-[var(--tx-cta)] border-[var(--tx-border)] cursor-pointer"
              />
              <label htmlFor="consentCheck" className="text-xs text-[var(--tx-text)] leading-relaxed cursor-pointer font-bold min-w-0">
                Explicit Statutory Consent &amp; Privacy Notice:
                <span className="block text-[11px] text-[var(--tx-muted)] font-normal mt-0.5">
                  I hereby confirm explicit applicant consent has been granted for automated document text extraction (OCR),
                  biometric facial similarity comparison, passive liveness presentation attack screening, and cryptographic
                  SHA-256 audit ledger sealing in accordance with global data protection frameworks and IEEE P2863 AI standards.
                </span>
              </label>
            </div>
            {validationErrors.consentGiven && (
              <p role="alert" className="text-[11px] font-bold text-[var(--tx-cta)] pl-7">
                {validationErrors.consentGiven}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="px-5 py-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (validateStep1()) {
                  setCurrentStep('document_upload');
                }
              }}
              className="ml-auto px-6 py-2.5 rounded-xl tx-btn-primary text-xs shadow-md flex items-center gap-2 cursor-pointer"
            >
              <span>Next: Identity Document Evidence</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </GlassCard>
      )}

      {/* ==================== STEP 2: IDENTITY DOCUMENT EVIDENCE ==================== */}
      {currentStep === 'document_upload' && (
        <GlassCard className="p-6 space-y-6">
          <div className="border-b border-[var(--tx-border)] pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[var(--tx-text)] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[var(--tx-cta)]" />
                Step 2: Upload Identity Document Evidence
              </h3>
              <p className="text-xs text-[var(--tx-muted)] mt-1">
                Drag and drop or browse the primary credential and optional corroborating records (PDF or high-resolution image).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCurrentStep('personal_info')}
              className="px-3 py-1.5 rounded-lg bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Step 1</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Primary Document Drag-and-Drop Area */}
            <div className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--tx-text)] flex items-center gap-1.5 min-w-0">
                  <FileText className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
                  <span className="truncate">Primary Identity Credential <span className="text-[var(--tx-cta)]">*</span></span>
                </span>
                <span className="text-[10px] font-bold text-[var(--tx-muted)]">JPG, PNG, PDF</span>
              </div>

              <input
                ref={docInputRef}
                type="file"
                accept="image/*,.pdf"
                onChange={handleDocChange}
                className="hidden"
              />

              <div
                data-testid="doc-upload-dropzone"
                onClick={() => docInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDocDragging(true);
                }}
                onDragEnter={(e) => {
                  e.preventDefault();
                  setIsDocDragging(true);
                }}
                onDragLeave={() => setIsDocDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDocDragging(false);
                  if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                    processDocFile(e.dataTransfer.files[0]);
                  }
                }}
                className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all min-h-[170px] flex flex-col items-center justify-center relative overflow-hidden group ${
                  isDocDragging
                    ? 'border-[var(--tx-cta)] bg-[var(--tx-highlight)] scale-[1.01]'
                    : validationErrors.docFile
                    ? 'border-[var(--tx-cta)] bg-[var(--tx-surface)]'
                    : 'border-[var(--tx-border)] bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)]'
                }`}
              >
                {docPreview ? (
                  <div className="w-full h-40 relative">
                    <img
                      src={docPreview}
                      alt="Primary credential preview"
                      className="w-full h-full object-contain rounded-lg"
                    />
                    <div className="absolute inset-0 bg-slate-950/55 sm:opacity-0 sm:group-hover:opacity-100 flex items-center justify-center text-xs font-bold text-white transition-opacity">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-900/75 sm:bg-transparent">Click or Drop to Replace</span>
                    </div>
                  </div>
                ) : isDocPdf ? (
                  <div className="flex flex-col items-center p-3 text-center max-w-full min-w-0">
                    <FileText className="w-10 h-10 text-[var(--tx-cta)] mb-2 shrink-0" />
                    <span className="text-xs font-bold text-[var(--tx-text)] truncate max-w-full">{docFile?.name}</span>
                    <span className="text-[10px] font-semibold text-[var(--tx-muted)] mt-1">
                      PDF Structural Analysis &amp; PKCS Signature Inspection Ready
                    </span>
                  </div>
                ) : (
                  <>
                    <UploadCloud className="w-8 h-8 text-[var(--tx-cta)] mb-2 group-hover:scale-110 transition-transform" />
                    <p className="text-xs font-bold text-[var(--tx-text)]">
                      {isDocDragging ? 'Drop credential file here' : 'Drag & drop or click to upload ID'}
                    </p>
                    <p className="text-[10px] text-[var(--tx-muted)] mt-1">
                      Front face of National ID, Passport, or Digital PDF
                    </p>
                  </>
                )}
              </div>

              {validationErrors.docFile && (
                <p role="alert" className="text-[11px] font-bold text-[var(--tx-cta)]">
                  {validationErrors.docFile}
                </p>
              )}

              <div className="text-[10px] text-[var(--tx-muted)] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                <span>Error Level Analysis (ELA) and OCR text extraction enabled</span>
              </div>
            </div>

            {/* Secondary Corroborating Document (Optional) */}
            <div className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--tx-text)] flex items-center gap-1.5 min-w-0">
                  <Layers className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
                  <span className="truncate">Secondary Corroborating Record (Optional)</span>
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] font-bold shrink-0 whitespace-nowrap">
                  Cross-Check
                </span>
              </div>

              <input
                ref={secondaryDocInputRef}
                type="file"
                accept="image/*,.pdf"
                onChange={handleSecondaryDocChange}
                className="hidden"
              />

              <div
                onClick={() => secondaryDocInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsSecondaryDocDragging(true);
                }}
                onDragEnter={(e) => {
                  e.preventDefault();
                  setIsSecondaryDocDragging(true);
                }}
                onDragLeave={() => setIsSecondaryDocDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsSecondaryDocDragging(false);
                  if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                    processSecondaryDocFile(e.dataTransfer.files[0]);
                  }
                }}
                className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all min-h-[170px] flex flex-col items-center justify-center relative overflow-hidden group ${
                  isSecondaryDocDragging
                    ? 'border-[var(--tx-cta)] bg-[var(--tx-highlight)] scale-[1.01]'
                    : 'border-[var(--tx-border)] bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)]'
                }`}
              >
                {secondaryDocPreview ? (
                  <div className="w-full h-40 relative">
                    <img
                      src={secondaryDocPreview}
                      alt="Secondary document preview"
                      className="w-full h-full object-contain rounded-lg"
                    />
                    <div className="absolute inset-0 bg-slate-950/55 sm:opacity-0 sm:group-hover:opacity-100 flex items-center justify-center text-xs font-bold text-white transition-opacity">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-900/75 sm:bg-transparent">Replace Supporting Document</span>
                    </div>
                  </div>
                ) : secondaryDocFile ? (
                  <div className="flex flex-col items-center p-3 text-center max-w-full min-w-0">
                    <FileText className="w-10 h-10 text-[var(--tx-cta)] mb-2 shrink-0" />
                    <span className="text-xs font-bold text-[var(--tx-text)] truncate max-w-full">{secondaryDocFile.name}</span>
                    <span className="text-[10px] text-[var(--tx-muted)] mt-1">Secondary document queued for cross-comparison</span>
                  </div>
                ) : (
                  <>
                    <UploadCloud className="w-8 h-8 text-[var(--tx-cta)] mb-2 group-hover:scale-110 transition-transform" />
                    <p className="text-xs font-bold text-[var(--tx-text)]">Supporting credential or utility proof</p>
                    <p className="text-[10px] text-[var(--tx-muted)] mt-1">
                      Drag &amp; drop secondary document for provenance cross-checks
                    </p>
                  </>
                )}
              </div>

              <div className="text-[10px] text-[var(--tx-muted)] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                <span>Multi-document discrepancy detection active</span>
              </div>
            </div>
          </div>

          {/* DigiLocker Sovereign Attestation Option */}
          <div className="p-4 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-8 h-8 rounded-lg bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4 text-[var(--tx-cta)]" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-[var(--tx-text)] block">DigiLocker Sovereign Registry Attestation</span>
                  <p className="text-[11px] text-[var(--tx-muted)]">
                    Corroborate identity claims against the authorized government trust anchor registry.
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--tx-warning)] text-[var(--tx-warning-text)] border border-[var(--tx-border)] shrink-0 whitespace-nowrap">
                Sandbox Mode
              </span>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-t border-[var(--tx-border)]">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-[var(--tx-text)]">
                <input
                  type="checkbox"
                  checked={useDigiLocker}
                  onChange={(e) => setUseDigiLocker(e.target.checked)}
                  className="w-4 h-4 shrink-0 rounded accent-[var(--tx-cta)] border-[var(--tx-border)]"
                />
                <span className="font-bold">Enable Sovereign DigiLocker Attestation Verification</span>
              </label>

              {useDigiLocker && (
                <div className="w-full sm:w-auto flex items-center gap-2">
                  <span className="text-[11px] text-[var(--tx-muted)] whitespace-nowrap font-semibold shrink-0">Registry Identifier:</span>
                  <input
                    type="text"
                    value={digiLockerDocId}
                    onChange={(e) => setDigiLockerDocId(e.target.value)}
                    className="flex-1 min-w-0 sm:w-40 px-2.5 py-1 text-xs rounded-lg glass-input font-mono"
                  />
                </div>
              )}
            </div>

            <p className="text-[10px] text-[var(--tx-muted)] italic">
              Notice: DigiLocker integration is accessed strictly via approved sandbox protocols. OCR or AI scores
              alone never constitute sovereign legal certification.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCurrentStep('personal_info')}
              className="px-5 py-2.5 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (validateStep2()) {
                  setCurrentStep('selfie_liveness');
                }
              }}
              className="px-6 py-2.5 rounded-xl tx-btn-primary text-xs shadow-md flex items-center gap-2 cursor-pointer"
            >
              <span>Next: Live Selfie &amp; Liveness</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </GlassCard>
      )}

      {/* ==================== STEP 3: SELFIE & PASSIVE LIVENESS ==================== */}
      {currentStep === 'selfie_liveness' && (
        <GlassCard className="p-6 space-y-6">
          <div className="border-b border-[var(--tx-border)] pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[var(--tx-text)] flex items-center gap-2">
                <ScanFace className="w-4 h-4 text-[var(--tx-cta)]" />
                Step 3: Portrait Selfie &amp; Passive Liveness Screening
              </h3>
              <p className="text-xs text-[var(--tx-muted)] mt-1">
                Validate face biometric similarity and presentation attack defense (2D FFT moiré, boundary blur, glare).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCurrentStep('document_upload')}
              className="px-3 py-1.5 rounded-lg bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Documents</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Selfie Drag-and-Drop Card */}
            <div className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--tx-text)] flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-[var(--tx-cta)]" />
                  Live Portrait / Selfie Evidence <span className="text-[var(--tx-cta)]">*</span>
                </span>
                <span className="text-[10px] font-bold text-[var(--tx-muted)]">JPG, PNG</span>
              </div>

              <input
                ref={selfieInputRef}
                type="file"
                accept="image/*"
                onChange={handleSelfieChange}
                className="hidden"
              />

              <div
                data-testid="selfie-upload-dropzone"
                onClick={() => selfieInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsSelfieDragging(true);
                }}
                onDragEnter={(e) => {
                  e.preventDefault();
                  setIsSelfieDragging(true);
                }}
                onDragLeave={() => setIsSelfieDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsSelfieDragging(false);
                  if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                    processSelfieFile(e.dataTransfer.files[0]);
                  }
                }}
                className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all min-h-[170px] flex flex-col items-center justify-center relative overflow-hidden group ${
                  isSelfieDragging
                    ? 'border-[var(--tx-cta)] bg-[var(--tx-highlight)] scale-[1.01]'
                    : validationErrors.selfieFile
                    ? 'border-[var(--tx-cta)] bg-[var(--tx-surface)]'
                    : 'border-[var(--tx-border)] bg-[var(--tx-surface)] hover:bg-[var(--tx-highlight)]'
                }`}
              >
                {selfiePreview ? (
                  <div className="w-full h-40 relative">
                    <img
                      src={selfiePreview}
                      alt="Selfie preview"
                      className="w-full h-full object-contain rounded-lg"
                    />
                    <div className="absolute inset-0 bg-slate-950/55 sm:opacity-0 sm:group-hover:opacity-100 flex items-center justify-center text-xs font-bold text-white transition-opacity">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-900/75 sm:bg-transparent">Retake or Replace Selfie</span>
                    </div>
                  </div>
                ) : (
                  <>
                    <Camera className="w-8 h-8 text-[var(--tx-cta)] mb-2 group-hover:scale-110 transition-transform" />
                    <p className="text-xs font-bold text-[var(--tx-text)]">
                      {isSelfieDragging ? 'Drop portrait selfie here' : 'Drag & drop or click for live portrait selfie'}
                    </p>
                    <p className="text-[10px] text-[var(--tx-muted)] mt-1">
                      Clear frontal portrait with neutral lighting
                    </p>
                  </>
                )}
              </div>

              {validationErrors.selfieFile && (
                <p role="alert" className="text-[11px] font-bold text-[var(--tx-cta)]">
                  {validationErrors.selfieFile}
                </p>
              )}

              <div className="text-[10px] text-[var(--tx-muted)] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                <span>Presentation attack defense (2D FFT, Moiré, &amp; Glare) active</span>
              </div>
            </div>

            {/* Behavioral Telemetry Controls */}
            <div className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--tx-muted)] flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                Behavioral Telemetry &amp; Session Integrity
              </h4>

              <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-[var(--tx-text)] font-semibold">Keystroke Jitter Cadence</span>
                  <strong className="text-[var(--tx-cta)] font-mono">{keystrokeJitter} ms</strong>
                </div>
                <input
                  type="range"
                  min="5"
                  max="120"
                  value={keystrokeJitter}
                  onChange={(e) => setKeystrokeJitter(parseFloat(e.target.value))}
                  className="w-full accent-[var(--tx-cta)]"
                />
                <p className="text-[10px] text-[var(--tx-muted)] font-medium">
                  {keystrokeJitter < 25 ? 'Low jitter (Automated macro or bot cadence)' : 'Natural human cadence verified'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-bold text-[var(--tx-text)]">Clipboard Insertion Anomaly</span>
                  <p className="text-[10px] text-[var(--tx-muted)] mt-0.5">
                    Simulates rapid bulk credential paste
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={isPasted}
                    onChange={(e) => setIsPasted(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-[var(--tx-bg)] border border-[var(--tx-border)] rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[var(--tx-text)] after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[var(--tx-cta)]" />
                </label>
              </div>

              <div className="p-3 rounded-xl bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[11px] text-[var(--tx-text)] flex items-start gap-2 font-medium">
                <Sparkles className="w-4 h-4 shrink-0 text-[var(--tx-cta)] mt-0.5" />
                <span>
                  The engine strictly separates face biometric similarity from presentation liveness and document authenticity.
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCurrentStep('document_upload')}
              className="px-5 py-2.5 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleExecuteVerification}
              className="w-full sm:w-auto justify-center px-6 py-2.5 rounded-xl tx-btn-primary text-xs shadow-md disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Execute Verification Assessment</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </GlassCard>
      )}

      {/* ==================== STEP 4: MULTI-MODAL PROCESSING STATE ==================== */}
      {currentStep === 'processing' && (
        <GlassCard className="p-8 text-center space-y-6 max-w-2xl mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border-2 border-[var(--tx-border)] shadow-xl mx-auto flex items-center justify-center animate-pulse">
            <RefreshCw className="w-8 h-8 animate-spin" />
          </div>

          <div className="space-y-2">
            <h3 className="text-base font-extrabold text-[var(--tx-text)] tracking-tight">
              Executing Multi-Modal Neural Verification
            </h3>
            <p className="text-xs text-[var(--tx-cta)] font-mono font-bold">{processingStage}</p>
          </div>

          <div className="space-y-2">
            <div className="w-full h-2.5 rounded-full bg-[var(--tx-bg)] border border-[var(--tx-border)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--tx-cta)] transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-[var(--tx-muted)]">
              <span>Sensor Fusion &amp; Audit Sealing</span>
              <span className="font-mono font-bold text-[var(--tx-text)]">{uploadProgress}%</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left text-xs pt-4 border-t border-[var(--tx-border)]">
            <div className="flex items-center gap-2 text-[var(--tx-text)]">
              <CheckCircle2 className={`w-3.5 h-3.5 ${uploadProgress >= 20 ? 'text-[var(--tx-cta)]' : 'text-[var(--tx-muted)]'}`} />
              <span>Document ELA &amp; Tamper Analysis</span>
            </div>
            <div className="flex items-center gap-2 text-[var(--tx-text)]">
              <CheckCircle2 className={`w-3.5 h-3.5 ${uploadProgress >= 40 ? 'text-[var(--tx-cta)]' : 'text-[var(--tx-muted)]'}`} />
              <span>Tesseract OCR &amp; Field Normalization</span>
            </div>
            <div className="flex items-center gap-2 text-[var(--tx-text)]">
              <CheckCircle2 className={`w-3.5 h-3.5 ${uploadProgress >= 65 ? 'text-[var(--tx-cta)]' : 'text-[var(--tx-muted)]'}`} />
              <span>Face Matching &amp; 2D FFT Passive Liveness</span>
            </div>
            <div className="flex items-center gap-2 text-[var(--tx-text)]">
              <CheckCircle2 className={`w-3.5 h-3.5 ${uploadProgress >= 85 ? 'text-[var(--tx-cta)]' : 'text-[var(--tx-muted)]'}`} />
              <span>Cross-Field Contradiction Detection</span>
            </div>
          </div>
        </GlassCard>
      )}

      {/* ==================== STEP 5: RESULTS & DT ID CARD ==================== */}
      {currentStep === 'results' && resultCase && (
        <div className="space-y-6">
          <div className="relative overflow-hidden rounded-3xl p-6 sm:p-8 bg-[var(--tx-surface)] border-2 border-[var(--tx-border)] shadow-xl">
            <div className="relative z-10 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--tx-border)] pb-5">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-2xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border-2 border-[var(--tx-border)] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-8 h-8" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-xl font-black text-[var(--tx-text)] tracking-tight uppercase">
                        {resultCase.status === 'APPROVED'
                          ? 'Identity Verified'
                          : resultCase.status === 'REJECTED'
                            ? 'Verification Rejected'
                            : 'Pending Officer Review'}
                      </h2>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wide bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)]">
                        {resultCase.status === 'APPROVED'
                          ? 'DIGITAL TRUST CERTIFIED'
                          : resultCase.assessment?.human_review_required
                            ? 'HITL REVIEW QUEUED'
                            : resultCase.status}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                      Trust KYC Cryptographic Verification &amp; Sovereign Trust ID
                    </p>
                  </div>
                </div>

                <span className="text-[11px] font-mono font-bold text-[var(--tx-text)] bg-[var(--tx-bg)] px-3 py-1.5 rounded-xl border border-[var(--tx-border)]">
                  Network: TrustX Sovereign Ledger
                </span>
              </div>

              <div className="p-5 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold text-[var(--tx-muted)] uppercase tracking-widest mb-1.5 flex items-center gap-2">
                    <Award className="w-4 h-4 text-[var(--tx-cta)] shrink-0" />
                    Digital Trust ID (DT ID)
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-2xl sm:text-3xl font-black font-mono tracking-wider text-[var(--tx-text)] break-all">
                      {resultCase.dt_id || resultCase.identity_verification?.dt_id || `DT-${resultCase.case_id.replace(/^CASE-/, '').slice(0, 4)}-${resultCase.case_id.replace(/^CASE-/, '').slice(4, 8)}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const dtIdVal = resultCase.dt_id || resultCase.identity_verification?.dt_id || `DT-${resultCase.case_id.replace(/^CASE-/, '').slice(0, 4)}-${resultCase.case_id.replace(/^CASE-/, '').slice(4, 8)}`;
                        navigator.clipboard.writeText(dtIdVal);
                        setCopiedDtId(true);
                        setTimeout(() => setCopiedDtId(false), 2500);
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedDtId ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                          <span>Copied to Clipboard!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy DT ID</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-[var(--tx-muted)] mt-1">
                    Your unique Digital Trust ID (DT ID) proves biometric, document, and cross-field authenticity across institutional verifiers.
                  </p>
                </div>

                <div className="flex items-center justify-between md:justify-start gap-4 border-t md:border-t-0 md:border-l border-[var(--tx-border)] pt-4 md:pt-0 md:pl-6 shrink-0">
                  <div className="text-left md:text-right">
                    <div className="text-[10px] text-[var(--tx-muted)] uppercase font-bold">Digital Trust Score</div>
                    <div className="text-3xl font-black text-[var(--tx-cta)] font-mono leading-none mt-1">
                      {resultCase.assessment.digital_trust_score.toFixed(1)}
                      <span className="text-xs text-[var(--tx-muted)] font-sans ml-1">/ 100</span>
                    </div>
                  </div>
                  <div className="w-14 h-14 rounded-2xl bg-[var(--tx-highlight)] border-2 border-[var(--tx-border)] flex items-center justify-center font-black text-xs text-[var(--tx-text)]">
                    {resultCase.assessment.digital_trust_score >= 80 ? 'TIER 1' : resultCase.assessment.digital_trust_score >= 60 ? 'TIER 2' : 'TIER 3'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] min-w-0">
                  <span className="text-[10px] text-[var(--tx-muted)] uppercase font-bold block">Applicant Name</span>
                  <span className="text-sm font-bold text-[var(--tx-text)] mt-1 block truncate">{resultCase.applicant_name}</span>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] min-w-0">
                  <span className="text-[10px] text-[var(--tx-muted)] uppercase font-bold block">Credential Type</span>
                  <span className="text-sm font-bold text-[var(--tx-text)] mt-1 block truncate">{resultCase.credential_type}</span>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] min-w-0">
                  <span className="text-[10px] text-[var(--tx-muted)] uppercase font-bold block">Verified Date</span>
                  <span className="text-sm font-bold text-[var(--tx-text)] mt-1 block truncate">
                    {new Date(resultCase.created_at).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' })}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] min-w-0">
                  <span className="text-[10px] text-[var(--tx-muted)] uppercase font-bold block">Ledger Anchor Block</span>
                  <span className="text-xs font-mono font-bold text-[var(--tx-cta)] mt-1 block truncate">
                    {resultCase.assessment.audit_hash.slice(0, 16)}...
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--tx-border)]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] text-xs font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                    Document Forensics: {(resultCase.assessment?.radar_scores?.document_authenticity ?? 0) >= 70 ? 'Validated' : 'Flagged for Review'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] text-xs font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                    Facial Liveness: {(resultCase.assessment?.radar_scores?.liveness_integrity ?? 0) >= 70 ? 'Confirmed' : 'Requires Verification'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] text-xs font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                    Cross-Field Consistency: {resultCase.assessment?.identity_verification?.requires_human_review ? 'Discrepancy Found' : 'Checked'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentStep('personal_info');
                      setApplicantName('');
                      setDocumentNumber('');
                      setDateOfBirth('');
                      setDocFile(null);
                      setDocPreview(null);
                      setSelfieFile(null);
                      setSelfiePreview(null);
                      setConsentGiven(false);
                      setResultCase(null);
                      setValidationErrors({});
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>New Intake</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAssessmentCompleted(resultCase)}
                    className="px-4 py-2 rounded-xl tx-btn-primary text-xs shadow-md flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Open Case Dossier</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <GlassCard className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="text-[var(--tx-muted)]">
              <strong className="text-[var(--tx-text)]">Recommended Policy Action: </strong>
              <span className="text-[var(--tx-cta)] font-bold">{resultCase.assessment.recommended_action}</span>
            </div>
            {resultCase.assessment.human_review_required && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg tx-badge-warning text-[11px] shrink-0">
                <AlertTriangle className="w-3.5 h-3.5" />
                REVIEW_REQUIRED
              </span>
            )}
          </GlassCard>

          {resultCase.identity_verification && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--tx-muted)] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[var(--tx-cta)]" />
                  The Five Distinct Verification Dimensions
                </h4>
                <span className="text-[10px] text-[var(--tx-muted)] font-semibold">Strict Separation Enforced</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="p-3.5 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] space-y-1.5 min-w-0">
                  <span className="text-[10px] font-bold text-[var(--tx-muted)] uppercase block">1. Face Similarity</span>
                  <div className="flex items-baseline justify-between">
                    <span className="text-lg font-black text-[var(--tx-text)] font-mono">
                      {resultCase.identity_verification.dimensions.face_similarity_score.toFixed(1)}%
                    </span>
                    <ScanFace className="w-4 h-4 text-[var(--tx-cta)]" />
                  </div>
                  <span className="text-[11px] font-bold text-[var(--tx-text)] block leading-tight">
                    {resultCase.identity_verification.dimensions.face_match_verdict}
                  </span>
                  <span className="text-[9px] text-[var(--tx-muted)] block">Cosine vector distance</span>
                </div>

                <div className="p-3.5 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] space-y-1.5">
                  <span className="text-[10px] font-bold text-[var(--tx-muted)] uppercase block">2. Passive Liveness</span>
                  <div className="flex items-baseline justify-between">
                    <span className="text-lg font-black text-[var(--tx-text)] font-mono">
                      {resultCase.identity_verification.dimensions.liveness_integrity_score.toFixed(1)}%
                    </span>
                    <Camera className="w-4 h-4 text-[var(--tx-cta)]" />
                  </div>
                  <span className="text-[11px] font-bold text-[var(--tx-text)] block leading-tight">
                    {resultCase.identity_verification.dimensions.liveness_verdict}
                  </span>
                  <span className="text-[9px] text-[var(--tx-muted)] block">2D FFT spectral decay</span>
                </div>

                <div className="p-3.5 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] space-y-1.5">
                  <span className="text-[10px] font-bold text-[var(--tx-muted)] uppercase block">3. Doc Authenticity</span>
                  <div className="flex items-baseline justify-between">
                    <span className="text-lg font-black text-[var(--tx-text)] font-mono">
                      {resultCase.identity_verification.dimensions.document_authenticity_score.toFixed(1)}%
                    </span>
                    <FileText className="w-4 h-4 text-[var(--tx-cta)]" />
                  </div>
                  <span className="text-[11px] font-bold text-[var(--tx-text)] block leading-tight">
                    {resultCase.identity_verification.dimensions.document_forensic_verdict}
                  </span>
                  <span className="text-[9px] text-[var(--tx-muted)] block">ELA compression forensics</span>
                </div>

                <div className="p-3.5 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] space-y-1.5">
                  <span className="text-[10px] font-bold text-[var(--tx-muted)] uppercase block">4. Field Consistency</span>
                  <div className="flex items-baseline justify-between">
                    <span className="text-lg font-black text-[var(--tx-text)] font-mono">
                      {resultCase.identity_verification.dimensions.cross_field_consistency_score.toFixed(1)}%
                    </span>
                    <Layers className="w-4 h-4 text-[var(--tx-cta)]" />
                  </div>
                  <span className="text-[11px] font-bold text-[var(--tx-text)] block leading-tight">
                    {resultCase.identity_verification.dimensions.consistency_verdict}
                  </span>
                  <span className="text-[9px] text-[var(--tx-muted)] block">
                    {resultCase.identity_verification.matched_fields_count}/{resultCase.identity_verification.total_fields_checked} fields verified
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] space-y-1.5 min-w-0 sm:col-span-2 lg:col-span-1">
                  <span className="text-[10px] font-bold text-[var(--tx-muted)] uppercase block">5. Sovereign Attestation</span>
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-extrabold text-[var(--tx-text)]">
                      {resultCase.identity_verification.dimensions.authoritative_attestation_present ? 'VERIFIED' : 'UNAVAILABLE'}
                    </span>
                    <Lock className="w-4 h-4 text-[var(--tx-cta)]" />
                  </div>
                  <span className="text-[11px] font-medium text-[var(--tx-text)] block leading-tight truncate">
                    {resultCase.identity_verification.dimensions.authoritative_attestation_status}
                  </span>
                  <span className="text-[9px] text-[var(--tx-muted)] block">DigiLocker / PKCS#7</span>
                </div>
              </div>
            </div>
          )}

          {resultCase.identity_verification && (
            <GlassCard className="p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--tx-border)] pb-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--tx-text)] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[var(--tx-cta)]" />
                  Field-by-Field Consistency Cross-Check
                </h4>
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span className="text-[var(--tx-text)]">{resultCase.identity_verification.matched_fields_count} Matched</span>
                  <span>•</span>
                  <span className="text-[var(--tx-cta)]">{resultCase.identity_verification.mismatched_fields_count} Mismatched</span>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[var(--tx-border)]">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[var(--tx-bg)] border-b border-[var(--tx-border)] text-[var(--tx-text)] font-bold text-[11px]">
                      <th className="py-2.5 px-3">Field Name</th>
                      <th className="py-2.5 px-3">Declared / Expected</th>
                      <th className="py-2.5 px-3">Extracted (Document OCR)</th>
                      <th className="py-2.5 px-3 text-center">Match Status</th>
                      <th className="py-2.5 px-3">Discrepancy Category</th>
                      <th className="py-2.5 px-3">Evidence Source</th>
                      <th className="py-2.5 px-3">Forensic Explanation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[color-mix(in_srgb,var(--tx-border)_35%,transparent)]">
                    {resultCase.identity_verification.field_results.map((item, idx) => (
                      <tr key={idx} className="hover:bg-[var(--tx-highlight)] transition-colors">
                        <td className="py-3 px-3 font-bold text-[var(--tx-text)] whitespace-nowrap">{item.field_name}</td>
                        <td className="py-3 px-3 font-mono text-[var(--tx-text)]">{item.expected_value}</td>
                        <td className="py-3 px-3 font-mono font-bold text-[var(--tx-text)]">
                          {item.observed_value || <span className="italic text-[var(--tx-muted)]">Not extracted</span>}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border border-[var(--tx-border)] ${
                              item.match_status === 'MATCH'
                                ? 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
                                : item.match_status === 'MISMATCH'
                                ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                                : 'bg-[var(--tx-warning)] text-[var(--tx-warning-text)]'
                            }`}
                          >
                            {item.match_status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-[11px] text-[var(--tx-muted)] whitespace-nowrap">
                          {item.discrepancy_type.replace(/_/g, ' ')}
                        </td>
                        <td className="py-3 px-3 text-[11px] text-[var(--tx-muted)] whitespace-nowrap font-mono">
                          {item.evidence_source}
                        </td>
                        <td className="py-3 px-3 text-[11px] text-[var(--tx-text)] max-w-xs leading-snug">
                          {item.explanation}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          )}

          {resultCase.assessment.human_review_required && (
            <GlassCard className="p-5 border-2 border-[var(--tx-cta)] space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--tx-border)] pb-3">
                <div className="flex items-center gap-2 text-[var(--tx-text)] font-bold text-xs uppercase tracking-wide">
                  <AlertTriangle className="w-4 h-4 text-[var(--tx-cta)]" />
                  <span>Human-in-the-Loop Review Station</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] tx-badge-warning">REVIEW_REQUIRED</span>
              </div>

              {reviewerDecisionSubmitted ? (
                <div className="p-3 rounded-xl bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-[var(--tx-text)] text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[var(--tx-cta)]" />
                  <span>Decision recorded: {reviewerDecisionSubmitted}. Sealed in immutable audit chain.</span>
                </div>
              ) : (
                <div className="space-y-3 pt-1">
                  <div>
                    <label className="block text-xs font-bold text-[var(--tx-text)] mb-1">
                      Officer Justification Notes <span className="text-[var(--tx-cta)]">*</span>
                    </label>
                    <textarea
                      rows={2}
                      value={reviewerNotes}
                      onChange={(e) => setReviewerNotes(e.target.value)}
                      placeholder="Document visual cross-check rationale, applicant interview observations, or re-capture instructions..."
                      className="w-full p-2.5 text-xs rounded-xl glass-input focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isSubmittingDecision}
                      onClick={() => handleReviewDecision('APPROVED')}
                      className="px-4 py-2 rounded-xl tx-btn-primary text-xs font-bold cursor-pointer"
                    >
                      Approve Override
                    </button>
                    <button
                      type="button"
                      disabled={isSubmittingDecision}
                      onClick={() => handleReviewDecision('REJECTED')}
                      className="px-4 py-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] text-xs font-bold cursor-pointer"
                    >
                      Reject Application
                    </button>
                    <button
                      type="button"
                      disabled={isSubmittingDecision}
                      onClick={() => handleReviewDecision('REQUEST_ADDITIONAL_EVIDENCE')}
                      className="px-4 py-2 rounded-xl tx-badge-warning text-xs font-bold cursor-pointer"
                    >
                      Request Re-Capture
                    </button>
                    <button
                      type="button"
                      disabled={isSubmittingDecision}
                      onClick={() => handleReviewDecision('ESCALATED')}
                      className="px-4 py-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] text-[var(--tx-text)] border border-[var(--tx-border)] text-xs font-bold cursor-pointer"
                    >
                      Escalate to Fraud Unit
                    </button>
                  </div>
                </div>
              )}
            </GlassCard>
          )}

          <div className="p-4 rounded-xl bg-[var(--tx-surface)] border border-[var(--tx-border)] text-[11px] text-[var(--tx-muted)] space-y-1">
            <strong className="text-[var(--tx-text)] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
              Institutional AI Ethics &amp; Regulatory Governance Notice
            </strong>
            <p className="leading-relaxed">
              {resultCase.identity_verification?.limitations_disclaimer ||
                'Identity verification notice: Cross-field consistency and facial comparison are probabilistic decision-support indicators. OCR and AI forensic scores alone do not constitute government legal certification of official identity. Formal legal attestation requires authorized trust anchor verification (e.g., DigiLocker).'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
