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
  clearAllSession,
  clearDeveloperPhoto,
  loadDeveloperPhoto,
  loadDocsMetaSession,
  loadMemoSession,
  saveDeveloperPhoto,
  saveDocsMetaSession,
  saveMemoSession,
} from './lib/storage';
import { DeveloperProfileScreen } from './components/DeveloperProfileScreen';
import { DocumentUploadPanel } from './components/DocumentUploadPanel';
import { AnalysisDashboard } from './components/AnalysisDashboard';
import { ExtractedLedger } from './components/ExtractedLedger';
import { ParticularsEditor } from './components/ParticularsEditor';
import { MemoPreview } from './components/MemoPreview';
import { ExportPanel } from './components/ExportPanel';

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

  const [developerPhoto, setDeveloperPhoto] = useState<string | null>(() => loadDeveloperPhoto());
  const [documents, setDocuments] = useState<UploadedDocument[]>(() => loadDocsMetaSession());
  const [memo, setMemo] = useState<ReschedulingMemoData>(
    () => loadMemoSession() || createEmptyMemo()
  );

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [regeneratingKey, setRegeneratingKey] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  useEffect(() => {
    saveMemoSession(memo);
  }, [memo]);

  useEffect(() => {
    saveDocsMetaSession(documents);
  }, [documents]);

  const handleUploadDevPhoto = (dataUrl: string) => {
    setDeveloperPhoto(dataUrl);
    saveDeveloperPhoto(dataUrl);
  };

  const handleRemoveDevPhoto = () => {
    setDeveloperPhoto(null);
    clearDeveloperPhoto();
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
          relevantPages: Array.isArray(match.relevantPages) ? match.relevantPages.map(String) : undefined,
          customerName: match.customerName ? String(match.customerName) : undefined,
          accountNumbers: Array.isArray(match.accountNumbers) ? match.accountNumbers.map(String) : undefined,
          branchName: match.branchName ? String(match.branchName) : undefined,
          currencyUnitDetected: match.currencyUnitDetected ? String(match.currencyUnitDetected) : undefined,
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
    const usableDocs = documents.filter((d) => d.base64Data || (d.extractedText && d.extractedText.trim()));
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
        }));

      const res = await fetch('/api/memo/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          files: preparePayloadFiles(usableDocs),
          docAnalyses,
          lockedSections: memo.lockedSections,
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
        message: 'Memo synthesized and normalized to Million BDT (4 decimal places). Review discrepancies and preview all 8 pages.',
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
    const usable = documents.filter((d) => d.base64Data || (d.extractedText && d.extractedText.trim()));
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
      setAnalysisError('Original file data is unavailable in memory. Please replace the file first.');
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
      const usable = documents.filter((d) => d.base64Data || (d.extractedText && d.extractedText.trim()));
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
      message: 'All financial totals, coverage %, down payment %, and annual EMI recalculated deterministically.',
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

  // FIRST SCREEN: Developer Introduction
  if (!started) {
    return (
      <DeveloperProfileScreen
        developerPhoto={developerPhoto}
        onUploadPhoto={handleUploadDevPhoto}
        onRemovePhoto={handleRemoveDevPhoto}
        onStart={() => setStarted(true)}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F4F6F9] text-[#111E32]">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-[#0A1526]/60 z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Navigation Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-[264px] shrink-0 bg-[#0A1526] text-white flex flex-col transition-transform lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setStarted(false)}
            className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
          >
            <img
              src="/assets/extracted/sib_logo.jpg"
              alt="Sammilito Islami Bank PLC"
              className="h-9 w-auto rounded bg-white p-0.5 shrink-0 object-contain"
              referrerPolicy="no-referrer"
            />
            <div className="min-w-0">
              <div className="font-serif text-sm font-semibold leading-tight text-white truncate">
                SIB Memo Studio
              </div>
              <div className="text-[11px] text-[#D6B87A] truncate">SAMD · Union Bank Unit</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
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
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#162B4D] text-white'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#D6B87A]' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'upload' && documents.length > 0 && (
                  <span className="text-[11px] font-mono tabular-nums text-slate-300">
                    {documents.length}
                  </span>
                )}
                {item.id === 'extracted' && openDiscrepancyCount > 0 && (
                  <span className="text-[11px] font-mono tabular-nums text-amber-300">
                    {openDiscrepancyCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2">
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-white/15 text-xs text-slate-300 hover:bg-white/5 hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Start New Case</span>
          </button>
          <p className="text-[11px] text-slate-400 text-center leading-snug">
            Session autosaved locally
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Top Bar */}
        <header className="no-print h-14 px-5 md:px-8 bg-white border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 truncate">
              <span className="font-medium text-[#0F1F38]">
                {NAV_ITEMS.find((i) => i.id === activeSection)?.label}
              </span>
              {memo.header.accountName && (
                <>
                  <span className="mx-2 text-slate-300">/</span>
                  <span className="text-slate-700">{memo.header.accountName}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {memo.mainTable.grandTotalOS && (
              <span className="hidden md:inline text-xs font-mono tabular-nums text-slate-600 pr-2">
                O/S: {memo.mainTable.grandTotalOS} M BDT
              </span>
            )}
            <button
              type="button"
              onClick={() => setActiveSection('export')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#005B4A] hover:bg-[#004538] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Export .docx</span>
            </button>
          </div>
        </header>

        {/* Status Toast / Notice */}
        {statusNotice && (
          <div className="no-print px-5 md:px-8 pt-4">
            <div
              className={`px-4 py-2.5 rounded-lg border text-xs flex items-center justify-between gap-3 ${
                statusNotice.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : statusNotice.type === 'success'
                    ? 'bg-[#005B4A]/5 border-[#005B4A]/25 text-[#0F1F38]'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <span className="flex items-center gap-2">
                {statusNotice.type === 'error' ? (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#005B4A]" />
                )}
                <span>{statusNotice.message}</span>
              </span>
              <button
                type="button"
                onClick={() => setStatusNotice(null)}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Active View */}
        <main className="flex-1 px-5 md:px-8 py-6 md:py-8 max-w-[1320px] w-full mx-auto">
          {activeSection === 'dashboard' && (
            <div className="space-y-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <h1 className="font-serif text-2xl md:text-3xl font-semibold text-[#0F1F38] tracking-tight">
                    Loan Rescheduling Memo Workspace
                  </h1>
                  <p className="text-sm text-slate-600 mt-1 max-w-[66ch]">
                    Prepare the official eight-page Sammilito Islami Bank PLC rescheduling memo
                    using whatever combination of client and branch documents is available.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSection('upload')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F1F38] hover:bg-[#1a3154] text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Upload Documents</span>
                </button>
              </div>

              {/* Clean Metric Summary Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Documents Attached</div>
                  <div className="text-2xl font-semibold font-mono tabular-nums text-[#0F1F38] mt-1">
                    {documents.length}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {documents.filter((d) => d.status === 'analyzed').length} analyzed with AI
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Grand-Total O/S (NET Out)</div>
                  <div className="text-2xl font-semibold font-mono tabular-nums text-[#0F1F38] mt-1">
                    {memo.mainTable.grandTotalOS ? `${memo.mainTable.grandTotalOS}` : '—'}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {memo.mainTable.asOnDate ? `As on ${memo.mainTable.asOnDate} · M BDT` : 'Million BDT (4 dec.)'}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Security Coverage (Lowest)</div>
                  <div className="text-2xl font-semibold font-mono tabular-nums text-[#0F1F38] mt-1">
                    {memo.valuationMeta.coveragePct ? `${memo.valuationMeta.coveragePct}%` : '—'}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    FSV: {memo.mainTable.securityFSV || '—'} M BDT
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500">Open Discrepancies</div>
                  <div className={`text-2xl font-semibold font-mono tabular-nums mt-1 ${openDiscrepancyCount > 0 ? 'text-amber-700' : 'text-[#005B4A]'}`}>
                    {openDiscrepancyCount}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {memo.missingItems.length} branch confirmation item(s)
                  </div>
                </div>
              </div>

              {/* Guided Workflow Steps */}
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="font-serif text-lg font-semibold text-[#0F1F38]">
                    Preparation Workflow
                  </h2>
                </div>
                <div className="divide-y divide-slate-100">
                  {[
                    {
                      num: '01',
                      title: 'Upload Supporting Documents',
                      desc: 'Add any mix of PDF, DOCX, DOC, XLSX, XLS, JPG, JPEG, or PNG files across 12 optional categories.',
                      action: 'Upload Files',
                      target: 'upload' as WorkspaceSection,
                    },
                    {
                      num: '02',
                      title: 'AI Scrutiny & Collective Cross-Reference',
                      desc: 'Auto-categorize documents, extract Customer Outstanding & Performance Report totals, and synthesize all 8 pages.',
                      action: 'Open Analysis',
                      target: 'analysis' as WorkspaceSection,
                    },
                    {
                      num: '03',
                      title: 'Verify Traceability & Discrepancies',
                      desc: 'Confirm Grand Total vs. Product Total provenance, resolve conflicting figures, and review missing branch items.',
                      action: 'Inspect Data',
                      target: 'extracted' as WorkspaceSection,
                    },
                    {
                      num: '04',
                      title: 'Review & Refine Particulars',
                      desc: 'Edit tables, recalculate deterministic Million BDT figures, lock verified sections, or regenerate narratives.',
                      action: 'Edit Particulars',
                      target: 'particulars' as WorkspaceSection,
                    },
                    {
                      num: '05',
                      title: 'Preview 8 Pages & Export Editable .docx',
                      desc: 'Inspect the exact Times New Roman A4 layout and download the validated Microsoft Word document.',
                      action: 'Preview Memo',
                      target: 'preview' as WorkspaceSection,
                    },
                  ].map((step) => (
                    <div
                      key={step.num}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60"
                    >
                      <div className="flex items-start gap-4">
                        <span className="font-mono text-xs text-slate-400 pt-1 tabular-nums">
                          {step.num}
                        </span>
                        <div>
                          <h3 className="text-sm font-semibold text-[#0F1F38]">{step.title}</h3>
                          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed max-w-[65ch]">
                            {step.desc}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveSection(step.target)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#005B4A] hover:text-[#0F1F38] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>{step.action}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {(isAnalyzing || isSynthesizing) && (
                <div className="p-4 rounded-xl bg-[#0F1F38] text-white text-sm flex items-center gap-3">
                  <RefreshCw className="w-4 h-4 animate-spin text-[#D6B87A]" />
                  <span>
                    {isAnalyzing
                      ? 'Scrutinizing uploaded documents and extracting structured tables...'
                      : 'Cross-referencing documents and synthesizing the complete 8-page memo...'}
                  </span>
                </div>
              )}
            </div>
          )}

          {activeSection === 'upload' && (
            <DocumentUploadPanel
              documents={documents}
              isAnalyzing={isAnalyzing || isSynthesizing}
              onAddFiles={handleAddFiles}
              onRemoveDoc={handleRemoveDoc}
              onReplaceDoc={handleReplaceDoc}
              onAnalyzeAll={handleAnalyzeAllAndBuild}
              onGoToAnalysis={() => setActiveSection('analysis')}
            />
          )}

          {activeSection === 'analysis' && (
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
          )}

          {activeSection === 'extracted' && (
            <ExtractedLedger
              traceability={memo.traceability}
              discrepancies={memo.discrepancies}
              missingItems={memo.missingItems}
              documents={documents}
              onToggleDiscrepancyResolved={handleToggleDiscrepancyResolved}
              onGoToParticulars={() => setActiveSection('particulars')}
            />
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
              onEditParticulars={() => setActiveSection('particulars')}
              onGoToExport={() => setActiveSection('export')}
            />
          )}

          {activeSection === 'export' && (
            <ExportPanel
              memo={memo}
              onImportSessionJson={(data) => {
                setMemo(recalculateMemoTotals(data));
                setStatusNotice({ type: 'success', message: 'Restored session backup successfully.' });
              }}
              onGoToPreview={() => setActiveSection('preview')}
            />
          )}

          {activeSection === 'developer' && (
            <DeveloperProfileScreen
              developerPhoto={developerPhoto}
              onUploadPhoto={handleUploadDevPhoto}
              onRemovePhoto={handleRemoveDevPhoto}
              isEmbedded
            />
          )}
        </main>
      </div>

      {/* Inline Confirm Reset Modal */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-[#0A1526]/65 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-serif text-lg font-semibold text-[#0F1F38]">
              Start a New Rescheduling Case?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              This clears the current working memo and uploaded file list from this browser session.
              Export your .docx or JSON backup first if you need to keep this draft.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResetCase}
                className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-medium cursor-pointer"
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
