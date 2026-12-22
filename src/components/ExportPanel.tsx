import React, { useState } from 'react';
import {
  FileDown,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Printer,
  Download,
  Upload,
  AlertTriangle,
} from 'lucide-react';
import { ReschedulingMemoData } from '../types/memo';
import {
  DocxValidationResult,
  generateReschedulingDocx,
  validateGeneratedDocxBlob,
} from '../lib/docxGenerator';
import { SampleDocxProfile } from '../lib/sampleTemplate';
import { SampleTemplateCard } from './SampleTemplateCard';

interface ExportPanelProps {
  memo: ReschedulingMemoData;
  sampleTemplate: SampleDocxProfile | null;
  onSetSampleTemplate: (profile: SampleDocxProfile | null) => void;
  onImportSessionJson: (data: ReschedulingMemoData) => void;
  onGoToPreview: () => void;
}

export const ExportPanel: React.FC<ExportPanelProps> = ({
  memo,
  sampleTemplate,
  onSetSampleTemplate,
  onImportSessionJson,
  onGoToPreview,
}) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [validation, setValidation] = useState<DocxValidationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastFileName, setLastFileName] = useState<string | null>(null);
  const [lastBlobUrl, setLastBlobUrl] = useState<string | null>(null);

  const safeFileSlug = (memo.header.accountName || 'Rescheduling_Memo')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);

  const handleGenerateAndDownload = async () => {
    setError(null);
    setIsGenerating(true);
    try {
      const blob = await generateReschedulingDocx(memo, sampleTemplate);
      const checkResult = await validateGeneratedDocxBlob(blob);
      setValidation(checkResult);

      if (!checkResult.valid) {
        setError(
          'DOCX structural validation failed. Please review the failed checks below before downloading.'
        );
        return;
      }

      if (lastBlobUrl) URL.revokeObjectURL(lastBlobUrl);
      const url = URL.createObjectURL(blob);
      const fileName = `Reschedule_with_Tuhin_${safeFileSlug || 'Draft'}.docx`;
      setLastBlobUrl(url);
      setLastFileName(fileName);

      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate DOCX file.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleBackupJson = () => {
    const blob = new Blob([JSON.stringify(memo, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Reschedule_with_Tuhin_Session_${safeFileSlug || 'Draft'}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleRestoreJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as ReschedulingMemoData;
        if (!parsed.header || !parsed.mainTable) {
          throw new Error('Invalid session backup file.');
        }
        onImportSessionJson(parsed);
        setError(null);
      } catch {
        setError('Could not restore session JSON. Ensure the file is a valid backup.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 pb-20 animate-fade-in-up">
      <div>
        <h1 className="font-display text-2xl md:text-3xl font-bold bg-gradient-to-r from-[#0284C7] via-[#7C3AED] to-[#C026D3] bg-clip-text text-transparent tracking-tight">
          Export Editable Word (.docx)
        </h1>
        <p className="text-sm text-[#4C1D95]/80 mt-1 max-w-[68ch]">
          Generate a genuinely editable Microsoft Word document using either your uploaded sample
          DOCX formatting profile or the official eight-page Sammilito Islami Bank PLC default
          template.
        </p>
      </div>

      {/* Uploadable Sample Output Format (.docx) selector */}
      <SampleTemplateCard
        sampleTemplate={sampleTemplate}
        onSetTemplate={onSetSampleTemplate}
      />

      {error && (
        <div className="p-4 rounded-xl border border-red-300 bg-red-50/95 text-[#991B1B] text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-[#DC2626]" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 glass-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-fuchsia-200/70 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#4C1D95]">
                Reschedule with Tuhin · DOCX Generator
              </h2>
              <p className="text-xs text-[#5B21B6]/75 mt-1">
                Account: <strong className="text-[#0369A1]">{memo.header.accountName || 'Not yet populated'}</strong>{' '}
                · Branch: <strong className="text-[#15803D]">{memo.header.branchName || 'Not yet populated'}</strong>
              </p>
            </div>
            <span className="text-xs font-mono text-[#A21CAF] font-semibold whitespace-nowrap">
              {sampleTemplate
                ? `${sampleTemplate.paperPreset} · ${sampleTemplate.primaryFont}`
                : 'A4 · 8 Pages · Times New Roman'}
            </span>
          </div>

          {isGenerating && (
            <div className="progress-track">
              <div className="progress-fill w-5/6" />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleGenerateAndDownload}
              disabled={isGenerating}
              className="crystal-btn crystal-btn-primary px-6 py-3 text-sm"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Generating &amp; Validating DOCX...</span>
                </>
              ) : (
                <>
                  <FileDown className="w-4 h-4" />
                  <span>Generate &amp; Download Editable .docx</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onGoToPreview}
              className="crystal-btn crystal-btn-orchid px-4 py-3 text-sm"
            >
              <Printer className="w-4 h-4" />
              <span>Open Print Preview</span>
            </button>
          </div>

          {lastBlobUrl && lastFileName && validation?.valid && (
            <div className="p-3.5 rounded-xl bg-gradient-to-r from-sky-50 via-green-50 to-fuchsia-50 border border-green-300/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#14532D]">
              <span>
                Ready: <strong>{lastFileName}</strong> ({(validation.fileSizeBytes / 1024).toFixed(1)} KB)
              </span>
              <a
                href={lastBlobUrl}
                download={lastFileName}
                className="font-bold text-[#0284C7] underline whitespace-nowrap"
              >
                Download Again
              </a>
            </div>
          )}

          {validation && (
            <div className="pt-2 space-y-2.5">
              <h3 className="text-xs font-bold text-[#4C1D95]">
                Automated DOCX Integrity Verification
              </h3>
              <ul className="divide-y divide-fuchsia-100 border border-fuchsia-200/70 rounded-xl bg-white/80">
                {validation.checks.map((ch) => (
                  <li key={ch.label} className="px-4 py-2.5 flex items-start gap-3 text-xs">
                    {ch.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="font-semibold text-[#3B0764]">{ch.label}</p>
                      <p className="text-[#5B21B6]/75 mt-0.5">{ch.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="glass-card rounded-2xl p-6 space-y-4 h-fit">
          <h2 className="font-display text-lg font-bold text-[#4C1D95]">
            Working Session Backup
          </h2>
          <p className="text-xs text-[#5B21B6]/80 leading-relaxed">
            Your progress saves automatically in this browser. Export a JSON snapshot to continue
            reviewing on another device or preserve a draft archive.
          </p>
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={handleBackupJson}
              className="crystal-btn crystal-btn-sky w-full px-4 py-2.5 text-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Session Backup (.json)</span>
            </button>
            <label className="crystal-btn crystal-btn-green w-full px-4 py-2.5 text-xs">
              <Upload className="w-3.5 h-3.5" />
              <span>Restore Session Backup (.json)</span>
              <input
                type="file"
                accept=".json"
                onChange={handleRestoreJson}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
