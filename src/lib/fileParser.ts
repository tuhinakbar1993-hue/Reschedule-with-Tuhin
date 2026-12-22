import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import { DocumentCategory, UploadedDocument } from '../types/memo';

export const SUPPORTED_EXTENSIONS = ['pdf', 'docx', 'doc', 'xlsx', 'xls', 'jpg', 'jpeg', 'png'];

export function getExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function computeFileHash(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const hashBuf = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunk = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function isSupportedFile(file: File): boolean {
  const ext = getExtension(file.name);
  return SUPPORTED_EXTENSIONS.includes(ext);
}

export async function parseUploadedFile(
  file: File,
  existingDocs: UploadedDocument[],
  userCategory?: DocumentCategory
): Promise<UploadedDocument> {
  const ext = getExtension(file.name);
  const hash = await computeFileHash(file);
  const dup = existingDocs.find((d) => d.hash === hash);
  const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  let mimeType = file.type;
  if (!mimeType) {
    if (ext === 'pdf') mimeType = 'application/pdf';
    else if (ext === 'jpg' || ext === 'jpeg') mimeType = 'image/jpeg';
    else if (ext === 'png') mimeType = 'image/png';
    else if (ext === 'xlsx') mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    else if (ext === 'xls') mimeType = 'application/vnd.ms-excel';
    else if (ext === 'docx') mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    else if (ext === 'doc') mimeType = 'application/msword';
    else mimeType = 'application/octet-stream';
  }

  const baseDoc: UploadedDocument = {
    id,
    name: file.name,
    size: file.size,
    mimeType,
    extension: ext,
    hash,
    userCategory,
    status: 'ready',
    progress: 100,
    isDuplicateOf: dup ? dup.name : undefined,
  };

  const buffer = await file.arrayBuffer();

  // Excel spreadsheets (.xlsx / .xls) -> extract structured sheet tables
  if (ext === 'xlsx' || ext === 'xls') {
    try {
      const wb = XLSX.read(buffer, { type: 'array' });
      const sheetTexts: string[] = [];
      for (const sheetName of wb.SheetNames) {
        const ws = wb.Sheets[sheetName];
        const csv = XLSX.utils.sheet_to_csv(ws, { blankrows: false });
        sheetTexts.push(`=== SHEET: ${sheetName} ===\n${csv}`);
      }
      baseDoc.sheetNames = wb.SheetNames;
      baseDoc.extractedText = sheetTexts.join('\n\n');
    } catch {
      baseDoc.extractedText = '';
      baseDoc.errorMessage = 'Could not read spreadsheet structure. Verify file is not password-protected.';
    }
    return baseDoc;
  }

  // Word documents (.docx) -> extract clean text preserving reading order
  if (ext === 'docx') {
    try {
      const result = await mammoth.extractRawText({ arrayBuffer: buffer });
      baseDoc.extractedText = result.value || '';
    } catch {
      baseDoc.extractedText = '';
      baseDoc.errorMessage = 'Could not parse DOCX file. Verify file is valid and unencrypted.';
    }
    return baseDoc;
  }

  // Legacy .doc -> best-effort printable ASCII/UTF-8 text extraction
  if (ext === 'doc') {
    try {
      const decoder = new TextDecoder('utf-8', { fatal: false });
      const raw = decoder.decode(buffer);
      const cleaned = raw.replace(/[^\x20-\x7E\r\n\t]/g, ' ').replace(/\s{3,}/g, ' ').trim();
      baseDoc.extractedText = cleaned.slice(0, 80000);
    } catch {
      baseDoc.extractedText = '';
    }
    return baseDoc;
  }

  // PDF & Images -> encode base64 for direct multimodal Gemini OCR + table reading
  if (ext === 'pdf' || ext === 'jpg' || ext === 'jpeg' || ext === 'png') {
    const b64 = arrayBufferToBase64(buffer);
    baseDoc.base64Data = b64;
    if (ext === 'jpg' || ext === 'jpeg' || ext === 'png') {
      baseDoc.previewDataUrl = `data:${mimeType};base64,${b64}`;
    }
    return baseDoc;
  }

  return baseDoc;
}
