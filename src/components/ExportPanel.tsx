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

interface ExportPanelProps {
  memo: ReschedulingMemoData;
  onImportSessionJson: (data: ReschedulingMemoData) => void;
  onGoToPreview: () => void;
}

export const ExportPanel: React.FC<ExportPanelProps> = ({
  memo,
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
      const blob = await generateReschedulingDocx(memo);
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
      const fileName = `SIB_Rescheduling_Memo_${safeFileSlug || 'Draft'}.docx`;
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
    a.download = `SIB_Session_${safeFileSlug || 'Draft'}.json`;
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
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl md:text-3xl font-semibold text-[#0F1F38] tracking-tight">
          Export Official 8-Page Word (.docx)
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-[66ch]">
          Generates a genuinely editable A4 Microsoft Word document replicating the original
          Sammilito Islami Bank PLC template—complete with repeating bank header, authentic logo,
          Bismillah calligraphy, dotted tables, verbatim clauses, page numbering, and signature
          positions.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-lg border border-red-200 bg-red-50 text-red-900 text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-serif text-lg font-semibold text-[#0F1F38]">
                Microsoft Word Document (.docx)
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Account: <strong className="text-slate-700">{memo.header.accountName || 'Not yet populated'}</strong>{' '}
                · Branch: <strong className="text-slate-700">{memo.header.branchName || 'Not yet populated'}</strong>
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
              A4 · 8 Pages · Times New Roman
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleGenerateAndDownload}
              disabled={isGenerating}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#005B4A] hover:bg-[#004538] disabled:bg-slate-300 text-white text-sm font-semibold transition-colors cursor-pointer"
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
              className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-slate-300 hover:bg-slate-50 text-sm font-medium text-[#0F1F38] cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Open Print Preview</span>
            </button>
          </div>

          {lastBlobUrl && lastFileName && validation?.valid && (
            <div className="p-3.5 rounded-lg bg-[#005B4A]/5 border border-[#005B4A]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#0F1F38]">
              <span>
                Ready: <strong>{lastFileName}</strong> ({(validation.fileSizeBytes / 1024).toFixed(1)} KB)
              </span>
              <a
                href={lastBlobUrl}
                download={lastFileName}
                className="font-semibold text-[#005B4A] underline whitespace-nowrap"
              >
                Download Again
              </a>
            </div>
          )}

          {validation && (
            <div className="pt-2 space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-700">
                Automated DOCX Integrity Verification
              </h3>
              <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {validation.checks.map((ch) => (
                  <li key={ch.label} className="px-4 py-2.5 flex items-start gap-3 text-xs">
                    {ch.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-[#005B4A] shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="font-semibold text-[#111E32]">{ch.label}</p>
                      <p className="text-slate-500 mt-0.5">{ch.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Working session backup card */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 h-fit">
          <h2 className="font-serif text-lg font-semibold text-[#0F1F38]">
            Working Session Backup
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Your progress saves automatically in this browser. Export a JSON snapshot to continue
            reviewing on another device or preserve a draft archive.
          </p>
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={handleBackupJson}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-[#0F1F38] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Session Backup (.json)</span>
            </button>
            <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-[#0F1F38] cursor-pointer">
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
