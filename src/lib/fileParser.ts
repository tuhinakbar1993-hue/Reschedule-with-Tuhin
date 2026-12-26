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

  const compactText = (raw: string): string =>
    raw
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

  // Excel spreadsheets (.xlsx / .xls) -> extract structured sheet tables
  if (ext === 'xlsx' || ext === 'xls') {
    try {
      const wb = XLSX.read(buffer, { type: 'array' });
      const sheetTexts: string[] = [];
      for (const sheetName of wb.SheetNames) {
        const ws = wb.Sheets[sheetName];
        const csv = XLSX.utils.sheet_to_csv(ws, { blankrows: false });
        sheetTexts.push(`=== SHEET: ${sheetName} ===\n${compactText(csv)}`);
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
      baseDoc.extractedText = compactText(result.value || '');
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
    if (ext === 'jpg' || ext === 'jpeg' || ext === 'png') {
      const optimized = await optimizeImageForOcr(file, mimeType, buffer);
      baseDoc.base64Data = optimized.base64;
      baseDoc.mimeType = optimized.mimeType;
      baseDoc.previewDataUrl = `data:${optimized.mimeType};base64,${optimized.base64}`;
      return baseDoc;
    }
    const b64 = arrayBufferToBase64(buffer);
    baseDoc.base64Data = b64;
    return baseDoc;
  }

  return baseDoc;
}

async function optimizeImageForOcr(
  file: File,
  mimeType: string,
  originalBuffer: ArrayBuffer
): Promise<{ base64: string; mimeType: string }> {
  const MAX_RAW_BYTES = 800 * 1024;
  const MAX_DIMENSION = 1600;
  const originalBase64 = arrayBufferToBase64(originalBuffer);

  if (file.size <= MAX_RAW_BYTES || typeof document === 'undefined') {
    return { base64: originalBase64, mimeType };
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image decode failed'));
        el.src = objectUrl;
      });

      const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width || 1, img.height || 1));
      const targetW = Math.max(1, Math.round(img.width * scale));
      const targetH = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return { base64: originalBase64, mimeType };

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      const commaIdx = dataUrl.indexOf(',');
      const compressedBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
      if (compressedBase64 && compressedBase64.length < originalBase64.length) {
        return { base64: compressedBase64, mimeType: 'image/jpeg' };
      }
      return { base64: originalBase64, mimeType };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return { base64: originalBase64, mimeType };
  }
}
