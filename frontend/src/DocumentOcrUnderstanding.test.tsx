// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  calculateReliableAge,
  detectDocumentDomain,
  extractDynamicFields,
  buildDocumentUnderstanding,
  analyzeImageVisualContent
} from './utils/documentUnderstanding';
import { validateDocumentFile } from './utils/ocrEngine';
import * as ocrEngine from './utils/ocrEngine';
import * as api from './api';
import { DocumentAnalysisView } from './components/documents/DocumentAnalysisView';
import { OcrExtractionResult } from './types';

// Polyfill Web Animations API for happy-dom to prevent framer-motion AbortErrors
if (typeof Element !== 'undefined' && Element.prototype) {
  Element.prototype.animate = (() => ({
    finished: Promise.resolve(),
    cancel: () => {},
    play: () => {},
    pause: () => {},
    reverse: () => {},
    addEventListener: () => {},
    removeEventListener: () => {}
  })) as any;
}

function makeOcrResult(overrides: Partial<OcrExtractionResult> = {}): OcrExtractionResult {
  const fullText = overrides.fullText ?? '';
  const words = fullText.trim() ? fullText.trim().split(/\s+/) : [];
  return {
    fileKind: 'image',
    mimeType: 'image/jpeg',
    language: 'eng',
    fullText,
    characterCount: fullText.length,
    wordCount: words.length,
    confidence: 92.4,
    totalPages: 1,
    pages: [
      {
        pageNumber: 1,
        method: 'ocr',
        status: fullText.length > 0 ? 'completed' : 'empty',
        text: fullText,
        characterCount: fullText.length,
        confidence: 92.4
      }
    ],
    lowConfidenceTokens: [],
    isHandwritingSuspected: false,
    hasLowConfidenceWarning: false,
    warnings: [],
    previewUrls: ['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='],
    engineName: 'Tesseract.js WASM LSTM',
    ...overrides
  };
}

describe('TrustX AI — OCR, Text Extraction & AI Document Understanding Suite', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    vi.restoreAllMocks();
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('Scenario 1 & 2: Validates magic bytes for JPG, PNG, WEBP, and PDF while rejecting spoofed/empty files', async () => {
    const jpgFile = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])], 'printed.jpg', { type: 'image/jpeg' });
    const pngFile = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], 'printed.png', { type: 'image/png' });
    const webpFile = new File(
      [new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50])],
      'scan.webp',
      { type: 'image/webp' }
    );
    const pdfFile = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34])], 'doc.pdf', {
      type: 'application/pdf'
    });
    const emptyFile = new File([], 'empty.jpg', { type: 'image/jpeg' });
    const spoofedFile = new File(['not-really-a-jpg'], 'fake.jpg', { type: 'image/jpeg' });

    expect((await validateDocumentFile(jpgFile)).valid).toBe(true);
    expect((await validateDocumentFile(pngFile)).valid).toBe(true);
    expect((await validateDocumentFile(webpFile)).valid).toBe(true);
    expect((await validateDocumentFile(pdfFile)).valid).toBe(true);
    expect((await validateDocumentFile(emptyFile)).valid).toBe(false);
    expect((await validateDocumentFile(spoofedFile)).valid).toBe(false);
  });

  it('Scenario 3: Extracts Identity Document fields, masks sensitive IDs, computes reliable age, and separates visual understanding', async () => {
    const text = [
      'NATIONAL IDENTITY CARD',
      'Full Name: Elena Vance',
      'Date of Birth: 14/08/1994',
      'Gender: Female',
      'Address: 221B Baker Street, London',
      'PAN: ABCDE1234F',
      'Issue Date: 01/03/2018',
      'Expiry Date: 01/03/2028'
    ].join('\n');

    const ocr = makeOcrResult({ fullText: text, mimeType: 'image/jpeg' });
    const imgFile = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], 'identity_card.jpg', { type: 'image/jpeg' });
    const visual = await analyzeImageVisualContent(imgFile, ocr);
    const understanding = buildDocumentUnderstanding(ocr, visual);

    expect(understanding.documentType).toBe('Identity Document');
    const byKey = Object.fromEntries(understanding.extractedFields.map((f) => [f.key, f.value]));
    expect(byKey.full_name).toBe('Elena Vance');
    expect(byKey.date_of_birth).toBe('14/08/1994');
    expect(byKey.age).toMatch(/^\d+\s+years$/);
    expect(byKey.gender).toBe('Female');
    expect(byKey.document_number).toBe('ABCDE****F');
    expect(visual.visualType).toBe('Identity card');
    expect(understanding.authenticityNote.toLowerCase()).toContain('does not prove');
    expect(calculateReliableAge('2099-01-01')).toBeNull();
  });

  it('Scenario 4, 5 & 6: Handles Digital PDF, Scanned PDF, and Multi-Page PDF with explicit page failure tracking', () => {
    const multiPageOcr = makeOcrResult({
      fileKind: 'pdf',
      mimeType: 'application/pdf',
      fullText:
        '--- Page 1 ---\nTAX INVOICE\nInvoice No: INV-9081\nSeller: Apex Corp\nCustomer: Nova AI\nInvoice Date: 12/10/2026\n\n--- Page 2 ---\nTax Amount: $180.00\nTotal Amount: $1,180.00',
      totalPages: 3,
      confidence: 88.5,
      pages: [
        {
          pageNumber: 1,
          method: 'native_pdf_text',
          status: 'completed',
          text: 'TAX INVOICE\nInvoice No: INV-9081\nSeller: Apex Corp\nCustomer: Nova AI\nInvoice Date: 12/10/2026',
          characterCount: 95,
          confidence: 98.0
        },
        {
          pageNumber: 2,
          method: 'ocr',
          status: 'completed',
          text: 'Tax Amount: $180.00\nTotal Amount: $1,180.00',
          characterCount: 41,
          confidence: 79.0
        },
        {
          pageNumber: 3,
          method: 'failed',
          status: 'failed',
          text: '',
          characterCount: 0,
          confidence: null,
          error: 'Corrupted scan stream on page 3'
        }
      ],
      warnings: ['Page 3 failed processing: Corrupted scan stream on page 3']
    });

    const understanding = buildDocumentUnderstanding(multiPageOcr, null);
    expect(understanding.documentType).toBe('Invoice / Receipt');
    const byKey = Object.fromEntries(understanding.extractedFields.map((f) => [f.key, f.value]));
    expect(byKey.invoice_number).toBe('INV-9081');
    expect(byKey.total_amount).toBe('$1,180.00');
    expect(understanding.summary.isUncertain).toBe(true);
    expect(understanding.summary.uncertaintyNotes[0]).toContain('Page 3');
  });

  it('Scenario 7: Flags low-quality photographs and uncertain handwriting without inventing data', () => {
    const blurryOcr = makeOcrResult({
      fullText: 'Handwritten note maybe name ...',
      confidence: 42.3,
      isHandwritingSuspected: true,
      hasLowConfidenceWarning: true,
      lowConfidenceTokens: [
        { text: 'maybe', confidence: 31.2, pageNumber: 1 },
        { text: 'note', confidence: 48.0, pageNumber: 1 }
      ],
      warnings: ['Low recognition confidence (42.3%). Blurred text, glare, or handwriting may reduce accuracy.']
    });

    const understanding = buildDocumentUnderstanding(blurryOcr, null);
    expect(understanding.summary.isUncertain).toBe(true);
    expect(understanding.summary.uncertaintyNotes.some((n) => n.toLowerCase().includes('handwritten'))).toBe(true);
  });

  it('Scenario 8 & 9: Supports Marathi and Hindi Devanagari field extraction', () => {
    const marathiText = [
      'महाराष्ट्र शासन',
      'ओळखपत्र',
      'नाव: स्वरा अमित कुलकर्णी',
      'जन्म तारीख: २०/०४/१९९८',
      'लिंग: महिला',
      'पत्ता: शिवाजीनगर, पुणे'
    ].join('\n');

    expect(detectDocumentDomain(marathiText)).toBe('Identity Document');
    const marathiFields = extractDynamicFields(marathiText, 'Identity Document');
    const marMap = Object.fromEntries(marathiFields.map((f) => [f.key, f.value]));
    expect(marMap.full_name).toBe('स्वरा अमित कुलकर्णी');
    expect(marMap.date_of_birth).toBe('20/04/1998');
    expect(marMap.age).toMatch(/^\d+\s+years$/);
    expect(marMap.gender).toBe('महिला');

    const hindiText = [
      'भारत सरकार',
      'आधार पहचान पत्र',
      'नाम: राहुल कुमार वर्मा',
      'जन्म तिथि: १०/११/१९९०',
      'लिंग: पुरुष',
      'पता: सेक्टर 15, नोएडा'
    ].join('\n');

    expect(detectDocumentDomain(hindiText)).toBe('Identity Document');
    const hindiFields = extractDynamicFields(hindiText, 'Identity Document');
    const hinMap = Object.fromEntries(hindiFields.map((f) => [f.key, f.value]));
    expect(hinMap.full_name).toBe('राहुल कुमार वर्मा');
    expect(hinMap.date_of_birth).toBe('10/11/1990');
    expect(hinMap.gender).toBe('पुरुष');
  });

  it('Scenario 10: Handles images with no readable text cleanly without hallucinating fields', async () => {
    const emptyOcr = makeOcrResult({
      fullText: '',
      characterCount: 0,
      wordCount: 0,
      confidence: 0,
      warnings: ['No readable text detected in this image.']
    });
    const photoFile = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], 'landscape.jpg', { type: 'image/jpeg' });
    const visual = await analyzeImageVisualContent(photoFile, emptyOcr);
    const understanding = buildDocumentUnderstanding(emptyOcr, visual);

    expect(understanding.extractedFields).toEqual([]);
    expect(understanding.summary.contentOverview).toContain('No readable text');
    expect(visual.visualType).toBe('General photograph');
    expect(visual.textPresent).toBe(false);
  });

  it('DocumentAnalysisView automatically runs OCR, understanding, and separate authenticity UI on upload with zoom, page nav, copy, and retry', async () => {
    vi.spyOn(api, 'fetchDocuments').mockResolvedValueOnce([]);

    const samplePdfOcr = makeOcrResult({
      fileKind: 'pdf',
      mimeType: 'application/pdf',
      fullText: '--- Page 1 ---\nUNIVERSITY DEGREE\nStudent Name: Vikram Malhotra\nUniversity: Mumbai University\nCourse: M.Sc. AI\nPassing Year: 2025\n\n--- Page 2 ---\nPercentage: 89.5%',
      totalPages: 2,
      confidence: 95.0,
      pages: [
        {
          pageNumber: 1,
          method: 'native_pdf_text',
          status: 'completed',
          text: 'UNIVERSITY DEGREE\nStudent Name: Vikram Malhotra\nUniversity: Mumbai University\nCourse: M.Sc. AI\nPassing Year: 2025',
          characterCount: 112,
          confidence: 98.0,
          previewUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
        },
        {
          pageNumber: 2,
          method: 'ocr',
          status: 'completed',
          text: 'Percentage: 89.5%',
          characterCount: 17,
          confidence: 92.0,
          previewUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
        }
      ]
    });
    const sampleUnderstanding = buildDocumentUnderstanding(samplePdfOcr, null);

    const pipelineSpy = vi.spyOn(ocrEngine, 'runDocumentOcrPipeline').mockResolvedValue({
      ocrResult: samplePdfOcr,
      understanding: sampleUnderstanding
    });

    vi.spyOn(api, 'analyzeDocumentFile').mockResolvedValue({
      document_id: 'DOC-TEST-99',
      dt_id: 'DT-TEST-9900',
      case_id: 'CASE-TEST-99',
      filename: 'degree_transcript.pdf',
      file_type: 'application/pdf',
      file_size_bytes: 2048,
      category: 'Needs Human Review',
      authenticity_score: 88.0,
      tamper_risk_score: 12.0,
      ai_generation_probability: 4.0,
      is_ai_generated_suspect: false,
      is_tampered_suspect: false,
      structure_findings: { is_pdf: true, page_count: 2 },
      image_forensics: { ela_max_divergence: 4.5, noise_inconsistency_ratio: 1.1 },
      ocr_findings: { text: samplePdfOcr.fullText, character_count: samplePdfOcr.characterCount },
      document_understanding: null,
      source_verification: { digital_signature_present: false },
      findings: [
        {
          title: 'PDF Text & Page Extraction Completed',
          severity: 'info',
          description: 'Processed 2 pages.',
          evidence: 'SHA-256'
        }
      ],
      recommended_action: 'Independent Officer Review Recommended',
      limitations_disclaimer: 'OCR does not certify authenticity.',
      model_version: 'trustx-ocr-client-v3.0',
      analyzed_at: new Date().toISOString()
    });

    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true
    });

    await act(async () => {
      root.render(<DocumentAnalysisView onNotify={vi.fn()} />);
    });

    const input = container.querySelector('[data-testid="document-file-input"]') as HTMLInputElement;
    const validPdfFile = new File(
      [new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34])],
      'degree_transcript.pdf',
      { type: 'application/pdf' }
    );

    await act(async () => {
      Object.defineProperty(input, 'files', { value: [validPdfFile], configurable: true });
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 40));
    });

    expect(pipelineSpy).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-testid="ocr-results-workspace"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="extracted-fields-panel"]')?.textContent).toContain('Vikram Malhotra');
    expect(container.querySelector('[data-testid="extracted-fields-panel"]')?.textContent).toContain('Mumbai University');
    expect(container.querySelector('[data-testid="document-summary-panel"]')?.textContent).toContain('educational document');
    expect(container.querySelector('[data-testid="authenticity-analysis-panel"]')?.textContent).toContain(
      'OCR only reads text and does not verify authenticity'
    );
    expect(container.querySelector('[data-testid="full-ocr-text-content"]')?.textContent).toContain('Percentage: 89.5%');

    // Test multi-page PDF navigation
    const pageNav = container.querySelector('[data-testid="pdf-page-navigation"]');
    expect(pageNav?.textContent).toContain('Page 1 of 2');
    const nextBtn = Array.from(pageNav!.querySelectorAll('button')).find((b) => b.textContent?.includes('Next'));
    await act(async () => {
      nextBtn!.click();
    });
    expect(pageNav?.textContent).toContain('Page 2 of 2');

    // Test Copy Text & Copy Summary
    await act(async () => {
      (container.querySelector('[data-testid="btn-copy-ocr-text"]') as HTMLButtonElement).click();
      (container.querySelector('[data-testid="btn-copy-summary"]') as HTMLButtonElement).click();
    });
    expect(writeTextMock).toHaveBeenCalledTimes(2);

    // Test Retry OCR
    await act(async () => {
      (container.querySelector('[data-testid="btn-retry-ocr"]') as HTMLButtonElement).click();
      await new Promise((r) => setTimeout(r, 40));
    });
    expect(pipelineSpy).toHaveBeenCalledTimes(2);
  });
});
