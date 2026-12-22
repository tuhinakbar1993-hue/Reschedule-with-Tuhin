import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Search, Eye } from 'lucide-react';
import {
  DataOrigin,
  DiscrepancyItem,
  MissingInfoItem,
  TraceabilityEntry,
  UploadedDocument,
} from '../types/memo';

interface ExtractedLedgerProps {
  traceability: TraceabilityEntry[];
  discrepancies: DiscrepancyItem[];
  missingItems: MissingInfoItem[];
  documents: UploadedDocument[];
  onToggleDiscrepancyResolved: (id: string) => void;
  onGoToParticulars: () => void;
}

const ORIGIN_LABEL: Record<DataOrigin, string> = {
  ai_extracted: 'AI-extracted',
  ai_calculated: 'AI-calculated',
  ai_narrative: 'AI-generated narrative',
  manual: 'Manually entered',
  pending: 'Pending verification',
};

export const ExtractedLedger: React.FC<ExtractedLedgerProps> = ({
  traceability,
  discrepancies,
  missingItems,
  documents,
  onToggleDiscrepancyResolved,
  onGoToParticulars,
}) => {
  const [query, setQuery] = useState('');
  const [originFilter, setOriginFilter] = useState<'all' | DataOrigin>('all');
  const [selectedDocName, setSelectedDocName] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return traceability.filter((item) => {
      if (originFilter !== 'all' && item.origin !== originFilter) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        item.label.toLowerCase().includes(q) ||
        item.sourceDoc.toLowerCase().includes(q) ||
        item.sourceField.toLowerCase().includes(q) ||
        item.value.toLowerCase().includes(q)
      );
    });
  }, [traceability, query, originFilter]);

  const viewedDoc = selectedDocName
    ? documents.find((d) => d.name.toLowerCase() === selectedDocName.toLowerCase()) ||
      documents.find((d) => selectedDocName.toLowerCase().includes(d.name.toLowerCase()))
    : null;

  return (
    <div className="space-y-6 pb-20 animate-fade-in-up">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold th-heading-grad tracking-tight">
            Extracted Information &amp; Traceability
          </h1>
          <p className="text-sm th-ink-muted mt-1">
            Audit every extracted value back to its source document (including Other Supporting
            Documents), column heading, and total type. Review conflicts and missing items.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToParticulars}
          className="crystal-btn crystal-btn-primary px-4 py-2.5 text-sm whitespace-nowrap shrink-0"
        >
          Edit Rescheduling Particulars
        </button>
      </div>

      {discrepancies.length > 0 && (
        <section className="glass-card rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b th-notice-err">
            <h2 className="font-display text-sm font-bold th-ink flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 th-ink-accent" />
              Cross-Document Discrepancies ({discrepancies.filter((d) => !d.resolved).length} open)
            </h2>
          </div>
          <div className="divide-y th-divide">
            {discrepancies.map((d) => (
              <div key={d.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                    <span className={`font-bold ${d.resolved ? 'line-through th-ink-muted opacity-60' : 'th-ink'}`}>
                      {d.field}
                    </span>
                    <span aria-hidden="true" className="th-ink-muted">·</span>
                    <span className={`text-xs font-semibold ${d.severity === 'critical' ? 'th-ink-accent' : 'th-ink-muted'}`}>
                      {d.severity === 'critical' ? 'Critical' : d.severity === 'warning' ? 'Review required' : 'Info'}
                    </span>
                  </div>
                  <p className="text-xs th-ink-muted leading-relaxed">{d.description}</p>
                  <div className="text-xs font-mono th-ink-secondary flex flex-wrap gap-x-4 gap-y-1 pt-1">
                    <span>
                      {d.sourceA}: <strong>{d.valueA}</strong>
                    </span>
                    <span>
                      {d.sourceB}: <strong>{d.valueB}</strong>
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleDiscrepancyResolved(d.id)}
                  className={`crystal-btn px-3 py-1.5 text-xs whitespace-nowrap shrink-0 ${
                    d.resolved ? 'crystal-btn-ghost' : 'crystal-btn-purple'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{d.resolved ? 'Mark Open' : 'Mark Reviewed'}</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b th-border flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 th-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search field, value, or document..."
              className="w-full pl-9 pr-3 py-2 rounded-xl th-input text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 th-surface-tint rounded-xl border th-border">
            {(['all', 'ai_extracted', 'ai_calculated', 'ai_narrative', 'manual', 'pending'] as const).map(
              (f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setOriginFilter(f)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    originFilter === f
                      ? 'th-nav-active'
                      : 'th-nav-idle'
                  }`}
                >
                  {f === 'all' ? 'All' : ORIGIN_LABEL[f]}
                </button>
              )
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm th-ink-muted">
            No traceability records yet. Upload and analyze documents, then synthesize the memo to
            populate exact field-to-source provenance.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="th-table-head border-b th-border th-ink">
                <tr>
                  <th className="text-left px-4 py-2.5 font-semibold">Memo Field</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Extracted Value</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Source Document</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Column / Field</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Total Type</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Origin</th>
                </tr>
              </thead>
              <tbody className="divide-y th-divide">
                {filtered.map((item) => (
                  <tr key={item.id} className="th-hover-tint">
                    <td className="px-4 py-2.5 font-semibold th-ink">{item.label}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums th-ink-secondary font-semibold">
                      {item.value || '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      {item.sourceDoc ? (
                        <button
                          type="button"
                          onClick={() => setSelectedDocName(item.sourceDoc)}
                          className="inline-flex items-center gap-1 th-ink-secondary hover:opacity-80 hover:underline text-left cursor-pointer font-medium"
                        >
                          <Eye className="w-3 h-3 shrink-0" />
                          <span>{item.sourceDoc}</span>
                        </button>
                      ) : (
                        <span className="th-ink-muted">Not Provided</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 th-ink-muted">{item.sourceField || '—'}</td>
                    <td className="px-4 py-2.5 th-ink-muted font-semibold">
                      {item.sourceTotalType || '—'}
                    </td>
                    <td className="px-4 py-2.5 th-ink-secondary">{ORIGIN_LABEL[item.origin]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {missingItems.length > 0 && (
        <section className="glass-card rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b th-notice-warn">
            <h2 className="font-display text-sm font-bold th-ink">
              Missing Information Requiring Branch Confirmation ({missingItems.length})
            </h2>
          </div>
          <div className="divide-y th-divide">
            {missingItems.map((m) => (
              <div key={m.id} className="px-5 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="font-bold th-ink">{m.section}: </span>
                  <span className="th-ink-muted">{m.item}</span>
                </div>
                <span className="th-ink-accent font-semibold whitespace-nowrap">
                  {m.requiresBranchConfirmation ? 'Branch confirmation needed' : 'Optional'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {selectedDocName && (
        <div className="fixed inset-0 z-50 modal-backdrop-ivory flex items-center justify-center p-4">
          <div className="th-surface-strong rounded-2xl border th-border-strong max-w-3xl w-full max-h-[82vh] flex flex-col overflow-hidden shadow-2xl ">
            <div className="px-5 py-3.5 border-b th-border flex items-center justify-between th-table-head">
              <h3 className="font-display text-sm font-bold th-ink">
                Source: {selectedDocName}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedDocName(null)}
                className="crystal-btn crystal-btn-orange px-3 py-1 text-xs"
              >
                Close
              </button>
            </div>
            <div className="p-4 overflow-auto th-surface-strong flex-1">
              {viewedDoc?.previewDataUrl ? (
                <img
                  src={viewedDoc.previewDataUrl}
                  alt={viewedDoc.name}
                  className="max-w-full mx-auto rounded-lg border th-border bg-white"
                  referrerPolicy="no-referrer"
                />
              ) : viewedDoc?.extension === 'pdf' && viewedDoc.base64Data ? (
                <iframe
                  title={viewedDoc.name}
                  src={`data:application/pdf;base64,${viewedDoc.base64Data}`}
                  className="w-full h-[60vh] rounded-lg border th-border bg-white"
                />
              ) : viewedDoc?.extractedText ? (
                <pre className="text-xs font-mono whitespace-pre-wrap th-ink bg-white p-4 rounded-lg border th-border">
                  {viewedDoc.extractedText.slice(0, 30000)}
                </pre>
              ) : (
                <p className="text-sm th-ink-secondary py-8 text-center">
                  {viewedDoc?.summary ||
                    'Source binary is no longer held in memory. Re-upload the file to inspect the original pages.'}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
