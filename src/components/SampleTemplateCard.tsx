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
            <h2 className="font-display text-base md:text-lg font-bold text-[#1E3A8A]">
              Upload Sample Output Format (.docx)
            </h2>
            <span className="text-xs font-medium text-purple-700">
              {sampleTemplate ? 'Custom Template Active' : 'Default 8-Page Template Active'}
            </span>
          </div>
          <p className="text-xs md:text-sm text-blue-950/75 leading-relaxed max-w-[70ch]">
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
            className="crystal-btn crystal-btn-purple px-4 py-2 text-xs whitespace-nowrap"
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
              <RotateCcw className="w-3.5 h-3.5" />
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
        <div className="p-3 rounded-xl border border-red-300 bg-red-50/90 text-red-900 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {sampleTemplate && (
        <div className="rounded-xl border border-purple-300/45 bg-gradient-to-br from-blue-50/80 via-purple-50/75 to-red-50/45 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[#1E3A8A]">
              <FileCheck2 className="w-4 h-4 text-purple-700 shrink-0" />
              <span className="truncate">{sampleTemplate.fileName}</span>
            </div>
            <span className="font-mono text-[11px] text-purple-800 tabular-nums">
              {(sampleTemplate.fileSizeBytes / 1024).toFixed(1)} KB
            </span>
          </div>

          <div className={`grid grid-cols-2 ${compact ? 'md:grid-cols-3' : 'md:grid-cols-4'} gap-3 text-xs`}>
            <div>
              <span className="text-purple-800/70 block text-[11px]">Page Setup</span>
              <span className="font-semibold text-[#1E3A8A]">
                {sampleTemplate.paperPreset} · {sampleTemplate.orientation}
              </span>
            </div>
            <div>
              <span className="text-purple-800/70 block text-[11px]">Primary Font</span>
              <span className="font-semibold text-[#1E3A8A]">
                {sampleTemplate.primaryFont} ({sampleTemplate.bodyFontSizePt}pt)
              </span>
            </div>
            <div>
              <span className="text-purple-800/70 block text-[11px]">Table Borders</span>
              <span className="font-semibold text-[#1E3A8A] capitalize">
                {sampleTemplate.tableBorderStyle} · {sampleTemplate.tableCount} tables
              </span>
            </div>
            <div>
              <span className="text-purple-800/70 block text-[11px]">Media / Page Nos</span>
              <span className="font-semibold text-[#1E3A8A]">
                {sampleTemplate.mediaCount} asset(s) · {sampleTemplate.hasPageNumbers ? 'Yes' : 'Added'}
              </span>
            </div>
            <div className="col-span-2 md:col-span-4">
              <span className="text-purple-800/70 block text-[11px]">Detected Margins</span>
              <span className="font-mono text-[11px] text-blue-950">
                {formatMarginSummary(sampleTemplate.margins)}
              </span>
            </div>
          </div>

          {!compact && sampleTemplate.headerLines.length > 0 && (
            <div className="pt-2 border-t border-purple-200/70 text-[11px] text-blue-950/80">
              <span className="font-semibold text-purple-900">Header Text Detected: </span>
              {sampleTemplate.headerLines.join(' · ')}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
