import JSZip from 'jszip';

export interface SampleTableSchema {
  index: number;
  rows: number;
  cols: number;
  headerCells: string[];
  rowLabels: string[];
}

export interface SampleDocxProfile {
  id: string;
  fileName: string;
  fileSizeBytes: number;
  uploadedAt: string;
  paperPreset: 'A4' | 'Letter' | 'Legal' | 'Custom';
  pageWidthTwips: number;
  pageHeightTwips: number;
  orientation: 'portrait' | 'landscape';
  margins: {
    top: number;
    right: number;
    bottom: number;
    left: number;
    header: number;
    footer: number;
  };
  primaryFont: string;
  bodyFontSizePt: number;
  headingFontSizePt: number;
  lineSpacingTwips: number;
  paragraphAfterTwips: number;
  tableBorderStyle: 'dotted' | 'single' | 'dashed' | 'none';
  tableBorderColor: string;
  cellMarginTopBottom: number;
  cellMarginLeftRight: number;
  tableCount: number;
  headerLines: string[];
  footerLines: string[];
  hasPageNumbers: boolean;
  mediaCount: number;
  logoBase64?: string;
  logoMime?: string;
  secondaryMediaBase64?: string;
  secondaryMediaMime?: string;
  detectedHeadings: string[];
  tableSchemas?: SampleTableSchema[];
  sectionSequence?: string[];
  blueprintExcerpt?: string;
  aiScrutinySummary?: string;
  summaryText: string;
}

function twipsToMm(twips: number): number {
  return Math.round((twips / 56.6929) * 10) / 10;
}

function parseXmlSafe(xml: string): Document | null {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xml, 'application/xml');
    if (doc.querySelector('parsererror')) return null;
    return doc;
  } catch {
    return null;
  }
}

function getAttr(el: Element | null | undefined, localName: string): string | null {
  if (!el) return null;
  return el.getAttribute(`w:${localName}`) || el.getAttribute(localName);
}

function extractTextFromXml(doc: Document | null): string[] {
  if (!doc) return [];
  const paragraphs = Array.from(doc.getElementsByTagNameNS('*', 'p'));
  const lines: string[] = [];
  for (const para of paragraphs) {
    const texts = Array.from(para.getElementsByTagNameNS('*', 't')).map((t) => t.textContent || '');
    const joined = texts.join('').trim();
    if (joined) lines.push(joined);
  }
  return lines;
}

function arrayBufferToDataUrl(buf: Uint8Array, mime: string): string {
  const chunk = 0x8000;
  let binary = '';
  for (let i = 0; i < buf.length; i += chunk) {
    binary += String.fromCharCode(...buf.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

function guessMimeFromExt(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

/**
 * Inspects an uploaded Microsoft Word (.docx) sample document in the browser
 * and extracts its real OOXML layout, page setup, typography, table borders,
 * headers, footers, page numbering, and embedded logos/media.
 */
export async function analyzeSampleDocx(file: File): Promise<SampleDocxProfile> {
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);

  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) {
    throw new Error('Invalid .docx file: word/document.xml was not found.');
  }

  const docXml = await docXmlFile.async('string');
  const stylesXml = (await zip.file('word/styles.xml')?.async('string')) || '';
  const docParsed = parseXmlSafe(docXml);
  const stylesParsed = parseXmlSafe(stylesXml);

  // Page size, orientation, and margins
  let pageWidthTwips = 11906;
  let pageHeightTwips = 16838;
  let orientation: 'portrait' | 'landscape' = 'portrait';
  const margins = {
    top: 1440,
    right: 1080,
    bottom: 900,
    left: 1080,
    header: 420,
    footer: 360,
  };

  if (docParsed) {
    const pgSz = docParsed.getElementsByTagNameNS('*', 'pgSz')[0];
    if (pgSz) {
      const w = Number(getAttr(pgSz, 'w'));
      const h = Number(getAttr(pgSz, 'h'));
      const orient = getAttr(pgSz, 'orient');
      if (Number.isFinite(w) && w > 1000) pageWidthTwips = w;
      if (Number.isFinite(h) && h > 1000) pageHeightTwips = h;
      orientation = orient === 'landscape' || pageWidthTwips > pageHeightTwips ? 'landscape' : 'portrait';
    }
    const pgMar = docParsed.getElementsByTagNameNS('*', 'pgMar')[0];
    if (pgMar) {
      const keys = ['top', 'right', 'bottom', 'left', 'header', 'footer'] as const;
      for (const k of keys) {
        const val = Number(getAttr(pgMar, k));
        if (Number.isFinite(val) && val >= 0) margins[k] = val;
      }
    }
  }

  const shortSide = Math.min(pageWidthTwips, pageHeightTwips);
  const longSide = Math.max(pageWidthTwips, pageHeightTwips);
  let paperPreset: SampleDocxProfile['paperPreset'] = 'Custom';
  if (Math.abs(shortSide - 11906) < 350 && Math.abs(longSide - 16838) < 350) paperPreset = 'A4';
  else if (Math.abs(shortSide - 12240) < 350 && Math.abs(longSide - 15840) < 350) paperPreset = 'Letter';
  else if (Math.abs(shortSide - 12240) < 350 && Math.abs(longSide - 20160) < 350) paperPreset = 'Legal';

  // Dominant Font Family & Size
  const fontCounts: Record<string, number> = {};
  const sizeCounts: Record<number, number> = {};

  const scanTypography = (root: Document | null) => {
    if (!root) return;
    const rFonts = Array.from(root.getElementsByTagNameNS('*', 'rFonts'));
    for (const rf of rFonts) {
      const name = getAttr(rf, 'ascii') || getAttr(rf, 'hAnsi') || getAttr(rf, 'cs');
      if (name && name.trim()) {
        const clean = name.trim();
        fontCounts[clean] = (fontCounts[clean] || 0) + 1;
      }
    }
    const szEls = Array.from(root.getElementsByTagNameNS('*', 'sz'));
    for (const sz of szEls) {
      const halfPts = Number(getAttr(sz, 'val'));
      if (Number.isFinite(halfPts) && halfPts >= 12 && halfPts <= 48) {
        const pt = halfPts / 2;
        sizeCounts[pt] = (sizeCounts[pt] || 0) + 1;
      }
    }
  };

  scanTypography(docParsed);
  scanTypography(stylesParsed);

  const primaryFont =
    Object.entries(fontCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Times New Roman';
  const bodyFontSizePt =
    Number(Object.entries(sizeCounts).sort((a, b) => b[1] - a[1])[0]?.[0]) || 9;
  const headingFontSizePt = Math.min(13, Math.max(bodyFontSizePt + 0.5, 9.5));

  // Line & paragraph spacing
  let lineSpacingTwips = 220;
  let paragraphAfterTwips = 25;
  if (docParsed) {
    const spEls = Array.from(docParsed.getElementsByTagNameNS('*', 'spacing'));
    const lines: number[] = [];
    const afters: number[] = [];
    for (const sp of spEls.slice(0, 80)) {
      const ln = Number(getAttr(sp, 'line'));
      const af = Number(getAttr(sp, 'after'));
      if (Number.isFinite(ln) && ln >= 180 && ln <= 420) lines.push(ln);
      if (Number.isFinite(af) && af >= 0 && af <= 200) afters.push(af);
    }
    if (lines.length > 0) lineSpacingTwips = Math.round(lines.reduce((a, b) => a + b, 0) / lines.length);
    if (afters.length > 0) paragraphAfterTwips = Math.round(afters.reduce((a, b) => a + b, 0) / afters.length);
  }

  // Table structure, border style, and padding
  let tableCount = 0;
  let tableBorderStyle: SampleDocxProfile['tableBorderStyle'] = 'dotted';
  let tableBorderColor = '111111';
  let cellMarginTopBottom = 28;
  let cellMarginLeftRight = 56;

  if (docParsed) {
    tableCount = docParsed.getElementsByTagNameNS('*', 'tbl').length;
    const borderCounts: Record<string, number> = {};
    const borderColorCounts: Record<string, number> = {};
    for (const tag of ['top', 'bottom', 'left', 'right', 'insideH', 'insideV']) {
      const els = Array.from(docParsed.getElementsByTagNameNS('*', tag));
      for (const el of els) {
        const val = getAttr(el, 'val');
        const col = getAttr(el, 'color');
        if (val && ['dotted', 'single', 'dashed', 'none', 'nil'].includes(val)) {
          const normalized = val === 'nil' ? 'none' : val;
          borderCounts[normalized] = (borderCounts[normalized] || 0) + 1;
        }
        if (col && col !== 'auto' && /^[0-9A-Fa-f]{6}$/.test(col)) {
          borderColorCounts[col.toUpperCase()] = (borderColorCounts[col.toUpperCase()] || 0) + 1;
        }
      }
    }
    const topBorder = Object.entries(borderCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (topBorder === 'dotted' || topBorder === 'single' || topBorder === 'dashed' || topBorder === 'none') {
      tableBorderStyle = topBorder;
    }
    const topColor = Object.entries(borderColorCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (topColor) tableBorderColor = topColor;

    const tblCellMar = docParsed.getElementsByTagNameNS('*', 'tblCellMar')[0];
    if (tblCellMar) {
      const topMar = Number(getAttr(tblCellMar.getElementsByTagNameNS('*', 'top')[0], 'w'));
      const leftMar = Number(getAttr(tblCellMar.getElementsByTagNameNS('*', 'left')[0], 'w'));
      if (Number.isFinite(topMar) && topMar >= 0 && topMar <= 240) cellMarginTopBottom = topMar;
      if (Number.isFinite(leftMar) && leftMar >= 0 && leftMar <= 300) cellMarginLeftRight = leftMar;
    }
  }

  // Headers & Footers
  const headerLines: string[] = [];
  const footerLines: string[] = [];
  let hasPageNumbers = false;

  const headerFiles = Object.keys(zip.files).filter((k) => /^word\/header\d*\.xml$/i.test(k));
  for (const hf of headerFiles) {
    const xml = await zip.file(hf)?.async('string');
    if (xml) headerLines.push(...extractTextFromXml(parseXmlSafe(xml)));
  }
  const footerFiles = Object.keys(zip.files).filter((k) => /^word\/footer\d*\.xml$/i.test(k));
  for (const ff of footerFiles) {
    const xml = await zip.file(ff)?.async('string');
    if (xml) {
      if (/PAGE|NUMPAGES/i.test(xml)) hasPageNumbers = true;
      footerLines.push(...extractTextFromXml(parseXmlSafe(xml)));
    }
  }

  // Media (logos / calligraphy)
  const mediaKeys = Object.keys(zip.files).filter(
    (k) => /^word\/media\//i.test(k) && /\.(png|jpe?g|gif|webp)$/i.test(k)
  );
  let logoBase64: string | undefined;
  let logoMime: string | undefined;
  let secondaryMediaBase64: string | undefined;
  let secondaryMediaMime: string | undefined;

  if (mediaKeys[0]) {
    const buf = await zip.file(mediaKeys[0])?.async('uint8array');
    if (buf) {
      logoMime = guessMimeFromExt(mediaKeys[0]);
      logoBase64 = arrayBufferToDataUrl(buf, logoMime);
    }
  }
  if (mediaKeys[1]) {
    const buf = await zip.file(mediaKeys[1])?.async('uint8array');
    if (buf) {
      secondaryMediaMime = guessMimeFromExt(mediaKeys[1]);
      secondaryMediaBase64 = arrayBufferToDataUrl(buf, secondaryMediaMime);
    }
  }

  // Detect numbered section headings, full ordered sequence, table schemas & blueprint excerpt
  const allDocLines = extractTextFromXml(docParsed);
  const detectedHeadings = allDocLines
    .filter((ln) => /^(\d+\.|SUBJECT:|Agenda No|BOD Memo|Key Points|Justification|Summary|Particulars|Recommendation|Observation)/i.test(ln) && ln.length < 130)
    .slice(0, 40);

  const sectionSequence = allDocLines
    .filter(
      (ln) =>
        /^(\d+(\.\d+)?[\.\)]\s+|\(?[a-z]\)\s+|SUBJECT:|Agenda No|BOD Memo|Key Points|Justification|Schedule-\d+)/i.test(ln) &&
        ln.length <= 150
    )
    .slice(0, 60);

  const tableSchemas: SampleTableSchema[] = [];
  if (docParsed) {
    const tables = Array.from(docParsed.getElementsByTagNameNS('*', 'tbl'));
    tables.slice(0, 30).forEach((tblEl, idx) => {
      const trEls = Array.from(tblEl.children).filter((ch) => ch.localName === 'tr');
      const getRowTexts = (tr: Element | undefined): string[] => {
        if (!tr) return [];
        const tcEls = Array.from(tr.children).filter((ch) => ch.localName === 'tc');
        return tcEls
          .map((tc) =>
            Array.from(tc.getElementsByTagNameNS('*', 't'))
              .map((t) => t.textContent || '')
              .join(' ')
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 80)
          )
          .filter((txt) => txt.length > 0);
      };
      const firstRow = getRowTexts(trEls[0]);
      const colCount = trEls.reduce((max, tr) => {
        const count = Array.from(tr.children).filter((ch) => ch.localName === 'tc').length;
        return Math.max(max, count);
      }, 0);
      const rowLabels = trEls
        .slice(1, 20)
        .map((tr) => getRowTexts(tr)[0] || '')
        .filter((lbl) => lbl.length > 0)
        .slice(0, 14);
      tableSchemas.push({
        index: idx + 1,
        rows: trEls.length,
        cols: colCount,
        headerCells: firstRow.slice(0, 12),
        rowLabels,
      });
    });
  }

  const blueprintLines = allDocLines.slice(0, 260).join('\n').slice(0, 10000);
  const blueprintExcerpt = blueprintLines;

  const summaryText = `${paperPreset} (${orientation}, ${twipsToMm(pageWidthTwips)}×${twipsToMm(pageHeightTwips)} mm), Font: ${primaryFont} ${bodyFontSizePt}pt, Borders: ${tableBorderStyle} (#${tableBorderColor}), Tables: ${tableCount}, Headings: ${detectedHeadings.length}, Embedded media: ${mediaKeys.length}.`;

  return {
    id: `tpl-${Date.now()}`,
    fileName: file.name,
    fileSizeBytes: file.size,
    uploadedAt: new Date().toISOString(),
    paperPreset,
    pageWidthTwips,
    pageHeightTwips,
    orientation,
    margins,
    primaryFont,
    bodyFontSizePt,
    headingFontSizePt,
    lineSpacingTwips,
    paragraphAfterTwips,
    tableBorderStyle,
    tableBorderColor,
    cellMarginTopBottom,
    cellMarginLeftRight,
    tableCount,
    headerLines: Array.from(new Set(headerLines)).slice(0, 6),
    footerLines: Array.from(new Set(footerLines)).slice(0, 4),
    hasPageNumbers,
    mediaCount: mediaKeys.length,
    logoBase64,
    logoMime,
    secondaryMediaBase64,
    secondaryMediaMime,
    detectedHeadings,
    tableSchemas,
    sectionSequence,
    blueprintExcerpt,
    summaryText,
  };
}

export function stripSampleTemplateMedia(
  profile: SampleDocxProfile | null | undefined
): Omit<SampleDocxProfile, 'logoBase64' | 'secondaryMediaBase64'> | undefined {
  if (!profile) return undefined;
  const { logoBase64: _l, secondaryMediaBase64: _s, ...light } = profile;
  return light;
}

export function buildSampleBlueprintText(
  profile: Pick<
    SampleDocxProfile,
    | 'fileName'
    | 'summaryText'
    | 'headerLines'
    | 'footerLines'
    | 'detectedHeadings'
    | 'sectionSequence'
    | 'tableSchemas'
    | 'blueprintExcerpt'
    | 'aiScrutinySummary'
  > | null | undefined
): string {
  if (!profile) return '';
  const parts: string[] = [
    `MASTER SAMPLE OUTPUT TEMPLATE: "${profile.fileName}"`,
    `Layout & Formatting: ${profile.summaryText}`,
  ];
  if (profile.headerLines?.length) {
    parts.push(`Header Lines: ${profile.headerLines.join(' | ')}`);
  }
  if (profile.footerLines?.length) {
    parts.push(`Footer Lines: ${profile.footerLines.join(' | ')}`);
  }
  if (profile.aiScrutinySummary) {
    parts.push(`AI Master Structural Analysis:\n${profile.aiScrutinySummary}`);
  }
  const seq = profile.sectionSequence?.length ? profile.sectionSequence : profile.detectedHeadings;
  if (seq?.length) {
    parts.push(`Mandatory Section Sequence:\n${seq.map((s, i) => `${i + 1}. ${s}`).join('\n')}`);
  }
  if (profile.tableSchemas?.length) {
    const tblDesc = profile.tableSchemas
      .slice(0, 22)
      .map(
        (tb) =>
          `Table #${tb.index} (${tb.rows}x${tb.cols}): headers=[${tb.headerCells.join(' | ')}]${tb.rowLabels.length ? `; rows=[${tb.rowLabels.slice(0, 8).join(', ')}]` : ''}`
      )
      .join('\n');
    parts.push(`Table Structures & Fields:\n${tblDesc}`);
  }
  if (profile.blueprintExcerpt) {
    parts.push(`Sample Text/Structure Excerpt:\n${profile.blueprintExcerpt.slice(0, 5000)}`);
  }
  return parts.join('\n\n');
}

export function formatMarginSummary(margins: SampleDocxProfile['margins']): string {
  return `T ${twipsToMm(margins.top)} · R ${twipsToMm(margins.right)} · B ${twipsToMm(margins.bottom)} · L ${twipsToMm(margins.left)} mm`;
}

/**
 * Helper to convert a dataURL back into raw Uint8Array bytes for docx ImageRun.
 */
export function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
