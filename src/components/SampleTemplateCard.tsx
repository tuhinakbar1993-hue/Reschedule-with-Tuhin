import React, { useRef, useState } from 'react';
import { FileUp, FileCheck2, RotateCcw, RefreshCw, AlertTriangle, ScanSearch } from 'lucide-react';
import {
  analyzeSampleDocx,
  formatMarginSummary,
  SampleDocxProfile,
  stripSampleTemplateMedia,
} from '../lib/sampleTemplate';

interface SampleTemplateCardProps {
  sampleTemplate: SampleDocxProfile | null;
  onSetTemplate: (profile: SampleDocxProfile | null) => void;
  compact?: boolean;
}

export const SampleTemplateCard: React.FC<SampleTemplateCardProps> = ({
  sampleTemplate,
  onSetTemplate,
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runAiFormatAudit = async (profile: SampleDocxProfile) => {
    setAuditing(true);
    setError(null);
    try {
      const res = await fetch('/api/sample/scrutinize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sampleTemplateProfile: stripSampleTemplateMedia(profile, false),
        }),
      });
      const data = (await res.json()) as { aiScrutinySummary?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'AI format audit failed.');
      }
      if (data.aiScrutinySummary) {
        onSetTemplate({ ...profile, aiScrutinySummary: data.aiScrutinySummary });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run AI format audit.');
    } finally {
      setAuditing(false);
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.docx')) {
      setError('Please upload a valid Microsoft Word (.docx) file.');
      return;
    }
    setError(null);
    setAnalyzing(true);
    try {
      const profile = await analyzeSampleDocx(file);
      onSetTemplate(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not analyze the uploaded DOCX template.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="glass-card rounded-2xl p-5 md:p-6 space-y-4 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base md:text-lg font-bold th-heading-grad">
              Upload Sample Output Format (.docx)
            </h2>
            <span className={`text-xs font-semibold ${sampleTemplate ? 'th-ink-secondary' : 'th-ink-muted'}`}>
              {sampleTemplate
                ? sampleTemplate.hasOriginalBinary
                  ? 'Exact Sample Replication Active'
                  : 'Custom Template Active'
                : 'Default 8-Page Template Active'}
            </span>
          </div>
          <p className="text-xs md:text-sm th-ink-muted leading-relaxed max-w-[70ch]">
            Upload your default Investment Committee (IC) Memo (.docx) to treat it as the master
            formatting standard. Every page, margin, header, footer, font, alignment, line spacing,
            table, nested table, merged cell, border, shading, and page break is preserved verbatim
            while verified client data fills the template.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={analyzing || auditing}
            className="crystal-btn crystal-btn-purple px-4 py-2 text-xs whitespace-nowrap"
          >
            {analyzing ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Inspecting...</span>
              </>
            ) : (
              <>
                <FileUp className="w-3.5 h-3.5" />
                <span>{sampleTemplate ? 'Change Sample (.docx)' : 'Upload Sample (.docx)'}</span>
              </>
            )}
          </button>

          {sampleTemplate && (
            <button
              type="button"
              onClick={() => void runAiFormatAudit(sampleTemplate)}
              disabled={auditing || analyzing}
              className="crystal-btn crystal-btn-royal px-3 py-2 text-xs whitespace-nowrap"
            >
              {auditing ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Auditing...</span>
                </>
              ) : (
                <>
                  <ScanSearch className="w-3.5 h-3.5" />
                  <span>{sampleTemplate.aiScrutinySummary ? 'Re-Audit Format' : 'AI Format Audit'}</span>
                </>
              )}
            </button>
          )}

          {sampleTemplate && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                onSetTemplate(null);
              }}
              className="crystal-btn crystal-btn-ghost px-3 py-2 text-xs whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 th-ink-muted" />
              <span>Use Default Template</span>
            </button>
          )}

          <input
            ref={inputRef}
            type="file"
            accept=".docx"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
            className="hidden"
          />
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl border th-notice-err text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 th-ink-accent" />
          <span>{error}</span>
        </div>
      )}

      {sampleTemplate && (
        <div className="rounded-xl border th-border-strong th-surface-tint p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-semibold th-ink">
              <FileCheck2 className="w-4 h-4 th-ink-secondary shrink-0" />
              <span className="truncate">{sampleTemplate.fileName}</span>
            </div>
            <span className="font-mono text-[11px] th-ink-muted font-semibold tabular-nums">
              {(sampleTemplate.fileSizeBytes / 1024).toFixed(1)} KB
              {sampleTemplate.hasOriginalBinary ? ' · Exact XML Clone Ready' : ''}
            </span>
          </div>

          <div className={`grid grid-cols-2 ${compact ? 'md:grid-cols-3' : 'md:grid-cols-4'} gap-3 text-xs`}>
            <div>
              <span className="th-ink-muted block text-[11px] font-medium">Page Setup</span>
              <span className="font-semibold th-ink">
                {sampleTemplate.paperPreset} · {sampleTemplate.orientation}
              </span>
            </div>
            <div>
              <span className="th-ink-muted block text-[11px] font-medium">Primary Font</span>
              <span className="font-semibold th-ink-secondary">
                {sampleTemplate.primaryFont} ({sampleTemplate.bodyFontSizePt}pt)
              </span>
            </div>
            <div>
              <span className="th-ink-muted block text-[11px] font-medium">Tables &amp; Nested</span>
              <span className="font-semibold th-ink capitalize">
                {sampleTemplate.tableCount} tbl
                {sampleTemplate.nestedTableCount ? ` (${sampleTemplate.nestedTableCount} nested)` : ''}
                {sampleTemplate.mergedCellCount ? ` · ${sampleTemplate.mergedCellCount} merges` : ''}
              </span>
            </div>
            <div>
              <span className="th-ink-muted block text-[11px] font-medium">Slots / Breaks / Media</span>
              <span className="font-semibold th-ink-secondary">
                {sampleTemplate.totalSlotCount ?? sampleTemplate.templateSlots?.length ?? 0} slots ·{' '}
                {sampleTemplate.pageBreakCount ?? 0} breaks · {sampleTemplate.mediaCount} img
              </span>
            </div>
            <div className="col-span-2 md:col-span-4">
              <span className="th-ink-muted block text-[11px] font-medium">Detected Margins &amp; Spacing</span>
              <span className="font-mono text-[11px] th-ink">
                {formatMarginSummary(sampleTemplate.margins)} · Line {sampleTemplate.lineSpacingTwips} twips ({sampleTemplate.lineSpacingRule || 'auto'}) · Borders: {sampleTemplate.tableBorderStyle} (#{sampleTemplate.tableBorderColor})
              </span>
            </div>
          </div>

          {!compact && sampleTemplate.headerLines.length > 0 && (
            <div className="pt-2 border-t th-border text-[11px] th-ink-muted">
              <span className="font-semibold th-ink-muted">Header Text Detected: </span>
              {sampleTemplate.headerLines.join(' · ')}
            </div>
          )}

          {sampleTemplate.aiScrutinySummary && (
            <div className="pt-2 border-t th-border text-[11px] th-ink-muted whitespace-pre-wrap leading-relaxed">
              <span className="font-semibold th-ink block mb-1">AI Master Format Audit:</span>
              {sampleTemplate.aiScrutinySummary}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

