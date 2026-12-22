import React, { useEffect, useMemo, useState } from 'react';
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
import { SampleDocxProfile } from './lib/sampleTemplate';
import {
  clearAllSession,
  clearDeveloperPhoto,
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

const DEFAULT_DEV_PHOTO = '/assets/aistudio/Tuhin_Pic_6c5894de.jpeg';

const NAV_ITEMS: Array<{
  id: WorkspaceSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'upload', label: 'Upload Documents', icon: Upload },
  { id: 'analysis', label: 'AI Document Analysis', icon: FileSearch },
  { id: 'extracted', label: 'Extracted Information', icon: Database },
  { id: 'particulars', label: 'Rescheduling Particulars', icon: FileSpreadsheet },
  { id: 'preview', label: 'Memo Preview', icon: FileText },
  { id: 'export', label: 'Export Documents', icon: FileDown },
  { id: 'developer', label: 'About Developer', icon: UserCheck },
];

export default function App() {
  const [started, setStarted] = useState(false);
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const [customDevPhoto, setCustomDevPhoto] = useState<string | null>(() => loadDeveloperPhoto());
  const developerPhoto = customDevPhoto || DEFAULT_DEV_PHOTO;

  const [sampleTemplate, setSampleTemplate] = useState<SampleDocxProfile | null>(() =>
    loadSampleTemplate()
  );
  const [documents, setDocuments] = useState<UploadedDocument[]>(() => loadDocsMetaSession());
  const [memo, setMemo] = useState<ReschedulingMemoData>(
    () => loadMemoSession() || createEmptyMemo()
  );

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [regeneratingKey, setRegeneratingKey] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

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
    setStatusNotice({
      type: profile ? 'success' : 'info',
      message: profile
        ? `Sample output format loaded: "${profile.fileName}". Exported .docx files will adapt to this layout.`
        : 'Reverted to the default eight-page Sammilito Islami Bank PLC template.',
    });
  };

  const updateMemo = (updater: (prev: ReschedulingMemoData) => ReschedulingMemoData) => {
    setMemo((prev) => recalculateMemoTotals(updater(prev)));
  };

  const handleAddFiles = async (files: File[], userCategory?: DocumentCategory) => {
    const newlyParsed: UploadedDocument[] = [];
    for (const file of files) {
      const parsed = await parseUploadedFile(file, [...documents, ...newlyParsed], userCategory);
      newlyParsed.push(parsed);
    }
    setDocuments((prev) => [...prev, ...newlyParsed]);
    const dupCount = newlyParsed.filter((d) => d.isDuplicateOf).length;
    setStatusNotice({
      type: dupCount > 0 ? 'info' : 'success',
      message:
        dupCount > 0
          ? `Added ${newlyParsed.length} file(s). ${dupCount} duplicate file(s) flagged for review.`
          : `Added ${newlyParsed.length} file(s) ready for AI scrutiny.`,
    });
  };

  const handleRemoveDoc = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  const handleReplaceDoc = async (id: string, file: File) => {
    const existing = documents.find((d) => d.id === id);
    const others = documents.filter((d) => d.id !== id);
    const parsed = await parseUploadedFile(file, others, existing?.userCategory);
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

  const preparePayloadFiles = (docs: UploadedDocument[]) =>
    docs.map((d) => ({
      id: d.id,
      name: d.name,
      mimeType: d.mimeType,
      base64Data: d.base64Data,
      extractedText: d.extractedText,
      userCategory: d.confirmedCategory || d.userCategory,
    }));

  const analyzeDocumentBatch = async (targetDocs: UploadedDocument[]) => {
    if (targetDocs.length === 0) return null;
    const ids = new Set(targetDocs.map((d) => d.id));
    setDocuments((prev) =>
      prev.map((d) => (ids.has(d.id) ? { ...d, status: 'analyzing', errorMessage: undefined } : d))
    );

    const res = await fetch('/api/documents/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ files: preparePayloadFiles(targetDocs) }),
    });

    const data = await res.json();
    if (!res.ok) {
      const msg = data?.error || 'Document analysis failed.';
      setDocuments((prev) =>
        prev.map((d) => (ids.has(d.id) ? { ...d, status: 'error', errorMessage: msg } : d))
      );
      throw new Error(msg);
    }

    const resultList = (data.results || []) as Array<Record<string, unknown>>;
    setDocuments((prev) =>
      prev.map((d) => {
        const match = resultList.find((r) => r.fileId === d.id);
        if (!match) return d;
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
      })
    );
    return resultList;
  };

  const handleSynthesizeMemo = async (overrideAnalyses?: Array<Record<string, unknown>>) => {
    const usableDocs = documents.filter(
      (d) => d.base64Data || (d.extractedText && d.extractedText.trim())
    );
    if (usableDocs.length === 0) {
      setAnalysisError(
        'No document binary or text is loaded in memory. Please upload your source files to synthesize the memo.'
      );
      return;
    }

    setAnalysisError(null);
    setIsSynthesizing(true);
    try {
      const docAnalyses =
        overrideAnalyses ||
        documents.map((d) => ({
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

      const res = await fetch('/api/memo/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          files: preparePayloadFiles(usableDocs),
          docAnalyses,
          lockedSections: memo.lockedSections,
          sampleTemplateSummary: sampleTemplate?.summaryText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Memo synthesis failed.');

      const merged = mergeSynthesizedMemo(memo, data.memo || {});
      const autoChecks = runDeterministicCrossChecks(merged);
      const existingIds = new Set(merged.discrepancies.map((x) => x.id));
      merged.discrepancies = [
        ...merged.discrepancies,
        ...autoChecks.filter((c) => !existingIds.has(c.id)),
      ];

      setMemo(merged);
      setStatusNotice({
        type: 'success',
        message:
          'Memo synthesized and normalized to Million BDT (4 decimal places). Review discrepancies and preview all 8 pages.',
      });
      setActiveSection('extracted');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Memo synthesis failed.';
      setAnalysisError(msg);
      setStatusNotice({ type: 'error', message: msg });
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleAnalyzeAllAndBuild = async () => {
    const usable = documents.filter(
      (d) => d.base64Data || (d.extractedText && d.extractedText.trim())
    );
    if (usable.length === 0) {
      setStatusNotice({
        type: 'error',
        message: 'Please attach readable PDF, DOCX, XLSX, or image files before analysis.',
      });
      return;
    }

    setAnalysisError(null);
    setIsAnalyzing(true);
    setActiveSection('analysis');
    try {
      const analyses = await analyzeDocumentBatch(usable);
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
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Section regeneration failed.');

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

  // FIRST SCREEN: Developer Introduction + Persistent Floating Panel
  if (!started) {
    return (
      <>
        <DeveloperProfileScreen
          developerPhoto={developerPhoto}
          hasCustomPhoto={Boolean(customDevPhoto)}
          onUploadPhoto={handleUploadDevPhoto}
          onResetPhoto={handleResetDevPhoto}
          onStart={() => setStarted(true)}
        />
        <FloatingDeveloperPanel photoSrc={developerPhoto} variant="dark" />
      </>
    );
  }

  return (
    <div className="min-h-screen flex bg-workspace-canvas text-[#131B3A]">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-[#090E29]/65 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Navigation Sidebar (Blue / Purple / Red dark glass) */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-[272px] shrink-0 bg-dark-banking text-white flex flex-col border-r border-purple-300/20 shadow-2xl transition-transform lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-5 border-b border-purple-300/20 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setStarted(false)}
            className="flex items-center gap-3 text-left min-w-0 cursor-pointer group"
          >
            <img
              src="/assets/extracted/sib_logo.jpg"
              alt="Sammilito Islami Bank PLC"
              className="h-9 w-auto rounded-lg bg-white p-0.5 shrink-0 object-contain ring-1 ring-purple-200/40"
              referrerPolicy="no-referrer"
            />
            <div className="min-w-0">
              <div className="font-display text-sm font-bold leading-tight text-white truncate group-hover:text-blue-200 transition-colors">
                Reschedule with Tuhin
              </div>
              <div className="text-[11px] text-purple-200/85 truncate">
                SAMD · Union Bank Unit
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden text-purple-200 hover:text-white cursor-pointer"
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
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-blue-600/80 via-purple-600/75 to-red-600/65 text-white border border-purple-200/35 shadow-lg'
                    : 'text-blue-100/80 border border-transparent hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-purple-200/80'}`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'upload' && documents.length > 0 && (
                  <span className="text-[11px] font-mono tabular-nums text-blue-100 px-1.5 py-0.5 rounded-md bg-white/10">
                    {documents.length}
                  </span>
                )}
                {item.id === 'extracted' && openDiscrepancyCount > 0 && (
                  <span className="text-[11px] font-mono tabular-nums text-red-100 px-1.5 py-0.5 rounded-md bg-red-500/35 border border-red-300/30">
                    {openDiscrepancyCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-purple-300/20 space-y-2.5">
          {sampleTemplate && (
            <div className="px-3 py-2 rounded-xl bg-white/10 border border-purple-300/25 text-[11px] text-purple-100 flex items-center gap-2">
              <FileType2 className="w-3.5 h-3.5 shrink-0 text-blue-200" />
              <span className="truncate" title={sampleTemplate.fileName}>
                {sampleTemplate.fileName}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="crystal-btn crystal-btn-dark-ghost w-full px-3 py-2 text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Start New Case</span>
          </button>
          <p className="text-[11px] text-purple-200/70 text-center leading-snug">
            Session autosaved locally
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Glass Top Bar */}
        <header className="no-print sticky top-0 z-30 h-15 px-5 md:px-8 glass-card border-x-0 border-t-0 border-b border-purple-200/60 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-purple-700 hover:bg-purple-100/70 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-blue-950/70 truncate">
              <span className="font-display font-bold text-[#1E3A8A]">
                {NAV_ITEMS.find((i) => i.id === activeSection)?.label}
              </span>
              {memo.header.accountName && (
                <>
                  <span className="mx-2 text-purple-300">/</span>
                  <span className="text-[#4C1D95] font-medium">{memo.header.accountName}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {memo.mainTable.grandTotalOS && (
              <span className="hidden md:inline text-xs font-mono tabular-nums text-[#1E3A8A] font-semibold">
                O/S: {memo.mainTable.grandTotalOS} M BDT
              </span>
            )}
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

        {/* Status Toast / Notice (Strict Blue / Purple / Red) */}
        {statusNotice && (
          <div className="no-print px-5 md:px-8 pt-4 animate-fade-in-up">
            <div
              className={`px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-3 backdrop-blur-md ${
                statusNotice.type === 'error'
                  ? 'bg-red-50/90 border-red-300/80 text-red-900'
                  : statusNotice.type === 'success'
                    ? 'bg-purple-50/90 border-purple-300/80 text-[#3B0764]'
                    : 'bg-blue-50/90 border-blue-300/80 text-[#1E3A8A]'
              }`}
            >
              <span className="flex items-center gap-2 font-medium">
                {statusNotice.type === 'error' ? (
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                ) : (
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      statusNotice.type === 'success' ? 'text-purple-600' : 'text-blue-600'
                    }`}
                  />
                )}
                <span>{statusNotice.message}</span>
              </span>
              <button
                type="button"
                onClick={() => setStatusNotice(null)}
                className="text-blue-900/60 hover:text-[#1E3A8A] cursor-pointer"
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
                  <h1 className="font-display text-2xl md:text-4xl font-bold bg-gradient-to-r from-[#1E3A8A] via-[#6D28D9] to-[#DC2626] bg-clip-text text-transparent tracking-tight">
                    Reschedule with Tuhin
                  </h1>
                  <p className="text-sm text-blue-950/75 mt-1.5 max-w-[66ch] leading-relaxed">
                    Prepare the official eight-page Sammilito Islami Bank PLC rescheduling memo
                    using any combination of core and supporting client or branch documents.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveSection('preview')}
                    className="crystal-btn crystal-btn-ghost px-4 py-2.5 text-sm whitespace-nowrap"
                  >
                    <FileText className="w-4 h-4 text-purple-700" />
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

              {/* Glass Metric Summary Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="glass-card rounded-2xl p-5 border-t-4 border-t-[#2563EB]">
                  <div className="text-xs font-medium text-blue-950/65">Documents Attached</div>
                  <div className="text-3xl font-display font-bold tabular-nums text-[#1E3A8A] mt-1">
                    {documents.length}
                  </div>
                  <div className="text-xs text-purple-800/75 mt-1">
                    {documents.filter((d) => d.status === 'analyzed').length} analyzed with AI
                  </div>
                </div>
                <div className="glass-card rounded-2xl p-5 border-t-4 border-t-[#7C3AED]">
                  <div className="text-xs font-medium text-blue-950/65">
                    Grand-Total O/S (NET Out)
                  </div>
                  <div className="text-2xl font-mono font-bold tabular-nums text-[#4C1D95] mt-1.5">
                    {memo.mainTable.grandTotalOS ? `${memo.mainTable.grandTotalOS}` : '—'}
                  </div>
                  <div className="text-xs text-purple-800/75 mt-1.5">
                    {memo.mainTable.asOnDate
                      ? `As on ${memo.mainTable.asOnDate} · M BDT`
                      : 'Million BDT (4 dec.)'}
                  </div>
                </div>
                <div className="glass-card rounded-2xl p-5 border-t-4 border-t-[#2563EB]">
                  <div className="text-xs font-medium text-blue-950/65">
                    Security Coverage (Lowest)
                  </div>
                  <div className="text-2xl font-mono font-bold tabular-nums text-[#1E3A8A] mt-1.5">
                    {memo.valuationMeta.coveragePct ? `${memo.valuationMeta.coveragePct}%` : '—'}
                  </div>
                  <div className="text-xs text-purple-800/75 mt-1.5">
                    FSV: {memo.mainTable.securityFSV || '—'} M BDT
                  </div>
                </div>
                <div className="glass-card rounded-2xl p-5 border-t-4 border-t-[#DC2626]">
                  <div className="text-xs font-medium text-blue-950/65">Open Discrepancies</div>
                  <div
                    className={`text-3xl font-display font-bold tabular-nums mt-1 ${
                      openDiscrepancyCount > 0 ? 'text-[#DC2626]' : 'text-[#6D28D9]'
                    }`}
                  >
                    {openDiscrepancyCount}
                  </div>
                  <div className="text-xs text-purple-800/75 mt-1">
                    {memo.missingItems.length} branch confirmation item(s)
                  </div>
                </div>
              </div>

              {/* Guided Workflow Steps */}
              <section className="glass-card rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-purple-200/60 bg-gradient-to-r from-blue-50/80 via-purple-50/70 to-red-50/50 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-[#1E3A8A]">
                    Preparation Workflow
                  </h2>
                  <span className="text-xs font-medium text-purple-800/80">
                    {sampleTemplate
                      ? `Export format: ${sampleTemplate.fileName}`
                      : 'Export format: Default 8-Page Template'}
                  </span>
                </div>
                <div className="divide-y divide-purple-100/80">
                  {[
                    {
                      num: '01',
                      title: 'Upload Core & Other Supporting Documents',
                      desc: 'Add any mix of PDF, DOCX, DOC, XLSX, XLS, JPG, JPEG, or PNG files across the 12 core categories plus Other Supporting Documents.',
                      action: 'Upload Files',
                      target: 'upload' as WorkspaceSection,
                      btnCls: 'crystal-btn crystal-btn-blue px-3.5 py-1.5 text-xs',
                    },
                    {
                      num: '02',
                      title: 'AI Scrutiny & Collective Cross-Reference',
                      desc: 'Auto-categorize documents, map relevant supporting details across all memo sections, and synthesize the complete 8-page draft.',
                      action: 'Open Analysis',
                      target: 'analysis' as WorkspaceSection,
                      btnCls: 'crystal-btn crystal-btn-purple px-3.5 py-1.5 text-xs',
                    },
                    {
                      num: '03',
                      title: 'Verify Traceability & Discrepancies',
                      desc: 'Confirm Grand Total vs. Product Total provenance, resolve conflicting figures, and review missing branch items.',
                      action: 'Inspect Data',
                      target: 'extracted' as WorkspaceSection,
                      btnCls: 'crystal-btn crystal-btn-ghost px-3.5 py-1.5 text-xs',
                    },
                    {
                      num: '04',
                      title: 'Review & Refine Particulars',
                      desc: 'Edit tables, recalculate deterministic Million BDT figures, lock verified sections, or regenerate narratives.',
                      action: 'Edit Particulars',
                      target: 'particulars' as WorkspaceSection,
                      btnCls: 'crystal-btn crystal-btn-ghost px-3.5 py-1.5 text-xs',
                    },
                    {
                      num: '05',
                      title: 'Preview & Export Editable .docx',
                      desc: 'Inspect the 8-page layout and download your validated Word file using the default template or an uploaded sample .docx format.',
                      action: 'Preview Memo',
                      target: 'preview' as WorkspaceSection,
                      btnCls: 'crystal-btn crystal-btn-primary px-3.5 py-1.5 text-xs',
                    },
                  ].map((step) => (
                    <div
                      key={step.num}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-purple-50/40 transition-colors"
                    >
                      <div className="flex items-start gap-4">
                        <span className="font-mono text-xs font-bold text-[#7C3AED] pt-1 tabular-nums">
                          {step.num}
                        </span>
                        <div>
                          <h3 className="text-sm font-bold text-[#1E3A8A]">{step.title}</h3>
                          <p className="text-xs text-blue-950/70 mt-0.5 leading-relaxed max-w-[66ch]">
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
                <div className="glass-panel-dark rounded-2xl p-5 text-white space-y-3">
                  <div className="flex items-center gap-3 text-sm font-medium">
                    <RefreshCw className="w-4 h-4 animate-spin text-blue-200 shrink-0" />
                    <span>
                      {isAnalyzing
                        ? 'Reschedule with Tuhin is scrutinizing uploaded documents and extracting structured tables...'
                        : 'Cross-referencing all core & supporting documents and synthesizing the complete 8-page memo...'}
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: isAnalyzing ? '48%' : '82%' }}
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

      {/* Persistent Floating Developer Profile Panel */}
      <FloatingDeveloperPanel photoSrc={developerPhoto} variant="light" />

      {/* Inline Confirm Reset Modal */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-[#090E29]/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="glass-card rounded-2xl max-w-md w-full p-6 space-y-4 animate-fade-in-up">
            <h3 className="font-display text-lg font-bold text-[#1E3A8A]">
              Start a New Rescheduling Case?
            </h3>
            <p className="text-sm text-blue-950/75 leading-relaxed">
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
                className="crystal-btn crystal-btn-red px-4 py-2 text-sm"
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
