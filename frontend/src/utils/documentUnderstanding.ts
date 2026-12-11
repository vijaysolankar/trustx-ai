/**
 * TrustX AI - Intelligent Document Understanding & Dynamic Field Extraction
 * Analyzes real OCR / PDF extracted text across English, Hindi, and Marathi,
 * classifies document domain, extracts only reliably detected fields, calculates
 * age only from valid DOBs, generates grounded summaries, and provides separate
 * visual image understanding.
 */

import {
  DocumentUnderstandingResult,
  ExtractedFieldItem,
  ImageVisualUnderstanding,
  OcrExtractionResult
} from '../types';

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9'
};

export function normalizeDevanagariDigits(input: string): string {
  return (input || '').replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

/**
 * Calculates age in whole years ONLY when dobStr parses to a real, plausible calendar date
 * between 1900 and today. Never guesses or invents an age.
 */
export function calculateReliableAge(dobStr?: string | null): number | null {
  if (!dobStr || !dobStr.trim()) return null;
  const norm = normalizeDevanagariDigits(dobStr).trim();

  let year: number | null = null;
  let month: number | null = null;
  let day: number | null = null;

  // YYYY-MM-DD / YYYY/MM/DD
  const ymd = norm.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (ymd) {
    year = Number(ymd[1]);
    month = Number(ymd[2]);
    day = Number(ymd[3]);
  }

  // DD/MM/YYYY / DD-MM-YYYY
  if (year === null) {
    const dmy = norm.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
    if (dmy) {
      const p1 = Number(dmy[1]);
      const p2 = Number(dmy[2]);
      year = Number(dmy[3]);
      if (p2 > 12 && p1 <= 12) {
        month = p1;
        day = p2;
      } else {
        day = p1;
        month = p2;
      }
    }
  }

  // Named month e.g. "15 Aug 1994" or "August 15, 1994"
  if (year === null) {
    const parsedDate = new Date(norm);
    if (!Number.isNaN(parsedDate.getTime())) {
      year = parsedDate.getFullYear();
      month = parsedDate.getMonth() + 1;
      day = parsedDate.getDate();
    }
  }

  if (year === null || month === null || day === null) return null;
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) return null;

  const candidate = new Date(year, month - 1, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return null;
  }

  const now = new Date();
  if (candidate > now) return null;

  let age = now.getFullYear() - year;
  const mDiff = now.getMonth() + 1 - month;
  if (mDiff < 0 || (mDiff === 0 && now.getDate() < day)) {
    age--;
  }
  if (age < 0 || age > 125) return null;
  return age;
}

export function maskSensitiveId(type: 'aadhaar' | 'pan' | 'passport', raw: string): string {
  const clean = normalizeDevanagariDigits(raw).trim();
  if (type === 'aadhaar') {
    const digits = clean.replace(/\D/g, '');
    return digits.length >= 4 ? `XXXX-XXXX-${digits.slice(-4)}` : clean;
  }
  if (type === 'pan' && clean.length === 10) {
    return `${clean.slice(0, 5)}****${clean.slice(-1)}`;
  }
  if (type === 'passport' && clean.length >= 7) {
    return `${clean[0]}****${clean.slice(-3)}`;
  }
  return clean;
}

export function detectDocumentDomain(
  text: string
): DocumentUnderstandingResult['documentType'] {
  const lower = normalizeDevanagariDigits(text || '').toLowerCase();
  if (!lower.trim()) return 'General Document';

  const countHits = (keywords: string[]) => keywords.filter((kw) => lower.includes(kw)).length;

  const idHits = countHits([
    'aadhaar',
    'pan card',
    'permanent account number',
    'passport',
    'driving licence',
    'driver license',
    'national id',
    'identity card',
    'date of birth',
    'dob',
    'unique identification',
    'voter',
    'election commission',
    'जन्म तारीख',
    'जन्म तिथि',
    'जन्मदिनांक',
    'आधार',
    'ओळखपत्र',
    'पहचान पत्र'
  ]);

  const eduHits = countHits([
    'university',
    'college',
    'marksheet',
    'statement of marks',
    'grade card',
    'transcript',
    'seat no',
    'roll no',
    'passing year',
    'percentage',
    'cgpa',
    'sgpa',
    'bachelor',
    'master',
    'semester',
    'विद्यापीठ',
    'विश्वविद्यालय',
    'महाविद्यालय',
    'गुणपत्रक'
  ]);

  const invHits = countHits([
    'invoice',
    'tax invoice',
    'gstin',
    'bill to',
    'total amount',
    'subtotal',
    'tax amount',
    'cgst',
    'sgst',
    'igst',
    'vat',
    'receipt',
    'amount due',
    'seller',
    'बीजक',
    'पावती',
    'रसीद',
    'कुल राशि'
  ]);

  const certHits = countHits([
    'certificate',
    'this is to certify',
    'hereby certified',
    'awarded to',
    'issuing authority',
    'registration no',
    'certificate no',
    'valid until',
    'validity',
    'प्रमाणपत्र',
    'नोंदणी क्रमांक'
  ]);

  const candidates: Array<{ type: DocumentUnderstandingResult['documentType']; score: number }> = [
    { type: 'Identity Document', score: idHits },
    { type: 'Educational Document', score: eduHits },
    { type: 'Invoice / Receipt', score: invHits },
    { type: 'Certificate', score: certHits }
  ];

  candidates.sort((a, b) => b.score - a.score);
  const top = candidates[0];
  if (top.score >= 2) return top.type;
  if (top.score === 1 && (top.type === 'Identity Document' || top.type === 'Invoice / Receipt')) {
    return top.type;
  }
  return 'General Document';
}

function matchFirst(text: string, patterns: RegExp[]): string | null {
  for (const pat of patterns) {
    const m = text.match(pat);
    if (m && m[1]) {
      const cleaned = m[1].replace(/\s{2,}.*$/, '').trim();
      if (cleaned.length >= 1) return cleaned;
    }
  }
  return null;
}

export function extractDynamicFields(
  text: string,
  docType: DocumentUnderstandingResult['documentType']
): ExtractedFieldItem[] {
  if (!text || !text.trim()) return [];
  const norm = normalizeDevanagariDigits(text);
  const fields: ExtractedFieldItem[] = [];
  const seenKeys = new Set<string>();

  const addField = (key: string, label: string, value: string | null | undefined, category?: string) => {
    if (!value || !String(value).trim() || seenKeys.has(key)) return;
    seenKeys.add(key);
    fields.push({ key, label, value: String(value).trim(), category });
  };

  // Dates across document
  const allDates = Array.from(
    new Set(
      norm.match(/\b(?:\d{1,2}[\/\-\.]\d{1,2}[\/\-\.](?:19|20)\d{2}|(?:19|20)\d{2}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2})\b/g) || []
    )
  );

  if (docType === 'Identity Document') {
    const docSubtype = matchFirst(norm, [
      /\b(Aadhaar(?:\s+Card)?|PAN(?:\s+Card)?|Passport|Driving\s+Licen[cs]e|National\s+(?:ID|Identity|Residence)\s+Card|Voter\s+ID)\b/i
    ]);
    addField('document_type', 'Document Type', docSubtype || 'Identity Credential', 'Identity');

    const fullName = matchFirst(text, [
      /(?:Full\s*Name|Holder\s*Name|Holder|Applicant\s*Name|Name|नाव|नाम)\s*[:\-]\s*([^\n\r]{2,65})/i
    ]);
    addField('full_name', 'Full Name', fullName, 'Identity');

    const dob = matchFirst(norm, [
      /(?:Date\s*of\s*Birth|D\.?O\.?B\.?|Birth\s*Date|जन्म\s*तारीख|जन्म\s*तिथि|जन्मदिनांक)\s*[:\-]?\s*(\d{1,4}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}|\d{1,2}\s+[A-Za-z]{3,9}\s+(?:19|20)\d{2})/i
    ]);
    if (dob) {
      addField('date_of_birth', 'Date of Birth', dob, 'Identity');
      const age = calculateReliableAge(dob);
      if (age !== null) {
        addField('age', 'Age', `${age} years`, 'Identity');
      }
    }

    const gender = matchFirst(text, [
      /(?:Gender|Sex|लिंग)\s*[:\-]?\s*(Male|Female|Other|Transgender|पुरुष|महिला|स्त्री)(?=\s|$|[,;])/i
    ]);
    addField('gender', 'Gender', gender, 'Identity');

    const address = matchFirst(text, [
      /(?:Address|Residence|पत्ता|पता)\s*[:\-]\s*([^\n\r]{6,140})/i
    ]);
    addField('address', 'Address', address, 'Identity');

    const aadhaar = norm.match(/\b(\d{4}[\s\-]\d{4}[\s\-]\d{4})\b/);
    const pan = norm.match(/\b([A-Z]{5}[0-9]{4}[A-Z])\b/);
    const passport = norm.match(/\b([A-Z][0-9]{7,8})\b/);
    const genericId = matchFirst(norm, [
      /(?:Document\s*(?:No\.?|Number|ID)|ID\s*(?:No\.?|Number)|Identifier|DL\s*No\.?)\s*[:\-]?\s*([A-Z0-9\-/]{5,24})/i
    ]);

    if (aadhaar) addField('document_number', 'Document Number (Aadhaar)', maskSensitiveId('aadhaar', aadhaar[1]), 'Identity');
    else if (pan) addField('document_number', 'Document Number (PAN)', maskSensitiveId('pan', pan[1]), 'Identity');
    else if (passport) addField('document_number', 'Document Number (Passport)', maskSensitiveId('passport', passport[1]), 'Identity');
    else if (genericId) addField('document_number', 'Document Number', genericId, 'Identity');

    const issueDate = matchFirst(norm, [
      /(?:Issue\s*Date|Date\s*of\s*Issue|Issued\s*On|जारी\s*दिनांक)\s*[:\-]?\s*(\d{1,4}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i
    ]);
    addField('issue_date', 'Issue Date', issueDate, 'Identity');

    const expiryDate = matchFirst(norm, [
      /(?:Expiry\s*Date|Date\s*of\s*Expiry|Valid\s*Until|Valid\s*Upto|वैधता)\s*[:\-]?\s*(\d{1,4}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i
    ]);
    addField('expiry_date', 'Expiry Date', expiryDate, 'Identity');
  } else if (docType === 'Educational Document') {
    addField(
      'student_name',
      'Student Name',
      matchFirst(text, [
        /(?:Student\s*Name|Candidate\s*Name|Name\s*of\s*(?:Student|Candidate)|Name|नाव|नाम)\s*[:\-]\s*([^\n\r]{2,65})/i
      ]),
      'Educational'
    );
    addField(
      'college_name',
      'College Name',
      matchFirst(text, [/(?:College|Institute|School|महाविद्यालय)\s*[:\-]\s*([^\n\r]{3,90})/i]),
      'Educational'
    );
    addField(
      'university',
      'University',
      matchFirst(text, [/(?:University|Board|विद्यापीठ|विश्वविद्यालय)\s*[:\-]\s*([^\n\r]{3,90})/i]),
      'Educational'
    );
    addField(
      'course',
      'Course',
      matchFirst(text, [/(?:Course|Degree|Program|Branch|Stream|पाठ्यक्रम)\s*[:\-]\s*([^\n\r]{2,70})/i]),
      'Educational'
    );
    addField(
      'seat_roll_number',
      'Seat / Roll Number',
      matchFirst(norm, [/(?:Seat\s*No\.?|Roll\s*No\.?|Roll\s*Number|PRN|Enrollment\s*No\.?)\s*[:\-]?\s*([A-Z0-9\-/]{3,24})/i]),
      'Educational'
    );
    addField(
      'marks',
      'Marks',
      matchFirst(norm, [/(?:Total\s*Marks|Marks\s*Obtained|Marks|CGPA|SGPA)\s*[:\-]?\s*([0-9\.\/]{1,15})/i]),
      'Educational'
    );
    addField(
      'percentage',
      'Percentage',
      matchFirst(norm, [/(?:Percentage|Percent|Aggregate)\s*[:\-]?\s*([0-9]{1,3}(?:\.[0-9]{1,2})?\s*%)/i]),
      'Educational'
    );
    addField(
      'passing_year',
      'Passing Year',
      matchFirst(norm, [/(?:Passing\s*Year|Year\s*of\s*Passing|Exam\s*Year)\s*[:\-]?\s*((?:19|20)\d{2})/i]),
      'Educational'
    );
  } else if (docType === 'Certificate') {
    addField(
      'person_name',
      "Person's Name",
      matchFirst(text, [
        /(?:Awarded\s*To|Issued\s*To|Presented\s*To|Certify\s*That|Name|नाव|नाम)\s*[:\-]?\s*([A-Za-z\u0900-\u097F\.\s]{3,60})/i
      ]),
      'Certificate'
    );
    addField(
      'certificate_type',
      'Certificate Type',
      matchFirst(text, [/(?:Certificate\s*Type|Title|Subject|प्रमाणपत्र)\s*[:\-]\s*([^\n\r]{3,70})/i]),
      'Certificate'
    );
    addField(
      'issuing_authority',
      'Issuing Authority',
      matchFirst(text, [
        /(?:Issuing\s*Authority|Issued\s*By|Authority|Government\s+of\s+[A-Za-z\s]+|Ministry\s+of\s+[A-Za-z\s]+|भारत\s+सरकार|महाराष्ट्र\s+शासन)\s*[:\-]?\s*([^\n\r]{3,80})/i
      ]),
      'Certificate'
    );
    addField(
      'registration_number',
      'Registration Number',
      matchFirst(norm, [/(?:Registration\s*No\.?|Reg\.?\s*No\.?|Certificate\s*No\.?|Serial\s*No\.?|नोंदणी\s*क्रमांक)\s*[:\-]?\s*([A-Z0-9\-/]{3,28})/i]),
      'Certificate'
    );
    addField(
      'issue_date',
      'Issue Date',
      matchFirst(norm, [/(?:Issue\s*Date|Date\s*of\s*Issue|Issued\s*On|Date)\s*[:\-]?\s*(\d{1,4}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i]),
      'Certificate'
    );
    addField(
      'validity',
      'Validity',
      matchFirst(norm, [/(?:Validity|Valid\s*Until|Valid\s*Upto|Expiry\s*Date)\s*[:\-]?\s*([^\n\r]{3,40})/i]),
      'Certificate'
    );
  } else if (docType === 'Invoice / Receipt') {
    addField(
      'invoice_number',
      'Invoice Number',
      matchFirst(norm, [/(?:Invoice\s*No\.?|Invoice\s*#|Bill\s*No\.?|Receipt\s*No\.?)\s*[:\-]?\s*([A-Z0-9\-/]{3,28})/i]),
      'Invoice'
    );
    addField(
      'customer_name',
      'Customer Name',
      matchFirst(text, [/(?:Customer\s*Name|Customer|Bill\s*To|Client|Buyer)\s*[:\-]\s*([^\n\r]{2,70})/i]),
      'Invoice'
    );
    addField(
      'seller_name',
      'Seller Name',
      matchFirst(text, [/(?:Seller\s*Name|Seller|Vendor|Merchant|From|Billed\s*By)\s*[:\-]\s*([^\n\r]{2,70})/i]),
      'Invoice'
    );
    addField(
      'invoice_date',
      'Invoice Date',
      matchFirst(norm, [/(?:Invoice\s*Date|Bill\s*Date|Date)\s*[:\-]?\s*(\d{1,4}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i]),
      'Invoice'
    );
    addField(
      'total_amount',
      'Total Amount',
      matchFirst(norm, [/(?:Grand\s*Total|Total\s*Amount|Total|Amount\s*Due|कुल\s*राशि)\s*[:\-]?\s*((?:INR|USD|EUR|Rs\.?|₹|\$|€)?\s*[0-9,]+(?:\.[0-9]{1,2})?)/i]),
      'Invoice'
    );
    addField(
      'tax_amount',
      'Tax Amount',
      matchFirst(norm, [/(?:Tax\s*Amount|Total\s*Tax|GST|CGST|SGST|VAT|Tax)\s*[:\-]?\s*((?:INR|USD|EUR|Rs\.?|₹|\$|€)?\s*[0-9,]+(?:\.[0-9]{1,2})?)/i]),
      'Invoice'
    );
  } else {
    // General Document: Title, Subject, Names, Dates, Numbers, Key Statements
    const nonEmptyLines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length >= 3);

    if (nonEmptyLines.length > 0) {
      addField('document_title', 'Document Title', nonEmptyLines[0].slice(0, 90), 'General');
    }
    const subject = matchFirst(text, [/(?:Subject|Re|Topic|विषय)\s*[:\-]\s*([^\n\r]{3,100})/i]);
    addField('main_subject', 'Main Subject', subject, 'General');

    const namedEntity = matchFirst(text, [
      /(?:Name|Author|Sender|Recipient|Attention|Attn|नाव|नाम)\s*[:\-]\s*([^\n\r]{2,65})/i
    ]);
    addField('important_names', 'Important Names', namedEntity, 'General');

    if (allDates.length > 0) {
      addField('dates', 'Dates', allDates.slice(0, 5).join(', '), 'General');
    }

    const refNums = Array.from(new Set(norm.match(/\b[A-Z]{2,5}[-/]\d{3,10}\b|\b\d{6,12}\b/g) || []));
    if (refNums.length > 0) {
      addField('numbers', 'Key Reference Numbers', refNums.slice(0, 4).join(', '), 'General');
    }

    if (nonEmptyLines.length > 1) {
      addField('key_statement', 'Important Statement', nonEmptyLines[1].slice(0, 140), 'General');
    }
  }

  return fields;
}

/**
 * Classifies an image file's visual nature independently of OCR completeness.
 */
export async function analyzeImageVisualContent(
  file: File,
  ocrResult: OcrExtractionResult
): Promise<ImageVisualUnderstanding> {
  const nameLower = file.name.toLowerCase();
  const textLower = (ocrResult.fullText || '').toLowerCase();
  const wordCount = ocrResult.wordCount;

  let width = 0;
  let height = 0;
  let aspectRatio = 1.0;

  if (typeof document !== 'undefined' && typeof Image !== 'undefined' && file.type.startsWith('image/')) {
    try {
      const dims = await new Promise<{ w: number; h: number }>((resolve) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        const timer = setTimeout(() => {
          URL.revokeObjectURL(url);
          resolve({ w: 0, h: 0 });
        }, 400);
        img.onload = () => {
          clearTimeout(timer);
          URL.revokeObjectURL(url);
          resolve({ w: img.naturalWidth || 0, h: img.naturalHeight || 0 });
        };
        img.onerror = () => {
          clearTimeout(timer);
          URL.revokeObjectURL(url);
          resolve({ w: 0, h: 0 });
        };
        img.src = url;
      });
      width = dims.w;
      height = dims.h;
      if (width > 0 && height > 0) {
        aspectRatio = Number((Math.max(width, height) / Math.min(width, height)).toFixed(2));
      }
    } catch {
      // Ignore dimension probe failure in non-browser runtimes
    }
  }

  const elements: string[] = [];
  if (width > 0 && height > 0) {
    elements.push(`Dimensions: ${width}×${height} px (${width >= height ? 'Landscape' : 'Portrait'})`);
  }
  elements.push(
    wordCount > 0 ? `Detected text layer (${wordCount} words)` : 'No machine-readable text detected'
  );
  if (ocrResult.isHandwritingSuspected) {
    elements.push('Irregular stroke/low-confidence regions (possible handwriting or camera blur)');
  }

  const isScreenRatio = [1.78, 2.17, 2.22, 1.6, 1.33].some((r) => Math.abs(aspectRatio - r) < 0.06);

  if (
    /aadhaar|pan|passport|license|licence|national id|date of birth|dob|जन्म|ओळखपत्र/.test(textLower) ||
    (aspectRatio >= 1.45 && aspectRatio <= 1.68 && wordCount >= 4)
  ) {
    return {
      visualType: 'Identity card',
      confidence: 0.91,
      description: 'Visual layout and credential keywords match an official identity card or government ID document.',
      visualElements: elements,
      textPresent: wordCount > 0
    };
  }

  if (/invoice|tax invoice|gstin|subtotal|total amount|बीजक/.test(textLower)) {
    return {
      visualType: 'Invoice',
      confidence: 0.9,
      description: 'Structured line-item billing layout consistent with an invoice or commercial tax bill.',
      visualElements: elements,
      textPresent: wordCount > 0
    };
  }

  if (/receipt|cashier|merchant|pos|पावती|रसीद/.test(textLower)) {
    return {
      visualType: 'Receipt',
      confidence: 0.89,
      description: 'Narrow transactional format and payment line items typical of a purchase receipt.',
      visualElements: elements,
      textPresent: wordCount > 0
    };
  }

  if (/certificate|university|degree|marksheet|प्रमाणपत्र|विद्यापीठ/.test(textLower)) {
    return {
      visualType: 'Photograph of a certificate',
      confidence: 0.9,
      description: 'Formal credential typography and institutional header consistent with a certificate or academic record.',
      visualElements: elements,
      textPresent: wordCount > 0
    };
  }

  if (
    nameLower.includes('screenshot') ||
    (isScreenRatio && /battery|wifi|5g|lte|settings|http|browser/.test(textLower))
  ) {
    return {
      visualType: 'Screenshot',
      confidence: 0.88,
      description: 'Screen-aspect digital UI viewport capture containing interface text.',
      visualElements: elements,
      textPresent: wordCount > 0
    };
  }

  if (/form|application|signature|checkbox|declaration/.test(textLower)) {
    return {
      visualType: 'Form',
      confidence: 0.85,
      description: 'Structured field labels and entry sections consistent with a printed or digital form.',
      visualElements: elements,
      textPresent: wordCount > 0
    };
  }

  if (wordCount >= 12) {
    return {
      visualType: 'Printed document',
      confidence: 0.86,
      description: 'Text-dense document image containing printed paragraphs or structured lines.',
      visualElements: elements,
      textPresent: true
    };
  }

  return {
    visualType: 'General photograph',
    confidence: wordCount === 0 ? 0.84 : 0.72,
    description:
      wordCount === 0
        ? 'Visual photograph or graphic image containing no readable printed text.'
        : 'Photographic scene containing sparse embedded text.',
    visualElements: elements,
    textPresent: wordCount > 0
  };
}

/**
 * Generates full AI Document Understanding & Grounded Content Summary
 * from actual OCR / PDF extraction output. Never fabricates missing fields.
 */
export function buildDocumentUnderstanding(
  ocrResult: OcrExtractionResult,
  imageUnderstanding: ImageVisualUnderstanding | null
): DocumentUnderstandingResult {
  const text = ocrResult.fullText || '';
  const docType = detectDocumentDomain(text);
  const extractedFields = extractDynamicFields(text, docType);

  const importantInformation: string[] = [];
  const norm = normalizeDevanagariDigits(text);
  const dates = Array.from(
    new Set(
      norm.match(/\b(?:\d{1,2}[\/\-\.]\d{1,2}[\/\-\.](?:19|20)\d{2}|(?:19|20)\d{2}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2})\b/g) || []
    )
  );
  if (dates.length > 0) {
    importantInformation.push(`Dates referenced: ${dates.slice(0, 5).join(', ')}`);
  }

  const nameField = extractedFields.find((f) =>
    ['full_name', 'student_name', 'person_name', 'customer_name', 'important_names'].includes(f.key)
  );
  if (nameField) {
    importantInformation.push(`${nameField.label}: ${nameField.value}`);
  }

  const idField = extractedFields.find((f) =>
    ['document_number', 'seat_roll_number', 'registration_number', 'invoice_number', 'numbers'].includes(f.key)
  );
  if (idField) {
    importantInformation.push(`${idField.label}: ${idField.value}`);
  }

  const meaningfulLines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 10 && !l.startsWith('--- Page'));
  if (meaningfulLines.length > 0) {
    importantInformation.push(`Key statement: "${meaningfulLines[0].slice(0, 140)}"`);
  }

  let contentOverview: string;
  if (ocrResult.characterCount === 0) {
    contentOverview =
      'No readable text could be extracted from this file. If this is a photograph without text, see the Image Understanding panel; if it is blurred or handwritten, try uploading a clearer image or switching OCR language.';
  } else {
    const pageClause =
      ocrResult.fileKind === 'pdf'
        ? ` across ${ocrResult.totalPages} PDF page${ocrResult.totalPages === 1 ? '' : 's'}`
        : '';
    const fieldClause =
      extractedFields.length > 0
        ? ` with ${extractedFields.length} extracted field${extractedFields.length === 1 ? '' : 's'}`
        : ' with unstructured text content';
    const confClause =
      ocrResult.confidence !== null
        ? ` Average OCR confidence: ${ocrResult.confidence.toFixed(1)}%.`
        : '';
    contentOverview = `This ${docType.toLowerCase()} contains ${ocrResult.wordCount} extracted words${pageClause}${fieldClause}.${confClause}`;
  }

  const uncertaintyNotes: string[] = [...ocrResult.warnings];
  if (ocrResult.isHandwritingSuspected) {
    uncertaintyNotes.push(
      'Low-confidence regions detected; handwritten or degraded text cannot be guaranteed accurate and should be manually verified.'
    );
  }

  return {
    documentType: docType,
    extractedFields,
    summary: {
      documentType: docType,
      detectedInformation: extractedFields,
      contentOverview,
      importantInformation,
      isUncertain: ocrResult.hasLowConfidenceWarning || ocrResult.isHandwritingSuspected || uncertaintyNotes.length > 0,
      uncertaintyNotes
    },
    imageUnderstanding,
    authenticityNote:
      'OCR only reads and extracts text. Successful text extraction does not prove that a document is authentic or unaltered.'
  };
}
