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
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl md:text-3xl font-semibold text-[#0F1F38] tracking-tight">
            Extracted Information &amp; Traceability
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Audit every extracted value back to its source document, column heading, and total type
            (Grand Total vs. Product Total). Review cross-document discrepancies and missing items.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToParticulars}
          className="px-4 py-2.5 rounded-lg bg-[#0F1F38] hover:bg-[#1a3154] text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
        >
          Edit Rescheduling Particulars
        </button>
      </div>

      {/* Discrepancies */}
      {discrepancies.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F1F38] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Cross-Document Discrepancies ({discrepancies.filter((d) => !d.resolved).length} open)
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {discrepancies.map((d) => (
              <div key={d.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                    <span className={`font-semibold ${d.resolved ? 'line-through text-slate-400' : 'text-[#0F1F38]'}`}>
                      {d.field}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className={`text-xs font-medium ${d.severity === 'critical' ? 'text-red-700' : 'text-amber-800'}`}>
                      {d.severity === 'critical' ? 'Critical' : d.severity === 'warning' ? 'Review required' : 'Info'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{d.description}</p>
                  <div className="text-xs font-mono text-slate-700 flex flex-wrap gap-x-4 gap-y-1 pt-1">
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
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 cursor-pointer ${
                    d.resolved
                      ? 'border-slate-200 text-slate-500 hover:bg-slate-50'
                      : 'border-[#005B4A] text-[#005B4A] hover:bg-[#005B4A]/5'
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

      {/* Traceability Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search field, value, or document..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#005B4A]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'ai_extracted', 'ai_calculated', 'ai_narrative', 'manual', 'pending'] as const).map(
              (f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setOriginFilter(f)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    originFilter === f
                      ? 'bg-white text-[#0F1F38] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F1F38]'
                  }`}
                >
                  {f === 'all' ? 'All' : ORIGIN_LABEL[f]}
                </button>
              )
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No traceability records yet. Upload and analyze documents, then synthesize the memo to
            populate exact field-to-source provenance.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F8FAFC] border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left px-4 py-2.5 font-semibold">Memo Field</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Extracted Value</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Source Document</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Column / Field</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Total Type</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Origin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-medium text-[#111E32]">{item.label}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#0F1F38]">
                      {item.value || '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      {item.sourceDoc ? (
                        <button
                          type="button"
                          onClick={() => setSelectedDocName(item.sourceDoc)}
                          className="inline-flex items-center gap-1 text-[#005B4A] hover:underline text-left cursor-pointer"
                        >
                          <Eye className="w-3 h-3 shrink-0" />
                          <span>{item.sourceDoc}</span>
                        </button>
                      ) : (
                        <span className="text-slate-400">Not Provided</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{item.sourceField || '—'}</td>
                    <td className="px-4 py-2.5 text-slate-700 font-medium">
                      {item.sourceTotalType || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{ORIGIN_LABEL[item.origin]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Missing info requiring branch confirmation */}
      {missingItems.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-[#0F1F38]">
              Missing Information Requiring Branch Confirmation ({missingItems.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {missingItems.map((m) => (
              <div key={m.id} className="px-5 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#0F1F38]">{m.section}: </span>
                  <span className="text-slate-700">{m.item}</span>
                </div>
                <span className="text-slate-500 whitespace-nowrap">
                  {m.requiresBranchConfirmation ? 'Branch confirmation needed' : 'Optional'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick Source Viewer */}
      {selectedDocName && (
        <div className="fixed inset-0 z-50 bg-[#0A1526]/65 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-3xl w-full max-h-[82vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#0F1F38]">
                Source: {selectedDocName}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedDocName(null)}
                className="text-xs font-medium text-slate-600 hover:text-[#0F1F38] cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="p-4 overflow-auto bg-[#F8FAFC] flex-1">
              {viewedDoc?.previewDataUrl ? (
                <img
                  src={viewedDoc.previewDataUrl}
                  alt={viewedDoc.name}
                  className="max-w-full mx-auto rounded border border-slate-200"
                  referrerPolicy="no-referrer"
                />
              ) : viewedDoc?.extension === 'pdf' && viewedDoc.base64Data ? (
                <iframe
                  title={viewedDoc.name}
                  src={`data:application/pdf;base64,${viewedDoc.base64Data}`}
                  className="w-full h-[60vh] rounded border border-slate-200 bg-white"
                />
              ) : viewedDoc?.extractedText ? (
                <pre className="text-xs font-mono whitespace-pre-wrap bg-white p-4 rounded border border-slate-200">
                  {viewedDoc.extractedText.slice(0, 30000)}
                </pre>
              ) : (
                <p className="text-sm text-slate-500 py-8 text-center">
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
