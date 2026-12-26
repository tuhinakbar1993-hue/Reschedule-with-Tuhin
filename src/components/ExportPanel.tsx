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
import {
  compareGeneratedDocxWithSample,
  SampleComparisonReport,
} from '../lib/sampleReplicator';
import { loadSampleDocxBinary } from '../lib/storage';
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
  const [parityReport, setParityReport] = useState<SampleComparisonReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastFileName, setLastFileName] = useState<string | null>(null);
  const [lastBlobUrl, setLastBlobUrl] = useState<string | null>(null);

  const safeFileSlug = (memo.header.accountName || 'Rescheduling_Memo')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);

  const handleGenerateAndDownload = async () => {
    setError(null);
    setParityReport(null);
    setIsGenerating(true);
    try {
      const blob = await generateReschedulingDocx(memo, sampleTemplate);
      const checkResult = await validateGeneratedDocxBlob(blob, sampleTemplate);
      setValidation(checkResult);

      if (sampleTemplate) {
        try {
          const originalBinary = sampleTemplate.hasOriginalBinary
            ? await loadSampleDocxBinary(sampleTemplate.id)
            : null;
          const report = await compareGeneratedDocxWithSample(blob, sampleTemplate, originalBinary);
          setParityReport(report);
        } catch {
          // Non-fatal: basic structural validation already ran
        }
      }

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
        <h1 className="font-display text-2xl md:text-3xl font-bold th-heading-grad tracking-tight">
          Export Editable Word (.docx)
        </h1>
        <p className="text-sm th-ink-muted mt-1 max-w-[68ch]">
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
        <div className="p-4 rounded-xl border th-notice-err text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 th-ink-accent" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 glass-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b th-border pb-4">
            <div>
              <h2 className="font-display text-lg font-bold th-ink">
                Reschedule with Tuhin · DOCX Generator
              </h2>
              <p className="text-xs th-ink-muted mt-1">
                Account: <strong className="th-ink-secondary">{memo.header.accountName || 'Not yet populated'}</strong>{' '}
                · Branch: <strong className="th-ink-muted">{memo.header.branchName || 'Not yet populated'}</strong>
              </p>
            </div>
            <span className="text-xs font-mono th-ink-muted font-semibold whitespace-nowrap">
              {sampleTemplate
                ? `${sampleTemplate.hasOriginalBinary ? 'Exact Sample Clone · ' : ''}${sampleTemplate.paperPreset} · ${sampleTemplate.primaryFont}`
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
              className="crystal-btn crystal-btn-purple px-4 py-3 text-sm"
            >
              <Printer className="w-4 h-4" />
              <span>Open Print Preview</span>
            </button>
          </div>

          {lastBlobUrl && lastFileName && validation?.valid && (
            <div className="p-3.5 rounded-xl th-notice-ok border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs th-ink">
              <span>
                Ready: <strong>{lastFileName}</strong> ({(validation.fileSizeBytes / 1024).toFixed(1)} KB)
              </span>
              <a
                href={lastBlobUrl}
                download={lastFileName}
                className="font-bold th-ink-accent underline whitespace-nowrap"
              >
                Download Again
              </a>
            </div>
          )}

          {validation && (
            <div className="pt-2 space-y-2.5">
              <h3 className="text-xs font-bold th-ink">
                Automated DOCX Integrity Verification
              </h3>
              <ul className="divide-y th-divide border th-border rounded-xl th-surface-strong">
                {validation.checks.map((ch) => (
                  <li key={ch.label} className="px-4 py-2.5 flex items-start gap-3 text-xs">
                    {ch.passed ? (
                      <CheckCircle2 className="w-4 h-4 th-ink-secondary shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 th-ink-accent shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="font-semibold th-ink">{ch.label}</p>
                      <p className="th-ink-muted mt-0.5">{ch.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {parityReport && (
            <div className="pt-2 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold th-ink">
                  Master Sample Format Parity Check
                </h3>
                <div className="flex items-center gap-3 text-xs font-mono">
                  <span className={parityReport.passed ? 'th-ink-secondary font-bold' : 'th-ink-accent font-bold'}>
                    {parityReport.overallMatchPct}% Exact Match
                  </span>
                  <span className="th-ink-muted">
                    {parityReport.remainingPlaceholders === 0
                      ? '0 unfilled blanks'
                      : `${parityReport.remainingPlaceholders} blank placeholder(s) remaining`}
                  </span>
                </div>
              </div>
              <div className="overflow-x-auto border th-border rounded-xl th-surface-strong">
                <table className="w-full text-xs">
                  <thead className="th-table-head th-ink border-b th-border">
                    <tr>
                      <th className="text-left px-3 py-2 font-semibold">Formatting Dimension</th>
                      <th className="text-left px-3 py-2 font-semibold">Master Sample</th>
                      <th className="text-left px-3 py-2 font-semibold">Generated Output</th>
                      <th className="text-center px-3 py-2 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y th-divide">
                    {parityReport.checks.map((ch) => (
                      <tr key={ch.label}>
                        <td className="px-3 py-2 font-medium th-ink">
                          <div>{ch.label}</div>
                          <div className="text-[11px] font-normal th-ink-muted">{ch.detail}</div>
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] th-ink-muted">{ch.sampleValue}</td>
                        <td className="px-3 py-2 font-mono text-[11px] th-ink-secondary font-semibold">{ch.outputValue}</td>
                        <td className="px-3 py-2 text-center">
                          {ch.passed ? (
                            <CheckCircle2 className="w-4 h-4 th-ink-secondary mx-auto" />
                          ) : (
                            <XCircle className="w-4 h-4 th-ink-accent mx-auto" />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="glass-card rounded-2xl p-6 space-y-4 h-fit">
          <h2 className="font-display text-lg font-bold th-ink">
            Working Session Backup
          </h2>
          <p className="text-xs th-ink-muted leading-relaxed">
            Your progress saves automatically in this browser. Export a JSON snapshot to continue
            reviewing on another device or preserve a draft archive.
          </p>
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={handleBackupJson}
              className="crystal-btn crystal-btn-royal w-full px-4 py-2.5 text-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Session Backup (.json)</span>
            </button>
            <label className="crystal-btn crystal-btn-burnt w-full px-4 py-2.5 text-xs">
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
