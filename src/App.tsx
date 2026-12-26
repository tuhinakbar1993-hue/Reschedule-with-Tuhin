import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Upload,
  FileSearch,
  Database,
  FileSpreadsheet,
  FileText,
  FileDown,
  UserCheck,
  Menu,
  X,
  RotateCcw,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  FileType2,
  Palette,
} from 'lucide-react';
import {
  DOCUMENT_CATEGORIES,
  DocumentCategory,
  ReschedulingMemoData,
  UploadedDocument,
  WorkspaceSection,
} from './types/memo';
import { createEmptyMemo, mergeSynthesizedMemo } from './lib/defaultMemo';
import { recalculateMemoTotals, runDeterministicCrossChecks } from './lib/calculations';
import { parseUploadedFile } from './lib/fileParser';
import {
  buildSampleBlueprintText,
  SampleDocxProfile,
  stripSampleTemplateMedia,
} from './lib/sampleTemplate';
import {
  clearAllSession,
  clearDeveloperPhoto,
  clearSampleDocxBinary,
  loadDeveloperPhoto,
  loadDocsMetaSession,
  loadMemoSession,
  loadSampleTemplate,
  saveDeveloperPhoto,
  saveDocsMetaSession,
  saveMemoSession,
  saveSampleTemplate,
} from './lib/storage';
import { DeveloperProfileScreen } from './components/DeveloperProfileScreen';
import { FloatingDeveloperPanel } from './components/FloatingDeveloperPanel';
import { DocumentUploadPanel } from './components/DocumentUploadPanel';
import { AnalysisDashboard } from './components/AnalysisDashboard';
import { ExtractedLedger } from './components/ExtractedLedger';
import { ParticularsEditor } from './components/ParticularsEditor';
import { MemoPreview } from './components/MemoPreview';
import { ExportPanel } from './components/ExportPanel';
import { ThemeGalleryModal } from './components/ThemeGalleryModal';
import { applyThemeToDom, getThemeById, loadSavedTheme, saveTheme, ThemeId } from './lib/themes';

const DEFAULT_DEV_PHOTO = '/assets/aistudio/Tuhin_Pic_6c5894de.jpeg';

const NAV_ITEMS: Array<{
  id: WorkspaceSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, iconColor: 'th-icon-1' },
  { id: 'upload', label: 'Upload Documents', icon: Upload, iconColor: 'th-icon-2' },
  { id: 'analysis', label: 'AI Document Analysis', icon: FileSearch, iconColor: 'th-icon-3' },
  { id: 'extracted', label: 'Extracted Information', icon: Database, iconColor: 'th-icon-4' },
  { id: 'particulars', label: 'Rescheduling Particulars', icon: FileSpreadsheet, iconColor: 'th-icon-1' },
  { id: 'preview', label: 'Memo Preview', icon: FileText, iconColor: 'th-icon-2' },
  { id: 'export', label: 'Export Documents', icon: FileDown, iconColor: 'th-icon-3' },
  { id: 'developer', label: 'About Developer', icon: UserCheck, iconColor: 'th-icon-4' },
];

export default function App() {
  const [started, setStarted] = useState(false);
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [themeGalleryOpen, setThemeGalleryOpen] = useState(false);
  const [activeTheme, setActiveTheme] = useState<ThemeId>(() => loadSavedTheme());

  useEffect(() => {
    applyThemeToDom(activeTheme);
    saveTheme(activeTheme);
  }, [activeTheme]);

  const activeThemeMeta = useMemo(() => getThemeById(activeTheme), [activeTheme]);

  const [customDevPhoto, setCustomDevPhoto] = useState<string | null>(() => loadDeveloperPhoto());
  const developerPhoto = customDevPhoto || DEFAULT_DEV_PHOTO;

  const [sampleTemplate, setSampleTemplate] = useState<SampleDocxProfile | null>(() =>
    loadSampleTemplate()
  );
  const [documents, setDocuments] = useState<UploadedDocument[]>(() => loadDocsMetaSession());
  const uploadedCacheIdsRef = useRef<Set<string>>(new Set());
  const [memo, setMemo] = useState<ReschedulingMemoData>(
    () => loadMemoSession() || createEmptyMemo()
  );

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [processingProgress, setProcessingProgress] = useState<{
    stage: string;
    completed: number;
    total: number;
    active: number;
    percent: number;
    elapsedSec: number;
  } | null>(null);
  const processStartRef = useRef<number | null>(null);
  const [regeneratingKey, setRegeneratingKey] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAnalyzing && !isSynthesizing) {
      processStartRef.current = null;
      return;
    }
    if (!processStartRef.current) {
      processStartRef.current = Date.now();
    }
    const timer = window.setInterval(() => {
      if (!processStartRef.current) return;
      const elapsed = (Date.now() - processStartRef.current) / 1000;
      setProcessingProgress((prev) => (prev ? { ...prev, elapsedSec: elapsed } : prev));
    }, 500);
    return () => window.clearInterval(timer);
  }, [isAnalyzing, isSynthesizing]);

  useEffect(() => {
    saveMemoSession(memo);
  }, [memo]);

  useEffect(() => {
    saveDocsMetaSession(documents);
  }, [documents]);

  useEffect(() => {
    saveSampleTemplate(sampleTemplate);
  }, [sampleTemplate]);

  const handleUploadDevPhoto = (dataUrl: string) => {
    setCustomDevPhoto(dataUrl);
    saveDeveloperPhoto(dataUrl);
  };

  const handleResetDevPhoto = () => {
    setCustomDevPhoto(null);
    clearDeveloperPhoto();
  };

  const handleSetSampleTemplate = (profile: SampleDocxProfile | null) => {
    setSampleTemplate(profile);
    if (!profile) {
      void clearSampleDocxBinary();
    }
    setStatusNotice({
      type: profile ? 'success' : 'info',
      message: profile
        ? `Master sample format loaded: "${profile.fileName}"${profile.hasOriginalBinary ? ` (${profile.totalSlotCount ?? profile.templateSlots?.length ?? 0} editable slots mapped for exact OOXML replication)` : ''}.`
        : 'Reverted to the default eight-page Sammilito Islami Bank PLC template.',
    });
  };

  const updateMemo = (updater: (prev: ReschedulingMemoData) => ReschedulingMemoData) => {
    setMemo((prev) => recalculateMemoTotals(updater(prev)));
  };

  const handleAddFiles = async (files: File[], userCategory?: DocumentCategory) => {
    // Parse all uploaded files in parallel for instant responsiveness
    const parsedBatch = await Promise.all(
      files.map((file) => parseUploadedFile(file, documents, userCategory))
    );
    const seenHashes = new Set(documents.map((d) => d.hash));
    const newlyParsed = parsedBatch.map((doc) => {
      if (seenHashes.has(doc.hash)) {
        const firstMatch =
          documents.find((d) => d.hash === doc.hash)?.name ||
          parsedBatch.find((p) => p.hash === doc.hash && p.id !== doc.id)?.name;
        return firstMatch ? { ...doc, isDuplicateOf: firstMatch } : doc;
      }
      seenHashes.add(doc.hash);
      return doc;
    });
    setDocuments((prev) => [...prev, ...newlyParsed]);
    // Background pre-warm server cache so large PDFs start AI scrutiny immediately
    newlyParsed
      .filter((d) => !d.isDuplicateOf && (d.base64Data || (d.extractedText && d.extractedText.length > 150 * 1024)))
      .forEach((doc) => {
        void ensureDocUploadedToCache(doc).catch(() => {});
      });
    const dupCount = newlyParsed.filter((d) => d.isDuplicateOf).length;
    setStatusNotice({
      type: dupCount > 0 ? 'info' : 'success',
      message:
        dupCount > 0
          ? `Added ${newlyParsed.length} file(s). ${dupCount} duplicate file(s) flagged and will reuse analysis.`
          : `Added ${newlyParsed.length} file(s) ready for bulk parallel AI scrutiny.`,
    });
  };

  const handleRemoveDoc = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    if (uploadedCacheIdsRef.current.has(id)) {
      uploadedCacheIdsRef.current.delete(id);
      void fetch(`/api/documents/cache/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    }
  };

  const handleReplaceDoc = async (id: string, file: File) => {
    const existing = documents.find((d) => d.id === id);
    const others = documents.filter((d) => d.id !== id);
    const parsed = await parseUploadedFile(file, others, existing?.userCategory);
    uploadedCacheIdsRef.current.delete(id);
    void fetch(`/api/documents/cache/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    setDocuments((prev) => prev.map((d) => (d.id === id ? parsed : d)));
    setStatusNotice({ type: 'success', message: `Replaced with "${file.name}".` });
  };

  const handleConfirmCategory = (docId: string, category: DocumentCategory) => {
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === docId
          ? { ...d, confirmedCategory: category, needsCategoryConfirmation: false }
          : d
      )
    );
  };

  const UPLOAD_CHUNK_CHARS = 900 * 1024;

  const uploadFieldInChunks = async (
    doc: UploadedDocument,
    field: 'base64Data' | 'extractedText',
    payload: string
  ) => {
    const totalChunks = Math.max(1, Math.ceil(payload.length / UPLOAD_CHUNK_CHARS));
    const CHUNK_CONCURRENCY = 4;
    let nextChunkIdx = 0;

    const uploadChunk = async (chunkIndex: number) => {
      const start = chunkIndex * UPLOAD_CHUNK_CHARS;
      const chunk = payload.slice(start, start + UPLOAD_CHUNK_CHARS);
      const res = await fetch('/api/documents/upload-chunk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileId: doc.id,
          name: doc.name,
          mimeType: doc.mimeType,
          field,
          chunkIndex,
          totalChunks,
          data: chunk,
          userCategory: doc.confirmedCategory || doc.userCategory,
        }),
      });
      const data = await parseApiJson(res, `Failed to upload "${doc.name}"`);
      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string' ? data.error : `Failed to upload "${doc.name}".`
        );
      }
    };

    const workers = Math.max(1, Math.min(CHUNK_CONCURRENCY, totalChunks));
    await Promise.all(
      Array.from({ length: workers }, async () => {
        while (true) {
          const idx = nextChunkIdx++;
          if (idx >= totalChunks) break;
          await uploadChunk(idx);
        }
      })
    );
  };

  const ensureDocUploadedToCache = async (doc: UploadedDocument) => {
    if (uploadedCacheIdsRef.current.has(doc.id)) return;
    const hasBinary = Boolean(doc.base64Data);
    const hasLargeText = Boolean(doc.extractedText && doc.extractedText.length > 150 * 1024);
    if (!hasBinary && !hasLargeText) return;

    const tasks: Array<Promise<void>> = [];
    if (doc.base64Data) {
      tasks.push(uploadFieldInChunks(doc, 'base64Data', doc.base64Data));
    }
    if (doc.extractedText && doc.extractedText.length > 150 * 1024) {
      tasks.push(uploadFieldInChunks(doc, 'extractedText', doc.extractedText));
    }
    await Promise.all(tasks);
    uploadedCacheIdsRef.current.add(doc.id);
  };

  const buildLightPayloadFile = (d: UploadedDocument) => {
    const useCache =
      uploadedCacheIdsRef.current.has(d.id) ||
      Boolean(d.base64Data) ||
      Boolean(d.extractedText && d.extractedText.length > 150 * 1024);
    return {
      id: d.id,
      fileHash: d.hash,
      name: d.name,
      mimeType: d.mimeType,
      useServerCache: useCache,
      extractedText:
        !useCache && d.extractedText && d.extractedText.length <= 150 * 1024
          ? d.extractedText
          : undefined,
      userCategory: d.confirmedCategory || d.userCategory,
    };
  };

  const preparePayloadFiles = (docs: UploadedDocument[]) => docs.map(buildLightPayloadFile);

  const parseApiJson = async (res: Response, fallbackError: string) => {
    const rawText = await res.text();
    const contentType = res.headers.get('content-type') || '';
    const trimmed = rawText.trim();

    if (trimmed && (contentType.includes('application/json') || trimmed.startsWith('{') || trimmed.startsWith('['))) {
      try {
        return JSON.parse(trimmed) as Record<string, unknown>;
      } catch {
        // Fall through to descriptive error below
      }
    }

    if (res.status === 413) {
      throw new Error('Request payload is too large. Please upload fewer or smaller files and try again.');
    }
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      throw new Error('The server timed out or was temporarily unavailable. Please try again with fewer files.');
    }
    if (!res.ok) {
      throw new Error(`${fallbackError} (HTTP ${res.status}).`);
    }
    throw new Error('The server returned an unexpected non-JSON response. Please refresh and try again.');
  };

  const applyAnalysisMatch = (d: UploadedDocument, match: Record<string, unknown>): UploadedDocument => {
    const detected = String(match.detectedCategory || '') as DocumentCategory;
    const validCat = DOCUMENT_CATEGORIES.some((c) => c.id === detected)
      ? detected
      : 'Unclassified / Needs Confirmation';
    return {
      ...d,
      status: 'analyzed',
      detectedCategory: validCat,
      confidence: typeof match.confidence === 'number' ? match.confidence : undefined,
      needsCategoryConfirmation: Boolean(match.needsCategoryConfirmation),
      documentDate: match.documentDate ? String(match.documentDate) : undefined,
      pageCountDetected: match.pageCountDetected ? String(match.pageCountDetected) : undefined,
      relevantPages: Array.isArray(match.relevantPages)
        ? match.relevantPages.map(String)
        : undefined,
      customerName: match.customerName ? String(match.customerName) : undefined,
      accountNumbers: Array.isArray(match.accountNumbers)
        ? match.accountNumbers.map(String)
        : undefined,
      branchName: match.branchName ? String(match.branchName) : undefined,
      currencyUnitDetected: match.currencyUnitDetected
        ? String(match.currencyUnitDetected)
        : undefined,
      keyFinancialFindings: Array.isArray(match.keyFinancialFindings)
        ? (match.keyFinancialFindings as UploadedDocument['keyFinancialFindings'])
        : [],
      missingOrUnreadable: Array.isArray(match.missingOrUnreadable)
        ? match.missingOrUnreadable.map(String)
        : [],
      summary: match.summary ? String(match.summary) : undefined,
      multiSectionRelevance: Array.isArray(match.multiSectionRelevance)
        ? match.multiSectionRelevance.map(String)
        : undefined,
    };
  };

  const analyzeDocumentBatch = async (targetDocs: UploadedDocument[]) => {
    if (targetDocs.length === 0) return null;
    const ids = new Set(targetDocs.map((d) => d.id));
    setDocuments((prev) =>
      prev.map((d) => (ids.has(d.id) ? { ...d, status: 'analyzing', errorMessage: undefined } : d))
    );

    const total = targetDocs.length;
    let completed = 0;
    let active = 0;
    const startedAt = Date.now();
    processStartRef.current = startedAt;
    const updateProgress = (stage: string) => {
      const pct = Math.min(62, Math.max(6, Math.round((completed / total) * 60)));
      setProcessingProgress({
        stage,
        completed,
        total,
        active,
        percent: pct,
        elapsedSec: (Date.now() - startedAt) / 1000,
      });
    };

    // Deduplicate identical hashes: analyze only the first unique document per hash
    const uniqueQueue: UploadedDocument[] = [];
    const duplicatesByHash = new Map<string, UploadedDocument[]>();
    const existingAnalyzedByHash = new Map<string, UploadedDocument>();
    documents.forEach((d) => {
      if (d.status === 'analyzed' && !ids.has(d.id) && d.hash && d.summary) {
        existingAnalyzedByHash.set(d.hash, d);
      }
    });

    const allResults: Array<Record<string, unknown>> = [];

    for (const doc of targetDocs) {
      const prior = existingAnalyzedByHash.get(doc.hash);
      if (prior && doc.isDuplicateOf) {
        const clonedMatch: Record<string, unknown> = {
          fileId: doc.id,
          fileName: doc.name,
          detectedCategory: prior.detectedCategory,
          confidence: prior.confidence,
          needsCategoryConfirmation: prior.needsCategoryConfirmation,
          documentDate: prior.documentDate,
          pageCountDetected: prior.pageCountDetected,
          relevantPages: prior.relevantPages,
          customerName: prior.customerName,
          accountNumbers: prior.accountNumbers,
          branchName: prior.branchName,
          currencyUnitDetected: prior.currencyUnitDetected,
          keyFinancialFindings: prior.keyFinancialFindings,
          missingOrUnreadable: prior.missingOrUnreadable,
          summary: prior.summary,
          multiSectionRelevance: prior.multiSectionRelevance,
        };
        allResults.push(clonedMatch);
        setDocuments((prev) => prev.map((d) => (d.id === doc.id ? applyAnalysisMatch(d, clonedMatch) : d)));
        completed += 1;
        continue;
      }

      if (doc.hash && duplicatesByHash.has(doc.hash)) {
        duplicatesByHash.get(doc.hash)!.push(doc);
      } else {
        if (doc.hash) duplicatesByHash.set(doc.hash, []);
        uniqueQueue.push(doc);
      }
    }

    const CONCURRENCY = 6;
    let nextIdx = 0;
    let capturedScrutiny = sampleTemplate?.aiScrutinySummary || '';
    let firstFatalError: Error | null = null;
    updateProgress(`Scrutinizing ${uniqueQueue.length} document(s) in parallel...`);

    const applyMatchToDuplicates = (sourceDoc: UploadedDocument, match: Record<string, unknown>) => {
      const dups = sourceDoc.hash ? duplicatesByHash.get(sourceDoc.hash) || [] : [];
      dups.forEach((dup) => {
        const clonedMatch = { ...match, fileId: dup.id, fileName: dup.name };
        allResults.push(clonedMatch);
        setDocuments((prev) => prev.map((d) => (d.id === dup.id ? applyAnalysisMatch(d, clonedMatch) : d)));
        completed += 1;
      });
    };

    const lightSampleProfile = stripSampleTemplateMedia(
      sampleTemplate && capturedScrutiny
        ? { ...sampleTemplate, aiScrutinySummary: capturedScrutiny }
        : sampleTemplate
    );

    const analyzeOne = async (doc: UploadedDocument) => {
      active += 1;
      updateProgress(`Scrutinizing uploaded documents (${completed}/${total} done)...`);
      try {
        await ensureDocUploadedToCache(doc);
        const res = await fetch('/api/documents/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            files: [buildLightPayloadFile(doc)],
            sampleTemplateProfile: lightSampleProfile,
          }),
        });

        const data = await parseApiJson(res, `Analysis failed for "${doc.name}"`);
        if (!res.ok) {
          const msg =
            typeof data?.error === 'string' ? data.error : `Document analysis failed for "${doc.name}".`;
          if (res.status === 403) {
            firstFatalError = new Error(msg);
          }
          setDocuments((prev) =>
            prev.map((d) => (d.id === doc.id ? { ...d, status: 'error', errorMessage: msg } : d))
          );
          completed += 1;
          return;
        }

        if (data.sampleScrutinySummary && sampleTemplate && !capturedScrutiny) {
          capturedScrutiny = String(data.sampleScrutinySummary);
          setSampleTemplate((prev) =>
            prev ? { ...prev, aiScrutinySummary: capturedScrutiny } : prev
          );
        }

        const resultList = (data.results || []) as Array<Record<string, unknown>>;
        const match = resultList.find((r) => r.fileId === doc.id) || resultList[0];
        if (match) {
          allResults.push(match);
          setDocuments((prev) => prev.map((d) => (d.id === doc.id ? applyAnalysisMatch(d, match) : d)));
          completed += 1;
          applyMatchToDuplicates(doc, match);
        } else {
          completed += 1;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : `Failed to analyze "${doc.name}".`;
        setDocuments((prev) =>
          prev.map((d) => (d.id === doc.id ? { ...d, status: 'error', errorMessage: msg } : d))
        );
        completed += 1;
        if (!firstFatalError && targetDocs.length === 1) {
          firstFatalError = new Error(msg);
        }
      } finally {
        active = Math.max(0, active - 1);
        updateProgress(`Scrutinizing uploaded documents (${completed}/${total} done)...`);
      }
    };

    const workerCount = Math.max(1, Math.min(CONCURRENCY, uniqueQueue.length));
    await Promise.all(
      Array.from({ length: workerCount }, async () => {
        while (true) {
          if (firstFatalError) break;
          const idx = nextIdx++;
          if (idx >= uniqueQueue.length) break;
          await analyzeOne(uniqueQueue[idx]);
        }
      })
    );

    if (firstFatalError) throw firstFatalError;
    if (allResults.length === 0 && targetDocs.length > 0) {
      throw new Error('Could not analyze the uploaded documents. Please try again.');
    }
    return allResults;
  };

  const handleSynthesizeMemo = async (overrideAnalyses?: Array<Record<string, unknown>>) => {
    const usableDocs = documents.filter(
      (d) => d.base64Data || (d.extractedText && d.extractedText.trim())
    );

    setAnalysisError(null);
    setIsSynthesizing(true);
    const totalDocsCount = documents.length || usableDocs.length;
    setProcessingProgress((prev) => ({
      stage: sampleTemplate?.hasOriginalBinary
        ? 'Synthesizing Batches A/B/C & mapping master sample slots in parallel...'
        : 'Synthesizing Batches A/B/C in parallel & cross-checking figures...',
      completed: prev?.completed ?? totalDocsCount,
      total: prev?.total ?? totalDocsCount,
      active: sampleTemplate?.hasOriginalBinary ? 5 : 3,
      percent: 78,
      elapsedSec: prev?.elapsedSec ?? 0,
    }));
    try {
      const existingAnalyses = documents.map((d) => ({
        fileId: d.id,
        fileName: d.name,
        category: d.confirmedCategory || d.detectedCategory || d.userCategory,
        documentDate: d.documentDate,
        customerName: d.customerName,
        accountNumbers: d.accountNumbers,
        branchName: d.branchName,
        currencyUnitDetected: d.currencyUnitDetected,
        keyFinancialFindings: d.keyFinancialFindings,
        missingOrUnreadable: d.missingOrUnreadable,
        summary: d.summary,
        multiSectionRelevance: d.multiSectionRelevance,
      }));

      const docAnalyses = overrideAnalyses
        ? [
            ...existingAnalyses.filter(
              (ea) => !overrideAnalyses.some((oa) => oa.fileId === ea.fileId)
            ),
            ...overrideAnalyses,
          ]
        : existingAnalyses;

      const res = await fetch('/api/memo/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          files: preparePayloadFiles(usableDocs),
          docAnalyses,
          lockedSections: memo.lockedSections,
          sampleTemplateSummary: sampleTemplate?.summaryText,
          sampleTemplateProfile: stripSampleTemplateMedia(sampleTemplate, true),
          sampleBlueprint: buildSampleBlueprintText(sampleTemplate),
          currentMemo: memo,
        }),
      });
      const data = await parseApiJson(res, 'Memo synthesis failed');
      if (!res.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'Memo synthesis failed.');

      if (data.sampleScrutinySummary && sampleTemplate && !sampleTemplate.aiScrutinySummary) {
        setSampleTemplate((prev) =>
          prev ? { ...prev, aiScrutinySummary: String(data.sampleScrutinySummary) } : prev
        );
      }

      const merged = mergeSynthesizedMemo(
        memo,
        ((data.memo as Record<string, unknown> | undefined) || {}),
        data.batchUnits as { unitA?: 'BDT' | 'Million' | 'Lakh'; unitB?: 'BDT' | 'Million' | 'Lakh' } | undefined
      );
      const autoChecks = runDeterministicCrossChecks(merged);
      const existingIds = new Set(merged.discrepancies.map((x) => x.id));
      merged.discrepancies = [
        ...merged.discrepancies,
        ...autoChecks.filter((c) => !existingIds.has(c.id)),
      ];

      const elapsedSec =
        typeof data.timingMs === 'number' ? ` in ${(data.timingMs / 1000).toFixed(1)}s` : '';
      const hasWarnings = Array.isArray(data.warnings) && data.warnings.length > 0;
      const slotCount = typeof data.slotReplacementCount === 'number' ? data.slotReplacementCount : 0;
      setMemo(merged);
      setStatusNotice({
        type: hasWarnings ? 'info' : 'success',
        message:
          usableDocs.length === 0
            ? `Complete IC Memo generated${elapsedSec} with unverified fields clearly marked "Not Available" / "Requires Confirmation".`
            : hasWarnings
              ? `Complete IC Memo generated${elapsedSec}. Some unverified sections marked for confirmation.`
              : `IC Memo synthesized via deep cross-document scrutiny${elapsedSec}${slotCount > 0 ? `, populated ${slotCount} master sample slots` : ''}, and normalized to Million BDT (4 decimal places).`,
      });
      setActiveSection('extracted');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Memo synthesis failed.';
      setAnalysisError(msg);
      setStatusNotice({ type: 'error', message: msg });
    } finally {
      setIsSynthesizing(false);
      setProcessingProgress(null);
    }
  };

  const handleAnalyzeAllAndBuild = async () => {
    const usable = documents.filter(
      (d) => d.base64Data || (d.extractedText && d.extractedText.trim())
    );
    // Avoid redundant re-analysis of files already successfully analyzed
    const pendingDocs = usable.filter((d) => d.status !== 'analyzed');

    setAnalysisError(null);
    setActiveSection('analysis');

    if (usable.length === 0) {
      await handleSynthesizeMemo();
      return;
    }

    if (pendingDocs.length === 0) {
      await handleSynthesizeMemo();
      return;
    }

    setIsAnalyzing(true);
    try {
      const analyses = await analyzeDocumentBatch(pendingDocs);
      setIsAnalyzing(false);
      await handleSynthesizeMemo(analyses || undefined);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Analysis failed.';
      setAnalysisError(msg);
      setStatusNotice({ type: 'error', message: msg });
      setIsAnalyzing(false);
    }
  };

  const handleReExtractDoc = async (docId: string) => {
    const target = documents.find((d) => d.id === docId);
    if (!target || (!target.base64Data && !target.extractedText)) {
      setAnalysisError(
        'Original file data is unavailable in memory. Please replace the file first.'
      );
      return;
    }
    setAnalysisError(null);
    setIsAnalyzing(true);
    try {
      await analyzeDocumentBatch([target]);
      setStatusNotice({ type: 'success', message: `Re-extracted "${target.name}".` });
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Re-extraction failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleRegenerateSection = async (sectionKey: string, label: string) => {
    setRegeneratingKey(sectionKey);
    try {
      const usable = documents.filter(
        (d) => d.base64Data || (d.extractedText && d.extractedText.trim())
      );
      const res = await fetch('/api/memo/regenerate-section', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sectionKey,
          sectionLabel: label,
          currentMemo: memo,
          files: preparePayloadFiles(usable),
          sampleTemplateProfile: stripSampleTemplateMedia(sampleTemplate),
          sampleBlueprint: buildSampleBlueprintText(sampleTemplate),
        }),
      });
      const data = await parseApiJson(res, 'Section regeneration failed');
      if (!res.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'Section regeneration failed.');

      updateMemo((prev) => ({
        ...prev,
        narratives: {
          ...prev.narratives,
          [sectionKey]: String(data.content || ''),
        },
      }));
      setStatusNotice({ type: 'success', message: `Updated "${label}" from supporting evidence.` });
    } catch (err) {
      setStatusNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to regenerate section.',
      });
    } finally {
      setRegeneratingKey(null);
    }
  };

  const handleRecalculate = () => {
    setMemo((prev) => {
      const recalc = recalculateMemoTotals(prev);
      const autoChecks = runDeterministicCrossChecks(recalc);
      const manualDiscs = recalc.discrepancies.filter((d) => !d.id.startsWith('auto-'));
      return { ...recalc, discrepancies: [...manualDiscs, ...autoChecks] };
    });
    setStatusNotice({
      type: 'success',
      message:
        'All financial totals, coverage %, down payment %, and annual EMI recalculated deterministically.',
    });
  };

  const handleToggleDiscrepancyResolved = (id: string) => {
    setMemo((prev) => ({
      ...prev,
      discrepancies: prev.discrepancies.map((d) =>
        d.id === id ? { ...d, resolved: !d.resolved } : d
      ),
    }));
  };

  const handleResetCase = () => {
    uploadedCacheIdsRef.current.forEach((id) => {
      void fetch(`/api/documents/cache/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    });
    uploadedCacheIdsRef.current.clear();
    clearAllSession();
    setDocuments([]);
    setMemo(createEmptyMemo());
    setAnalysisError(null);
    setConfirmResetOpen(false);
    setActiveSection('dashboard');
    setStatusNotice({ type: 'info', message: 'Started a fresh blank rescheduling memo session.' });
  };

  const openDiscrepancyCount = useMemo(
    () => memo.discrepancies.filter((d) => !d.resolved).length,
    [memo.discrepancies]
  );

  // FIRST SCREEN: Developer Introduction + Persistent Crystal Floating Panel
  if (!started) {
    return (
      <>
        <DeveloperProfileScreen
          developerPhoto={developerPhoto}
          hasCustomPhoto={Boolean(customDevPhoto)}
          onUploadPhoto={handleUploadDevPhoto}
          onResetPhoto={handleResetDevPhoto}
          onStart={() => setStarted(true)}
          onOpenThemes={() => setThemeGalleryOpen(true)}
          activeThemeName={activeThemeMeta.shortName}
        />
        <FloatingDeveloperPanel photoSrc={developerPhoto} variant="light" />
        <ThemeGalleryModal
          open={themeGalleryOpen}
          activeTheme={activeTheme}
          onSelectTheme={setActiveTheme}
          onClose={() => setThemeGalleryOpen(false)}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen flex bg-workspace-canvas th-ink">
      {/* Mobile Sidebar Backdrop (Warm Ivory translucent frosted) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 modal-backdrop-ivory z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Navigation Sidebar — Exact 5-Color Palette Glassmorphism */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-[274px] shrink-0 bg-sidebar-palette th-ink flex flex-col border-r th-border shadow-lg  transition-transform lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-5 border-b th-border flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setStarted(false)}
            className="flex items-center gap-3 text-left min-w-0 cursor-pointer group"
          >
            <img
              src="/assets/extracted/sib_logo.jpg"
              alt="Sammilito Islami Bank PLC"
              className="h-9 w-auto rounded-lg th-surface-strong p-0.5 shrink-0 object-contain ring-1 ring-[var(--th-border-strong)] shadow-sm"
              referrerPolicy="no-referrer"
            />
            <div className="min-w-0">
              <div className="font-display text-sm font-bold leading-tight th-heading-grad truncate group-hover:opacity-85 transition-opacity">
                Reschedule with Tuhin
              </div>
              <div className="text-[11px] font-medium th-ink-muted truncate">
                SAMD · Union Bank Unit
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden th-ink-secondary hover:opacity-80 cursor-pointer"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSection(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'th-nav-active'
                    : 'th-nav-idle'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? 'th-nav-active-icon' : item.iconColor}`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'upload' && documents.length > 0 && (
                  <span
                    className={`text-[11px] font-mono tabular-nums font-bold ${
                      active ? 'th-nav-active-icon' : 'th-ink-secondary'
                    }`}
                  >
                    {documents.length}
                  </span>
                )}
                {item.id === 'extracted' && openDiscrepancyCount > 0 && (
                  <span
                    className={`text-[11px] font-mono tabular-nums font-bold ${
                      active ? 'th-nav-active-icon' : 'th-ink-muted'
                    }`}
                  >
                    {openDiscrepancyCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t th-border space-y-2.5">
          {sampleTemplate && (
            <div className="px-3 py-2 rounded-xl th-surface-strong border th-border text-[11px] th-ink flex items-center gap-2 font-medium">
              <FileType2 className="w-3.5 h-3.5 shrink-0 th-ink-secondary" />
              <span className="truncate" title={sampleTemplate.fileName}>
                {sampleTemplate.fileName}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setThemeGalleryOpen(true)}
            className="crystal-btn crystal-btn-ghost w-full px-3 py-2 text-xs"
          >
            <Palette className="w-3.5 h-3.5 th-ink-secondary" />
            <span>Themes · {activeThemeMeta.shortName}</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="crystal-btn crystal-btn-ghost w-full px-3 py-2 text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5 th-ink-accent" />
            <span>Start New Case</span>
          </button>
          <p className="text-[11px] font-medium th-ink-muted text-center leading-snug">
            Session autosaved locally
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Crystal Glass Top Bar */}
        <header className="no-print sticky top-0 z-30 h-15 px-5 md:px-8 glass-card border-x-0 border-t-0 border-b th-border flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg th-ink-secondary th-hover-tint cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm th-ink-muted truncate">
              <span className="font-display font-bold th-ink">
                {NAV_ITEMS.find((i) => i.id === activeSection)?.label}
              </span>
              {memo.header.accountName && (
                <>
                  <span className="mx-2 th-ink-metallic">/</span>
                  <span className="th-ink-secondary font-semibold">{memo.header.accountName}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {memo.mainTable.grandTotalOS && (
              <span className="hidden xl:inline text-xs font-mono tabular-nums th-ink-muted font-semibold mr-1">
                O/S: {memo.mainTable.grandTotalOS} M BDT
              </span>
            )}
            <button
              type="button"
              onClick={() => setThemeGalleryOpen(true)}
              className="crystal-btn crystal-btn-ghost px-3 py-1.5 text-xs whitespace-nowrap"
              title="Open Crystal & Classic Theme Gallery"
            >
              <Palette className="w-3.5 h-3.5 th-ink-secondary" />
              <span className="hidden sm:inline">Themes</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('export')}
              className="crystal-btn crystal-btn-primary px-4 py-1.5 text-xs whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Export .docx</span>
            </button>
          </div>
        </header>

        {/* Status Toast / Notice (Exact 5-Color Palette) */}
        {statusNotice && (
          <div className="no-print px-5 md:px-8 pt-4 animate-fade-in-up">
            <div
              className={`px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-3 backdrop-blur-md ${
                statusNotice.type === 'error'
                  ? 'th-notice-err'
                  : statusNotice.type === 'success'
                    ? 'th-notice-ok'
                    : 'th-notice-warn'
              }`}
            >
              <span className="flex items-center gap-2 font-medium">
                {statusNotice.type === 'error' ? (
                  <AlertTriangle className="w-4 h-4 shrink-0 th-ink-accent" />
                ) : (
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      statusNotice.type === 'success' ? 'th-ink-secondary' : 'th-ink-muted'
                    }`}
                  />
                )}
                <span>{statusNotice.message}</span>
              </span>
              <button
                type="button"
                onClick={() => setStatusNotice(null)}
                className="th-ink-secondary hover:opacity-80 cursor-pointer"
                aria-label="Dismiss notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Active View */}
        <main className="flex-1 px-5 md:px-8 py-6 md:py-8 max-w-[1340px] w-full mx-auto">
          {activeSection === 'dashboard' && (
            <div className="space-y-8 pb-24 animate-fade-in-up">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl md:text-4xl font-bold th-heading-grad tracking-tight">
                    Reschedule with Tuhin
                  </h1>
                  <p className="text-sm th-ink-muted mt-1.5 max-w-[66ch] leading-relaxed">
                    Prepare the official eight-page Sammilito Islami Bank PLC rescheduling memo
                    using any combination of core and supporting client or branch documents.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveSection('preview')}
                    className="crystal-btn crystal-btn-purple px-4 py-2.5 text-sm whitespace-nowrap"
                  >
                    <FileText className="w-4 h-4" />
                    <span>Preview Memo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection('upload')}
                    className="crystal-btn crystal-btn-primary px-5 py-2.5 text-sm whitespace-nowrap"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Upload Documents</span>
                  </button>
                </div>
              </div>

              {/* Exact 5-Color Glass Metric Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="glass-card rounded-2xl p-5 th-metric-1">
                  <div className="text-xs font-semibold th-ink-secondary">Documents Attached</div>
                  <div className="text-3xl font-display font-bold tabular-nums th-ink mt-1">
                    {documents.length}
                  </div>
                  <div className="text-xs font-medium th-ink-muted mt-1">
                    {documents.filter((d) => d.status === 'analyzed').length} analyzed with AI
                  </div>
                </div>
                <div className="glass-card rounded-2xl p-5 th-metric-2">
                  <div className="text-xs font-semibold th-ink-secondary">
                    Grand-Total O/S (NET Out)
                  </div>
                  <div className="text-2xl font-mono font-bold tabular-nums th-ink mt-1.5">
                    {memo.mainTable.grandTotalOS ? `${memo.mainTable.grandTotalOS}` : '—'}
                  </div>
                  <div className="text-xs font-medium th-ink-muted mt-1.5">
                    {memo.mainTable.asOnDate
                      ? `As on ${memo.mainTable.asOnDate} · M BDT`
                      : 'Million BDT (4 dec.)'}
                  </div>
                </div>
                <div className="glass-card rounded-2xl p-5 th-metric-3">
                  <div className="text-xs font-semibold th-ink-muted">
                    Security Coverage (Lowest)
                  </div>
                  <div className="text-2xl font-mono font-bold tabular-nums th-ink mt-1.5">
                    {memo.valuationMeta.coveragePct ? `${memo.valuationMeta.coveragePct}%` : '—'}
                  </div>
                  <div className="text-xs font-medium th-ink-secondary mt-1.5">
                    FSV: {memo.mainTable.securityFSV || '—'} M BDT
                  </div>
                </div>
                <div className="glass-card rounded-2xl p-5 th-metric-4">
                  <div className="text-xs font-semibold th-ink-muted">Open Discrepancies</div>
                  <div
                    className={`text-3xl font-display font-bold tabular-nums mt-1 ${
                      openDiscrepancyCount > 0 ? 'th-ink-accent' : 'th-ink'
                    }`}
                  >
                    {openDiscrepancyCount}
                  </div>
                  <div className="text-xs font-medium th-ink-secondary mt-1">
                    {memo.missingItems.length} branch confirmation item(s)
                  </div>
                </div>
              </div>

              {/* Guided Workflow Steps */}
              <section className="glass-card rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b th-border th-table-head flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold th-ink">
                    Preparation Workflow
                  </h2>
                  <span className="text-xs font-semibold th-ink-muted">
                    {sampleTemplate
                      ? `Export format: ${sampleTemplate.fileName}`
                      : 'Export format: Default 8-Page Template'}
                  </span>
                </div>
                <div className="divide-y th-divide">
                  {[
                    {
                      num: '01',
                      numCls: 'th-ink-accent',
                      title: 'Upload Core & Other Supporting Documents',
                      desc: 'Add any mix of PDF, DOCX, DOC, XLSX, XLS, JPG, JPEG, or PNG files across the 12 core categories plus Other Supporting Documents.',
                      action: 'Upload Files',
                      target: 'upload' as WorkspaceSection,
                      btnCls: 'crystal-btn crystal-btn-primary px-3.5 py-1.5 text-xs',
                    },
                    {
                      num: '02',
                      numCls: 'th-ink-secondary',
                      title: 'AI Scrutiny & Collective Cross-Reference',
                      desc: 'Auto-categorize documents, map relevant supporting details across all memo sections, and synthesize the complete 8-page draft.',
                      action: 'Open Analysis',
                      target: 'analysis' as WorkspaceSection,
                      btnCls: 'crystal-btn crystal-btn-purple px-3.5 py-1.5 text-xs',
                    },
                    {
                      num: '03',
                      numCls: 'th-ink-muted',
                      title: 'Verify Traceability & Discrepancies',
                      desc: 'Confirm Grand Total vs. Product Total provenance, resolve conflicting figures, and review missing branch items.',
                      action: 'Inspect Data',
                      target: 'extracted' as WorkspaceSection,
                      btnCls: 'crystal-btn crystal-btn-burnt px-3.5 py-1.5 text-xs',
                    },
                    {
                      num: '04',
                      numCls: 'th-ink',
                      title: 'Review & Refine Particulars',
                      desc: 'Edit tables, recalculate deterministic Million BDT figures, lock verified sections, or regenerate narratives.',
                      action: 'Edit Particulars',
                      target: 'particulars' as WorkspaceSection,
                      btnCls: 'crystal-btn crystal-btn-royal px-3.5 py-1.5 text-xs',
                    },
                    {
                      num: '05',
                      numCls: 'th-ink-accent',
                      title: 'Preview & Export Editable .docx',
                      desc: 'Inspect the 8-page layout and download your validated Word file using the default template or an uploaded sample .docx format.',
                      action: 'Preview Memo',
                      target: 'preview' as WorkspaceSection,
                      btnCls: 'crystal-btn crystal-btn-primary px-3.5 py-1.5 text-xs',
                    },
                  ].map((step) => (
                    <div
                      key={step.num}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 th-hover-tint transition-colors"
                    >
                      <div className="flex items-start gap-4">
                        <span className={`font-mono text-xs font-bold pt-1 tabular-nums ${step.numCls}`}>
                          {step.num}
                        </span>
                        <div>
                          <h3 className="text-sm font-bold th-ink">{step.title}</h3>
                          <p className="text-xs th-ink-muted mt-0.5 leading-relaxed max-w-[66ch]">
                            {step.desc}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveSection(step.target)}
                        className={`${step.btnCls} whitespace-nowrap shrink-0`}
                      >
                        <span>{step.action}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {(isAnalyzing || isSynthesizing) && (
                <div className="glass-panel-palette rounded-2xl p-5 th-ink space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
                    <div className="flex items-center gap-3">
                      <RefreshCw className="w-4 h-4 animate-spin th-ink-accent shrink-0" />
                      <span>
                        {processingProgress?.stage ||
                          (isAnalyzing
                            ? 'Reschedule with Tuhin is scrutinizing uploaded documents in parallel...'
                            : 'Cross-referencing all documents and synthesizing the complete IC Memo...')}
                      </span>
                    </div>
                    {processingProgress && (
                      <span className="text-xs font-mono th-ink-muted tabular-nums">
                        {processingProgress.total > 0
                          ? `${processingProgress.completed}/${processingProgress.total} · `
                          : ''}
                        {processingProgress.active > 0 ? `${processingProgress.active} active · ` : ''}
                        {processingProgress.elapsedSec.toFixed(1)}s
                      </span>
                    )}
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill transition-all duration-300"
                      style={{ width: `${processingProgress?.percent ?? (isAnalyzing ? 48 : 82)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {activeSection === 'upload' && (
            <div className="pb-24">
              <DocumentUploadPanel
                documents={documents}
                isAnalyzing={isAnalyzing || isSynthesizing}
                sampleTemplate={sampleTemplate}
                onSetSampleTemplate={handleSetSampleTemplate}
                onAddFiles={handleAddFiles}
                onRemoveDoc={handleRemoveDoc}
                onReplaceDoc={handleReplaceDoc}
                onAnalyzeAll={handleAnalyzeAllAndBuild}
                onGoToAnalysis={() => setActiveSection('analysis')}
              />
            </div>
          )}

          {activeSection === 'analysis' && (
            <div className="pb-24">
              <AnalysisDashboard
                documents={documents}
                discrepancies={memo.discrepancies}
                isAnalyzing={isAnalyzing}
                isSynthesizing={isSynthesizing}
                processingProgress={processingProgress}
                analysisError={analysisError}
                onConfirmCategory={handleConfirmCategory}
                onReExtractDoc={handleReExtractDoc}
                onSynthesizeMemo={() => handleSynthesizeMemo()}
                onGoToUpload={() => setActiveSection('upload')}
                onGoToExtracted={() => setActiveSection('extracted')}
              />
            </div>
          )}

          {activeSection === 'extracted' && (
            <div className="pb-24">
              <ExtractedLedger
                traceability={memo.traceability}
                discrepancies={memo.discrepancies}
                missingItems={memo.missingItems}
                documents={documents}
                onToggleDiscrepancyResolved={handleToggleDiscrepancyResolved}
                onGoToParticulars={() => setActiveSection('particulars')}
              />
            </div>
          )}

          {activeSection === 'particulars' && (
            <ParticularsEditor
              memo={memo}
              onChange={updateMemo}
              onRecalculate={handleRecalculate}
              onRegenerateSection={handleRegenerateSection}
              regeneratingKey={regeneratingKey}
              onGoToPreview={() => setActiveSection('preview')}
            />
          )}

          {activeSection === 'preview' && (
            <MemoPreview
              memo={memo}
              sampleTemplate={sampleTemplate}
              onEditParticulars={() => setActiveSection('particulars')}
              onGoToExport={() => setActiveSection('export')}
            />
          )}

          {activeSection === 'export' && (
            <div className="pb-24">
              <ExportPanel
                memo={memo}
                sampleTemplate={sampleTemplate}
                onSetSampleTemplate={handleSetSampleTemplate}
                onImportSessionJson={(data) => {
                  setMemo(recalculateMemoTotals(data));
                  setStatusNotice({
                    type: 'success',
                    message: 'Restored session backup successfully.',
                  });
                }}
                onGoToPreview={() => setActiveSection('preview')}
              />
            </div>
          )}

          {activeSection === 'developer' && (
            <div className="pb-24">
              <DeveloperProfileScreen
                developerPhoto={developerPhoto}
                hasCustomPhoto={Boolean(customDevPhoto)}
                onUploadPhoto={handleUploadDevPhoto}
                onResetPhoto={handleResetDevPhoto}
                isEmbedded
              />
            </div>
          )}
        </main>
      </div>

      {/* Persistent Light Floating Developer Profile Panel */}
      <FloatingDeveloperPanel photoSrc={developerPhoto} variant="light" />

      {/* Theme Gallery Modal */}
      <ThemeGalleryModal
        open={themeGalleryOpen}
        activeTheme={activeTheme}
        onSelectTheme={setActiveTheme}
        onClose={() => setThemeGalleryOpen(false)}
      />

      {/* Inline Confirm Reset Modal */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 modal-backdrop-ivory flex items-center justify-center p-4">
          <div className="glass-panel-palette rounded-2xl max-w-md w-full p-6 space-y-4 animate-fade-in-up">
            <h3 className="font-display text-lg font-bold th-ink">
              Start a New Rescheduling Case?
            </h3>
            <p className="text-sm th-ink-muted leading-relaxed">
              This clears the current working memo and uploaded file list from this browser session.
              Export your .docx or JSON backup first if you need to keep this draft.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="crystal-btn crystal-btn-ghost px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResetCase}
                className="crystal-btn crystal-btn-orange px-4 py-2 text-sm"
              >
                Clear &amp; Start Fresh
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
