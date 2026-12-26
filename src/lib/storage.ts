import { ReschedulingMemoData, UploadedDocument } from '../types/memo';
import { SampleDocxProfile } from './sampleTemplate';

const MEMO_KEY = 'rwt_rescheduling_memo_v1';
const DOCS_META_KEY = 'rwt_rescheduling_docs_meta_v1';
const DEV_PHOTO_KEY = 'rwt_developer_photo_v1';
const SAMPLE_TPL_KEY = 'rwt_sample_template_v1';

export function saveMemoSession(memo: ReschedulingMemoData): void {
  try {
    localStorage.setItem(MEMO_KEY, JSON.stringify(memo));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadMemoSession(): ReschedulingMemoData | null {
  try {
    const raw = localStorage.getItem(MEMO_KEY) || localStorage.getItem('sib_rescheduling_memo_v1');
    return raw ? (JSON.parse(raw) as ReschedulingMemoData) : null;
  } catch {
    return null;
  }
}

export function saveDocsMetaSession(docs: UploadedDocument[]): void {
  try {
    const light = docs.map(({ base64Data: _b, previewDataUrl: _p, ...rest }) => rest);
    localStorage.setItem(DOCS_META_KEY, JSON.stringify(light));
  } catch {
    // Ignore quota errors
  }
}

export function loadDocsMetaSession(): UploadedDocument[] {
  try {
    const raw = localStorage.getItem(DOCS_META_KEY) || localStorage.getItem('sib_rescheduling_docs_meta_v1');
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
    return localStorage.getItem(DEV_PHOTO_KEY) || localStorage.getItem('sib_developer_photo_v1');
  } catch {
    return null;
  }
}

export function clearDeveloperPhoto(): void {
  try {
    localStorage.removeItem(DEV_PHOTO_KEY);
    localStorage.removeItem('sib_developer_photo_v1');
  } catch {
    // Ignore
  }
}

export function saveSampleTemplate(profile: SampleDocxProfile | null): void {
  try {
    if (!profile) {
      localStorage.removeItem(SAMPLE_TPL_KEY);
      return;
    }
    localStorage.setItem(SAMPLE_TPL_KEY, JSON.stringify(profile));
  } catch {
    // Fallback: store metadata without large base64 images or raw slot text if quota exceeded
    if (profile) {
      try {
        const { logoBase64: _l, secondaryMediaBase64: _s, templateSlots: _t, ...light } = profile;
        localStorage.setItem(SAMPLE_TPL_KEY, JSON.stringify(light));
      } catch {
        // Ignore
      }
    }
  }
}

export function loadSampleTemplate(): SampleDocxProfile | null {
  try {
    const raw = localStorage.getItem(SAMPLE_TPL_KEY);
    return raw ? (JSON.parse(raw) as SampleDocxProfile) : null;
  } catch {
    return null;
  }
}

export function clearAllSession(): void {
  try {
    localStorage.removeItem(MEMO_KEY);
    localStorage.removeItem(DOCS_META_KEY);
    localStorage.removeItem('sib_rescheduling_memo_v1');
    localStorage.removeItem('sib_rescheduling_docs_meta_v1');
  } catch {
    // Ignore
  }
}

// IndexedDB storage for full original uploaded sample .docx binaries (preserves 100% OOXML fidelity)
const SAMPLE_DB_NAME = 'rwt_sample_docx_db_v1';
const SAMPLE_STORE_NAME = 'sample_binaries';

function openSampleDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(SAMPLE_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SAMPLE_STORE_NAME)) {
          db.createObjectStore(SAMPLE_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveSampleDocxBinary(id: string, buffer: ArrayBuffer): Promise<boolean> {
  const db = await openSampleDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SAMPLE_STORE_NAME, 'readwrite');
      const store = tx.objectStore(SAMPLE_STORE_NAME);
      // Clear previous sample entries so DB stays lean and focused on current master template
      store.clear();
      store.put(buffer.slice(0), id);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function loadSampleDocxBinary(id: string): Promise<ArrayBuffer | null> {
  if (!id) return null;
  const db = await openSampleDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SAMPLE_STORE_NAME, 'readonly');
      const store = tx.objectStore(SAMPLE_STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => {
        db.close();
        const res = req.result;
        resolve(res instanceof ArrayBuffer ? res : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function clearSampleDocxBinary(): Promise<void> {
  const db = await openSampleDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SAMPLE_STORE_NAME, 'readwrite');
      tx.objectStore(SAMPLE_STORE_NAME).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

