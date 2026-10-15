import React, { useState } from 'react';
import { submitAssessment } from '../api';
import { CaseRecord } from '../types';
import { UploadCloud, CheckCircle2, AlertCircle, Play } from './Icons';

interface AssessmentLabProps {
  onAssessmentCompleted: (newCase: CaseRecord) => void;
}

export const AssessmentLab: React.FC<AssessmentLabProps> = ({ onAssessmentCompleted }) => {
  const [docFile, setDocFile] = useState<File | null>(null);
  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const [applicantName, setApplicantName] = useState('Sarah Connor');
  const [credentialType, setCredentialType] = useState('Passport');
  const [documentNumber, setDocumentNumber] = useState('LUM-849102-K');
  const [keystrokeJitter, setKeystrokeJitter] = useState(58);
  const [isPasted, setIsPasted] = useState(false);
  const [simulatedIp, setSimulatedIp] = useState('192.168.1.105');
  const [formTime, setFormTime] = useState(24);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docFile || !selfieFile) {
      setErrorMsg('Please upload both a document credential and a live selfie portrait.');
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('document', docFile);
      formData.append('selfie', selfieFile);
      formData.append('applicant_name', applicantName);
      formData.append('credential_type', credentialType);
      formData.append('document_number', documentNumber);
      formData.append('keystroke_jitter_ms', keystrokeJitter.toString());
      formData.append('is_pasted', isPasted ? 'true' : 'false');
      formData.append('ip_address', simulatedIp);
      formData.append('form_time_seconds', formTime.toString());

      const result = await submitAssessment(formData);
      onAssessmentCompleted(result);
    } catch (err: any) {
      setErrorMsg(err.message || 'Verification assessment failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ backgroundColor: '#1e293b', borderRadius: '16px', border: '1px solid #334155', padding: '24px' }}>
      <div style={{ marginBottom: '20px' }}>
        <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#f8fafc', margin: '0 0 6px 0' }}>
          Interactive Forensic Assessment Lab
        </h2>
        <p style={{ fontSize: '13px', color: '#94a3b8', margin: 0 }}>
          Submit identity verification specimens with configurable behavioral and network telemetry to observe multi-modal trust fusion in real-time.
        </p>
      </div>

      {errorMsg && (
        <div style={{ padding: '12px 16px', backgroundColor: 'rgba(244, 63, 94, 0.15)', border: '1px solid #f43f5e', borderRadius: '8px', color: '#f43f5e', fontSize: '13px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={16} />
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Upload Dropzones */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
          
          {/* Document Upload */}
          <div
            style={{
              border: `2px dashed ${docFile ? '#10b981' : '#475569'}`,
              backgroundColor: '#0f172a',
              borderRadius: '12px',
              padding: '24px',
              textAlign: 'center',
              cursor: 'pointer',
              position: 'relative'
            }}
          >
            <input
              type="file"
              accept="image/*"
              onChange={(e) => e.target.files?.[0] && setDocFile(e.target.files[0])}
              style={{
                position: 'absolute',
                inset: 0,
                opacity: 0,
                cursor: 'pointer',
                width: '100%',
                height: '100%'
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
              {docFile ? (
                <>
                  <CheckCircle2 size={36} color="#10b981" />
                  <span style={{ fontSize: '14px', fontWeight: 600, color: '#f8fafc' }}>{docFile.name}</span>
                  <span style={{ fontSize: '12px', color: '#94a3b8' }}>{(docFile.size / 1024).toFixed(1)} KB • Click to replace</span>
                </>
              ) : (
                <>
                  <UploadCloud size={36} color="#38bdf8" />
                  <span style={{ fontSize: '14px', fontWeight: 600, color: '#f8fafc' }}>Upload ID Document</span>
                  <span style={{ fontSize: '12px', color: '#94a3b8' }}>JPEG, PNG (Passport, National ID, DL)</span>
                </>
              )}
            </div>
          </div>

          {/* Selfie Upload */}
          <div
            style={{
              border: `2px dashed ${selfieFile ? '#10b981' : '#475569'}`,
              backgroundColor: '#0f172a',
              borderRadius: '12px',
              padding: '24px',
              textAlign: 'center',
              cursor: 'pointer',
              position: 'relative'
            }}
          >
            <input
              type="file"
              accept="image/*"
              onChange={(e) => e.target.files?.[0] && setSelfieFile(e.target.files[0])}
              style={{
                position: 'absolute',
                inset: 0,
                opacity: 0,
                cursor: 'pointer',
                width: '100%',
                height: '100%'
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
              {selfieFile ? (
                <>
                  <CheckCircle2 size={36} color="#10b981" />
                  <span style={{ fontSize: '14px', fontWeight: 600, color: '#f8fafc' }}>{selfieFile.name}</span>
                  <span style={{ fontSize: '12px', color: '#94a3b8' }}>{(selfieFile.size / 1024).toFixed(1)} KB • Click to replace</span>
                </>
              ) : (
                <>
                  <UploadCloud size={36} color="#38bdf8" />
                  <span style={{ fontSize: '14px', fontWeight: 600, color: '#f8fafc' }}>Upload Selfie / Portrait</span>
                  <span style={{ fontSize: '12px', color: '#94a3b8' }}>Live camera capture or facial portrait</span>
                </>
              )}
            </div>
          </div>

        </div>

        {/* Applicant Details */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
              Applicant Full Name
            </label>
            <input
              type="text"
              value={applicantName}
              onChange={(e) => setApplicantName(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                backgroundColor: '#0f172a',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#f8fafc',
                fontSize: '13px'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
              Credential Document Type
            </label>
            <select
              value={credentialType}
              onChange={(e) => setCredentialType(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                backgroundColor: '#0f172a',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#f8fafc',
                fontSize: '13px'
              }}
            >
              <option value="Passport">Passport</option>
              <option value="National ID">National ID Card</option>
              <option value="Driver License">Driver License</option>
              <option value="Residence Permit">Residence Permit</option>
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '6px' }}>
              Document Identifier Number
            </label>
            <input
              type="text"
              value={documentNumber}
              onChange={(e) => setDocumentNumber(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                backgroundColor: '#0f172a',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#f8fafc',
                fontSize: '13px'
              }}
            />
          </div>
        </div>

        {/* Behavioral & Network Telemetry Simulation Controls */}
        <div style={{ backgroundColor: '#0f172a', padding: '16px', borderRadius: '12px', border: '1px solid #334155' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: '#38bdf8', marginBottom: '12px' }}>
            Simulated Behavioral Dynamics & Network Telemetry
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', alignItems: 'center' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#cbd5e1', marginBottom: '6px' }}>
                <span>Keystroke Jitter:</span>
                <strong style={{ color: keystrokeJitter < 10 ? '#f43f5e' : '#10b981' }}>{keystrokeJitter} ms ({keystrokeJitter < 10 ? 'Bot Injection' : 'Natural Human'})</strong>
              </div>
              <input
                type="range"
                min="0"
                max="120"
                value={keystrokeJitter}
                onChange={(e) => setKeystrokeJitter(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#cbd5e1', marginBottom: '6px' }}>
                Client IP Telemetry
              </label>
              <input
                type="text"
                value={simulatedIp}
                onChange={(e) => setSimulatedIp(e.target.value)}
                placeholder="e.g. 185.220.101.5 (Tor) or 192.168.1.1"
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  backgroundColor: '#1e293b',
                  border: '1px solid #475569',
                  borderRadius: '6px',
                  color: '#f8fafc',
                  fontSize: '12px'
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: '20px', alignItems: 'center', paddingTop: '16px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', color: '#cbd5e1' }}>
                <input
                  type="checkbox"
                  checked={isPasted}
                  onChange={(e) => setIsPasted(e.target.checked)}
                />
                Simulate Clipboard Paste
              </label>
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isSubmitting}
          style={{
            padding: '14px 24px',
            backgroundColor: isSubmitting ? '#475569' : '#0284c7',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: '15px',
            border: 'none',
            borderRadius: '10px',
            cursor: isSubmitting ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            boxShadow: '0 4px 14px 0 rgba(2, 132, 199, 0.4)'
          }}
        >
          <Play size={18} />
          {isSubmitting ? 'Running Forensic Pipeline & Cryptographic Audit...' : 'Execute Multi-Modal Trust Verification'}
        </button>
      </form>
    </div>
  );
};
