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
    // Fallback: store metadata without large base64 images if quota exceeded
    if (profile) {
      try {
        const { logoBase64: _l, secondaryMediaBase64: _s, ...light } = profile;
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
