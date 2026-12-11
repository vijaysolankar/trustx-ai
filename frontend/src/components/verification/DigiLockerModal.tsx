import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Award,
  CheckCircle2,
  ShieldAlert,
  RefreshCw,
  ArrowRight,
  AlertTriangle,
  Info
} from 'lucide-react';
import { simulateDigiLocker, getDigiLockerStatus } from '../../api';
import { DigiLockerSimulateResponse } from '../../types';

interface DigiLockerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVerified: (credentialData: any) => void;
}

export const DigiLockerModal: React.FC<DigiLockerModalProps> = ({
  isOpen,
  onClose,
  onVerified
}) => {
  const [step, setStep] = useState<'auth' | 'verifying' | 'result'>('auth');
  const [applicantName, setApplicantName] = useState('');
  const [documentNumber, setDocumentNumber] = useState('');
  const [selectedDoc, setSelectedDoc] = useState('Aadhaar Card (UIDAI)');
  const [outcome, setOutcome] = useState<'success' | 'mismatch' | 'invalid'>('success');
  const [consentGiven, setConsentGiven] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<DigiLockerSimulateResponse | null>(null);
  const [liveStatus, setLiveStatus] = useState<{ configured: boolean; status: string; message: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      getDigiLockerStatus()
        .then((res) => setLiveStatus(res))
        .catch(() => setLiveStatus({ configured: false, status: 'Not configured', message: 'Credential status unavailable.' }));
    }
  }, [isOpen]);

  const handleStartVerification = async () => {
    if (!consentGiven) {
      setErrorMsg('Mandatory statutory consent required before querying federated repository.');
      return;
    }
    setErrorMsg(null);
    setStep('verifying');
    setIsLoading(true);

    try {
      const res = await simulateDigiLocker({
        applicant_name: applicantName,
        credential_type: selectedDoc,
        document_number: documentNumber,
        consent_given: consentGiven,
        simulate_outcome: outcome
      });
      setResult(res);
      setStep('result');
    } catch (err: any) {
      setErrorMsg(err.message || 'DigiLocker verification failed.');
      setStep('auth');
    } finally {
      setIsLoading(false);
    }
  };

  const handleComplete = () => {
    if (result) {
      onVerified({
        issuer: result.authority,
        credentialType: result.credential_type,
        documentNumber: result.document_number,
        status: result.verification_status,
        signatureValid: result.signature_valid,
        auditBlockHash: result.audit_block_hash,
        timestamp: result.timestamp,
        isSimulated: !liveStatus?.configured
      });
    }
    onClose();
    setStep('auth');
    setResult(null);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="DigiLocker Verification"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-md overflow-hidden"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-lg max-h-[90dvh] glass-panel rounded-3xl border-2 border-[var(--tx-border)] shadow-2xl p-5 sm:p-6 relative flex flex-col overflow-hidden my-auto"
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute top-4 right-4 p-1.5 rounded-xl text-[var(--tx-text)] bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] z-10 cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3.5 pb-3 pr-10 border-b border-[var(--tx-border)] shrink-0">
              <div className="w-10 h-10 rounded-2xl bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-[var(--tx-border)] flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-extrabold text-[var(--tx-text)] tracking-tight">
                    DigiLocker National Gateway
                  </h3>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border border-[var(--tx-border)] ${
                      liveStatus?.configured
                        ? 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
                        : 'tx-badge-warning'
                    }`}
                  >
                    {liveStatus?.configured ? 'Configured' : 'UNAVAILABLE'}
                  </span>
                </div>
                <p className="text-[10px] text-[var(--tx-muted)]">
                  Federated Identity Attestation &amp; Digital Certificate Validator
                </p>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1 mt-3 space-y-4">
              <div className="mt-2 p-3 rounded-2xl tx-badge-warning text-xs flex items-start gap-2.5">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="leading-relaxed text-[11px] font-medium">
                  <strong>{liveStatus?.configured ? 'Official Gateway Connected:' : 'UNAVAILABLE / Educational Sandbox:'}</strong>{' '}
                  {liveStatus?.configured
                    ? 'Queries will be dispatched directly to MeitY DigiLocker endpoints.'
                    : 'DigiLocker production credentials are not configured. Running in educational simulation sandbox mode.'}
                </div>
              </div>

              <div className="py-2 space-y-4">
                {step === 'auth' && (
                  <div className="space-y-3.5 text-xs">
                    {errorMsg && (
                      <div className="p-3 rounded-xl bg-[var(--tx-bg)] border-2 border-[var(--tx-cta)] text-[var(--tx-text)] font-bold flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 text-[var(--tx-cta)]" />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] font-bold text-[var(--tx-text)] mb-1">
                        Applicant Full Name
                      </label>
                      <input
                        type="text"
                        value={applicantName}
                        onChange={(e) => setApplicantName(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl glass-input focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[var(--tx-text)] mb-1">
                        Target Credential Document Type
                      </label>
                      <select
                        value={selectedDoc}
                        onChange={(e) => setSelectedDoc(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl glass-input focus:outline-none"
                      >
                        <option>Aadhaar Card (UIDAI)</option>
                        <option>PAN Verification Record (Income Tax Dept)</option>
                        <option>Driving License (MoRTH)</option>
                        <option>Academic Degree Attestation (DigiLocker NAD)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[var(--tx-text)] mb-1">
                        Document Identification Number
                      </label>
                      <input
                        type="text"
                        value={documentNumber}
                        onChange={(e) => setDocumentNumber(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl glass-input font-mono focus:outline-none"
                        placeholder="XXXX-XXXX-XXXX"
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)]">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--tx-muted)] block mb-1.5">
                        Sandbox Response Simulation Mode
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setOutcome('success')}
                          className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border border-[var(--tx-border)] transition-all cursor-pointer ${
                            outcome === 'success'
                              ? 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
                              : 'bg-[var(--tx-surface)] text-[var(--tx-text)]'
                          }`}
                        >
                          Authentic Pass
                        </button>
                        <button
                          type="button"
                          onClick={() => setOutcome('mismatch')}
                          className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border border-[var(--tx-border)] transition-all cursor-pointer ${
                            outcome === 'mismatch'
                              ? 'bg-[var(--tx-warning)] text-[var(--tx-warning-text)]'
                              : 'bg-[var(--tx-surface)] text-[var(--tx-text)]'
                          }`}
                        >
                          Name Mismatch
                        </button>
                        <button
                          type="button"
                          onClick={() => setOutcome('invalid')}
                          className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border border-[var(--tx-border)] transition-all cursor-pointer ${
                            outcome === 'invalid'
                              ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                              : 'bg-[var(--tx-surface)] text-[var(--tx-text)]'
                          }`}
                        >
                          Record Not Found
                        </button>
                      </div>
                    </div>

                    <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={consentGiven}
                        onChange={(e) => setConsentGiven(e.target.checked)}
                        className="mt-0.5 w-4 h-4 shrink-0 rounded accent-[var(--tx-cta)] cursor-pointer"
                      />
                      <span className="text-[11px] text-[var(--tx-muted)] leading-snug min-w-0">
                        I declare that applicant consent has been obtained in accordance with statutory privacy frameworks (DPDP / IT Act 2000) for cryptographic query.
                      </span>
                    </label>

                    <button
                      type="button"
                      onClick={handleStartVerification}
                      disabled={!consentGiven || isLoading}
                      className="w-full mt-2 py-2.5 rounded-xl tx-btn-primary text-xs shadow-md disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>Execute DigiLocker Sandbox Verification</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {step === 'verifying' && (
                  <div className="py-10 text-center space-y-4">
                    <div className="w-16 h-16 rounded-full bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border-2 border-[var(--tx-border)] flex items-center justify-center mx-auto">
                      <RefreshCw className="w-8 h-8 animate-spin" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[var(--tx-text)]">
                        Contacting National Identity Gateway...
                      </h4>
                      <p className="text-xs text-[var(--tx-muted)] mt-1">
                        Querying issuer repository and validating XML certificate chain
                      </p>
                    </div>
                  </div>
                )}

                {step === 'result' && result && (
                  <div className="py-2 space-y-4">
                    <div className="text-center">
                      <div
                        className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center mb-2.5 border-2 border-[var(--tx-border)] ${
                          result.signature_valid
                            ? 'bg-[var(--tx-highlight)] text-[var(--tx-text)]'
                            : 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                        }`}
                      >
                        {result.signature_valid ? (
                          <CheckCircle2 className="w-8 h-8" />
                        ) : (
                          <ShieldAlert className="w-8 h-8" />
                        )}
                      </div>
                      <h4 className="text-base font-extrabold text-[var(--tx-text)]">
                        {result.verification_status}
                      </h4>
                      <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                        Attestation Source: {result.authority}
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-[var(--tx-bg)] border border-[var(--tx-border)] space-y-2 text-xs font-mono">
                      <div className="flex justify-between gap-3 border-b border-[var(--tx-border)] pb-1.5 text-[var(--tx-muted)]">
                        <span className="shrink-0">Credential Type:</span>
                        <strong className="text-[var(--tx-text)] min-w-0 text-right break-words">{result.credential_type}</strong>
                      </div>
                      <div className="flex justify-between gap-3 border-b border-[var(--tx-border)] pb-1.5 text-[var(--tx-muted)]">
                        <span className="shrink-0">Document ID:</span>
                        <strong className="text-[var(--tx-cta)] min-w-0 text-right break-all">{result.document_number}</strong>
                      </div>
                      <div className="flex justify-between gap-3 border-b border-[var(--tx-border)] pb-1.5 text-[var(--tx-muted)]">
                        <span className="shrink-0">Signature Integrity:</span>
                        <strong className="text-[var(--tx-text)] min-w-0 text-right break-words">
                          {result.signature_valid ? 'VALID_CRYPTOGRAPHIC_ROOT' : 'INVALID / UNMATCHED'}
                        </strong>
                      </div>
                      <div className="border-b border-[var(--tx-border)] pb-1.5">
                        <span className="text-[var(--tx-muted)] block mb-1">Returned Fields:</span>
                        <pre className="text-[10px] text-[var(--tx-text)] bg-[var(--tx-surface)] p-2 rounded-lg overflow-x-auto whitespace-pre-wrap break-words font-mono border border-[var(--tx-border)]">
                          {JSON.stringify(result.returned_fields, null, 2)}
                        </pre>
                      </div>
                      <div className="flex flex-col gap-1 pt-1 text-[10px]">
                        <span className="text-[var(--tx-muted)]">Audit Block Hash (SHA-256):</span>
                        <span className="text-[var(--tx-cta)] truncate font-mono bg-[var(--tx-surface)] px-2 py-1 rounded border border-[var(--tx-border)]">
                          {result.audit_block_hash}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setStep('auth')}
                        className="flex-1 py-2 rounded-xl bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] text-xs font-bold text-[var(--tx-text)] cursor-pointer"
                      >
                        Try Another Query
                      </button>
                      <button
                        type="button"
                        onClick={handleComplete}
                        className="flex-1 py-2 rounded-xl tx-btn-primary text-xs cursor-pointer"
                      >
                        Attach to Queue
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
