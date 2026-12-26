import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const DOC_CATEGORIES = [
  'Rescheduling Application',
  'Customer Outstanding Report',
  'Performance / Repayment Report',
  'Latest CIB Report',
  'Latest Financial Statements',
  'Projected Financial Statements',
  'Mortgage Deeds & Property Schedules',
  'Latest Valuation Reports',
  'Branch Proposal',
  'Account Statement (Down Payment)',
  'Previous Sanction Advices',
  'Branch Visit Report',
  'Other Supporting Documents',
  'Unclassified / Needs Confirmation',
];

function formatApiError(err: unknown): { status: number; message: string } {
  const e = err as { status?: number; message?: string; code?: number };
  const msg = e?.message || String(err);
  if (msg.includes('GEMINI_API_KEY') || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'API key issue. Please check your Gemini API key in Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || e?.status === 429) {
    return {
      status: 429,
      message: 'Rate limit or quota reached. Please wait briefly and try again.',
    };
  }
  return { status: e?.status && e.status >= 400 && e.status < 600 ? e.status : 500, message: msg };
}

function extractInteractionText(interaction: {
  output_text?: string;
  steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
}): string {
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim().length > 0) {
    return interaction.output_text;
  }
  if (Array.isArray(interaction.steps)) {
    let combined = '';
    for (const step of interaction.steps) {
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const part of step.content) {
          if (part?.type === 'text' && typeof part.text === 'string') {
            combined += part.text;
          }
        }
      }
    }
    return combined;
  }
  return '';
}

function parseJsonLoose(raw: string | undefined | null): Record<string, unknown> | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return null;
  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        const sliced = JSON.parse(cleaned.slice(start, end + 1));
        return sliced && typeof sliced === 'object' ? (sliced as Record<string, unknown>) : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const e = err as { status?: number; message?: string };
      const msg = e?.message || String(err);
      const isAuth =
        msg.includes('GEMINI_API_KEY') ||
        msg.includes('API_KEY_INVALID') ||
        msg.includes('PERMISSION_DENIED') ||
        e?.status === 403;
      if (isAuth || attempt === maxRetries) {
        throw err;
      }
      const isTransient =
        e?.status === 429 ||
        (typeof e?.status === 'number' && e.status >= 500) ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('DEADLINE_EXCEEDED') ||
        msg.includes('fetch failed');
      if (!isTransient) throw err;
      const delay = 250 * Math.pow(2, attempt) + Math.floor(Math.random() * 150);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastErr;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return [];
  const results = new Array<R>(items.length);
  let nextIdx = 0;
  const workerCount = Math.max(1, Math.min(concurrency, items.length));
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (true) {
        const idx = nextIdx++;
        if (idx >= items.length) break;
        results[idx] = await worker(items[idx], idx);
      }
    })
  );
  return results;
}

type ServerUploadFile = {
  id?: string;
  fileHash?: string;
  name: string;
  mimeType: string;
  base64Data?: string;
  extractedText?: string;
  userCategory?: string;
  useServerCache?: boolean;
};

type CachedUploadFile = {
  id: string;
  name: string;
  mimeType: string;
  base64Data?: string;
  extractedText?: string;
  userCategory?: string;
  updatedAt: number;
  byteSize: number;
};

type PendingChunkUpload = {
  name: string;
  mimeType: string;
  field: 'base64Data' | 'extractedText';
  totalChunks: number;
  userCategory?: string;
  chunks: Array<string | undefined>;
  received: number;
  updatedAt: number;
};

const UPLOAD_CACHE_TTL_MS = 60 * 60 * 1000;
const MAX_CACHE_TOTAL_BYTES = 150 * 1024 * 1024;
const MAX_ANALYSIS_CACHE_ENTRIES = 250;
const MAX_SAMPLE_AUDIT_CACHE_ENTRIES = 50;
const uploadedFileCache = new Map<string, CachedUploadFile>();
const pendingChunkUploads = new Map<string, PendingChunkUpload>();
const docAnalysisCache = new Map<string, { result: Record<string, unknown>; updatedAt: number }>();
const sampleAuditCache = new Map<string, { summary: string; updatedAt: number }>();

function compactTextForPrompt(raw: string): string {
  return raw
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function getSampleCacheKey(profile: SampleTemplateInput): string {
  return [
    profile.fileName || '',
    profile.tableSchemas?.length || 0,
    profile.nestedTableCount || 0,
    profile.mergedCellCount || 0,
    profile.sectionCount || 0,
    profile.pageBreakCount || 0,
  ].join('|');
}

function pruneUploadCache() {
  const now = Date.now();
  for (const [id, entry] of uploadedFileCache.entries()) {
    if (now - entry.updatedAt > UPLOAD_CACHE_TTL_MS) {
      uploadedFileCache.delete(id);
    }
  }
  for (const [key, pending] of pendingChunkUploads.entries()) {
    if (now - pending.updatedAt > UPLOAD_CACHE_TTL_MS) {
      pendingChunkUploads.delete(key);
    }
  }
  for (const [key, entry] of docAnalysisCache.entries()) {
    if (now - entry.updatedAt > UPLOAD_CACHE_TTL_MS) {
      docAnalysisCache.delete(key);
    }
  }
  if (docAnalysisCache.size > MAX_ANALYSIS_CACHE_ENTRIES) {
    const oldest = Array.from(docAnalysisCache.entries()).sort((a, b) => a[1].updatedAt - b[1].updatedAt);
    for (const [k] of oldest.slice(0, docAnalysisCache.size - MAX_ANALYSIS_CACHE_ENTRIES)) {
      docAnalysisCache.delete(k);
    }
  }
  for (const [key, entry] of sampleAuditCache.entries()) {
    if (now - entry.updatedAt > UPLOAD_CACHE_TTL_MS) {
      sampleAuditCache.delete(key);
    }
  }
  if (sampleAuditCache.size > MAX_SAMPLE_AUDIT_CACHE_ENTRIES) {
    const oldest = Array.from(sampleAuditCache.entries()).sort((a, b) => a[1].updatedAt - b[1].updatedAt);
    for (const [k] of oldest.slice(0, sampleAuditCache.size - MAX_SAMPLE_AUDIT_CACHE_ENTRIES)) {
      sampleAuditCache.delete(k);
    }
  }
  let totalBytes = 0;
  for (const entry of uploadedFileCache.values()) {
    totalBytes += entry.byteSize;
  }
  if (totalBytes > MAX_CACHE_TOTAL_BYTES) {
    const oldest = Array.from(uploadedFileCache.values()).sort((a, b) => a.updatedAt - b.updatedAt);
    for (const entry of oldest) {
      if (totalBytes <= MAX_CACHE_TOTAL_BYTES) break;
      uploadedFileCache.delete(entry.id);
      totalBytes -= entry.byteSize;
    }
  }
}

function resolveServerFiles(files: ServerUploadFile[] = []): ServerUploadFile[] {
  pruneUploadCache();
  return files.map((f) => {
    if (!f.id) return f;
    const cached = uploadedFileCache.get(f.id);
    if (!cached) return f;
    cached.updatedAt = Date.now();
    return {
      ...f,
      name: f.name || cached.name,
      mimeType: f.mimeType || cached.mimeType,
      userCategory: f.userCategory || cached.userCategory,
      base64Data: f.base64Data || cached.base64Data,
      extractedText: f.extractedText || cached.extractedText,
    };
  });
}

function selectFilesForSynthesis(
  resolvedFiles: ServerUploadFile[],
  docAnalyses: Array<Record<string, unknown>>
): ServerUploadFile[] {
  const richlyAnalyzedIds = new Set(
    docAnalyses
      .filter((a) => {
        const hasValidId = typeof a.fileId === 'string';
        const hasSummary =
          typeof a.summary === 'string' &&
          a.summary.trim().length > 20 &&
          !a.summary.startsWith('Partial scrutiny notice:');
        const findingsCount = Array.isArray(a.keyFinancialFindings) ? a.keyFinancialFindings.length : 0;
        return hasValidId && hasSummary && findingsCount >= 2;
      })
      .map((a) => String(a.fileId))
  );

  const MAX_SYNTH_BINARY_CHARS = 8 * 1024 * 1024;
  let binaryBudgetUsed = 0;
  const selected: ServerUploadFile[] = [];

  for (const f of resolvedFiles) {
    if (f.extractedText && f.extractedText.trim().length > 0) {
      selected.push({ ...f, base64Data: undefined });
      continue;
    }
    if (f.base64Data && !richlyAnalyzedIds.has(f.id || '')) {
      if (binaryBudgetUsed + f.base64Data.length <= MAX_SYNTH_BINARY_CHARS) {
        binaryBudgetUsed += f.base64Data.length;
        selected.push(f);
      }
    }
  }
  return selected;
}

type SampleTemplateSlotInput = {
  slotId: string;
  kind?: string;
  originalText: string;
  isPlaceholder?: boolean;
  context?: string;
  sectionHeading?: string;
  rowLabel?: string;
  colHeader?: string;
  nestedDepth?: number;
};

type SampleTemplateInput = {
  id?: string;
  fileName?: string;
  summaryText?: string;
  headerLines?: string[];
  footerLines?: string[];
  detectedHeadings?: string[];
  sectionSequence?: string[];
  tableSchemas?: Array<{
    index: number;
    rows: number;
    cols: number;
    headerCells: string[];
    rowLabels: string[];
    gridColWidths?: number[];
    nestedTableCount?: number;
    mergedCellCount?: number;
    depth?: number;
  }>;
  blueprintExcerpt?: string;
  aiScrutinySummary?: string;
  fontStylesSummary?: string;
  alignmentProfile?: string;
  shadingColors?: string[];
  nestedTableCount?: number;
  mergedCellCount?: number;
  pageBreakCount?: number;
  sectionCount?: number;
  templateSlots?: SampleTemplateSlotInput[];
};

function buildMasterTemplateDirective(
  sampleTemplateProfile?: SampleTemplateInput | null,
  sampleBlueprint?: string,
  sampleTemplateSummary?: string
): string {
  const parts: string[] = [];
  if (sampleBlueprint && sampleBlueprint.trim()) {
    parts.push(sampleBlueprint.trim());
  } else if (sampleTemplateProfile?.fileName) {
    parts.push(`MASTER SAMPLE OUTPUT TEMPLATE: "${sampleTemplateProfile.fileName}"`);
    if (sampleTemplateProfile.summaryText) {
      parts.push(`Layout & Formatting DNA: ${sampleTemplateProfile.summaryText}`);
    }
    if (sampleTemplateProfile.fontStylesSummary) {
      parts.push(`Typography & Styles: ${sampleTemplateProfile.fontStylesSummary}`);
    }
    if (sampleTemplateProfile.alignmentProfile) {
      parts.push(`Paragraph Alignment Profile: ${sampleTemplateProfile.alignmentProfile}`);
    }
    if (sampleTemplateProfile.shadingColors?.length) {
      parts.push(`Table Shading Colors: ${sampleTemplateProfile.shadingColors.join(', ')}`);
    }
    if (sampleTemplateProfile.headerLines?.length) {
      parts.push(`Header Lines: ${sampleTemplateProfile.headerLines.join(' | ')}`);
    }
    if (sampleTemplateProfile.footerLines?.length) {
      parts.push(`Footer Lines: ${sampleTemplateProfile.footerLines.join(' | ')}`);
    }
    if (sampleTemplateProfile.aiScrutinySummary) {
      parts.push(`AI Master Structural Audit:\n${sampleTemplateProfile.aiScrutinySummary}`);
    }
    const seq = sampleTemplateProfile.sectionSequence?.length
      ? sampleTemplateProfile.sectionSequence
      : sampleTemplateProfile.detectedHeadings;
    if (seq?.length) {
      parts.push(`Mandatory Exact Section Sequence:\n${seq.map((s, i) => `${i + 1}. ${s}`).join('\n')}`);
    }
    if (sampleTemplateProfile.tableSchemas?.length) {
      const tblDesc = sampleTemplateProfile.tableSchemas
        .slice(0, 35)
        .map(
          (tb) =>
            `Table #${tb.index}${tb.depth ? ` [Nested d${tb.depth}]` : ''} (${tb.rows}x${tb.cols}${tb.mergedCellCount ? `, ${tb.mergedCellCount} merges` : ''}${tb.nestedTableCount ? `, ${tb.nestedTableCount} nested` : ''}): headers=[${tb.headerCells.join(' | ')}]${tb.rowLabels.length ? `; rows=[${tb.rowLabels.slice(0, 12).join(', ')}]` : ''}`
        )
        .join('\n');
      parts.push(`Table & Nested Table Structures:\n${tblDesc}`);
    }
    if (sampleTemplateProfile.blueprintExcerpt && !sampleTemplateProfile.aiScrutinySummary) {
      parts.push(`Sample Full Structure/Content Excerpt:\n${sampleTemplateProfile.blueprintExcerpt.slice(0, 9000)}`);
    }
  } else if (sampleTemplateSummary) {
    parts.push(`MASTER SAMPLE OUTPUT REFERENCE: ${sampleTemplateSummary}`);
  }

  if (parts.length === 0) {
    return `MASTER TEMPLATE: Official 8-page Sammilito Islami Bank PLC (Union Bank Unit, SAMD) Investment Committee Rescheduling Memo covering all 26 numbered sections, tables, nested tables, headings, clauses, and signatory block.`;
  }

  return `=== STEP 0 — MANDATORY MASTER SAMPLE FORMAT AUDIT (HIGHEST PRIORITY) ===
The uploaded default Investment Committee (IC) Memo sample below is the AUTHORITATIVE MASTER FORMATTING TEMPLATE & MANDATORY OUTPUT STANDARD.
You MUST replicate its exact layout, page size, orientation, margins, headers, footers, page numbering, font family/sizes/styles, alignment, indentation, line spacing, heading hierarchy, numbering, bullets, section sequence, table dimensions, column widths, merged cells, nested tables, borders, shading, and pagination.
Do NOT redesign, simplify, modernize, rearrange, or invent a new layout. Replace placeholder/illustrative content with verified client data extracted from ALL uploaded documents while preserving original formatting structure verbatim.
${parts.join('\n\n')}
=== END MASTER SAMPLE FORMAT REFERENCE ===`;
}

function buildInputBlocks(
  files: ServerUploadFile[],
  instructionText: string,
  masterTemplateText?: string
): Array<Record<string, unknown>> {
  const blocks: Array<Record<string, unknown>> = [];

  if (masterTemplateText && masterTemplateText.trim().length > 0) {
    blocks.push({
      type: 'text',
      text: masterTemplateText.trim(),
    });
  }

  for (const f of files) {
    blocks.push({
      type: 'text',
      text: `--- DOCUMENT: ${f.name} (MIME: ${f.mimeType}${f.userCategory ? `, User Tag: ${f.userCategory}` : ''}) ---`,
    });

    if (f.extractedText && f.extractedText.trim().length > 0) {
      blocks.push({
        type: 'text',
        text: compactTextForPrompt(f.extractedText).slice(0, 150000),
      });
    } else if (f.base64Data && (f.mimeType === 'application/pdf' || f.mimeType.startsWith('image/'))) {
      blocks.push({
        type: f.mimeType === 'application/pdf' ? 'document' : 'image',
        mime_type: f.mimeType,
        data: f.base64Data,
      });
    } else {
      blocks.push({
        type: 'text',
        text: `[File "${f.name}" had no extractable text or supported binary content. Do not invent facts from it.]`,
      });
    }
  }

  blocks.push({ type: 'text', text: instructionText });
  return blocks;
}

async function scrutinizeSampleTemplate(
  ai: GoogleGenAI,
  sampleTemplateProfile: SampleTemplateInput
): Promise<string> {
  pruneUploadCache();
  const cacheKey = getSampleCacheKey(sampleTemplateProfile);
  const cached = sampleAuditCache.get(cacheKey);
  if (cached) {
    cached.updatedAt = Date.now();
    return cached.summary;
  }

  const masterRef = buildMasterTemplateDirective(sampleTemplateProfile);
  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: [
        {
          type: 'text',
          text: `${masterRef}

Perform a comprehensive, page-by-page structural & formatting audit of this uploaded default Investment Committee (IC) Memo sample template BEFORE processing client documents.
Provide a crisp, authoritative master blueprint (max 420 words) covering:
1. Exact page setup (paper size, orientation, margins, sections, explicit page breaks, headers, footers, page numbering).
2. Exact typography & visual conventions (font family, body/heading sizes, bold/italic/underline, alignment, indentation, line spacing, borders, shading colors).
3. Complete ordered sequence of every heading, subheading, numbered section, paragraph block, schedule, and annexure.
4. Every table and nested table (dimensions, merged cells, column headers, row labels, total rows, dynamic repeating rows).
5. All placeholder / illustrative fields to replace vs. static regulatory/institutional wording that must stay untouched verbatim.
Return plain text only.`,
        },
      ],
      system_instruction:
        'You are an expert banking document-architecture and OOXML formatting auditor. Inspect the uploaded Investment Committee (IC) Memo template thoroughly as the mandatory master replication standard. Never invent or omit sections, tables, or nested tables.',
      generation_config: { thinking_level: 'low' },
      store: false,
    })
  );
  const summary = extractInteractionText(interaction).trim();
  if (summary) {
    sampleAuditCache.set(cacheKey, { summary, updatedAt: Date.now() });
  }
  return summary;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
});

app.post('/api/documents/upload-chunk', (req, res) => {
  try {
    pruneUploadCache();
    const {
      fileId,
      name,
      mimeType,
      field = 'base64Data',
      chunkIndex,
      totalChunks,
      data,
      userCategory,
    } = req.body as {
      fileId?: string;
      name?: string;
      mimeType?: string;
      field?: 'base64Data' | 'extractedText';
      chunkIndex?: number;
      totalChunks?: number;
      data?: string;
      userCategory?: string;
    };

    if (
      !fileId ||
      typeof fileId !== 'string' ||
      typeof chunkIndex !== 'number' ||
      typeof totalChunks !== 'number' ||
      totalChunks < 1 ||
      chunkIndex < 0 ||
      chunkIndex >= totalChunks ||
      typeof data !== 'string'
    ) {
      res.status(400).json({ error: 'Invalid upload chunk payload.' });
      return;
    }

    const safeField: 'base64Data' | 'extractedText' =
      field === 'extractedText' ? 'extractedText' : 'base64Data';
    const pendingKey = `${fileId}:${safeField}`;

    let pending = pendingChunkUploads.get(pendingKey);
    if (!pending || pending.totalChunks !== totalChunks) {
      pending = {
        name: name || fileId,
        mimeType: mimeType || 'application/octet-stream',
        field: safeField,
        totalChunks,
        userCategory,
        chunks: new Array<string | undefined>(totalChunks),
        received: 0,
        updatedAt: Date.now(),
      };
      pendingChunkUploads.set(pendingKey, pending);
    }

    if (pending.chunks[chunkIndex] === undefined) {
      pending.received += 1;
    }
    pending.chunks[chunkIndex] = data;
    pending.updatedAt = Date.now();

    if (pending.received < pending.totalChunks) {
      res.json({ ok: true, complete: false, fileId, received: pending.received, totalChunks });
      return;
    }

    const assembled = pending.chunks.join('');
    pendingChunkUploads.delete(pendingKey);

    const existing = uploadedFileCache.get(fileId);
    const updated: CachedUploadFile = {
      id: fileId,
      name: name || pending.name || existing?.name || fileId,
      mimeType: mimeType || pending.mimeType || existing?.mimeType || 'application/octet-stream',
      userCategory: userCategory || pending.userCategory || existing?.userCategory,
      base64Data: safeField === 'base64Data' ? assembled : existing?.base64Data,
      extractedText: safeField === 'extractedText' ? assembled : existing?.extractedText,
      updatedAt: Date.now(),
      byteSize:
        (safeField === 'base64Data' ? assembled.length : existing?.base64Data?.length || 0) +
        (safeField === 'extractedText' ? assembled.length : existing?.extractedText?.length || 0),
    };
    uploadedFileCache.set(fileId, updated);
    pruneUploadCache();

    res.json({ ok: true, complete: true, fileId });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.delete('/api/documents/cache/:fileId', (req, res) => {
  const { fileId } = req.params;
  if (fileId) {
    uploadedFileCache.delete(fileId);
    pendingChunkUploads.delete(`${fileId}:base64Data`);
    pendingChunkUploads.delete(`${fileId}:extractedText`);
  }
  res.json({ ok: true });
});

app.post('/api/sample/scrutinize', async (req, res) => {
  try {
    const { sampleTemplateProfile } = req.body as {
      sampleTemplateProfile?: SampleTemplateInput;
    };
    if (!sampleTemplateProfile || !sampleTemplateProfile.fileName) {
      res.status(400).json({ error: 'Sample template profile is required.' });
      return;
    }
    const ai = getGeminiClient();
    const aiScrutinySummary = await scrutinizeSampleTemplate(ai, sampleTemplateProfile);
    res.json({ aiScrutinySummary });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/documents/analyze', async (req, res) => {
  const startedAt = Date.now();
  try {
    const { files, sampleTemplateProfile, sampleBlueprint } = req.body as {
      files: ServerUploadFile[];
      sampleTemplateProfile?: SampleTemplateInput;
      sampleBlueprint?: string;
    };

    if (!Array.isArray(files) || files.length === 0) {
      res.json({ results: [], sampleScrutinySummary: sampleTemplateProfile?.aiScrutinySummary || '', timingMs: 0 });
      return;
    }

    const resolvedFiles = resolveServerFiles(files);
    const ai = getGeminiClient();

    // Prioritize sample output scrutiny first when a sample template is provided without an AI briefing yet
    let sampleScrutinySummary = sampleTemplateProfile?.aiScrutinySummary || '';
    if (sampleTemplateProfile?.fileName && !sampleScrutinySummary) {
      try {
        sampleScrutinySummary = await scrutinizeSampleTemplate(ai, sampleTemplateProfile);
      } catch {
        // Non-fatal: continue with deterministic OOXML blueprint extracted client-side
      }
    }

    const masterTemplateText = buildMasterTemplateDirective(
      sampleTemplateProfile ? { ...sampleTemplateProfile, aiScrutinySummary: sampleScrutinySummary } : undefined,
      sampleBlueprint
    );

    // Bulk parallel batch scrutiny across all uploaded documents (up to 10 concurrent) with result caching
    const templateCacheTag = sampleTemplateProfile?.id || 'default';
    const results = await mapWithConcurrency(resolvedFiles, 10, async (file) => {
      try {
        const analysisCacheKey = file.fileHash ? `${file.fileHash}:${templateCacheTag}` : '';
        if (analysisCacheKey) {
          const cached = docAnalysisCache.get(analysisCacheKey);
          if (cached) {
            cached.updatedAt = Date.now();
            return {
              ...cached.result,
              fileId: file.id,
              fileName: file.name,
              fromCache: true,
            };
          }
        }

        const prompt = `You are a senior Bangladeshi Islamic banking investment analyst scrutinizing supporting document "${file.name}" for the master Investment Committee (IC) Memo sample format above.

Examine EVERY page, table, nested table, footnote, and legible annotation of "${file.name}" thoroughly (Grand Total vs Product Total distinctions, dates, account/deal numbers, Branch Proposal claims, repayment history, installment schedules, classification status, collateral deeds, surveyor valuations, legal notices, audit remarks, financial ratios, and regulatory circular references).

Classify it strictly into ONE of these exact categories:
${DOC_CATEGORIES.map((c) => `- ${c}`).join('\n')}

Exhaustive extraction rules:
- Customer Outstanding Reports contain "Princ Out", "Charge", "Profit Out", "Compensation", "Unapplied Pro", "NET Out", and Grand Total rows.
- Performance / Repayment Reports contain "Product Name", "Recovery Amt.", "Product Total", "Customer Total", overdue/installment amounts, and report "as on" date.
- Latest Valuation Reports contain Market Value (MV) and Forced Sale Value (FSV) assessments by Branch, Enlisted Surveyor, and AV Cell, plus valuation dates and property descriptions.
- Mortgage Deeds & Property Schedules contain deed numbers, owner names, mouza, khatian (CS/SA/RS/BS), dag numbers, land area, schedule labels, and boundaries.
- Branch Proposals contain proposed rescheduling terms, tenure, installment/EMI, gestation, profit/rent rate, down payment, limits (Original / RSD), justification, classification history, legal/CIB/audit claims, recovery outlook, and branch recommendation — extract ALL claims thoroughly for cross-verification!
- Account Statement (Down Payment) shows transactions, account number, balance as on date, and explicit deposit/earmark evidence (distinguish closing balance from confirmed deposit!).
- Financial Statements & Projections: capture audit status, audit firm, dates, sales, gross/net profit, assets, liabilities, equity, operating/investing/financing cash flows, DSCR/repayment capacity, and proposed EMI.
- Other Supporting Documents includes ANY extra relevant records (legal notices, court orders, audit replies, regulatory letters, trade licenses, TIN/BIN/RJSC certificates, IRC/ERC, fire/environment certificates, credit rating reports, insurance policies, personal guarantees, director profiles, board resolutions, sister concern exposures, memos).
- Populate \`keyFinancialFindings\` richly (all significant figures, dates, ratios, limits, valuations, circular references, and statuses) and map EVERY relevant memo section (Sections 1–26 or sample headings) in \`multiSectionRelevance\`.
- Never fabricate or guess numbers that are not clearly present. Preserve exact raw BDT numbers and note units (BDT vs Million BDT vs Lakh).

Return valid JSON matching the requested schema.`;

        const inputBlocks = buildInputBlocks([file], prompt, masterTemplateText);

        const interaction = await withRetry(() =>
          ai.interactions.create({
            model: 'gemini-3.5-flash-lite',
            input: inputBlocks as never,
            system_instruction:
              'You are a fast, accurate banking document scrutiny analyst. Map verified documentary facts to the master sample output template. Never invent values. Flag unreadable pages, missing totals, or ambiguous categories.',
            generation_config: { thinking_level: 'minimal' },
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  detectedCategory: { type: 'string' },
                  confidence: { type: 'number', description: '0 to 100 confidence percentage' },
                  needsCategoryConfirmation: { type: 'boolean' },
                  documentDate: { type: 'string' },
                  pageCountDetected: { type: 'string' },
                  relevantPages: { type: 'array', items: { type: 'string' } },
                  customerName: { type: 'string' },
                  accountNumbers: { type: 'array', items: { type: 'string' } },
                  branchName: { type: 'string' },
                  currencyUnitDetected: { type: 'string' },
                  keyFinancialFindings: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        label: { type: 'string' },
                        value: { type: 'string' },
                        sourceField: { type: 'string' },
                        totalType: { type: 'string' },
                        pageRef: { type: 'string' },
                      },
                      required: ['label', 'value'],
                    },
                  },
                  missingOrUnreadable: { type: 'array', items: { type: 'string' } },
                  summary: { type: 'string' },
                  multiSectionRelevance: { type: 'array', items: { type: 'string' } },
                },
                required: [
                  'detectedCategory',
                  'confidence',
                  'needsCategoryConfirmation',
                  'summary',
                  'keyFinancialFindings',
                  'missingOrUnreadable',
                ],
              },
            },
          })
        );

        const parsed = parseJsonLoose(extractInteractionText(interaction)) || {
          detectedCategory: file.userCategory || 'Unclassified / Needs Confirmation',
          confidence: 0,
          needsCategoryConfirmation: true,
          summary: (extractInteractionText(interaction) || '').slice(0, 400) || 'Document analyzed with limited structured fields.',
          keyFinancialFindings: [],
          missingOrUnreadable: ['Could not parse structured extraction JSON cleanly — requires confirmation.'],
        };

        const resultRecord = {
          fileId: file.id,
          fileName: file.name,
          ...parsed,
        };
        if (analysisCacheKey && (parsed as Record<string, unknown>).confidence !== 0) {
          docAnalysisCache.set(analysisCacheKey, {
            result: resultRecord,
            updatedAt: Date.now(),
          });
        }
        return resultRecord;
      } catch (fileErr) {
        const formatted = formatApiError(fileErr);
        // Never abort the whole batch for a single file error unless API key is invalid
        if (formatted.status === 403) throw fileErr;
        return {
          fileId: file.id,
          fileName: file.name,
          detectedCategory: file.userCategory || 'Unclassified / Needs Confirmation',
          confidence: 0,
          needsCategoryConfirmation: true,
          summary: `Partial scrutiny notice: ${formatted.message}`,
          keyFinancialFindings: [],
          missingOrUnreadable: [`Requires re-extraction or manual confirmation (${formatted.message})`],
        };
      }
    });

    res.json({
      results,
      sampleScrutinySummary,
      timingMs: Date.now() - startedAt,
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/memo/synthesize', async (req, res) => {
  const startedAt = Date.now();
  try {
    const {
      files = [],
      docAnalyses = [],
      lockedSections = [],
      sampleTemplateSummary,
      sampleTemplateProfile,
      sampleBlueprint,
      currentMemo,
    } = req.body as {
      files?: ServerUploadFile[];
      docAnalyses?: Array<Record<string, unknown>>;
      lockedSections?: string[];
      sampleTemplateSummary?: string;
      sampleTemplateProfile?: SampleTemplateInput;
      sampleBlueprint?: string;
      currentMemo?: Record<string, unknown>;
    };

    const resolvedFiles = resolveServerFiles(files);
    const synthesisFiles = selectFilesForSynthesis(
      resolvedFiles,
      Array.isArray(docAnalyses) ? docAnalyses : []
    );

    const ai = getGeminiClient();

    // Step 0: Prioritize master sample output template scrutiny
    let sampleScrutinySummary = sampleTemplateProfile?.aiScrutinySummary || '';
    if (sampleTemplateProfile?.fileName && !sampleScrutinySummary) {
      try {
        sampleScrutinySummary = await scrutinizeSampleTemplate(ai, sampleTemplateProfile);
      } catch {
        // Proceed smoothly with OOXML blueprint
      }
    }

    const masterTemplateText = buildMasterTemplateDirective(
      sampleTemplateProfile ? { ...sampleTemplateProfile, aiScrutinySummary: sampleScrutinySummary } : undefined,
      sampleBlueprint,
      sampleTemplateSummary
    );

    const analysesDigest =
      Array.isArray(docAnalyses) && docAnalyses.length > 0
        ? JSON.stringify(docAnalyses, null, 2).slice(0, 120000)
        : 'No pre-analyzed document summaries available.';

    const existingHeaderContext = currentMemo
      ? JSON.stringify(
          {
            header: currentMemo.header,
            mainTable: currentMemo.mainTable,
            downPayment: currentMemo.downPayment,
            clientParticulars: currentMemo.clientParticulars,
          },
          null,
          2
        ).slice(0, 10000)
      : '';

    const sharedCoreRules = `MANDATORY INVESTMENT COMMITTEE (IC) MEMO PREPARATION RULES:
1. ROLE & STANDARD: Act as an expert banking investment analyst and professional Investment Committee (IC) Memo preparer specializing in Islamic banking investment rescheduling (HPSM, Bai-Muajjal, MPI-TR, Baim-CMSME, BRPD & DOS circulars). Use formal, institutional, evidence-based banking language and sound financial analysis throughout.
2. EXACT MASTER SAMPLE FORMAT: Follow the uploaded default IC Memo sample's exact structure, sections, headings, sequence, tables, nested tables, rows, columns, and formatting presentation verbatim. Do NOT redesign or simplify.
3. SEARCH ALL UPLOADED SOURCES BEFORE MARKING UNAVAILABLE: Do NOT leave any applicable field blank merely because information is scattered across multiple documents. Exhaustively search the Branch Proposal, Client Application, Outstanding Report, Performance/Repayment Report, CIB Report, Financial Statements, Projected Financials, Mortgage Deeds, Valuation Reports, Account Statement, Previous Sanction Advices, Branch Visit Report, and ALL Other Supporting Documents before determining any item is unavailable.
4. BRANCH PROPOSAL CROSS-VERIFICATION & RECONCILIATION: Cross-check EVERY claim, limit, date, tenure, gestation, down payment, installment, classification status, CIB figure, legal action, audit objection, security valuation, coverage ratio, and recommendation across ALL uploaded sources. Reconcile using Source Priority: Official system/regulatory report > Latest audited/surveyor report > Branch Proposal > Previous sanction advices > Other supporting documents. Record EVERY conflict in \`discrepancies\`.
5. MANDATORY CONSISTENCY ACROSS SECTIONS: Ensure exact numerical and factual alignment across all sections for investment amounts, outstanding liabilities, classification status, repayment history, proposed rescheduling terms, installment amounts (EMI), collateral values (MV/FSV), security coverage %, down payment required/paid, and recovery outlook.
6. MANDATORY COMPLETE OUTPUT & ZERO FABRICATION: ALWAYS populate every applicable key, paragraph, table, nested table, and schedule. NEVER fabricate financial figures, dates, case numbers, credit ratings, or committee decisions. For genuinely missing numeric/monetary fields use "". For genuinely missing non-numeric text/status/narrative/date fields explicitly state "Not Available" or "Requires Confirmation" with the specific source document needed.
7. UNIT RULE: Return exact raw monetary values from the documents and set \`inputMonetaryUnit\` accurately to "BDT", "Lakh", or "Million". Never guess units.
8. MANDATORY BLANK CELLS: \`gestationRent\`, \`unchargedProfitIBB\`, and \`repaymentTillDateRsd\` stay "" (blank).
${lockedSections.length > 0 ? `Do not overwrite user-locked sections: ${lockedSections.join(', ')}` : ''}

Pre-extracted document analyses (ALL uploaded files):
${analysesDigest}
${existingHeaderContext ? `\nExisting draft context:\n${existingHeaderContext}` : ''}
${files.length === 0 ? '\nNOTE: No source file binaries/text were attached in this request. Still generate the COMPLETE structured JSON schema using existing context and marking all unverified critical fields explicitly as "Not Available" or "Requires Confirmation" with zero fabricated figures.' : ''}`;

    const systemInstruction =
      'You are an expert senior banking investment analyst and professional Investment Committee (IC) Memo preparer at Sammilito Islami Bank PLC specializing in Islamic banking investment rescheduling. Return ONLY valid JSON matching the exact requested schema. Exhaustively cross-check every uploaded document, ensure complete cross-section consistency, preserve the uploaded master sample format exactly, apply formal institutional banking terminology, never fabricate figures or dates, and clearly identify genuinely missing information.';

    const batchAPrompt = `${sharedCoreRules}

TASK (BATCH A — Core Quantitative, Branch Proposal Verification, Liabilities, CIB, Legal, Audit, Security, Valuation & Sanctions):
Apply exact mapping:
- \`mainTable.mode\`: Performance Report "Product Name" (or Branch Proposal if missing).
- \`mainTable.asOnDate\`: Performance Report "as on" date (NOT today's computer date).
- \`mainTable.principalOS/Rsd\`: Customer Outstanding Report -> Grand Total "Princ Out".
- \`mainTable.chargesOS/Rsd\`: Customer Outstanding Report -> Grand Total "Charge".
- \`mainTable.chargedProfitOS/Rsd\`: Customer Outstanding Report -> Grand Total "Profit Out".
- \`mainTable.compensationOS/Rsd\`: Customer Outstanding Report -> Grand Total "Compensation".
- \`mainTable.unchargedCompensationOS/Rsd\`: Customer Outstanding Report -> Grand Total "Unapplied Pro".
- \`mainTable.repaymentTillDateOS\`: Performance Report -> Product Total (NOT Grand Total!) "Recovery Amt.".
- \`mainTable.grandTotalOS/Rsd\`: Customer Outstanding Report -> Grand Total "NET Out".
- \`mainTable.securityMV/FSV\`: Latest applicable surveyor Valuation Report (no double counting).
- \`downPayment\`: Separate required amount (Branch Proposal/BRPD) from evidenced deposit (Account Statement). Flag \`isBalanceOnlyNotDeposited: true\` if only closing balance appears.
- Do NOT invent CIB figures, legal case numbers, audit dates, or prior sanction dates.

Return ONLY valid JSON:
{
  "inputMonetaryUnit": "BDT" | "Million" | "Lakh",
  "header": {
    "memoTag": "......Rescheduling",
    "agendaNo": "",
    "bodMemoNo": "2026/",
    "date": "",
    "accountName": "",
    "branchName": "",
    "reschedulingOrdinal": "1st/2nd/3rd time Rescheduling or Special Rescheduling",
    "facilityMode": "",
    "accountNo": "",
    "brpdCircularNo": "",
    "brpdCircularDate": "",
    "subsequentAmendments": "",
    "conversionMode": ""
  },
  "mainTable": {
    "mode": "", "limitOriginal": "", "limitRsd": "", "asOnDate": "",
    "principalOS": "", "principalRsd": "", "chargesOS": "", "chargesRsd": "",
    "chargedProfitOS": "", "chargedProfitRsd": "", "compensationOS": "", "compensationRsd": "",
    "unchargedCompensationOS": "", "unchargedCompensationRsd": "",
    "repaymentTillDateOS": "", "grandTotalOS": "", "grandTotalRsd": "",
    "securityMV": "", "securityFSV": "", "remarksNote": ""
  },
  "downPayment": {
    "requiredAmount": "", "paidAmount": "", "asOnDate": "", "accountNo": "",
    "evidenceNote": "", "isBalanceOnlyNotDeposited": false, "basisAmountForPercent": ""
  },
  "liabilityAsOnDate": "",
  "liabilityPositions": [
    { "concernName": "", "mode": "", "limit": "", "outstanding": "", "validity": "", "overdue": "", "recovery": "", "category": "Funded" }
  ],
  "cib": {
    "reportDate": "", "remarks": "",
    "rows": {
      "STD": { "sibBorrower": "", "sibGuarantor": "", "otherBorrower": "", "otherGuarantor": "" },
      "SMA": { "sibBorrower": "", "sibGuarantor": "", "otherBorrower": "", "otherGuarantor": "" },
      "SS": { "sibBorrower": "", "sibGuarantor": "", "otherBorrower": "", "otherGuarantor": "" },
      "DF": { "sibBorrower": "", "sibGuarantor": "", "otherBorrower": "", "otherGuarantor": "" },
      "BL": { "sibBorrower": "", "sibGuarantor": "", "otherBorrower": "", "otherGuarantor": "" },
      "Willful Default (WD)": { "sibBorrower": "", "sibGuarantor": "", "otherBorrower": "", "otherGuarantor": "" },
      "Write-Off": { "sibBorrower": "", "sibGuarantor": "", "otherBorrower": "", "otherGuarantor": "" },
      "Non-Funded": { "sibBorrower": "", "sibGuarantor": "", "otherBorrower": "", "otherGuarantor": "" },
      "Stay Order": { "sibBorrower": "", "sibGuarantor": "", "otherBorrower": "", "otherGuarantor": "" }
    }
  },
  "legalActions": [
    { "caseType": "", "caseNo": "", "filingDate": "", "amount": "", "previousDate": "", "nextDate": "", "presentStatus": "" }
  ],
  "auditStatus": [
    { "authority": "IC & CD", "lastDate": "", "objectionStatus": "", "objections": "", "branchReply": "" },
    { "authority": "DBI, Bangladesh Bank", "lastDate": "", "objectionStatus": "", "objections": "", "branchReply": "" },
    { "authority": "DOS, Bangladesh Bank", "lastDate": "", "objectionStatus": "", "objections": "", "branchReply": "" },
    { "authority": "BFIU, Bangladesh Bank", "lastDate": "", "objectionStatus": "", "objections": "", "branchReply": "" },
    { "authority": "BRD, Bangladesh Bank", "lastDate": "", "objectionStatus": "", "objections": "", "branchReply": "" },
    { "authority": "ACC(Anti-Corruption Commission)", "lastDate": "", "objectionStatus": "", "objections": "", "branchReply": "" }
  ],
  "primarySecurity": {
    "stockDate": "", "stockValue": "", "machineryValue": "", "assignmentBillsValue": "", "marginDate": "", "marginValue": ""
  },
  "valuationMeta": {
    "origBranchDate": "", "origSurveyorDate": "", "presBranchDate": "", "presSurveyorDate": "", "presAvcDate": "", "machineryListNote": "", "chequesCount": ""
  },
  "valuationRows": [
    { "schedule": "Schedule-01", "origBranchMV": "", "origBranchFSV": "", "origSurveyorMV": "", "origSurveyorFSV": "", "presBranchMV": "", "presBranchFSV": "", "presSurveyorMV": "", "presSurveyorFSV": "", "presAvcMV": "", "presAvcFSV": "" },
    { "schedule": "Schedule-02", "origBranchMV": "", "origBranchFSV": "", "origSurveyorMV": "", "origSurveyorFSV": "", "presBranchMV": "", "presBranchFSV": "", "presSurveyorMV": "", "presSurveyorFSV": "", "presAvcMV": "", "presAvcFSV": "" },
    { "schedule": "Schedule-03", "origBranchMV": "", "origBranchFSV": "", "origSurveyorMV": "", "origSurveyorFSV": "", "presBranchMV": "", "presBranchFSV": "", "presSurveyorMV": "", "presSurveyorFSV": "", "presAvcMV": "", "presAvcFSV": "" },
    { "schedule": "Schedule-04", "origBranchMV": "", "origBranchFSV": "", "origSurveyorMV": "", "origSurveyorFSV": "", "presBranchMV": "", "presBranchFSV": "", "presSurveyorMV": "", "presSurveyorFSV": "", "presAvcMV": "", "presAvcFSV": "" },
    { "schedule": "Building", "origBranchMV": "", "origBranchFSV": "", "origSurveyorMV": "", "origSurveyorFSV": "", "presBranchMV": "", "presBranchFSV": "", "presSurveyorMV": "", "presSurveyorFSV": "", "presAvcMV": "", "presAvcFSV": "" },
    { "schedule": "Machinery*", "origBranchMV": "", "origBranchFSV": "", "origSurveyorMV": "", "origSurveyorFSV": "", "presBranchMV": "", "presBranchFSV": "", "presSurveyorMV": "", "presSurveyorFSV": "", "presAvcMV": "", "presAvcFSV": "" },
    { "schedule": "Other", "origBranchMV": "", "origBranchFSV": "", "origSurveyorMV": "", "origSurveyorFSV": "", "presBranchMV": "", "presBranchFSV": "", "presSurveyorMV": "", "presSurveyorFSV": "", "presAvcMV": "", "presAvcFSV": "" }
  ],
  "sanctions": [
    { "sanction": "", "date": "", "limit": "", "remarks": "" }
  ]
}`;

    const batchBPrompt = `${sharedCoreRules}

TASK (BATCH B — Financial Statements, Projections, Collateral Schedules, Client Particulars, Directors, Credit Rating, IIRR, DOS & Facility Particulars):
Extract ALL verified financial statement figures (Balance Sheet, Income Statement, Cash Flow, Projected Financials), mortgage property schedules (Schedule-01 to 04), client licenses/registrations (RJSC, TIN, BIN, Trade License, IRC, ERC, Environment, Fire), director profiles, bank directorships, credit rating, IIRR, DOS summary, and facility particulars across ALL uploaded documents.

Return ONLY valid JSON:
{
  "inputMonetaryUnit": "BDT" | "Million" | "Lakh",
  "collateralSchedules": [
    { "label": "Schedule-01", "description": "" },
    { "label": "Schedule-02", "description": "" },
    { "label": "Schedule-03", "description": "" },
    { "label": "Schedule-04", "description": "" }
  ],
  "financials": {
    "balanceSheetDate": "",
    "auditStatus": "Audited",
    "auditFirm": "",
    "summary": [{ "year": "", "grossSales": "", "grossProfit": "", "netProfit": "", "totalAsset": "", "totalLiabilities": "", "netWorth": "" }],
    "balanceSheet": {
      "paidUpCapital": "", "revaluationReserve": "", "revaluationSurplusShare": "", "retainedEarnings": "", "netProfitDuringYear": "", "unrealizedGain": "",
      "sundryCreditors": "", "shortTermLoan": "", "longTermLoanCurrent": "", "leaseholdCurrent": "", "accruedLiabilities": "", "provisionIncomeTax": "", "wppf": "", "termLiability": "",
      "cashBankBalance": "", "accountReceivables": "", "closingStock": "", "securityDepositAdvances": "", "marketableSecurities": "", "otherReceivables": "", "advancedIncomeTax": "",
      "ppe": "", "intangibleAssets": "", "investmentShares": "", "investmentSubAssoc": "", "investmentAssoc": "", "investmentOther": "", "tradeReceivables": ""
    },
    "incomeStatementYears": ["", "", ""],
    "incomeStatement": {
      "sales": ["", "", ""], "cogs": ["", "", ""], "grossProfit": ["", "", ""],
      "adminExpenses": ["", "", ""], "sellingExpenses": ["", "", ""], "operatingProfit": ["", "", ""],
      "nonOperatingIncome": ["", "", ""], "financialCost": ["", "", ""], "otherExpenses": ["", "", ""],
      "netProfitBeforeTax": ["", "", ""], "tax": ["", "", ""], "netProfitAfterTax": ["", "", ""]
    },
    "cashFlowYears": ["", "", ""],
    "cashFlow": {
      "operating": ["", "", ""], "investing": ["", "", ""], "financing": ["", "", ""],
      "netChange": ["", "", ""], "previousCash": ["", "", ""], "closingCash": ["", "", ""]
    }
  },
  "projectedFinancials": {
    "yearsLabel": "",
    "summary": [{ "year": "", "grossSales": "", "grossProfit": "", "netProfit": "", "totalAsset": "", "totalLiabilities": "", "netWorth": "" }],
    "cashFlowYears": ["", "", ""],
    "cashFlow": {
      "netProfit": ["", "", ""], "depreciation": ["", "", ""], "changeAssets": ["", "", ""], "changeLiabilities": ["", "", ""],
      "operatingNet": ["", "", ""], "investing": ["", "", ""], "bankOverdraft": ["", "", ""],
      "directorLoan": ["", "", ""], "bankNbfiLoan": ["", "", ""], "netIncrease": ["", "", ""],
      "openingCash": ["", "", ""], "closingCash": ["", "", ""]
    },
    "existingMonthlyEmi": "",
    "proposedMonthlyEmi": ""
  },
  "clientParticulars": {
    "name": "", "uniqueCustomerId": "", "awcdMsdAccount": "", "businessType": "", "managementType": "",
    "clientType": "", "keyPersonPhone": "", "address": "", "officeAddress": "", "factoryAddress": "",
    "rjsc": "", "tin": "", "tradeLicense": "", "irc": "", "erc": "", "phoneFax": "",
    "envClearance": "", "bin": "", "fireLicense": "", "purposeOfInvestment": "", "limitOfInvestment": "",
    "modeOfInvestment": "", "lastVisitDate": "", "stockPosition": "", "fixedAsset": "",
    "businessNetWorth": "", "insuranceCoverage": "", "originalInvestmentDate": "", "recommendingManager": "",
    "expiryDate": "", "presentLiability": "", "classificationStatus": "", "rescheduleAmount": "",
    "downPayment": "", "typeOfRescheduling": "", "waiverCompensation": ""
  },
  "directors": [{ "name": "", "age": "", "education": "", "designation": "", "sharePct": "", "experience": "", "netWorth": "" }],
  "bankDirectorships": [{ "directorName": "", "bankName": "", "designation": "", "sharePct": "", "numShares": "" }],
  "creditRating": { "ratedBy": "", "dateOfRating": "", "longTerm": "", "shortTerm": "", "outlook": "", "validity": "" },
  "iirr": { "quantitativeScore": "", "qualitativeScore": "", "totalScore": "", "financialsDate": "", "analysisDate": "", "grade": "" },
  "dosInfo": {
    "investmentAccountType": "", "totalOutstanding": "", "overdueAmount": "", "reschedulingTimes": "",
    "extensionValidityReason": "", "requiredDownPayment": "", "recoveredDownPaymentCash": "",
    "recentCibReport": "", "complianceStatus": ""
  },
  "facilityParticulars": {
    "facility": "", "outstanding": "", "downPayment": "", "tenor": "", "gestation": "", "rateOfReturn": "", "repaymentMethod": ""
  },
  "specialTermsRate": "",
  "samdCircularDate": ""
}`;

    const batchCPrompt = `${sharedCoreRules}

TASK (BATCH C — Key Points, Justifications, Formal Narratives, Proposal Particulars, Traceability, Branch Proposal Discrepancies & Missing Items):
- Cross-check EVERY claim in the Branch Proposal against ALL other uploaded documents! Record BOTH conflicting values, sources, and severity in \`discrepancies\`.
- Justification points (b) fraud/forgery and (c) willful defaulter MUST state "Requires Confirmation — Subject to branch confirmation" unless explicitly evidenced in the documents.
- Previous Board Decisions MUST NOT assume Nil unless evidenced; state "Requires Confirmation" if unavailable.
- Never invent committee recommendations (HOIC, MEC, Investment Committee, ICCD, RMD) or meeting dates.
- Populate \`traceability\` with source provenance for key extracted figures (document name, field name, Grand Total vs Product Total, page ref).
- Populate \`missingItems\` with every unavailable document or unverified item requiring branch confirmation.

Return ONLY valid JSON:
{
  "keyPoints": { "brpdNo": "", "brpdDate": "", "amendmentLetterNo": "", "amendmentDate": "", "narrative": "" },
  "justification": { "pointA": "", "pointB": "", "pointC": "", "previousBoardDecision": "" },
  "narratives": {
    "accountHistory": "", "natureOfBusiness": "", "sourceOfRepayment": "", "valuationReductionExplanation": "",
    "projectionReasonability": "", "clientPrayerRefDate": "", "clientPrayer": "",
    "branchProposalRef": "", "branchProposalDate": "", "branchRecommendation": "", "branchVisitReport": "",
    "iccdRecommendation": "", "rmdRecommendation": "", "imrdObservation": "",
    "investmentCommitteeRecommendation": "", "mecHoicDate": "", "mecMeetingDate": "", "mecRecommendation": ""
  },
  "proposalParticulars": {
    "hpsmTenureActual": "", "hpsmDownPaymentText": "", "hpsmGestationActual": "",
    "hpsmBranchTenure": "", "hpsmSamdTenure": "", "hpsmHoicTenure": "", "hpsmMecTenure": "",
    "hpsmBranchGestation": "", "hpsmSamdGestation": "", "hpsmHoicGestation": "", "hpsmMecGestation": "",
    "baimTenureActual": "", "baimDownPaymentText": "", "baimGestationActual": "",
    "baimBranchTenure": "", "baimSamdTenure": "", "baimHoicTenure": "", "baimMecTenure": "",
    "baimBranchGestation": "", "baimSamdGestation": "", "baimHoicGestation": "", "baimMecGestation": "",
    "profitServiceNote": ""
  },
  "traceability": [
    { "fieldPath": "mainTable.principalOS", "label": "Principal (O/S as on)", "value": "", "sourceDoc": "", "sourceField": "Princ Out", "sourceTotalType": "Grand Total", "pageRef": "", "origin": "ai_extracted", "note": "" }
  ],
  "discrepancies": [
    { "field": "", "description": "", "sourceA": "", "valueA": "", "sourceB": "", "valueB": "", "severity": "warning" }
  ],
  "missingItems": [
    { "section": "", "item": "", "requiresBranchConfirmation": true }
  ]
}`;

    const runBatch = async (
      prompt: string,
      model: 'gemini-helium' | 'gemini-3.5-flash-lite' = 'gemini-helium',
      thinkingLevel: 'minimal' | 'low' | 'medium' = 'low'
    ) => {
      const inputBlocks =
        synthesisFiles.length > 0
          ? buildInputBlocks(synthesisFiles, prompt, masterTemplateText)
          : [{ type: 'text', text: `${masterTemplateText}\n\n${prompt}` }];

      const interaction = await withRetry(() =>
        ai.interactions.create({
          model,
          input: inputBlocks as never,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: thinkingLevel },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
          },
        })
      );

      const parsed = parseJsonLoose(extractInteractionText(interaction));
      if (!parsed) {
        throw new Error('Incomplete JSON returned by AI batch.');
      }
      return parsed;
    };

    // Optional Batch D: Exact slot-by-slot content population for an uploaded custom sample .docx (up to 900 slots)
    const rawSlots = Array.isArray(sampleTemplateProfile?.templateSlots)
      ? sampleTemplateProfile.templateSlots.filter(
          (s): s is SampleTemplateSlotInput => Boolean(s && typeof s.slotId === 'string')
        )
      : [];
    const slotChunks: SampleTemplateSlotInput[][] = [];
    if (rawSlots.length > 0) {
      const CHUNK_SIZE = 180;
      for (let i = 0; i < Math.min(rawSlots.length, 900); i += CHUNK_SIZE) {
        slotChunks.push(rawSlots.slice(i, i + CHUNK_SIZE));
      }
    }

    const buildSlotBatchPrompt = (slots: SampleTemplateSlotInput[]) => `${sharedCoreRules}

TASK (EXACT MASTER SAMPLE SLOT MAPPING — BATCH D):
You are populating the EXACT original paragraphs, tables, and nested tables of the uploaded master sample IC Memo template ("${sampleTemplateProfile?.fileName || 'Sample Template'}").
For every slot below, produce the exact replacement text to insert directly into that XML paragraph/cell while preserving the original formatting, font, alignment, border, shading, and table geometry.
Rules:
- Populate EVERY applicable slot using verified information extracted across ALL uploaded documents.
- Replace dotted blanks ("……"), underscores ("____"), bracketed instructions, and illustrative sample names/dates/amounts with actual verified client data.
- Keep monetary figures consistently expressed in Million BDT (4 decimal places) unless the slot explicitly asks for another unit (e.g. %, Years, Months, raw BDT).
- Keep institutional/static wording accurate and concise so it fits naturally inside the original table cell width without disrupting layout.
- If a slot genuinely has NO supporting data anywhere in the uploaded documents: return "" for purely blank numeric cells, or "Not Available" / "Requires Confirmation" for text/date/status fields (never fabricate!).
- If a slot contains immutable standard bank terms or legal boilerplate that should remain verbatim, simply omit that slotId from the returned object so the original sample XML stays untouched.

Template slots to populate:
${JSON.stringify(
  slots.map((s) => ({
    slotId: s.slotId,
    context: s.context,
    originalText: s.originalText,
    isPlaceholder: s.isPlaceholder,
  })),
  null,
  2
)}

Return ONLY valid JSON:
{
  "templateReplacements": {
    "<slotId>": "<exact professional IC Memo content>"
  }
}`;

    // Execute Batches A, B, C (gemini-helium low) + Batch D slot chunks (gemini-3.5-flash-lite minimal) in parallel
    const [resA, resB, resC, ...resDList] = await Promise.allSettled([
      runBatch(batchAPrompt, 'gemini-helium', 'low'),
      runBatch(batchBPrompt, 'gemini-helium', 'low'),
      runBatch(batchCPrompt, 'gemini-helium', 'low'),
      ...slotChunks.map((chunk) =>
        runBatch(buildSlotBatchPrompt(chunk), 'gemini-3.5-flash-lite', 'minimal')
      ),
    ]);

    // Check for invalid API key error immediately
    for (const r of [resA, resB, resC, ...resDList]) {
      if (r.status === 'rejected') {
        const formatted = formatApiError(r.reason);
        if (formatted.status === 403) {
          throw r.reason;
        }
      }
    }

    const warnings: string[] = [];
    const dataA = resA.status === 'fulfilled' ? resA.value : (warnings.push('Core quantitative batch required fallback — unverified figures marked for confirmation.'), {});
    const dataB = resB.status === 'fulfilled' ? resB.value : (warnings.push('Financials & client profile batch required fallback — unverified items marked for confirmation.'), {});
    const dataC = resC.status === 'fulfilled' ? resC.value : (warnings.push('Narratives & verification batch required fallback — narratives marked for confirmation.'), {});

    const templateReplacements: Record<string, string> = {};
    resDList.forEach((r, idx) => {
      if (r.status === 'fulfilled') {
        const mapObj = (r.value as Record<string, unknown>).templateReplacements;
        if (mapObj && typeof mapObj === 'object') {
          for (const [k, v] of Object.entries(mapObj as Record<string, unknown>)) {
            if (typeof k === 'string' && v !== null && v !== undefined) {
              const str = String(v).trim();
              if (str.length > 0) templateReplacements[k] = str;
            }
          }
        }
      } else {
        warnings.push(`Sample template slot mapping chunk ${idx + 1} encountered an issue; deterministic template matching will fill remaining fields.`);
      }
    });

    const pickUnit = (val: unknown): 'BDT' | 'Million' | 'Lakh' =>
      val === 'BDT' || val === 'Lakh' || val === 'Million' ? val : 'BDT';

    const unitA = pickUnit((dataA as Record<string, unknown>).inputMonetaryUnit);
    const unitB = pickUnit((dataB as Record<string, unknown>).inputMonetaryUnit || (dataA as Record<string, unknown>).inputMonetaryUnit);

    const existingMissing = Array.isArray((dataC as Record<string, unknown>).missingItems)
      ? ((dataC as Record<string, unknown>).missingItems as Array<Record<string, unknown>>)
      : [];

    if (warnings.length > 0) {
      warnings.forEach((w) => {
        existingMissing.push({
          section: 'AI Bulk Synthesis',
          item: w,
          requiresBranchConfirmation: true,
        });
      });
    }

    const mergedRaw: Record<string, unknown> = {
      ...dataB,
      ...dataA,
      ...dataC,
      inputMonetaryUnit: unitA,
      missingItems: existingMissing,
      ...(sampleTemplateProfile?.id ? { templateProfileId: sampleTemplateProfile.id } : {}),
      ...(Object.keys(templateReplacements).length > 0 ? { templateReplacements } : {}),
    };

    res.json({
      memo: mergedRaw,
      batchUnits: { unitA, unitB },
      sampleScrutinySummary,
      slotReplacementCount: Object.keys(templateReplacements).length,
      warnings,
      timingMs: Date.now() - startedAt,
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/memo/regenerate-section', async (req, res) => {
  try {
    const { sectionKey, sectionLabel, currentMemo, files, instruction, sampleBlueprint, sampleTemplateProfile } = req.body as {
      sectionKey: string;
      sectionLabel: string;
      currentMemo: Record<string, unknown>;
      files: ServerUploadFile[];
      instruction?: string;
      sampleBlueprint?: string;
      sampleTemplateProfile?: SampleTemplateInput;
    };

    if (!sectionKey || !sectionLabel) {
      res.status(400).json({ error: 'Section key and label are required.' });
      return;
    }

    const ai = getGeminiClient();
    const masterTemplateText = buildMasterTemplateDirective(sampleTemplateProfile, sampleBlueprint);

    const prompt = `Draft ONLY the "${sectionLabel}" section matching the master sample output format above.

Style & verification requirements:
- Formal, objective, evidence-based banking language suitable for Head Office Investment Committee (HOIC), MEC, and Board consideration.
- Cross-check Branch Proposal claims against all other provided documents and current structured memo data below.
- Use ONLY verified facts. If supporting evidence is absent, explicitly state "Requires Confirmation" or "Not Available" rather than fabricating facts, dates, or figures.
- Express all monetary references in Million BDT with 4 decimal places.
- Return plain prose text only (no markdown headings or code fences).

Current memo context (for consistency):
${JSON.stringify({
  header: currentMemo?.header,
  mainTable: currentMemo?.mainTable,
  downPayment: currentMemo?.downPayment,
  clientParticulars: currentMemo?.clientParticulars,
  creditRating: currentMemo?.creditRating,
  iirr: currentMemo?.iirr,
  cib: currentMemo?.cib,
}, null, 2)}

${instruction ? `Additional analyst instruction: ${instruction}` : ''}`;

    const resolvedFiles = resolveServerFiles(files || []);
    const regenFiles = resolvedFiles.filter((f) => f.extractedText && f.extractedText.trim().length > 0);
    const inputBlocks = regenFiles.length > 0
      ? buildInputBlocks(regenFiles, prompt, masterTemplateText)
      : [{ type: 'text', text: `${masterTemplateText}\n\n${prompt}` }];

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: 'gemini-helium',
        input: inputBlocks as never,
        system_instruction:
          'You are an expert senior Bangladeshi Islamic banking investment analyst and Investment Committee (IC) Memo preparer. Write formal, institutional, evidence-based memo prose without inventing facts, dates, or figures. Ensure consistency with the structured memo figures and explicitly state "Not Available" or "Requires Confirmation" when supporting evidence is genuinely missing.',
        generation_config: { thinking_level: 'low' },
        store: false,
      })
    );

    const content = extractInteractionText(interaction).trim() || 'Requires Confirmation — Unable to generate verified text from available inputs.';
    res.json({ sectionKey, content });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Ensure unknown /api/* routes always return JSON instead of falling through to SPA HTML
app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Ensure Express middleware errors (e.g., 413 payload too large, 400 invalid JSON) return JSON instead of HTML
app.use(
  (
    err: { status?: number; statusCode?: number; type?: string; message?: string },
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (!err) {
      next();
      return;
    }
    if (res.headersSent) {
      next(err);
      return;
    }
    if (err.type === 'entity.too.large' || err.status === 413 || err.statusCode === 413) {
      res.status(413).json({
        error: 'Upload chunk exceeded the server limit. Please try again with a smaller file.',
      });
      return;
    }
    if (err.type === 'entity.parse.failed' || err.status === 400 || err.statusCode === 400) {
      res.status(400).json({ error: 'Invalid JSON request payload.' });
      return;
    }
    if (req.path.startsWith('/api/')) {
      const status = err.status || err.statusCode || 500;
      res.status(status).json({ error: err.message || 'Internal server error.' });
      return;
    }
    next(err);
  }
);

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    // Prevent Vite 8's middlewareMode client from opening a failing WebSocket to port 24678
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR WebSocket disabled in middlewareMode */'
        );
        res.type('application/javascript').setHeader('Cache-Control', 'no-cache').send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Reschedule with Tuhin listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
