import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Award,
  CheckCircle2,
  ShieldAlert,
  Building,
  Key,
  RefreshCw,
  ArrowRight,
  ExternalLink,
  AlertTriangle,
  Info,
  Lock,
  FileCheck2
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
  const [applicantName, setApplicantName] = useState('Dr. Aria Chen');
  const [documentNumber, setDocumentNumber] = useState('8839-4412-9018');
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md overflow-hidden">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-lg max-h-[90dvh] glass-panel rounded-3xl border border-glass-border shadow-2xl p-5 sm:p-6 relative flex flex-col overflow-hidden my-auto"
          >
            {/* Top Close Button */}
            <button
              onClick={onClose}
              className="absolute top-4 right-4 p-1.5 rounded-xl text-text-secondary hover:text-white glass-card z-10"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Header */}
            <div className="flex items-center gap-3.5 pb-3 border-b border-glass-border shrink-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#21D4FD] to-emerald-400 p-0.5 shadow-md">
                <div className="w-full h-full rounded-[14px] bg-[#06101F] flex items-center justify-center">
                  <Award className="w-5 h-5 text-emerald-400" />
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-extrabold text-text-primary tracking-tight">
                    DigiLocker National Gateway
                  </h3>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      liveStatus?.configured
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                        : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                    }`}
                  >
                    {liveStatus?.configured ? 'Configured' : 'Not configured'}
                  </span>
                </div>
                <p className="text-[10px] text-text-secondary">
                  Federated Identity Attestation & Digital Certificate Validator
                </p>
              </div>
            </div>

            {/* Scrollable Modal Interior to prevent out-of-screen content */}
            <div className="flex-1 overflow-y-auto overscroll-contain pr-1 mt-3 space-y-4">

            {/* Mandatory Regulatory / Sandbox Disclaimer Banner */}
            <div className="mt-4 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-2.5">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <div className="leading-relaxed text-[11px]">
                <strong>{liveStatus?.configured ? 'Official Gateway Connected:' : 'Not configured / Educational Sandbox:'}</strong>{' '}
                {liveStatus?.configured
                  ? 'Queries will be dispatched directly to MeitY DigiLocker endpoints.'
                  : 'DigiLocker production credentials are not configured. Running in educational simulation sandbox mode. Official government gateway requires authorized institutional API credentials from MeitY / UIDAI.'}
              </div>
            </div>

            {/* Body Steps */}
            <div className="py-4 space-y-4">
              {step === 'auth' && (
                <div className="space-y-3.5 text-xs">
                  {errorMsg && (
                    <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                      Applicant Full Name
                    </label>
                    <input
                      type="text"
                      value={applicantName}
                      onChange={(e) => setApplicantName(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl glass-input bg-[#06101F] text-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                      Target Credential Document Type
                    </label>
                    <select
                      value={selectedDoc}
                      onChange={(e) => setSelectedDoc(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl glass-input bg-[#06101F] text-white focus:outline-none"
                    >
                      <option>Aadhaar Card (UIDAI)</option>
                      <option>PAN Verification Record (Income Tax Dept)</option>
                      <option>Driving License (MoRTH)</option>
                      <option>Academic Degree Attestation (DigiLocker NAD)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                      Document Identification Number
                    </label>
                    <input
                      type="text"
                      value={documentNumber}
                      onChange={(e) => setDocumentNumber(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl glass-input font-mono bg-[#06101F] text-white focus:outline-none"
                      placeholder="XXXX-XXXX-XXXX"
                    />
                  </div>

                  {/* Sandbox Outcome Simulation Switcher */}
                  <div className="p-3 rounded-xl bg-[#06101F]/60 border border-glass-border">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary block mb-1.5">
                      Sandbox Response Simulation Mode
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setOutcome('success')}
                        className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition-all ${
                          outcome === 'success'
                            ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50'
                            : 'glass-card text-text-secondary'
                        }`}
                      >
                        ✓ Authentic Pass
                      </button>
                      <button
                        type="button"
                        onClick={() => setOutcome('mismatch')}
                        className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition-all ${
                          outcome === 'mismatch'
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                            : 'glass-card text-text-secondary'
                        }`}
                      >
                        ⚠ Name Mismatch
                      </button>
                      <button
                        type="button"
                        onClick={() => setOutcome('invalid')}
                        className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition-all ${
                          outcome === 'invalid'
                            ? 'bg-rose-500/20 text-rose-300 border-rose-500/50'
                            : 'glass-card text-text-secondary'
                        }`}
                      >
                        ✕ Record Not Found
                      </button>
                    </div>
                  </div>

                  {/* Consent Checkbox */}
                  <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consentGiven}
                      onChange={(e) => setConsentGiven(e.target.checked)}
                      className="mt-0.5 rounded border-glass-border text-primary focus:ring-primary"
                    />
                    <span className="text-[11px] text-text-secondary leading-snug">
                      I declare that applicant consent has been obtained in accordance with statutory privacy frameworks (DPDP / IT Act 2000) for cryptographic query.
                    </span>
                  </label>

                  <button
                    onClick={handleStartVerification}
                    disabled={!consentGiven || isLoading}
                    className="w-full mt-2 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 via-[#21D4FD] to-primary text-slate-950 font-extrabold text-xs shadow-md hover:brightness-110 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                  >
                    <span>Execute DigiLocker Sandbox Verification</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {step === 'verifying' && (
                <div className="py-10 text-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center mx-auto relative shadow-[0_0_25px_rgba(33,212,253,0.3)]">
                    <RefreshCw className="w-8 h-8 text-[#21D4FD] animate-spin" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-text-primary">
                      Contacting National Identity Gateway...
                    </h4>
                    <p className="text-xs text-text-secondary mt-1">
                      Querying issuer repository and validating XML certificate chain
                    </p>
                  </div>
                </div>
              )}

              {step === 'result' && result && (
                <div className="py-2 space-y-4">
                  <div className="text-center">
                    <div
                      className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center mb-2.5 ${
                        result.signature_valid
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-[0_0_20px_rgba(24,214,160,0.3)]'
                          : 'bg-rose-500/20 text-rose-400 border border-rose-500/40 shadow-[0_0_20px_rgba(255,85,118,0.3)]'
                      }`}
                    >
                      {result.signature_valid ? (
                        <CheckCircle2 className="w-8 h-8" />
                      ) : (
                        <ShieldAlert className="w-8 h-8" />
                      )}
                    </div>
                    <h4 className="text-base font-extrabold text-white">
                      {result.verification_status}
                    </h4>
                    <p className="text-xs text-text-secondary mt-0.5">
                      Attestation Source: {result.authority}
                    </p>
                  </div>

                  {/* Cryptographic Attestation Metadata Card */}
                  <div className="p-4 rounded-2xl bg-[#06101F]/80 border border-glass-border space-y-2 text-xs font-mono">
                    <div className="flex justify-between border-b border-glass-border/40 pb-1.5 text-text-secondary">
                      <span>Credential Type:</span>
                      <strong className="text-white">{result.credential_type}</strong>
                    </div>
                    <div className="flex justify-between border-b border-glass-border/40 pb-1.5 text-text-secondary">
                      <span>Document ID:</span>
                      <strong className="text-[#21D4FD]">{result.document_number}</strong>
                    </div>
                    <div className="flex justify-between border-b border-glass-border/40 pb-1.5 text-text-secondary">
                      <span>Signature Integrity:</span>
                      <strong className={result.signature_valid ? 'text-emerald-400' : 'text-rose-400'}>
                        {result.signature_valid ? 'VALID_CRYPTOGRAPHIC_ROOT' : 'INVALID / UNMATCHED'}
                      </strong>
                    </div>
                    <div className="border-b border-glass-border/40 pb-1.5">
                      <span className="text-text-secondary block mb-1">Returned Fields:</span>
                      <pre className="text-[10px] text-text-secondary bg-[#030812] p-2 rounded-lg overflow-x-auto whitespace-pre-wrap font-mono">
                        {JSON.stringify(result.returned_fields, null, 2)}
                      </pre>
                    </div>
                    <div className="flex flex-col gap-1 pt-1 text-[10px]">
                      <span className="text-text-secondary">Audit Block Hash (SHA-256):</span>
                      <span className="text-[#21D4FD] truncate font-mono bg-[#030812] px-2 py-1 rounded border border-glass-border">
                        {result.audit_block_hash}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setStep('auth')}
                      className="flex-1 py-2 rounded-xl glass-card text-xs font-semibold text-text-secondary hover:text-white"
                    >
                      Try Another Query
                    </button>
                    <button
                      onClick={handleComplete}
                      className="flex-1 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-[#21D4FD] text-slate-950 font-extrabold text-xs shadow-md hover:brightness-110"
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
