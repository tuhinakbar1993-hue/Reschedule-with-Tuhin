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
      const delay = 450 * Math.pow(2, attempt) + Math.floor(Math.random() * 250);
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
const uploadedFileCache = new Map<string, CachedUploadFile>();
const pendingChunkUploads = new Map<string, PendingChunkUpload>();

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
  const analyzedIds = new Set(
    docAnalyses
      .filter(
        (a) =>
          typeof a.fileId === 'string' &&
          typeof a.summary === 'string' &&
          a.summary.trim().length > 20 &&
          !a.summary.startsWith('Partial scrutiny notice:')
      )
      .map((a) => String(a.fileId))
  );

  const MAX_SYNTH_BINARY_CHARS = 10 * 1024 * 1024;
  let binaryBudgetUsed = 0;
  const selected: ServerUploadFile[] = [];

  for (const f of resolvedFiles) {
    if (f.extractedText && f.extractedText.trim().length > 0) {
      selected.push({ ...f, base64Data: undefined });
      continue;
    }
    if (f.base64Data && !analyzedIds.has(f.id || '')) {
      if (binaryBudgetUsed + f.base64Data.length <= MAX_SYNTH_BINARY_CHARS) {
        binaryBudgetUsed += f.base64Data.length;
        selected.push(f);
      }
    }
  }
  return selected;
}

type SampleTemplateInput = {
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
  }>;
  blueprintExcerpt?: string;
  aiScrutinySummary?: string;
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
      parts.push(`Layout & Formatting: ${sampleTemplateProfile.summaryText}`);
    }
    if (sampleTemplateProfile.headerLines?.length) {
      parts.push(`Header Lines: ${sampleTemplateProfile.headerLines.join(' | ')}`);
    }
    if (sampleTemplateProfile.footerLines?.length) {
      parts.push(`Footer Lines: ${sampleTemplateProfile.footerLines.join(' | ')}`);
    }
    if (sampleTemplateProfile.aiScrutinySummary) {
      parts.push(`AI Master Structural Analysis:\n${sampleTemplateProfile.aiScrutinySummary}`);
    }
    const seq = sampleTemplateProfile.sectionSequence?.length
      ? sampleTemplateProfile.sectionSequence
      : sampleTemplateProfile.detectedHeadings;
    if (seq?.length) {
      parts.push(`Mandatory Section Sequence:\n${seq.map((s, i) => `${i + 1}. ${s}`).join('\n')}`);
    }
    if (sampleTemplateProfile.tableSchemas?.length) {
      const tblDesc = sampleTemplateProfile.tableSchemas
        .slice(0, 22)
        .map(
          (tb) =>
            `Table #${tb.index} (${tb.rows}x${tb.cols}): headers=[${tb.headerCells.join(' | ')}]${tb.rowLabels.length ? `; rows=[${tb.rowLabels.slice(0, 8).join(', ')}]` : ''}`
        )
        .join('\n');
      parts.push(`Table Structures & Fields:\n${tblDesc}`);
    }
    if (sampleTemplateProfile.blueprintExcerpt) {
      parts.push(`Sample Content/Structure Excerpt:\n${sampleTemplateProfile.blueprintExcerpt.slice(0, 5000)}`);
    }
  } else if (sampleTemplateSummary) {
    parts.push(`MASTER SAMPLE OUTPUT REFERENCE: ${sampleTemplateSummary}`);
  }

  if (parts.length === 0) {
    return `MASTER TEMPLATE: Official 8-page Sammilito Islami Bank PLC (Union Bank Unit, SAMD) Loan Rescheduling Memo covering all 26 numbered sections, tables, headings, and signatory block.`;
  }

  return `=== STEP 0 — MANDATORY MASTER SAMPLE OUTPUT ANALYSIS (READ FIRST) ===
The uploaded sample output format below is the AUTHORITATIVE MASTER REFERENCE.
Preserve its exact layout, structure, headings, section sequence, table arrangement, columns, rows, and formatting presentation. Do NOT invent a new template or redesign it.
${parts.join('\n\n')}
=== END MASTER SAMPLE OUTPUT REFERENCE ===`;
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
        text: f.extractedText.slice(0, 95000),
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
  const masterRef = buildMasterTemplateDirective(sampleTemplateProfile);
  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: [
        {
          type: 'text',
          text: `${masterRef}

Analyze this uploaded sample output template thoroughly as the master blueprint before processing client documents.
Provide a concise, crisp structural briefing (max 280 words) covering:
1. Exact section sequence and key headings.
2. Key tables, columns, rows, and fields that must be populated.
3. Formatting/presentation conventions (header, footer, page setup, numbering, units, style).
4. Critical verification fields (Branch Proposal, Outstanding, Performance, CIB, Valuation, Financials, Down Payment).
Return plain text only.`,
        },
      ],
      system_instruction:
        'You are a precision document-structure analyst. Summarize an uploaded banking memo template accurately as a master generation blueprint. Never invent sections absent from the template.',
      generation_config: { thinking_level: 'low' },
      store: false,
    })
  );
  return (interaction.output_text || '').trim();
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

    // Bulk parallel batch scrutiny across all uploaded documents (up to 6 concurrent)
    const results = await mapWithConcurrency(resolvedFiles, 6, async (file) => {
      try {
        const prompt = `You are a senior Bangladeshi Islamic banking credit analyst scrutinizing supporting document "${file.name}" for the master output template above.

Examine EVERY detail of "${file.name}" thoroughly (scanned pages, financial tables, handwritten annotations if legible, multi-page content, Grand Total vs Product Total distinctions, dates, account numbers, Branch Proposal claims, and surveyor valuations).

Classify it strictly into ONE of these exact categories:
${DOC_CATEGORIES.map((c) => `- ${c}`).join('\n')}

Recognition & extraction rules:
- Customer Outstanding Reports contain columns like "Princ Out", "Charge", "Profit Out", "Compensation", "Unapplied Pro", "NET Out" and Grand Total rows.
- Performance / Repayment Reports contain "Product Name", "Recovery Amt.", "Product Total", and "Customer Total" fields plus the report "as on" date.
- Latest Valuation Reports contain Market Value (MV) and Forced Sale Value (FSV) assessments by Branch/Surveyor/AV Cell.
- Branch Proposals contain proposed rescheduling terms, tenure, down payment, gestation, limits (Original / RSD), justification, classification, legal/CIB claims, and branch recommendation — extract ALL claims accurately so they can be cross-checked against all other uploaded documents!
- Account Statement (Down Payment) shows bank transactions, account number, balance as on date, and deposit evidence.
- Other Supporting Documents includes ANY extra relevant records (legal notices, court orders, audit replies, regulatory letters, trade licenses, TIN/BIN/RJSC certificates, IRC/ERC, fire/environment certificates, credit rating reports, insurance policies, personal guarantees, director profiles, board resolutions, emails/memos). Map every relevant memo section (Sections 1–26) in \`multiSectionRelevance\`.
- Never fabricate or guess numbers that are not clearly present. Preserve exact raw BDT numbers and note units (BDT vs Million BDT vs Lakh).

Return valid JSON matching the requested schema.`;

        const inputBlocks = buildInputBlocks([file], prompt, masterTemplateText);

        const interaction = await withRetry(() =>
          ai.interactions.create({
            model: 'gemini-3.5-flash-lite',
            input: inputBlocks as never,
            system_instruction:
              'You are a fast, accurate banking document scrutiny analyst. Map verified documentary facts to the master sample output template. Never invent values. Flag unreadable pages, missing totals, or ambiguous categories.',
            generation_config: { thinking_level: 'low' },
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

        const parsed = parseJsonLoose(interaction.output_text) || {
          detectedCategory: file.userCategory || 'Unclassified / Needs Confirmation',
          confidence: 0,
          needsCategoryConfirmation: true,
          summary: (interaction.output_text || '').slice(0, 400) || 'Document analyzed with limited structured fields.',
          keyFinancialFindings: [],
          missingOrUnreadable: ['Could not parse structured extraction JSON cleanly — requires confirmation.'],
        };

        return {
          fileId: file.id,
          fileName: file.name,
          ...parsed,
        };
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
        ? JSON.stringify(docAnalyses, null, 2).slice(0, 40000)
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
        ).slice(0, 6000)
      : '';

    const sharedCoreRules = `MANDATORY RULES (APPLY TO ALL OUTPUTS):
1. MASTER SAMPLE REFERENCE: Follow the uploaded sample output template's exact structure, sections, headings, sequence, tables, rows, columns, and formatting.
2. BRANCH PROPOSAL CROSS-VERIFICATION: Carefully scrutinize the Branch Proposal (if present) and cross-check EVERY figure, limit, date, tenure, gestation, down payment, classification, CIB status, legal action, security valuation, and recommendation against ALL other uploaded documents. Reconcile using Source Priority: Official source report > Latest relevant report > Branch Proposal > Previous sanction advices > Other supporting documents. Record EVERY conflict in \`discrepancies\`.
3. MANDATORY COMPLETE OUTPUT: ALWAYS generate the complete JSON for your assigned sections even if uploaded documents are incomplete, partial, or empty! Never refuse or omit required keys.
4. MISSING INFORMATION POLICY: NEVER fabricate financial figures, dates, case numbers, ratings, or facts! For numeric/monetary fields where verified data is absent, use "". For non-numeric text/status/narrative/date fields where verified data is absent, explicitly write "Not Available" or "Requires Confirmation" (e.g. "Requires Confirmation — CIB report not provided").
5. UNIT RULE: Return exact raw monetary values from the documents and set \`inputMonetaryUnit\` accurately to "BDT", "Lakh", or "Million". Never guess units.
6. MANDATORY BLANK CELLS: \`gestationRent\`, \`unchargedProfitIBB\`, and \`repaymentTillDateRsd\` stay "" (blank).
7. OTHER SUPPORTING DOCUMENTS: Intelligently extract and correlate relevant facts from ALL uploaded files (including legal notices, audit replies, trade licenses, TIN/BIN/RJSC, credit ratings, guarantees, board resolutions, etc.) into their matching sections.
${lockedSections.length > 0 ? `Do not overwrite user-locked sections: ${lockedSections.join(', ')}` : ''}

Pre-extracted document analyses:
${analysesDigest}
${existingHeaderContext ? `\nExisting draft context:\n${existingHeaderContext}` : ''}
${files.length === 0 ? '\nNOTE: No source file binaries/text were attached in this request. Still generate the COMPLETE structured JSON schema using existing context and marking all unverified critical fields explicitly as "Not Available" or "Requires Confirmation" with zero fabricated figures.' : ''}`;

    const systemInstruction =
      'You are an expert senior banking credit analyst at Sammilito Islami Bank PLC. Return ONLY valid JSON matching the exact requested schema. Strictly preserve the master sample output template, cross-verify Branch Proposal claims against all supporting documents, never fabricate figures or dates, and mark unverifiable non-numeric fields as "Not Available" or "Requires Confirmation".';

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

    const runBatch = async (prompt: string) => {
      const inputBlocks =
        synthesisFiles.length > 0
          ? buildInputBlocks(synthesisFiles, prompt, masterTemplateText)
          : [{ type: 'text', text: `${masterTemplateText}\n\n${prompt}` }];

      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input: inputBlocks as never,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
          },
        })
      );

      const parsed = parseJsonLoose(interaction.output_text);
      if (!parsed) {
        throw new Error('Incomplete JSON returned by AI batch.');
      }
      return parsed;
    };

    // Execute all 3 focused synthesis batches simultaneously in parallel for maximum speed
    const [resA, resB, resC] = await Promise.allSettled([
      runBatch(batchAPrompt),
      runBatch(batchBPrompt),
      runBatch(batchCPrompt),
    ]);

    // Check for invalid API key error immediately
    for (const r of [resA, resB, resC]) {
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
    };

    res.json({
      memo: mergedRaw,
      batchUnits: { unitA, unitB },
      sampleScrutinySummary,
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
        model: 'gemini-3.5-flash-lite',
        input: inputBlocks as never,
        system_instruction:
          'You are a senior Bangladeshi Islamic banking credit analyst. Write concise, formal, evidence-based memo prose without inventing facts, dates, or figures. State "Not Available" or "Requires Confirmation" when evidence is missing.',
        generation_config: { thinking_level: 'low' },
        store: false,
      })
    );

    const content = interaction.output_text?.trim() || 'Requires Confirmation — Unable to generate verified text from available inputs.';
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
