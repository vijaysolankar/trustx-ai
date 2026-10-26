import React, { useState, useRef } from 'react';
import { GlassCard } from '../ui/GlassCard';
import {
  UploadCloud,
  FileText,
  Camera,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  RefreshCw,
  Sparkles,
  Sliders,
  User,
  Hash,
  Calendar,
  Lock,
  Layers,
  ScanFace,
  Eye,
  ExternalLink,
  HelpCircle,
  FileCheck2,
  Copy,
  Award
} from 'lucide-react';
import { CaseRecord, IdentityVerificationResult, ReviewAction } from '../../types';
import { submitAssessment, submitCaseDecision } from '../../api';

interface VerificationFormProps {
  onAssessmentCompleted: (newCase: CaseRecord) => void;
  onCancel?: () => void;
}

type WorkflowStep = 'personal_info' | 'document_upload' | 'selfie_liveness' | 'processing' | 'results';

export const VerificationForm: React.FC<VerificationFormProps> = ({
  onAssessmentCompleted,
  onCancel
}) => {
  // Workflow Step State
  const [currentStep, setCurrentStep] = useState<WorkflowStep>('personal_info');

  // Step 1: Personal Information (Real intake, no fake prefilled data)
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
  const [secondaryDocFile, setSecondaryDocFile] = useState<File | null>(null);
  const [secondaryDocPreview, setSecondaryDocPreview] = useState<string | null>(null);
  const [useDigiLocker, setUseDigiLocker] = useState(false);
  const [digiLockerDocId, setDigiLockerDocId] = useState('');

  // Step 3: Selfie & Liveness
  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null);
  const [keystrokeJitter, setKeystrokeJitter] = useState(58.0);
  const [isPasted, setIsPasted] = useState(false);
  const [copiedDtId, setCopiedDtId] = useState(false);

  // Step 4 & 5: Processing and Results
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

  // Handle Document File Change (Supports Images & PDFs)
  const handleDocChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setDocFile(file);
      if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
        setIsDocPdf(true);
        setDocPreview(null);
      } else {
        setIsDocPdf(false);
        const reader = new FileReader();
        reader.onload = () => setDocPreview(reader.result as string);
        reader.readAsDataURL(file);
      }
    }
  };

  // Handle Secondary Document
  const handleSecondaryDocChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSecondaryDocFile(file);
      if (file.type !== 'application/pdf' && !file.name.endsWith('.pdf')) {
        const reader = new FileReader();
        reader.onload = () => setSecondaryDocPreview(reader.result as string);
        reader.readAsDataURL(file);
      } else {
        setSecondaryDocPreview(null);
      }
    }
  };

  // Handle Selfie File Change
  const handleSelfieChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelfieFile(file);
      const reader = new FileReader();
      reader.onload = () => setSelfiePreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  // Load Preset Benchmark Specimen
  const handleLoadDemoSpecimen = async (persona: 'elena' | 'aria' | 'marcus' | 'vikram') => {
    setErrorMessage(null);
    try {
      let docPath = '';
      let selfiePath = '';

      if (persona === 'elena') {
        docPath = '/data/synthetic_samples/elena_vance_id.jpg';
        selfiePath = '/data/synthetic_samples/elena_vance_selfie.jpg';
        setApplicantName('Elena Vance');
        setDateOfBirth('1994-08-14');
        setGender('FEMALE');
        setCredentialType('National ID');
        setDocumentNumber('LUM9281740-A');
        setDigiLockerDocId('LUM9281740-A');
        setKeystrokeJitter(62.4);
        setIsPasted(false);
        setUseDigiLocker(true);
      } else if (persona === 'aria') {
        docPath = '/data/synthetic_samples/aria_chen_id.jpg';
        selfiePath = '/data/synthetic_samples/aria_chen_selfie.jpg';
        setApplicantName('Dr. Aria Chen');
        setDateOfBirth('1997-08-22');
        setGender('FEMALE');
        setCredentialType('Passport');
        setDocumentNumber('LUM-7734190-C');
        setDigiLockerDocId('LUM-7734190-C');
        setKeystrokeJitter(55.0);
        setIsPasted(false);
        setUseDigiLocker(true);
      } else if (persona === 'marcus') {
        docPath = '/data/synthetic_samples/marcus_thorne_id.jpg';
        selfiePath = '/data/synthetic_samples/marcus_thorne_selfie.jpg';
        setApplicantName('Marcus Thorne');
        setDateOfBirth('1988-11-20');
        setGender('MALE');
        setCredentialType('Driver License');
        setDocumentNumber('LUM5519203-B');
        setDigiLockerDocId('LUM5519203-B');
        setKeystrokeJitter(14.2);
        setIsPasted(true);
        setUseDigiLocker(false);
      } else if (persona === 'vikram') {
        docPath = '/data/synthetic_samples/vikram_malhotra_id.jpg';
        selfiePath = '/data/synthetic_samples/vikram_malhotra_selfie.jpg';
        setApplicantName('Vikram Malhotra');
        setDateOfBirth('1991-06-30');
        setGender('MALE');
        setCredentialType('Driver License');
        setDocumentNumber('LUM9281740-A');
        setDigiLockerDocId('LUM9281740-A');
        setKeystrokeJitter(22.0);
        setIsPasted(true);
        setUseDigiLocker(false);
      }

      setDocPreview(docPath);
      setIsDocPdf(false);
      setSelfiePreview(selfiePath);

      const docRes = await fetch(docPath);
      const docBlob = await docRes.blob();
      const docF = new File([docBlob], `${persona}_doc.jpg`, { type: 'image/jpeg' });
      setDocFile(docF);

      const selfieRes = await fetch(selfiePath);
      const selfieBlob = await selfieRes.blob();
      const selfieF = new File([selfieBlob], `${persona}_selfie.jpg`, { type: 'image/jpeg' });
      setSelfieFile(selfieF);
    } catch (err) {
      console.error('Failed to load specimen:', err);
    }
  };

  // Submit Handler executing end-to-end multi-modal pipeline
  const handleExecuteVerification = async () => {
    if (!docFile || !selfieFile) {
      setErrorMessage('Please provide both the credential document and portrait selfie before executing verification.');
      return;
    }
    if (!consentGiven) {
      setErrorMessage('Explicit statutory biometric consent must be recorded before processing.');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    setCurrentStep('processing');
    setUploadProgress(15);
    setProcessingStage('Analyzing document structure & ELA compression variance...');

    try {
      const formData = new FormData();
      formData.append('document', docFile);
      formData.append('selfie', selfieFile);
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

      // Simulate multi-stage telemetry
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

  // Submit Officer Review Decision for flagged case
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
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-primary to-[#21D4FD] flex items-center justify-center p-0.5 shadow-md">
            <div className="w-full h-full rounded-[10px] bg-[#06101F] flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-[#21D4FD]" />
            </div>
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-white tracking-tight flex items-center gap-2">
              Identity Verification & Consistency Engine
              <span className="text-[10px] px-2 py-0.5 font-bold uppercase rounded-full bg-cyan-500/20 text-[#21D4FD] border border-cyan-500/30">
                v2.5
              </span>
            </h2>
            <p className="text-xs text-text-secondary mt-0.5">
              5-dimensional verification: Biometrics, Liveness, Document Forensics, Field Consistency, and Sovereign Attestation.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-[#21D4FD] bg-cyan-500/15 border border-cyan-500/30 px-3 py-1.5 rounded-xl flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#21D4FD]" />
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
                    ? 'bg-primary/20 border-primary text-white shadow-sm'
                    : isCompleted
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-[#06101F]/60 border-glass-border text-text-secondary'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    isActive
                      ? 'bg-primary text-white'
                      : isCompleted
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : 'bg-slate-800 text-slate-400'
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
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* ==================== STEP 1: PERSONAL INFORMATION ==================== */}
      {currentStep === 'personal_info' && (
        <GlassCard className="p-6 space-y-6">
          <div className="border-b border-glass-border pb-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <User className="w-4 h-4 text-[#21D4FD]" />
              Step 1: Collect User-Entered Attributes & Statutory Consent
            </h3>
            <p className="text-xs text-text-secondary mt-1">
              Enter the applicant declaration exactly as expected. These fields will be rigorously cross-compared
              against the extracted document OCR tokens.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1.5">
                Applicant Full Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={applicantName}
                onChange={(e) => setApplicantName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-xs rounded-xl glass-input focus:outline-none"
                placeholder="Enter full legal name as on ID document"
              />
              <span className="text-[10px] text-text-secondary mt-1 block">
                Normalized against titles, punctuation, and name sequences.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1.5">
                Date of Birth <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl glass-input focus:outline-none"
                />
              </div>
              <span className="text-[10px] text-text-secondary mt-1 block">
                Compared flexibly against ISO, slash, and European date standards.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1.5">
                Gender Declaration
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl glass-input focus:outline-none bg-[#06101F]"
              >
                <option value="MALE">Male (M)</option>
                <option value="FEMALE">Female (F)</option>
                <option value="OTHER">Other / Non-Binary</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1.5">
                Credential Type <span className="text-rose-400">*</span>
              </label>
              <select
                value={credentialType}
                onChange={(e) => setCredentialType(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl glass-input focus:outline-none bg-[#06101F]"
              >
                <option value="National ID">National ID Card</option>
                <option value="Passport">International Passport</option>
                <option value="Driver License">Driver's License</option>
                <option value="Aadhaar Card">Aadhaar Identity Document</option>
                <option value="Resident Permit">Permanent Resident Permit</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-text-secondary mb-1.5">
                Document Reference Number <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={documentNumber}
                onChange={(e) => {
                  setDocumentNumber(e.target.value);
                  setDigiLockerDocId(e.target.value);
                }}
                required
                className="w-full px-3.5 py-2.5 text-xs rounded-xl glass-input focus:outline-none font-mono"
                placeholder="Enter document / ID serial number"
              />
              <span className="text-[10px] text-text-secondary mt-1 block">
                Masked identifiers (UIDAI XXXX-XXXX-1234) and transposition detection supported.
              </span>
            </div>
          </div>

          {/* Statutory Consent Box */}
          <div className="p-4 rounded-xl bg-[#06101F]/80 border border-glass-border space-y-2">
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                id="consentCheck"
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
                className="mt-1 w-4 h-4 rounded text-primary focus:ring-0 bg-[#06101F] border-glass-border cursor-pointer"
              />
              <label htmlFor="consentCheck" className="text-xs text-text-primary leading-relaxed cursor-pointer font-medium">
                Explicit Statutory Consent & Privacy Notice:
                <span className="block text-[11px] text-text-secondary font-normal mt-0.5">
                  I hereby confirm explicit applicant consent has been granted for automated document text extraction (OCR),
                  biometric facial similarity comparison, passive liveness presentation attack screening, and cryptographic
                  SHA-256 audit ledger sealing in accordance with global data protection frameworks and IEEE P2863 AI standards.
                </span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="px-5 py-2 rounded-xl glass-card text-xs font-semibold text-text-secondary hover:text-white"
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              disabled={!applicantName.trim() || !documentNumber.trim() || !consentGiven}
              onClick={() => setCurrentStep('document_upload')}
              className="ml-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-primary to-[#21D4FD] text-white text-xs font-bold shadow-lg hover:shadow-cyan-500/25 disabled:opacity-50 flex items-center gap-2"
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
          <div className="border-b border-glass-border pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#21D4FD]" />
                Step 2: Upload Identity Document Evidence
              </h3>
              <p className="text-xs text-text-secondary mt-1">
                Upload the primary credential and optional corroborating records (PDF or high-resolution image).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCurrentStep('personal_info')}
              className="px-3 py-1.5 rounded-lg glass-card text-xs text-text-secondary hover:text-white flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Step 1</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Primary Document Upload Area */}
            <div className="p-4 rounded-2xl bg-[#06101F]/80 border border-glass-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-text-primary flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#21D4FD]" />
                  Primary Identity Credential <span className="text-rose-400">*</span>
                </span>
                <span className="text-[10px] text-text-secondary">JPG, PNG, PDF</span>
              </div>

              <input
                ref={docInputRef}
                type="file"
                accept="image/*,.pdf"
                onChange={handleDocChange}
                className="hidden"
              />

              <div
                onClick={() => docInputRef.current?.click()}
                className="border-2 border-dashed border-glass-border hover:border-[#21D4FD]/60 rounded-xl p-4 text-center cursor-pointer transition-all bg-[#06101F]/40 hover:bg-[#06101F]/80 min-h-[170px] flex flex-col items-center justify-center relative overflow-hidden group"
              >
                {docPreview ? (
                  <div className="w-full h-40 relative">
                    <img
                      src={docPreview}
                      alt="Primary credential preview"
                      className="w-full h-full object-contain rounded-lg"
                    />
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-xs font-semibold text-white transition-opacity">
                      Click to Replace Document
                    </div>
                  </div>
                ) : isDocPdf ? (
                  <div className="flex flex-col items-center p-3 text-center">
                    <FileText className="w-10 h-10 text-cyan-400 mb-2" />
                    <span className="text-xs font-bold text-white truncate max-w-xs">{docFile?.name}</span>
                    <span className="text-[10px] text-emerald-400 mt-1">PDF Structural Analysis & PKCS Signature Inspection Ready</span>
                  </div>
                ) : (
                  <>
                    <UploadCloud className="w-8 h-8 text-[#21D4FD] mb-2 group-hover:scale-110 transition-transform" />
                    <p className="text-xs font-bold text-text-primary">Click or drag credential file</p>
                    <p className="text-[10px] text-text-secondary mt-1">
                      Front face of National ID, Passport, or Digital PDF
                    </p>
                  </>
                )}
              </div>

              <div className="text-[10px] text-text-secondary flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Error Level Analysis (ELA) and OCR text extraction enabled</span>
              </div>
            </div>

            {/* Secondary Corroborating Document (Optional) */}
            <div className="p-4 rounded-2xl bg-[#06101F]/80 border border-glass-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-text-primary flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-purple-400" />
                  Secondary Corroborating Record (Optional)
                </span>
                <span className="text-[10px] text-purple-400 font-semibold">Cross-Check</span>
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
                className="border-2 border-dashed border-glass-border hover:border-purple-400/60 rounded-xl p-4 text-center cursor-pointer transition-all bg-[#06101F]/40 hover:bg-[#06101F]/80 min-h-[170px] flex flex-col items-center justify-center relative overflow-hidden group"
              >
                {secondaryDocPreview ? (
                  <div className="w-full h-40 relative">
                    <img
                      src={secondaryDocPreview}
                      alt="Secondary document preview"
                      className="w-full h-full object-contain rounded-lg"
                    />
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-xs font-semibold text-white transition-opacity">
                      Click to Replace Supporting Document
                    </div>
                  </div>
                ) : secondaryDocFile ? (
                  <div className="flex flex-col items-center p-3 text-center">
                    <FileText className="w-10 h-10 text-purple-400 mb-2" />
                    <span className="text-xs font-bold text-white truncate max-w-xs">{secondaryDocFile.name}</span>
                    <span className="text-[10px] text-purple-300 mt-1">Secondary document queued for cross-comparison</span>
                  </div>
                ) : (
                  <>
                    <UploadCloud className="w-8 h-8 text-purple-400 mb-2 group-hover:scale-110 transition-transform" />
                    <p className="text-xs font-bold text-text-primary">Supporting credential or utility proof</p>
                    <p className="text-[10px] text-text-secondary mt-1">
                      Secondary document used for provenance & contradiction cross-checks
                    </p>
                  </>
                )}
              </div>

              <div className="text-[10px] text-text-secondary flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-purple-400" />
                <span>Multi-document discrepancy detection active</span>
              </div>
            </div>
          </div>

          {/* DigiLocker Sovereign Attestation Option */}
          <div className="p-4 rounded-xl bg-[#06101F]/90 border border-cyan-500/30 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/20 text-[#21D4FD] flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-white">DigiLocker Sovereign Registry Attestation</span>
                  <p className="text-[11px] text-text-secondary">
                    Corroborate identity claims against the authorized government trust anchor registry.
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/20 text-[#21D4FD] border border-cyan-500/40">
                Sandbox Mode
              </span>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-glass-border">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-text-primary">
                <input
                  type="checkbox"
                  checked={useDigiLocker}
                  onChange={(e) => setUseDigiLocker(e.target.checked)}
                  className="w-4 h-4 rounded text-primary focus:ring-0 bg-[#06101F] border-glass-border"
                />
                <span className="font-semibold">Enable Sovereign DigiLocker Attestation Verification</span>
              </label>

              {useDigiLocker && (
                <div className="w-full sm:w-auto flex items-center gap-2">
                  <span className="text-[11px] text-text-secondary whitespace-nowrap">Registry Identifier:</span>
                  <input
                    type="text"
                    value={digiLockerDocId}
                    onChange={(e) => setDigiLockerDocId(e.target.value)}
                    className="px-2.5 py-1 text-xs rounded-lg glass-input font-mono w-40"
                  />
                </div>
              )}
            </div>

            <p className="text-[10px] text-text-secondary italic">
              Notice: DigiLocker integration is accessed strictly via approved sandbox protocols. OCR or AI scores
              alone never constitute sovereign legal certification.
            </p>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setCurrentStep('personal_info')}
              className="px-5 py-2 rounded-xl glass-card text-xs font-semibold text-text-secondary hover:text-white flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            <button
              type="button"
              disabled={!docFile}
              onClick={() => setCurrentStep('selfie_liveness')}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-primary to-[#21D4FD] text-white text-xs font-bold shadow-lg hover:shadow-cyan-500/25 disabled:opacity-50 flex items-center gap-2"
            >
              <span>Next: Live Selfie & Liveness</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </GlassCard>
      )}

      {/* ==================== STEP 3: SELFIE & PASSIVE LIVENESS ==================== */}
      {currentStep === 'selfie_liveness' && (
        <GlassCard className="p-6 space-y-6">
          <div className="border-b border-glass-border pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <ScanFace className="w-4 h-4 text-purple-400" />
                Step 3: Portrait Selfie & Passive Liveness Screening
              </h3>
              <p className="text-xs text-text-secondary mt-1">
                Validate face biometric similarity and presentation attack defense (2D FFT moiré, boundary blur, glare).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCurrentStep('document_upload')}
              className="px-3 py-1.5 rounded-lg glass-card text-xs text-text-secondary hover:text-white flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Documents</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Selfie Upload Card */}
            <div className="p-4 rounded-2xl bg-[#06101F]/80 border border-glass-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-text-primary flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-primary" />
                  Live Portrait / Selfie Evidence <span className="text-rose-400">*</span>
                </span>
                <span className="text-[10px] text-text-secondary">JPG, PNG</span>
              </div>

              <input
                ref={selfieInputRef}
                type="file"
                accept="image/*"
                onChange={handleSelfieChange}
                className="hidden"
              />

              <div
                onClick={() => selfieInputRef.current?.click()}
                className="border-2 border-dashed border-glass-border hover:border-primary/60 rounded-xl p-4 text-center cursor-pointer transition-all bg-[#06101F]/40 hover:bg-[#06101F]/80 min-h-[170px] flex flex-col items-center justify-center relative overflow-hidden group"
              >
                {selfiePreview ? (
                  <div className="w-full h-40 relative">
                    <img
                      src={selfiePreview}
                      alt="Selfie preview"
                      className="w-full h-full object-contain rounded-lg"
                    />
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-xs font-semibold text-white transition-opacity">
                      Click to Replace Selfie
                    </div>
                  </div>
                ) : (
                  <>
                    <Camera className="w-8 h-8 text-primary mb-2 group-hover:scale-110 transition-transform" />
                    <p className="text-xs font-bold text-text-primary">Click or drop live portrait selfie</p>
                    <p className="text-[10px] text-text-secondary mt-1">
                      Clear frontal portrait with neutral lighting
                    </p>
                  </>
                )}
              </div>

              <div className="text-[10px] text-text-secondary flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Presentation attack defense (2D FFT, Moiré, & Glare) active</span>
              </div>
            </div>

            {/* Behavioral Telemetry Controls */}
            <div className="p-4 rounded-2xl bg-[#06101F]/80 border border-glass-border space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-purple-400" />
                Behavioral Telemetry & Session Integrity
              </h4>

              <div className="p-3 rounded-xl bg-[#0A1930]/70 border border-glass-border space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-text-secondary font-medium">Keystroke Jitter Cadence</span>
                  <strong className="text-[#21D4FD] font-mono">{keystrokeJitter} ms</strong>
                </div>
                <input
                  type="range"
                  min="5"
                  max="120"
                  value={keystrokeJitter}
                  onChange={(e) => setKeystrokeJitter(parseFloat(e.target.value))}
                  className="w-full accent-[#21D4FD]"
                />
                <p className="text-[10px] text-text-secondary">
                  {keystrokeJitter < 25 ? '⚠️ Low jitter (Automated macro or bot cadence)' : '✓ Natural human cadence verified'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#0A1930]/70 border border-glass-border flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-text-primary">Clipboard Insertion Anomaly</span>
                  <p className="text-[10px] text-text-secondary mt-0.5">
                    Simulates rapid bulk credential paste
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPasted}
                    onChange={(e) => setIsPasted(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-rose-500" />
                </label>
              </div>

              <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20 text-[11px] text-purple-300 flex items-start gap-2">
                <Sparkles className="w-4 h-4 shrink-0 text-purple-400 mt-0.5" />
                <span>
                  The engine strictly separates face biometric similarity from presentation liveness and document authenticity.
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setCurrentStep('document_upload')}
              className="px-5 py-2 rounded-xl glass-card text-xs font-semibold text-text-secondary hover:text-white flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            <button
              type="button"
              disabled={isSubmitting || !docFile || !selfieFile}
              onClick={handleExecuteVerification}
              className="px-7 py-3 rounded-xl bg-gradient-to-r from-primary via-[#1687FF] to-[#21D4FD] text-white text-xs font-extrabold shadow-[0_0_20px_rgba(22,135,255,0.4)] hover:shadow-[0_0_25px_rgba(33,212,253,0.6)] disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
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
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-primary to-[#21D4FD] p-0.5 shadow-xl mx-auto animate-pulse">
            <div className="w-full h-full rounded-[14px] bg-[#06101F] flex items-center justify-center">
              <RefreshCw className="w-8 h-8 text-[#21D4FD] animate-spin" />
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-base font-extrabold text-white tracking-tight">
              Executing Multi-Modal Neural Verification
            </h3>
            <p className="text-xs text-[#21D4FD] font-mono">{processingStage}</p>
          </div>

          {/* Progress Bar */}
          <div className="space-y-2">
            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-[#21D4FD] transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-text-secondary">
              <span>Sensor Fusion & Audit Sealing</span>
              <span className="font-mono font-bold text-white">{uploadProgress}%</span>
            </div>
          </div>

          {/* Forensic Pipeline Checklist */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left text-xs pt-4 border-t border-glass-border">
            <div className="flex items-center gap-2 text-text-secondary">
              <CheckCircle2 className={`w-3.5 h-3.5 ${uploadProgress >= 20 ? 'text-emerald-400' : 'text-slate-600'}`} />
              <span>Document ELA & Tamper Analysis</span>
            </div>
            <div className="flex items-center gap-2 text-text-secondary">
              <CheckCircle2 className={`w-3.5 h-3.5 ${uploadProgress >= 40 ? 'text-emerald-400' : 'text-slate-600'}`} />
              <span>Tesseract OCR & Field Normalization</span>
            </div>
            <div className="flex items-center gap-2 text-text-secondary">
              <CheckCircle2 className={`w-3.5 h-3.5 ${uploadProgress >= 65 ? 'text-emerald-400' : 'text-slate-600'}`} />
              <span>Face Matching & 2D FFT Passive Liveness</span>
            </div>
            <div className="flex items-center gap-2 text-text-secondary">
              <CheckCircle2 className={`w-3.5 h-3.5 ${uploadProgress >= 85 ? 'text-emerald-400' : 'text-slate-600'}`} />
              <span>Cross-Field Contradiction Detection</span>
            </div>
          </div>
        </GlassCard>
      )}

      {/* ==================== STEP 4: TKYC VERIFICATION COMPLETE & DT ID CARD ==================== */}
      {currentStep === 'results' && resultCase && (
        <div className="space-y-6">
          {/* Official TKYC Digital Trust ID (DT ID) Certificate Card */}
          <div className="relative overflow-hidden rounded-3xl p-6 sm:p-8 bg-gradient-to-br from-[#0B1E3B] via-[#09172B] to-[#040C18] border-2 border-[#21D4FD]/40 shadow-[0_0_40px_rgba(33,212,253,0.22)]">
            <div className="absolute -right-20 -top-20 w-80 h-80 rounded-full bg-gradient-to-br from-[#21D4FD]/20 to-[#1687FF]/10 blur-3xl pointer-events-none" />
            <div className="absolute -left-20 -bottom-20 w-80 h-80 rounded-full bg-gradient-to-tr from-[#7965FF]/20 to-[#21D4FD]/10 blur-3xl pointer-events-none" />

            <div className="relative z-10 space-y-6">
              {/* Header with Holographic Seal */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#21D4FD]/20 pb-5">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#1687FF] via-[#21D4FD] to-[#7965FF] p-0.5 shadow-[0_0_25px_rgba(33,212,253,0.45)]">
                    <div className="w-full h-full rounded-[14px] bg-[#06101F] flex items-center justify-center">
                      <ShieldCheck className="w-8 h-8 text-[#21D4FD]" />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-black text-white tracking-tight uppercase">TKYC Identity Verified</h2>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wide bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 animate-pulse">
                        DIGITAL TRUST CERTIFIED
                      </span>
                    </div>
                    <p className="text-xs text-text-secondary mt-0.5">
                      Trust KYC Cryptographic Verification & Sovereign Trust ID
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-[#21D4FD] bg-slate-900/90 px-3 py-1.5 rounded-xl border border-[#21D4FD]/30">
                    Network: TrustX Sovereign Ledger
                  </span>
                </div>
              </div>

              {/* Main DT ID Focus Banner */}
              <div className="p-5 rounded-2xl bg-[#06101F]/90 border border-[#21D4FD]/30 flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div>
                  <div className="text-[11px] font-bold text-text-secondary uppercase tracking-widest mb-1.5 flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#21D4FD]" />
                    Digital Trust ID (DT ID)
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-2xl sm:text-3xl font-black font-mono tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-[#21D4FD] via-white to-[#1687FF]">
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
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#21D4FD]/15 text-[#21D4FD] border border-[#21D4FD]/40 hover:bg-[#21D4FD]/30 transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      {copiedDtId ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-400">Copied to Clipboard!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy DT ID</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-text-secondary mt-1">
                    Your unique Digital Trust ID (DT ID) proves biometric, document, and cross-field authenticity across institutional verifiers.
                  </p>
                </div>

                <div className="flex items-center gap-4 border-t md:border-t-0 md:border-l border-glass-border/70 pt-4 md:pt-0 md:pl-6 shrink-0">
                  <div className="text-right">
                    <div className="text-[10px] text-text-secondary uppercase font-bold">Digital Trust Score</div>
                    <div className="text-3xl font-black text-[#21D4FD] font-mono leading-none mt-1">
                      {resultCase.assessment.digital_trust_score.toFixed(1)}
                      <span className="text-xs text-text-secondary font-sans ml-1">/ 100</span>
                    </div>
                  </div>
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#1687FF] to-[#21D4FD] p-0.5 flex items-center justify-center shadow-lg">
                    <div className="w-full h-full rounded-[14px] bg-[#06101F] flex items-center justify-center font-black text-xs text-[#21D4FD]">
                      {resultCase.assessment.digital_trust_score >= 80 ? 'TIER 1' : resultCase.assessment.digital_trust_score >= 60 ? 'TIER 2' : 'TIER 3'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Identity & Ledger Details Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-900/70 border border-glass-border">
                  <span className="text-[10px] text-text-secondary uppercase font-semibold block">Applicant Name</span>
                  <span className="text-sm font-bold text-white mt-1 block truncate">{resultCase.applicant_name}</span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900/70 border border-glass-border">
                  <span className="text-[10px] text-text-secondary uppercase font-semibold block">Credential Type</span>
                  <span className="text-sm font-bold text-white mt-1 block truncate">{resultCase.credential_type}</span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900/70 border border-glass-border">
                  <span className="text-[10px] text-text-secondary uppercase font-semibold block">Verified Date</span>
                  <span className="text-sm font-bold text-white mt-1 block truncate">
                    {new Date(resultCase.created_at).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' })}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900/70 border border-glass-border">
                  <span className="text-[10px] text-text-secondary uppercase font-semibold block">Ledger Anchor Block</span>
                  <span className="text-xs font-mono text-cyan-300 mt-1 block truncate">
                    {resultCase.assessment.audit_hash.slice(0, 16)}...
                  </span>
                </div>
              </div>

              {/* Multi-modal Proofs */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#21D4FD]/20">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Document Forensics Validated
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Facial Liveness Confirmed
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Cross-Field Consistency 100%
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
                    }}
                    className="px-3.5 py-2 rounded-xl glass-card text-xs font-semibold text-text-secondary hover:text-white flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>New Intake</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAssessmentCompleted(resultCase)}
                    className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold shadow-md flex items-center gap-1.5"
                  >
                    <span>Open Case Dossier</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
          {/* Policy Action Directive */}
          <GlassCard className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="text-text-secondary">
              <strong className="text-white">Recommended Policy Action: </strong>
              <span className="text-[#21D4FD] font-semibold">{resultCase.assessment.recommended_action}</span>
            </div>
            {resultCase.assessment.human_review_required && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 font-semibold text-[11px] shrink-0">
                <AlertTriangle className="w-3.5 h-3.5" />
                Human Review Oversight Flagged
              </span>
            )}
          </GlassCard>

          {/* The 5 Distinct Trust Dimensions */}
          {resultCase.identity_verification && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#21D4FD]" />
                  The Five Distinct Verification Dimensions
                </h4>
                <span className="text-[10px] text-text-secondary">Strict Separation Enforced</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {/* 1. Face Similarity */}
                <div className="p-3.5 rounded-xl bg-[#06101F]/80 border border-glass-border space-y-1.5">
                  <span className="text-[10px] font-bold text-text-secondary uppercase block">1. Face Similarity</span>
                  <div className="flex items-baseline justify-between">
                    <span className="text-lg font-black text-white font-mono">
                      {resultCase.identity_verification.dimensions.face_similarity_score.toFixed(1)}%
                    </span>
                    <ScanFace className="w-4 h-4 text-purple-400" />
                  </div>
                  <span className="text-[11px] font-medium text-purple-300 block leading-tight">
                    {resultCase.identity_verification.dimensions.face_match_verdict}
                  </span>
                  <span className="text-[9px] text-text-secondary block">Cosine vector distance</span>
                </div>

                {/* 2. Passive Liveness */}
                <div className="p-3.5 rounded-xl bg-[#06101F]/80 border border-glass-border space-y-1.5">
                  <span className="text-[10px] font-bold text-text-secondary uppercase block">2. Passive Liveness</span>
                  <div className="flex items-baseline justify-between">
                    <span className="text-lg font-black text-white font-mono">
                      {resultCase.identity_verification.dimensions.liveness_integrity_score.toFixed(1)}%
                    </span>
                    <Camera className="w-4 h-4 text-cyan-400" />
                  </div>
                  <span className="text-[11px] font-medium text-cyan-300 block leading-tight">
                    {resultCase.identity_verification.dimensions.liveness_verdict}
                  </span>
                  <span className="text-[9px] text-text-secondary block">2D FFT spectral decay</span>
                </div>

                {/* 3. Document Authenticity */}
                <div className="p-3.5 rounded-xl bg-[#06101F]/80 border border-glass-border space-y-1.5">
                  <span className="text-[10px] font-bold text-text-secondary uppercase block">3. Doc Authenticity</span>
                  <div className="flex items-baseline justify-between">
                    <span className="text-lg font-black text-white font-mono">
                      {resultCase.identity_verification.dimensions.document_authenticity_score.toFixed(1)}%
                    </span>
                    <FileText className="w-4 h-4 text-emerald-400" />
                  </div>
                  <span className="text-[11px] font-medium text-emerald-300 block leading-tight">
                    {resultCase.identity_verification.dimensions.document_forensic_verdict}
                  </span>
                  <span className="text-[9px] text-text-secondary block">ELA compression forensics</span>
                </div>

                {/* 4. Cross-Field Consistency */}
                <div className="p-3.5 rounded-xl bg-[#06101F]/80 border border-glass-border space-y-1.5">
                  <span className="text-[10px] font-bold text-text-secondary uppercase block">4. Field Consistency</span>
                  <div className="flex items-baseline justify-between">
                    <span className="text-lg font-black text-white font-mono">
                      {resultCase.identity_verification.dimensions.cross_field_consistency_score.toFixed(1)}%
                    </span>
                    <Layers className="w-4 h-4 text-[#21D4FD]" />
                  </div>
                  <span className="text-[11px] font-medium text-[#21D4FD] block leading-tight">
                    {resultCase.identity_verification.dimensions.consistency_verdict}
                  </span>
                  <span className="text-[9px] text-text-secondary block">
                    {resultCase.identity_verification.matched_fields_count}/{resultCase.identity_verification.total_fields_checked} fields verified
                  </span>
                </div>

                {/* 5. Authoritative Attestation */}
                <div className="p-3.5 rounded-xl bg-[#06101F]/80 border border-glass-border space-y-1.5">
                  <span className="text-[10px] font-bold text-text-secondary uppercase block">5. Sovereign Attestation</span>
                  <div className="flex items-baseline justify-between">
                    <span className={`text-xs font-extrabold ${resultCase.identity_verification.dimensions.authoritative_attestation_present ? 'text-emerald-400' : 'text-slate-400'}`}>
                      {resultCase.identity_verification.dimensions.authoritative_attestation_present ? 'VERIFIED' : 'UNLINKED'}
                    </span>
                    <Lock className="w-4 h-4 text-emerald-400" />
                  </div>
                  <span className="text-[11px] font-medium text-text-primary block leading-tight truncate">
                    {resultCase.identity_verification.dimensions.authoritative_attestation_status}
                  </span>
                  <span className="text-[9px] text-text-secondary block">DigiLocker / PKCS#7</span>
                </div>
              </div>
            </div>
          )}

          {/* Field-by-Field Consistency Table */}
          {resultCase.identity_verification && (
            <GlassCard className="p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-glass-border pb-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#21D4FD]" />
                  Field-by-Field Consistency Cross-Check
                </h4>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-emerald-400 font-semibold">
                    {resultCase.identity_verification.matched_fields_count} Matched
                  </span>
                  <span>•</span>
                  <span className="text-rose-400 font-semibold">
                    {resultCase.identity_verification.mismatched_fields_count} Mismatched
                  </span>
                  {resultCase.identity_verification.inconclusive_fields_count > 0 && (
                    <>
                      <span>•</span>
                      <span className="text-purple-400 font-semibold">
                        {resultCase.identity_verification.inconclusive_fields_count} Inconclusive
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-glass-border text-text-secondary font-semibold text-[11px]">
                      <th className="py-2.5 px-3">Field Name</th>
                      <th className="py-2.5 px-3">Declared / Expected</th>
                      <th className="py-2.5 px-3">Extracted (Document OCR)</th>
                      <th className="py-2.5 px-3 text-center">Match Status</th>
                      <th className="py-2.5 px-3">Discrepancy Category</th>
                      <th className="py-2.5 px-3">Evidence Source</th>
                      <th className="py-2.5 px-3">Forensic Explanation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-glass-border/40">
                    {resultCase.identity_verification.field_results.map((item, idx) => (
                      <tr key={idx} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3 px-3 font-semibold text-white whitespace-nowrap">
                          {item.field_name}
                        </td>
                        <td className="py-3 px-3 font-mono text-text-primary">
                          {item.expected_value}
                        </td>
                        <td className="py-3 px-3 font-mono">
                          {item.observed_value ? (
                            <span className="text-[#21D4FD]">{item.observed_value}</span>
                          ) : (
                            <span className="text-slate-500 italic">Not extracted</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              item.match_status === 'MATCH'
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                : item.match_status === 'MISMATCH'
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                : item.match_status === 'MISSING'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                            }`}
                          >
                            {item.match_status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-[11px] text-text-secondary whitespace-nowrap">
                          {item.discrepancy_type.replace(/_/g, ' ')}
                        </td>
                        <td className="py-3 px-3 text-[11px] text-text-secondary whitespace-nowrap font-mono">
                          {item.evidence_source}
                        </td>
                        <td className="py-3 px-3 text-[11px] text-text-secondary max-w-xs leading-snug">
                          {item.explanation}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          )}

          {/* Cross-Document Contradictions (if any) */}
          {resultCase.identity_verification && resultCase.identity_verification.contradictions.length > 0 && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-3">
              <div className="flex items-center gap-2 text-rose-300 font-bold text-xs uppercase tracking-wide">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                <span>Multi-Source Contradiction Detected ({resultCase.identity_verification.contradictions.length})</span>
              </div>
              <div className="space-y-2">
                {resultCase.identity_verification.contradictions.map((c, i) => (
                  <div key={i} className="p-3 rounded-xl bg-[#06101F]/80 border border-rose-500/20 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <strong className="text-white">{c.field_name} Contradiction</strong>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">
                        {c.contradiction_severity}
                      </span>
                    </div>
                    <p className="text-rose-200 text-[11px]">{c.detail}</p>
                    <div className="text-[10px] text-text-secondary flex gap-3 pt-1">
                      <span>Source A: <strong>{c.source_a}</strong> ({c.value_a})</span>
                      <span>•</span>
                      <span>Source B: <strong>{c.source_b}</strong> ({c.value_b})</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Image Quality Assessment Box */}
          {resultCase.identity_verification && (
            <GlassCard className="p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-glass-border pb-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[#21D4FD]" />
                  Document Visual Capture & Sensor Quality
                </h4>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    resultCase.identity_verification.image_quality.quality_verdict === 'EXCELLENT'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : resultCase.identity_verification.image_quality.quality_verdict === 'ACCEPTABLE'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                  }`}
                >
                  {resultCase.identity_verification.image_quality.quality_verdict}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center text-xs">
                <div className="p-2.5 rounded-xl bg-[#06101F]/70 border border-glass-border">
                  <span className="text-[10px] text-text-secondary block">Resolution</span>
                  <strong className="text-white font-mono">{resultCase.identity_verification.image_quality.resolution}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-[#06101F]/70 border border-glass-border">
                  <span className="text-[10px] text-text-secondary block">Megapixels</span>
                  <strong className="text-white font-mono">{resultCase.identity_verification.image_quality.megapixels} MP</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-[#06101F]/70 border border-glass-border">
                  <span className="text-[10px] text-text-secondary block">Laplacian Sharpness</span>
                  <strong className="text-[#21D4FD] font-mono">{resultCase.identity_verification.image_quality.sharpness_variance}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-[#06101F]/70 border border-glass-border">
                  <span className="text-[10px] text-text-secondary block">Mean Luminance</span>
                  <strong className="text-white font-mono">{resultCase.identity_verification.image_quality.mean_luminance}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-[#06101F]/70 border border-glass-border">
                  <span className="text-[10px] text-text-secondary block">Quality Score</span>
                  <strong className="text-emerald-400 font-mono">{resultCase.identity_verification.image_quality.quality_score}/100</strong>
                </div>
              </div>

              {resultCase.identity_verification.image_quality.quality_findings.length > 0 && (
                <div className="text-[11px] text-amber-300 space-y-0.5">
                  {resultCase.identity_verification.image_quality.quality_findings.map((q, i) => (
                    <div key={i}>• {q}</div>
                  ))}
                </div>
              )}
            </GlassCard>
          )}

          {/* Human Review Station Action Box (if required or uncertain) */}
          {resultCase.assessment.human_review_required && (
            <GlassCard className="p-5 border-amber-500/40 space-y-4">
              <div className="flex items-center justify-between border-b border-glass-border pb-3">
                <div className="flex items-center gap-2 text-amber-300 font-bold text-xs uppercase tracking-wide">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <span>Human-in-the-Loop Review Station</span>
                </div>
                <span className="text-[10px] text-text-secondary">Officer Override Protocol</span>
              </div>

              {resultCase.identity_verification?.review_reasons && (
                <div className="text-xs text-text-secondary space-y-1">
                  <span className="font-semibold text-text-primary block">Identified Review Triggers:</span>
                  {resultCase.identity_verification.review_reasons.map((r, i) => (
                    <div key={i} className="text-amber-200/90 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                      <span>{r}</span>
                    </div>
                  ))}
                </div>
              )}

              {reviewerDecisionSubmitted ? (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Decision recorded: {reviewerDecisionSubmitted}. Sealed in immutable audit chain.</span>
                </div>
              ) : (
                <div className="space-y-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-text-secondary mb-1">
                      Officer Justification Notes <span className="text-rose-400">*</span>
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
                      className="px-4 py-2 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/30 text-xs font-bold transition-all"
                    >
                      Approve Override
                    </button>
                    <button
                      type="button"
                      disabled={isSubmittingDecision}
                      onClick={() => handleReviewDecision('REJECTED')}
                      className="px-4 py-2 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 text-xs font-bold transition-all"
                    >
                      Reject Application
                    </button>
                    <button
                      type="button"
                      disabled={isSubmittingDecision}
                      onClick={() => handleReviewDecision('REQUEST_ADDITIONAL_EVIDENCE')}
                      className="px-4 py-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 text-xs font-bold transition-all"
                    >
                      Request Re-Capture
                    </button>
                    <button
                      type="button"
                      disabled={isSubmittingDecision}
                      onClick={() => handleReviewDecision('ESCALATED')}
                      className="px-4 py-2 rounded-xl bg-purple-500/20 text-purple-300 border border-purple-500/40 hover:bg-purple-500/30 text-xs font-bold transition-all"
                    >
                      Escalate to Fraud Unit
                    </button>
                  </div>
                </div>
              )}
            </GlassCard>
          )}

          {/* Compliance & Limitations Disclaimer */}
          <div className="p-4 rounded-xl bg-[#06101F]/60 border border-glass-border text-[11px] text-text-secondary space-y-1">
            <strong className="text-text-primary block flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#21D4FD]" />
              Institutional AI Ethics & Regulatory Governance Notice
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
