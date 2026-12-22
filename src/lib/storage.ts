import { ReschedulingMemoData, UploadedDocument } from '../types/memo';

const MEMO_KEY = 'sib_rescheduling_memo_v1';
const DOCS_META_KEY = 'sib_rescheduling_docs_meta_v1';
const DEV_PHOTO_KEY = 'sib_developer_photo_v1';

export function saveMemoSession(memo: ReschedulingMemoData): void {
  try {
    localStorage.setItem(MEMO_KEY, JSON.stringify(memo));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadMemoSession(): ReschedulingMemoData | null {
  try {
    const raw = localStorage.getItem(MEMO_KEY);
    return raw ? (JSON.parse(raw) as ReschedulingMemoData) : null;
  } catch {
    return null;
  }
}

export function saveDocsMetaSession(docs: UploadedDocument[]): void {
  try {
    // Strip heavy base64 binaries so localStorage stays lightweight and reliable
    const light = docs.map(({ base64Data: _b, previewDataUrl: _p, ...rest }) => rest);
    localStorage.setItem(DOCS_META_KEY, JSON.stringify(light));
  } catch {
    // Ignore quota errors
  }
}

export function loadDocsMetaSession(): UploadedDocument[] {
  try {
    const raw = localStorage.getItem(DOCS_META_KEY);
    return raw ? (JSON.parse(raw) as UploadedDocument[]) : [];
  } catch {
    return [];
  }
}

export function saveDeveloperPhoto(dataUrl: string): void {
  try {
    localStorage.setItem(DEV_PHOTO_KEY, dataUrl);
  } catch {
    // Ignore quota errors
  }
}

export function loadDeveloperPhoto(): string | null {
  try {
    return localStorage.getItem(DEV_PHOTO_KEY);
  } catch {
    return null;
  }
}

export function clearDeveloperPhoto(): void {
  try {
    localStorage.removeItem(DEV_PHOTO_KEY);
  } catch {
    // Ignore
  }
}

export function clearAllSession(): void {
  try {
    localStorage.removeItem(MEMO_KEY);
    localStorage.removeItem(DOCS_META_KEY);
  } catch {
    // Ignore
  }
}
