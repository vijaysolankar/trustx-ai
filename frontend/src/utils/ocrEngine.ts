/**
 * TrustX AI - Real Browser OCR & Multi-Page PDF Processing Engine
 * Combines:
 * - Magic-byte file validation (JPG, JPEG, PNG, WEBP, PDF)
 * - PDF.js (pdfjs-dist) native PDF text extraction + per-page canvas rendering
 * - Tesseract.js (WASM LSTM) OCR for images and scanned PDF pages
 * - Multi-language support: English (eng), Hindi (hin), Marathi (mar)
 * - Word-level confidence scoring, low-confidence token flagging, & retry support
 */

import type { Worker } from 'tesseract.js';
import type * as PdfjsModule from 'pdfjs-dist';
import {
  DocumentUnderstandingResult,
  OcrExtractionResult,
  OcrLowConfidenceToken,
  OcrPageResult
} from '../types';
import {
  analyzeImageVisualContent,
  buildDocumentUnderstanding
} from './documentUnderstanding';

export type SupportedOcrLanguage = 'eng' | 'hin' | 'mar' | 'eng+hin' | 'eng+mar' | 'eng+hin+mar';

export interface OcrProgressUpdate {
  stage: 'validating' | 'loading_pdf' | 'extracting_text' | 'ocr_processing' | 'understanding' | 'completed';
  percent: number;
  message: string;
  currentPage?: number;
  totalPages?: number;
}

export interface ValidatedFileInfo {
  valid: boolean;
  kind: 'image' | 'pdf' | 'unknown';
  mimeType: string;
  error?: string;
}

const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024;
const MAX_PDF_PAGES = 50;

let pdfWorkerConfigured = false;
async function loadPdfjs(): Promise<typeof PdfjsModule> {
  const pdfjsLib = await import('pdfjs-dist');
  if (!pdfWorkerConfigured) {
    try {
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url
      ).toString();
      pdfWorkerConfigured = true;
    } catch {
      // Fallback for test environments without import.meta.url asset resolution
    }
  }
  return pdfjsLib;
}

/**
 * Inspects file magic bytes and declared extension for JPG, JPEG, PNG, WEBP, and PDF.
 */
export async function validateDocumentFile(file: File): Promise<ValidatedFileInfo> {
  if (!file || file.size === 0) {
    return {
      valid: false,
      kind: 'unknown',
      mimeType: 'application/octet-stream',
      error: 'Uploaded file is empty (0 bytes).'
    };
  }

  if (file.size > MAX_DOCUMENT_BYTES) {
    return {
      valid: false,
      kind: 'unknown',
      mimeType: file.type || 'application/octet-stream',
      error: 'File exceeds the 25MB security upload limit.'
    };
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const headerBuf = await file.slice(0, 16).arrayBuffer();
  const bytes = new Uint8Array(headerBuf);

  // %PDF
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return { valid: true, kind: 'pdf', mimeType: 'application/pdf' };
  }

  // JPEG FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { valid: true, kind: 'image', mimeType: 'image/jpeg' };
  }

  // PNG 89 50 4E 47 0D 0A 1A 0A
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { valid: true, kind: 'image', mimeType: 'image/png' };
  }

  // WEBP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { valid: true, kind: 'image', mimeType: 'image/webp' };
  }

  if (['pdf', 'jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
    return {
      valid: false,
      kind: 'unknown',
      mimeType: file.type || 'application/octet-stream',
      error: `File header signature does not match declared '.${ext}' format.`
    };
  }

  return {
    valid: false,
    kind: 'unknown',
    mimeType: file.type || 'application/octet-stream',
    error: `Unsupported file type '.${ext}'. Supported formats: JPG, JPEG, PNG, WEBP, PDF.`
  };
}

/**
 * Enhances contrast and resolution on a temporary canvas for cleaner Tesseract OCR
 * on photographs and low-quality scans without mutating the original preview.
 */
async function preprocessImageForOcr(source: File | HTMLCanvasElement): Promise<HTMLCanvasElement | File> {
  if (typeof document === 'undefined') return source;

  if (source instanceof HTMLCanvasElement) {
    return source;
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      const url = URL.createObjectURL(source);
      const timer = setTimeout(() => {
        URL.revokeObjectURL(url);
        reject(new Error('Image decode timed out'));
      }, 1500);
      el.onload = () => {
        clearTimeout(timer);
        URL.revokeObjectURL(url);
        resolve(el);
      };
      el.onerror = (err) => {
        clearTimeout(timer);
        URL.revokeObjectURL(url);
        reject(err);
      };
      el.src = url;
    });

    const naturalW = img.naturalWidth || 800;
    const naturalH = img.naturalHeight || 600;
    let targetW = naturalW;
    let targetH = naturalH;

    // Upscale smaller photos for higher glyph fidelity; cap huge camera images at 2200px
    const maxDim = Math.max(naturalW, naturalH);
    if (maxDim < 1000) {
      const scale = Math.min(2.2, 1200 / Math.max(maxDim, 1));
      targetW = Math.round(naturalW * scale);
      targetH = Math.round(naturalH * scale);
    } else if (maxDim > 2200) {
      const scale = 2200 / maxDim;
      targetW = Math.round(naturalW * scale);
      targetH = Math.round(naturalH * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, targetW);
    canvas.height = Math.max(1, targetH);
    const ctx = canvas.getContext('2d');
    if (!ctx) return source;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.filter = 'grayscale(100%) contrast(135%) brightness(104%)';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    ctx.filter = 'none';
    return canvas;
  } catch {
    return source;
  }
}

function extractWordsFromPage(
  data: any,
  pageNumber?: number
): { lowConfidenceTokens: OcrLowConfidenceToken[]; totalWords: number } {
  const lowConfidenceTokens: OcrLowConfidenceToken[] = [];
  let totalWords = 0;

  if (Array.isArray(data?.blocks)) {
    for (const block of data.blocks) {
      for (const para of block.paragraphs || []) {
        for (const line of para.lines || []) {
          for (const word of line.words || []) {
            const txt = (word.text || '').trim();
            if (!txt) continue;
            totalWords++;
            const conf = typeof word.confidence === 'number' ? word.confidence : 100;
            if (conf < 65 && lowConfidenceTokens.length < 40) {
              lowConfidenceTokens.push({
                text: txt,
                confidence: Number(conf.toFixed(1)),
                pageNumber
              });
            }
          }
        }
      }
    }
  }
  return { lowConfidenceTokens, totalWords };
}

async function createTesseractWorkerWithFallback(
  language: SupportedOcrLanguage,
  onProgress?: (pct: number, statusText: string) => void
): Promise<{ worker: Worker; activeLanguage: string; warning?: string }> {
  const { createWorker, OEM } = await import('tesseract.js');
  const logger = (m: { status: string; progress: number }) => {
    if (onProgress && typeof m.progress === 'number') {
      onProgress(Math.round(m.progress * 100), m.status || 'Recognizing text');
    }
  };

  try {
    const worker = await createWorker(language, OEM.LSTM_ONLY, { logger });
    return { worker, activeLanguage: language };
  } catch (err: any) {
    if (language !== 'eng') {
      const fallbackWorker = await createWorker('eng', OEM.LSTM_ONLY, { logger });
      return {
        worker: fallbackWorker,
        activeLanguage: 'eng',
        warning: `Language pack '${language}' could not be loaded (${err?.message || 'network unavailable'}); fell back to English ('eng').`
      };
    }
    throw err;
  }
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file preview.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Runs complete real OCR (or native PDF text + scanned-page OCR) and AI Document Understanding
 * on an uploaded File. Automatically emits granular progress updates.
 */
export async function runDocumentOcrPipeline(
  file: File,
  options?: {
    language?: SupportedOcrLanguage;
    onProgress?: (update: OcrProgressUpdate) => void;
  }
): Promise<{
  ocrResult: OcrExtractionResult;
  understanding: DocumentUnderstandingResult;
}> {
  const requestedLang: SupportedOcrLanguage = options?.language || 'eng';
  const emit = (update: OcrProgressUpdate) => {
    if (options?.onProgress) options.onProgress(update);
  };

  emit({ stage: 'validating', percent: 5, message: 'Detecting and validating file signature...' });
  const validation = await validateDocumentFile(file);
  if (!validation.valid || validation.kind === 'unknown') {
    throw new Error(validation.error || 'Invalid or unsupported document file.');
  }

  const warnings: string[] = [];

  if (validation.kind === 'image') {
    emit({ stage: 'ocr_processing', percent: 15, message: `Initializing OCR engine (${requestedLang})...` });
    const previewUrl = await fileToDataUrl(file).catch(() => '');
    const preprocessed = await preprocessImageForOcr(file);

    const { worker, activeLanguage, warning } = await createTesseractWorkerWithFallback(
      requestedLang,
      (pct, statusText) => {
        emit({
          stage: 'ocr_processing',
          percent: Math.min(84, 20 + Math.round(pct * 0.62)),
          message: `OCR (${requestedLang}): ${statusText} (${pct}%)`
        });
      }
    );
    if (warning) warnings.push(warning);

    let fullText = '';
    let confidence: number | null = null;
    let lowTokens: OcrLowConfidenceToken[] = [];

    try {
      const result = await worker.recognize(preprocessed, {}, { text: true, blocks: true });
      fullText = (result.data?.text || '').trim();
      confidence = typeof result.data?.confidence === 'number' ? Number(result.data.confidence.toFixed(1)) : null;
      const wordStats = extractWordsFromPage(result.data, 1);
      lowTokens = wordStats.lowConfidenceTokens;
    } finally {
      await worker.terminate().catch(() => {});
    }

    const words = fullText ? fullText.split(/\s+/).filter(Boolean) : [];
    const lowRatio = words.length > 0 ? lowTokens.length / words.length : 0;
    const hasLowConfidenceWarning = (confidence !== null && confidence < 65 && fullText.length > 0) || lowRatio > 0.35;
    const isHandwritingSuspected =
      fullText.length > 0 && ((confidence !== null && confidence < 58) || lowRatio > 0.45);

    if (fullText.length === 0) {
      warnings.push('No readable text detected in this image.');
    } else if (hasLowConfidenceWarning) {
      warnings.push(
        `Low recognition confidence (${confidence ?? 'N/A'}%). Blurred text, glare, or handwriting may reduce accuracy.`
      );
    }

    const pageResult: OcrPageResult = {
      pageNumber: 1,
      method: 'ocr',
      status: fullText.length > 0 ? 'completed' : 'empty',
      text: fullText,
      characterCount: fullText.length,
      confidence,
      previewUrl: previewUrl || null,
      lowConfidenceTokens: lowTokens
    };

    const ocrResult: OcrExtractionResult = {
      fileKind: 'image',
      mimeType: validation.mimeType,
      language: activeLanguage,
      fullText,
      characterCount: fullText.length,
      wordCount: words.length,
      confidence,
      totalPages: 1,
      pages: [pageResult],
      lowConfidenceTokens: lowTokens,
      isHandwritingSuspected,
      hasLowConfidenceWarning,
      warnings,
      previewUrls: previewUrl ? [previewUrl] : [],
      engineName: 'Tesseract.js WASM LSTM'
    };

    emit({ stage: 'understanding', percent: 90, message: 'Analyzing document structure and generating summary...' });
    const visualUnderstanding = await analyzeImageVisualContent(file, ocrResult);
    const understanding = buildDocumentUnderstanding(ocrResult, visualUnderstanding);

    emit({ stage: 'completed', percent: 100, message: 'OCR and document understanding complete.' });
    return { ocrResult, understanding };
  }

  // ==================== PDF PROCESSING (DIGITAL + SCANNED MULTI-PAGE) ====================
  const pdfjsLib = await loadPdfjs();
  emit({ stage: 'loading_pdf', percent: 12, message: 'Loading PDF structure with PDF.js...' });

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdfDoc = await loadingTask.promise;
  const totalPages = Math.min(pdfDoc.numPages, MAX_PDF_PAGES);

  if (pdfDoc.numPages > MAX_PDF_PAGES) {
    warnings.push(`PDF has ${pdfDoc.numPages} pages; processed the first ${MAX_PDF_PAGES} pages.`);
  }

  const pages: OcrPageResult[] = [];
  const previewUrls: string[] = [];
  const allLowTokens: OcrLowConfidenceToken[] = [];
  let ocrWorker: Worker | null = null;
  let activeLanguage: string = requestedLang;
  let usedOcrOnAnyPage = false;

  try {
    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      const basePct = 15 + Math.round(((pageNum - 1) / Math.max(1, totalPages)) * 70);
      emit({
        stage: 'extracting_text',
        percent: basePct,
        currentPage: pageNum,
        totalPages,
        message: `Processing PDF page ${pageNum} of ${totalPages}...`
      });

      try {
        const page = await pdfDoc.getPage(pageNum);
        const textContent = await page.getTextContent();
        const nativeText = (textContent.items || [])
          .map((item: any) => (typeof item?.str === 'string' ? item.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();

        // Render page to canvas for interactive preview (and scanned OCR if needed)
        let pagePreviewUrl: string | null = null;
        let renderedCanvas: HTMLCanvasElement | null = null;
        if (typeof document !== 'undefined') {
          const viewport = page.getViewport({ scale: 1.8 });
          renderedCanvas = document.createElement('canvas');
          renderedCanvas.width = Math.max(1, Math.floor(viewport.width));
          renderedCanvas.height = Math.max(1, Math.floor(viewport.height));
          const ctx = renderedCanvas.getContext('2d');
          if (ctx) {
            await page.render({ canvasContext: ctx, viewport, canvas: renderedCanvas }).promise;
            pagePreviewUrl = renderedCanvas.toDataURL('image/png');
            previewUrls.push(pagePreviewUrl);
          }
        }

        if (nativeText.length >= 18) {
          pages.push({
            pageNumber: pageNum,
            method: 'native_pdf_text',
            status: 'completed',
            text: nativeText,
            characterCount: nativeText.length,
            confidence: 98.0,
            previewUrl: pagePreviewUrl,
            lowConfidenceTokens: []
          });
        } else if (renderedCanvas) {
          // Scanned PDF page -> run Tesseract.js OCR on rendered page canvas
          usedOcrOnAnyPage = true;
          if (!ocrWorker) {
            emit({
              stage: 'ocr_processing',
              percent: basePct + 2,
              currentPage: pageNum,
              totalPages,
              message: `Initializing OCR for scanned PDF page ${pageNum}...`
            });
            const created = await createTesseractWorkerWithFallback(requestedLang);
            ocrWorker = created.worker;
            activeLanguage = created.activeLanguage;
            if (created.warning) warnings.push(created.warning);
          }

          emit({
            stage: 'ocr_processing',
            percent: basePct + 5,
            currentPage: pageNum,
            totalPages,
            message: `Running OCR on scanned PDF page ${pageNum} of ${totalPages}...`
          });

          const rec = await ocrWorker.recognize(renderedCanvas, {}, { text: true, blocks: true });
          const ocrText = (rec.data?.text || '').trim();
          const pageConf =
            typeof rec.data?.confidence === 'number' ? Number(rec.data.confidence.toFixed(1)) : null;
          const { lowConfidenceTokens } = extractWordsFromPage(rec.data, pageNum);
          allLowTokens.push(...lowConfidenceTokens.slice(0, Math.max(0, 40 - allLowTokens.length)));

          pages.push({
            pageNumber: pageNum,
            method: 'ocr',
            status: ocrText.length > 0 ? 'completed' : 'empty',
            text: ocrText || nativeText,
            characterCount: (ocrText || nativeText).length,
            confidence: pageConf,
            previewUrl: pagePreviewUrl,
            lowConfidenceTokens
          });
        } else {
          pages.push({
            pageNumber: pageNum,
            method: 'native_pdf_text',
            status: nativeText.length > 0 ? 'completed' : 'empty',
            text: nativeText,
            characterCount: nativeText.length,
            confidence: nativeText.length > 0 ? 95.0 : null,
            previewUrl: pagePreviewUrl,
            lowConfidenceTokens: []
          });
        }
      } catch (pageErr: any) {
        const msg = pageErr?.message || 'Unexpected PDF page rendering/OCR error.';
        warnings.push(`Page ${pageNum} failed processing: ${msg}`);
        pages.push({
          pageNumber: pageNum,
          method: 'failed',
          status: 'failed',
          text: '',
          characterCount: 0,
          confidence: null,
          previewUrl: null,
          error: msg
        });
      }
    }
  } finally {
    if (ocrWorker) {
      await ocrWorker.terminate().catch(() => {});
    }
  }

  const combinedText = pages
    .filter((p) => p.text.trim().length > 0)
    .map((p) => (totalPages > 1 ? `--- Page ${p.pageNumber} ---\n${p.text}` : p.text))
    .join('\n\n')
    .trim();

  const confValues = pages.map((p) => p.confidence).filter((c): c is number => typeof c === 'number');
  const avgConfidence =
    confValues.length > 0
      ? Number((confValues.reduce((a, b) => a + b, 0) / confValues.length).toFixed(1))
      : null;

  const words = combinedText ? combinedText.split(/\s+/).filter(Boolean) : [];
  const hasLowConfidenceWarning = avgConfidence !== null && avgConfidence < 65 && combinedText.length > 0;
  const isHandwritingSuspected = usedOcrOnAnyPage && avgConfidence !== null && avgConfidence < 58;

  if (combinedText.length === 0) {
    warnings.push('No readable text could be extracted across the PDF pages.');
  }

  const ocrResult: OcrExtractionResult = {
    fileKind: 'pdf',
    mimeType: 'application/pdf',
    language: activeLanguage,
    fullText: combinedText,
    characterCount: combinedText.length,
    wordCount: words.length,
    confidence: avgConfidence,
    totalPages,
    pages,
    lowConfidenceTokens: allLowTokens,
    isHandwritingSuspected,
    hasLowConfidenceWarning,
    warnings,
    previewUrls,
    engineName: usedOcrOnAnyPage ? 'PDF.js + Tesseract.js OCR' : 'PDF.js Native Text Layer'
  };

  emit({ stage: 'understanding', percent: 92, message: 'Summarizing multi-page PDF content...' });
  const understanding = buildDocumentUnderstanding(ocrResult, null);

  emit({ stage: 'completed', percent: 100, message: `Processed ${totalPages} PDF page(s) successfully.` });
  return { ocrResult, understanding };
}
