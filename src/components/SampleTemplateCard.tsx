import React, { useRef, useState } from 'react';
import { FileUp, FileCheck2, RotateCcw, RefreshCw, AlertTriangle } from 'lucide-react';
import {
  analyzeSampleDocx,
  formatMarginSummary,
  SampleDocxProfile,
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
  const [error, setError] = useState<string | null>(null);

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
            <h2 className="font-display text-base md:text-lg font-bold bg-gradient-to-r from-[#0284C7] via-[#7C3AED] to-[#C026D3] bg-clip-text text-transparent">
              Upload Sample Output Format (.docx)
            </h2>
            <span className={`text-xs font-semibold ${sampleTemplate ? 'text-[#15803D]' : 'text-[#A21CAF]'}`}>
              {sampleTemplate ? 'Custom Template Active' : 'Default 8-Page Template Active'}
            </span>
          </div>
          <p className="text-xs md:text-sm text-[#4C1D95]/80 leading-relaxed max-w-[70ch]">
            Upload your own sample Microsoft Word (.docx) memo to inspect its page setup, margins,
            fonts, table borders, cell spacing, headers, footers, and embedded logos. If none is
            uploaded, Reschedule with Tuhin retains the official eight-page Sammilito Islami Bank
            PLC default template.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={analyzing}
            className="crystal-btn crystal-btn-orchid px-4 py-2 text-xs whitespace-nowrap"
          >
            {analyzing ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Analyzing...</span>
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
              onClick={() => {
                setError(null);
                onSetTemplate(null);
              }}
              className="crystal-btn crystal-btn-ghost px-3 py-2 text-xs whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#0284C7]" />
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
        <div className="p-3 rounded-xl border border-red-300 bg-red-50/95 text-[#991B1B] text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-[#DC2626]" />
          <span>{error}</span>
        </div>
      )}

      {sampleTemplate && (
        <div className="rounded-xl border border-fuchsia-300/55 bg-gradient-to-br from-sky-50/80 via-fuchsia-50/75 to-green-50/75 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[#15803D]">
              <FileCheck2 className="w-4 h-4 text-[#16A34A] shrink-0" />
              <span className="truncate">{sampleTemplate.fileName}</span>
            </div>
            <span className="font-mono text-[11px] text-[#0369A1] font-semibold tabular-nums">
              {(sampleTemplate.fileSizeBytes / 1024).toFixed(1)} KB
            </span>
          </div>

          <div className={`grid grid-cols-2 ${compact ? 'md:grid-cols-3' : 'md:grid-cols-4'} gap-3 text-xs`}>
            <div>
              <span className="text-[#A21CAF] block text-[11px] font-medium">Page Setup</span>
              <span className="font-semibold text-[#4C1D95]">
                {sampleTemplate.paperPreset} · {sampleTemplate.orientation}
              </span>
            </div>
            <div>
              <span className="text-[#A21CAF] block text-[11px] font-medium">Primary Font</span>
              <span className="font-semibold text-[#0369A1]">
                {sampleTemplate.primaryFont} ({sampleTemplate.bodyFontSizePt}pt)
              </span>
            </div>
            <div>
              <span className="text-[#A21CAF] block text-[11px] font-medium">Table Borders</span>
              <span className="font-semibold text-[#15803D] capitalize">
                {sampleTemplate.tableBorderStyle} · {sampleTemplate.tableCount} tables
              </span>
            </div>
            <div>
              <span className="text-[#A21CAF] block text-[11px] font-medium">Media / Page Nos</span>
              <span className="font-semibold text-[#6D28D9]">
                {sampleTemplate.mediaCount} asset(s) · {sampleTemplate.hasPageNumbers ? 'Yes' : 'Added'}
              </span>
            </div>
            <div className="col-span-2 md:col-span-4">
              <span className="text-[#A21CAF] block text-[11px] font-medium">Detected Margins</span>
              <span className="font-mono text-[11px] text-[#0369A1]">
                {formatMarginSummary(sampleTemplate.margins)}
              </span>
            </div>
          </div>

          {!compact && sampleTemplate.headerLines.length > 0 && (
            <div className="pt-2 border-t border-fuchsia-200/70 text-[11px] text-[#4C1D95]/85">
              <span className="font-semibold text-[#A21CAF]">Header Text Detected: </span>
              {sampleTemplate.headerLines.join(' · ')}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
