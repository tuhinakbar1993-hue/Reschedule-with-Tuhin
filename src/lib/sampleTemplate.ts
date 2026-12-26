import JSZip from 'jszip';
import { saveSampleDocxBinary } from './storage';

export interface SampleTableSchema {
  index: number;
  rows: number;
  cols: number;
  headerCells: string[];
  rowLabels: string[];
  gridColWidths?: number[];
  nestedTableCount?: number;
  mergedCellCount?: number;
  shadingColors?: string[];
  depth?: number;
}

export interface SampleTemplateSlot {
  slotId: string;
  kind: 'paragraph' | 'cell_paragraph' | 'header_tag';
  originalText: string;
  isPlaceholder: boolean;
  context: string;
  sectionHeading?: string;
  tableIndex?: number;
  rowIndex?: number;
  colIndex?: number;
  rowLabel?: string;
  colHeader?: string;
  nestedDepth?: number;
  isHeaderRow?: boolean;
  maxSuggestedLines?: number;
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
  // Deep OOXML inspection fields (optional for full backward compatibility)
  hasOriginalBinary?: boolean;
  nestedTableCount?: number;
  mergedCellCount?: number;
  pageBreakCount?: number;
  sectionCount?: number;
  lineSpacingRule?: string;
  alignmentProfile?: string;
  shadingColors?: string[];
  fontStylesSummary?: string;
  templateSlots?: SampleTemplateSlot[];
  totalSlotCount?: number;
  xmlFingerprint?: DocxXmlFingerprint;
}

export interface DocxXmlFingerprint {
  pageWidthTwips: number;
  pageHeightTwips: number;
  orientation: 'portrait' | 'landscape';
  margins: { top: number; right: number; bottom: number; left: number; header: number; footer: number };
  sectionCount: number;
  primaryFont: string;
  bodyFontSizePt: number;
  tableCount: number;
  nestedTableCount: number;
  mergedCellCount: number;
  pageBreakCount: number;
  gridColSignature: string;
  headerPartCount: number;
  footerPartCount: number;
  mediaCount: number;
  hasPageNumbers: boolean;
  borderCount: number;
  shadingCount: number;
  paragraphAlignSignature: string;
}

/**
 * Computes a deterministic structural & formatting fingerprint from an open JSZip .docx archive
 * so the generated output can be compared accurately against the uploaded master sample.
 */
export async function computeDocxXmlFingerprint(zip: JSZip): Promise<DocxXmlFingerprint> {
  const docXml = (await zip.file('word/document.xml')?.async('string')) || '';
  const docParsed = parseXmlSafe(docXml);

  let pageWidthTwips = 11906;
  let pageHeightTwips = 16838;
  let orientation: 'portrait' | 'landscape' = 'portrait';
  let sectionCount = 1;
  const margins = { top: 0, right: 0, bottom: 0, left: 0, header: 0, footer: 0 };

  let tableCount = 0;
  let nestedTableCount = 0;
  let mergedCellCount = 0;
  let pageBreakCount = 0;
  let borderCount = 0;
  let shadingCount = 0;
  const fontCounts: Record<string, number> = {};
  const sizeCounts: Record<number, number> = {};
  const alignCounts: Record<string, number> = {};
  const gridSigParts: string[] = [];

  if (docParsed) {
    const sectPrs = Array.from(docParsed.getElementsByTagNameNS('*', 'sectPr'));
    sectionCount = Math.max(1, sectPrs.length);
    const pgSz = sectPrs[0]?.getElementsByTagNameNS('*', 'pgSz')[0] || docParsed.getElementsByTagNameNS('*', 'pgSz')[0];
    if (pgSz) {
      pageWidthTwips = Number(getXmlAttr(pgSz, 'w')) || pageWidthTwips;
      pageHeightTwips = Number(getXmlAttr(pgSz, 'h')) || pageHeightTwips;
      orientation = getXmlAttr(pgSz, 'orient') === 'landscape' || pageWidthTwips > pageHeightTwips ? 'landscape' : 'portrait';
    }
    const pgMar = sectPrs[0]?.getElementsByTagNameNS('*', 'pgMar')[0] || docParsed.getElementsByTagNameNS('*', 'pgMar')[0];
    if (pgMar) {
      for (const k of ['top', 'right', 'bottom', 'left', 'header', 'footer'] as const) {
        margins[k] = Number(getXmlAttr(pgMar, k)) || 0;
      }
    }

    Array.from(docParsed.getElementsByTagNameNS('*', 'rFonts')).forEach((rf) => {
      const f = getXmlAttr(rf, 'ascii') || getXmlAttr(rf, 'hAnsi') || getXmlAttr(rf, 'cs');
      if (f) fontCounts[f] = (fontCounts[f] || 0) + 1;
    });
    Array.from(docParsed.getElementsByTagNameNS('*', 'sz')).forEach((sz) => {
      const hp = Number(getXmlAttr(sz, 'val'));
      if (Number.isFinite(hp) && hp > 0) {
        const pt = hp / 2;
        sizeCounts[pt] = (sizeCounts[pt] || 0) + 1;
      }
    });
    Array.from(docParsed.getElementsByTagNameNS('*', 'jc')).forEach((jc) => {
      const v = getXmlAttr(jc, 'val');
      if (v) alignCounts[v] = (alignCounts[v] || 0) + 1;
    });

    const allTables = Array.from(docParsed.getElementsByTagNameNS('*', 'tbl'));
    tableCount = allTables.length;
    allTables.forEach((tbl) => {
      const p = tbl.parentElement;
      if (p && p.localName === 'tc') nestedTableCount += 1;
      const grid = getDirectChildrenByLocalName(tbl, 'tblGrid')[0];
      const cols = grid ? getDirectChildrenByLocalName(grid, 'gridCol').map((gc) => getXmlAttr(gc, 'w') || '0') : [];
      if (cols.length > 0 && gridSigParts.length < 25) {
        gridSigParts.push(cols.join(','));
      }
    });

    mergedCellCount =
      docParsed.getElementsByTagNameNS('*', 'gridSpan').length +
      docParsed.getElementsByTagNameNS('*', 'vMerge').length;
    pageBreakCount =
      Array.from(docParsed.getElementsByTagNameNS('*', 'br')).filter((br) => getXmlAttr(br, 'type') === 'page').length +
      docParsed.getElementsByTagNameNS('*', 'pageBreakBefore').length;
    borderCount = docParsed.getElementsByTagNameNS('*', 'tblBorders').length + docParsed.getElementsByTagNameNS('*', 'tcBorders').length;
    shadingCount = docParsed.getElementsByTagNameNS('*', 'shd').length;
  }

  const headerFiles = Object.keys(zip.files).filter((k) => /^word\/header\d*\.xml$/i.test(k));
  const footerFiles = Object.keys(zip.files).filter((k) => /^word\/footer\d*\.xml$/i.test(k));
  const mediaFiles = Object.keys(zip.files).filter((k) => /^word\/media\//i.test(k));
  let hasPageNumbers = false;
  for (const ff of footerFiles) {
    const fXml = (await zip.file(ff)?.async('string')) || '';
    if (/PAGE|NUMPAGES/i.test(fXml)) hasPageNumbers = true;
  }

  const primaryFont = Object.entries(fontCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Times New Roman';
  const bodyFontSizePt = Number(Object.entries(sizeCounts).sort((a, b) => b[1] - a[1])[0]?.[0]) || 9;
  const paragraphAlignSignature = Object.entries(alignCounts)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([k, v]) => `${k}:${v}`)
    .join('|');

  return {
    pageWidthTwips,
    pageHeightTwips,
    orientation,
    margins,
    sectionCount,
    primaryFont,
    bodyFontSizePt,
    tableCount,
    nestedTableCount,
    mergedCellCount,
    pageBreakCount,
    gridColSignature: gridSigParts.join(';'),
    headerPartCount: headerFiles.length,
    footerPartCount: footerFiles.length,
    mediaCount: mediaFiles.length,
    hasPageNumbers,
    borderCount,
    shadingCount,
    paragraphAlignSignature,
  };
}

function twipsToMm(twips: number): number {
  return Math.round((twips / 56.6929) * 10) / 10;
}

export function parseXmlSafe(xml: string): Document | null {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xml, 'application/xml');
    if (doc.querySelector('parsererror')) return null;
    return doc;
  } catch {
    return null;
  }
}

export function getXmlAttr(el: Element | null | undefined, localName: string): string | null {
  if (!el) return null;
  return el.getAttribute(`w:${localName}`) || el.getAttribute(localName);
}

export function getDirectChildrenByLocalName(el: Element, localName: string): Element[] {
  const out: Element[] = [];
  for (let i = 0; i < el.children.length; i++) {
    const child = el.children[i];
    if (child.localName === localName) out.push(child);
  }
  return out;
}

export function getParagraphPlainText(pEl: Element): string {
  const texts = Array.from(pEl.getElementsByTagNameNS('*', 't')).map((t) => t.textContent || '');
  return texts.join('').replace(/\s+/g, ' ').trim();
}

export function getCellPlainText(tcEl: Element): string {
  const ps = getDirectChildrenByLocalName(tcEl, 'p');
  return ps.map(getParagraphPlainText).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

function extractTextFromXml(doc: Document | null): string[] {
  if (!doc) return [];
  const paragraphs = Array.from(doc.getElementsByTagNameNS('*', 'p'));
  const lines: string[] = [];
  for (const para of paragraphs) {
    const joined = getParagraphPlainText(para);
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
 * Heuristic to detect template placeholder blanks, dotted blanks, illustrative dates,
 * or editable fields versus purely structural headings/labels.
 */
export function isLikelyPlaceholderOrValueText(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (/(\.{2,}|…{1,}|_{2,}|\[[^\]]{3,}\]|x{3,}|dd\/mm\/yyyy|2026\/\s*$)/i.test(trimmed)) return true;
  if (/^(tk\.?\s*[\d,.]+|[\d,.]+\s*(million|lakh|%|years?|months?)?)$/i.test(trimmed)) return true;
  if (/^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/.test(trimmed)) return true;
  if (/\b(1st\/2nd\/3rd|special rescheduling|please provide|mention|write nil|if yes|if any)\b/i.test(trimmed)) {
    return true;
  }
  if (/^([A-Z][a-z]+\s+){1,6}(ltd|limited|plc|enterprise|traders|industries|corporation|mills|branch)\b/i.test(trimmed)) {
    return true;
  }
  return false;
}

/**
 * Determines whether a paragraph looks like an immutable structural heading or clause label
 * (so we preserve it verbatim unless it contains inline placeholders).
 */
function isPureHeadingOrStaticLabel(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (isLikelyPlaceholderOrValueText(trimmed)) return false;
  if (
    /^(SL|Sl\.?|No\.?|Mode|Limit|Original|RSD|Particulars|Remarks|STATUS|Total|TOTAL|Grand[\s-]?Total|Sub[\s-]?Total|MV|FSV|Borrower|Guarantor|Name of|Type of|Case No|Filing date|Amount|Previous date|Next date|Present status|Authority|Value|Schedule|Age|Education|Designation|Share|Experience|Net worth|Outlook|Validity|Long Term|Short Term|Grade|Quantitative|Qualitative|Year|Gross Sales|Gross Profit|Net Profit|Total Asset|Total Liabilities|Net Worth|Funded|Non[\s-]?Funded|Branch|SAMD|HOIC|MEC|Tenure|Down payment|Gestation|Primary:|Collateral:|Others:)$/i.test(
      trimmed
    )
  ) {
    return true;
  }
  if (
    /^\d{1,2}\.\s+[A-Z][^.:]{2,80}:?$/.test(trimmed) &&
    !trimmed.includes('…') &&
    !trimmed.includes('..') &&
    !trimmed.includes('__')
  ) {
    return true;
  }
  return false;
}

/**
 * Checks whether a table cell or paragraph is safe/useful to expose as an AI-replaceable slot.
 * Captures: empty data cells, placeholder strings, filled illustrative content, long narratives,
 * nested table data cells, and inline header/subject lines containing blanks.
 */
function shouldRegisterSlot(
  text: string,
  isHeaderRow: boolean,
  isFirstColLabel: boolean,
  kind: 'paragraph' | 'cell_paragraph'
): boolean {
  const trimmed = text.trim();
  if (kind === 'cell_paragraph') {
    if (isHeaderRow && !isLikelyPlaceholderOrValueText(trimmed)) return false;
    if (!trimmed) return true;
    if (isPureHeadingOrStaticLabel(trimmed)) return false;
    if (isFirstColLabel && trimmed.length < 48 && !isLikelyPlaceholderOrValueText(trimmed)) return false;
    return true;
  }
  if (!trimmed) return false;
  if (isPureHeadingOrStaticLabel(trimmed)) return false;
  if (trimmed.length <= 2) return false;
  return true;
}

/**
 * Deeply inspects an uploaded Microsoft Word (.docx) sample document in the browser,
 * persists the full original binary in IndexedDB for 100% lossless OOXML cloning,
 * and extracts its complete layout DNA, nested tables, merges, formatting, and replaceable slots.
 */
export async function analyzeSampleDocx(file: File): Promise<SampleDocxProfile> {
  const arrayBuffer = await file.arrayBuffer();
  const id = `tpl-${Date.now()}`;
  const hasOriginalBinary = await saveSampleDocxBinary(id, arrayBuffer);

  const zip = await JSZip.loadAsync(arrayBuffer);

  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) {
    throw new Error('Invalid .docx file: word/document.xml was not found.');
  }

  const docXml = await docXmlFile.async('string');
  const stylesXml = (await zip.file('word/styles.xml')?.async('string')) || '';
  const docParsed = parseXmlSafe(docXml);
  const stylesParsed = parseXmlSafe(stylesXml);

  // Page size, orientation, margins & section count
  let pageWidthTwips = 11906;
  let pageHeightTwips = 16838;
  let orientation: 'portrait' | 'landscape' = 'portrait';
  let sectionCount = 1;
  const margins = {
    top: 1440,
    right: 1080,
    bottom: 900,
    left: 1080,
    header: 420,
    footer: 360,
  };

  if (docParsed) {
    const sectPrs = Array.from(docParsed.getElementsByTagNameNS('*', 'sectPr'));
    sectionCount = Math.max(1, sectPrs.length);
    const pgSz = sectPrs[0]?.getElementsByTagNameNS('*', 'pgSz')[0] || docParsed.getElementsByTagNameNS('*', 'pgSz')[0];
    if (pgSz) {
      const w = Number(getXmlAttr(pgSz, 'w'));
      const h = Number(getXmlAttr(pgSz, 'h'));
      const orient = getXmlAttr(pgSz, 'orient');
      if (Number.isFinite(w) && w > 1000) pageWidthTwips = w;
      if (Number.isFinite(h) && h > 1000) pageHeightTwips = h;
      orientation = orient === 'landscape' || pageWidthTwips > pageHeightTwips ? 'landscape' : 'portrait';
    }
    const pgMar = sectPrs[0]?.getElementsByTagNameNS('*', 'pgMar')[0] || docParsed.getElementsByTagNameNS('*', 'pgMar')[0];
    if (pgMar) {
      const keys = ['top', 'right', 'bottom', 'left', 'header', 'footer'] as const;
      for (const k of keys) {
        const val = Number(getXmlAttr(pgMar, k));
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

  // Dominant Font Family, Size, Styles (bold/italic/underline/color)
  const fontCounts: Record<string, number> = {};
  const sizeCounts: Record<number, number> = {};
  let boldRuns = 0;
  let italicRuns = 0;
  let underlineRuns = 0;
  const textColors = new Set<string>();

  const scanTypography = (root: Document | null) => {
    if (!root) return;
    const rFonts = Array.from(root.getElementsByTagNameNS('*', 'rFonts'));
    for (const rf of rFonts) {
      const name = getXmlAttr(rf, 'ascii') || getXmlAttr(rf, 'hAnsi') || getXmlAttr(rf, 'cs');
      if (name && name.trim()) {
        const clean = name.trim();
        fontCounts[clean] = (fontCounts[clean] || 0) + 1;
      }
    }
    const szEls = Array.from(root.getElementsByTagNameNS('*', 'sz'));
    for (const sz of szEls) {
      const halfPts = Number(getXmlAttr(sz, 'val'));
      if (Number.isFinite(halfPts) && halfPts >= 12 && halfPts <= 48) {
        const pt = halfPts / 2;
        sizeCounts[pt] = (sizeCounts[pt] || 0) + 1;
      }
    }
    if (root === docParsed) {
      boldRuns = root.getElementsByTagNameNS('*', 'b').length;
      italicRuns = root.getElementsByTagNameNS('*', 'i').length;
      underlineRuns = root.getElementsByTagNameNS('*', 'u').length;
      Array.from(root.getElementsByTagNameNS('*', 'color')).forEach((el) => {
        const c = getXmlAttr(el, 'val');
        if (c && /^[0-9A-Fa-f]{6}$/.test(c)) textColors.add(`#${c.toUpperCase()}`);
      });
    }
  };

  scanTypography(docParsed);
  scanTypography(stylesParsed);

  const primaryFont =
    Object.entries(fontCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Times New Roman';
  const bodyFontSizePt =
    Number(Object.entries(sizeCounts).sort((a, b) => b[1] - a[1])[0]?.[0]) || 9;
  const headingFontSizePt = Math.min(14, Math.max(bodyFontSizePt + 0.5, 9.5));
  const secondaryFonts = Object.entries(fontCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(1, 3)
    .map(([f]) => f);
  const fontStylesSummary = [
    `Primary: ${primaryFont} ${bodyFontSizePt}pt`,
    secondaryFonts.length ? `Alt: ${secondaryFonts.join(', ')}` : '',
    `B:${boldRuns} I:${italicRuns} U:${underlineRuns}`,
    textColors.size ? `Colors: ${Array.from(textColors).slice(0, 4).join(', ')}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  // Line spacing, spacing rule, paragraph spacing, alignment, page breaks
  let lineSpacingTwips = 220;
  let paragraphAfterTwips = 25;
  let lineSpacingRule = 'auto';
  const alignCounts: Record<string, number> = {};
  let pageBreakCount = 0;

  if (docParsed) {
    const spEls = Array.from(docParsed.getElementsByTagNameNS('*', 'spacing'));
    const lines: number[] = [];
    const afters: number[] = [];
    const ruleCounts: Record<string, number> = {};
    for (const sp of spEls.slice(0, 200)) {
      const ln = Number(getXmlAttr(sp, 'line'));
      const af = Number(getXmlAttr(sp, 'after'));
      const rule = getXmlAttr(sp, 'lineRule');
      if (Number.isFinite(ln) && ln >= 140 && ln <= 540) lines.push(ln);
      if (Number.isFinite(af) && af >= 0 && af <= 240) afters.push(af);
      if (rule) ruleCounts[rule] = (ruleCounts[rule] || 0) + 1;
    }
    if (lines.length > 0) lineSpacingTwips = Math.round(lines.reduce((a, b) => a + b, 0) / lines.length);
    if (afters.length > 0) paragraphAfterTwips = Math.round(afters.reduce((a, b) => a + b, 0) / afters.length);
    const topRule = Object.entries(ruleCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (topRule) lineSpacingRule = topRule;

    Array.from(docParsed.getElementsByTagNameNS('*', 'jc')).forEach((el) => {
      const v = getXmlAttr(el, 'val');
      if (v) alignCounts[v] = (alignCounts[v] || 0) + 1;
    });

    const brs = Array.from(docParsed.getElementsByTagNameNS('*', 'br'));
    pageBreakCount += brs.filter((br) => getXmlAttr(br, 'type') === 'page').length;
    pageBreakCount += docParsed.getElementsByTagNameNS('*', 'pageBreakBefore').length;
  }

  const alignmentProfile =
    Object.entries(alignCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([k, v]) => `${k}:${v}`)
      .join(', ') || 'left';

  // Deep table geometry, borders, shading, merges, nested tables & slot extraction
  let tableCount = 0;
  let nestedTableCount = 0;
  let mergedCellCount = 0;
  let tableBorderStyle: SampleDocxProfile['tableBorderStyle'] = 'dotted';
  let tableBorderColor = '111111';
  let cellMarginTopBottom = 28;
  let cellMarginLeftRight = 56;
  const globalShadingColors = new Set<string>();
  const tableSchemas: SampleTableSchema[] = [];
  const templateSlots: SampleTemplateSlot[] = [];

  if (docParsed) {
    tableCount = docParsed.getElementsByTagNameNS('*', 'tbl').length;
    const borderCounts: Record<string, number> = {};
    const borderColorCounts: Record<string, number> = {};
    for (const tag of ['top', 'bottom', 'left', 'right', 'insideH', 'insideV']) {
      const els = Array.from(docParsed.getElementsByTagNameNS('*', tag));
      for (const el of els) {
        const val = getXmlAttr(el, 'val');
        const col = getXmlAttr(el, 'color');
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
      const topMar = Number(getXmlAttr(tblCellMar.getElementsByTagNameNS('*', 'top')[0], 'w'));
      const leftMar = Number(getXmlAttr(tblCellMar.getElementsByTagNameNS('*', 'left')[0], 'w'));
      if (Number.isFinite(topMar) && topMar >= 0 && topMar <= 240) cellMarginTopBottom = topMar;
      if (Number.isFinite(leftMar) && leftMar >= 0 && leftMar <= 300) cellMarginLeftRight = leftMar;
    }

    Array.from(docParsed.getElementsByTagNameNS('*', 'shd')).forEach((el) => {
      const fill = getXmlAttr(el, 'fill');
      if (fill && fill.toUpperCase() !== 'AUTO' && fill.toUpperCase() !== 'FFFFFF' && /^[0-9A-Fa-f]{6}$/.test(fill)) {
        globalShadingColors.add(`#${fill.toUpperCase()}`);
      }
    });

    const bodyEl = docParsed.getElementsByTagNameNS('*', 'body')[0];
    if (bodyEl) {
      let currentHeading = 'Header / Opening';
      let runningTableIdx = 0;

      const walkTable = (tblEl: Element, tblPath: string, depth: number) => {
        runningTableIdx += 1;
        const myTableIdx = runningTableIdx;
        if (depth > 0) nestedTableCount += 1;

        const tblGrid = getDirectChildrenByLocalName(tblEl, 'tblGrid')[0];
        const gridColWidths = tblGrid
          ? getDirectChildrenByLocalName(tblGrid, 'gridCol')
              .map((gc) => Number(getXmlAttr(gc, 'w')) || 0)
              .filter((w) => w > 0)
          : [];

        const trEls = getDirectChildrenByLocalName(tblEl, 'tr');
        const headerTexts: string[] = [];
        let tblNestedCount = 0;
        let tblMergedCount = 0;
        const tblShading = new Set<string>();
        const rowLabels: string[] = [];
        let maxCols = 0;

        trEls.forEach((tr, rIdx) => {
          const tcEls = getDirectChildrenByLocalName(tr, 'tc');
          maxCols = Math.max(maxCols, tcEls.length);

          if (rIdx === 0) {
            tcEls.forEach((tc) => {
              const txt = getCellPlainText(tc).slice(0, 70);
              if (txt) headerTexts.push(txt);
            });
          }

          const firstCellTxt = tcEls[0] ? getCellPlainText(tcEls[0]).slice(0, 70) : '';
          if (rIdx > 0 && firstCellTxt) rowLabels.push(firstCellTxt);

          const isHeaderRow = rIdx === 0 && trEls.length > 1;

          tcEls.forEach((tc, cIdx) => {
            const tcPr = getDirectChildrenByLocalName(tc, 'tcPr')[0];
            if (tcPr) {
              const gSpan = tcPr.getElementsByTagNameNS('*', 'gridSpan')[0];
              const vMerge = tcPr.getElementsByTagNameNS('*', 'vMerge')[0];
              if (gSpan && Number(getXmlAttr(gSpan, 'val')) > 1) {
                tblMergedCount += 1;
                mergedCellCount += 1;
              }
              if (vMerge) {
                tblMergedCount += 1;
                mergedCellCount += 1;
              }
              const shd = tcPr.getElementsByTagNameNS('*', 'shd')[0];
              const fill = getXmlAttr(shd, 'fill');
              if (fill && fill.toUpperCase() !== 'AUTO' && fill.toUpperCase() !== 'FFFFFF' && /^[0-9A-Fa-f]{6}$/.test(fill)) {
                tblShading.add(`#${fill.toUpperCase()}`);
              }
            }

            // Register direct paragraphs inside this cell (never swallow nested tables)
            const directParas = getDirectChildrenByLocalName(tc, 'p');
            const isFirstColLabel = cIdx === 0 && tcEls.length >= 2;
            const colHeader = headerTexts[cIdx] || headerTexts[Math.min(cIdx, headerTexts.length - 1)] || '';

            directParas.forEach((pEl, pIdx) => {
              const pText = getParagraphPlainText(pEl);
              if (
                templateSlots.length < 900 &&
                shouldRegisterSlot(pText, isHeaderRow, isFirstColLabel, 'cell_paragraph')
              ) {
                const slotId = `${tblPath}/r:${rIdx}/c:${cIdx}/p:${pIdx}`;
                templateSlots.push({
                  slotId,
                  kind: 'cell_paragraph',
                  originalText: pText.slice(0, 320),
                  isPlaceholder: isLikelyPlaceholderOrValueText(pText) || !pText,
                  context: `${currentHeading} | Table #${myTableIdx}${depth > 0 ? ` (nested d${depth})` : ''} R${rIdx + 1}C${cIdx + 1}${firstCellTxt && cIdx > 0 ? ` (${firstCellTxt.slice(0, 35)})` : ''}${colHeader ? ` [${colHeader.slice(0, 35)}]` : ''}`,
                  sectionHeading: currentHeading,
                  tableIndex: myTableIdx,
                  rowIndex: rIdx,
                  colIndex: cIdx,
                  rowLabel: firstCellTxt.slice(0, 60),
                  colHeader: colHeader.slice(0, 60),
                  nestedDepth: depth,
                  isHeaderRow,
                });
              }
            });

            // Recurse into any nested tables inside this cell
            const nestedTbls = getDirectChildrenByLocalName(tc, 'tbl');
            nestedTbls.forEach((nt, nIdx) => {
              tblNestedCount += 1;
              walkTable(nt, `${tblPath}/r:${rIdx}/c:${cIdx}/t:${nIdx}`, depth + 1);
            });
          });
        });

        if (tableSchemas.length < 40) {
          tableSchemas.push({
            index: myTableIdx,
            rows: trEls.length,
            cols: maxCols,
            headerCells: headerTexts.slice(0, 12),
            rowLabels: rowLabels.slice(0, 18),
            gridColWidths: gridColWidths.slice(0, 16),
            nestedTableCount: tblNestedCount,
            mergedCellCount: tblMergedCount,
            shadingColors: Array.from(tblShading).slice(0, 4),
            depth,
          });
        }
      };

      let bodyPIdx = 0;
      let bodyTIdx = 0;
      for (let i = 0; i < bodyEl.children.length; i++) {
        const child = bodyEl.children[i];
        if (child.localName === 'p') {
          const text = getParagraphPlainText(child);
          if (text) {
            if (
              /^(\d+(\.\d+)?[\.\)]\s+|\(?[a-z]\)\s+|SUBJECT:|Agenda No|BOD Memo|Key Points|Justification|Schedule-\d+)/i.test(text) &&
              text.length <= 160
            ) {
              currentHeading = text.slice(0, 100);
            }
            if (templateSlots.length < 900 && shouldRegisterSlot(text, false, false, 'paragraph')) {
              templateSlots.push({
                slotId: `p:${bodyPIdx}`,
                kind: 'paragraph',
                originalText: text.slice(0, 400),
                isPlaceholder: isLikelyPlaceholderOrValueText(text),
                context: `${currentHeading} | Body paragraph #${bodyPIdx + 1}`,
                sectionHeading: currentHeading,
              });
            }
          }
          bodyPIdx += 1;
        } else if (child.localName === 'tbl') {
          walkTable(child, `t:${bodyTIdx}`, 0);
          bodyTIdx += 1;
        }
      }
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

  // Detect numbered section headings, full ordered sequence & extended blueprint excerpt
  const allDocLines = extractTextFromXml(docParsed);
  const detectedHeadings = allDocLines
    .filter((ln) => /^(\d+\.|SUBJECT:|Agenda No|BOD Memo|Key Points|Justification|Summary|Particulars|Recommendation|Observation|Annexure|Appendix)/i.test(ln) && ln.length < 150)
    .slice(0, 60);

  const sectionSequence = allDocLines
    .filter(
      (ln) =>
        /^(\d+(\.\d+)?[\.\)]\s+|\(?[a-z]\)\s+|SUBJECT:|Agenda No|BOD Memo|Key Points|Justification|Schedule-\d+|Table:|Annexure|Appendix)/i.test(ln) &&
        ln.length <= 160
    )
    .slice(0, 90);

  const blueprintExcerpt = allDocLines.slice(0, 650).join('\n').slice(0, 22000);

  const summaryText = `${paperPreset} (${orientation}, ${twipsToMm(pageWidthTwips)}×${twipsToMm(pageHeightTwips)} mm), Font: ${primaryFont} ${bodyFontSizePt}pt, Line: ${lineSpacingTwips} twips (${lineSpacingRule}), Borders: ${tableBorderStyle} (#${tableBorderColor}), Tables: ${tableCount}${nestedTableCount ? ` (${nestedTableCount} nested)` : ''}, Merges: ${mergedCellCount}, Page Breaks: ${pageBreakCount}, Slots: ${templateSlots.length}, Media: ${mediaKeys.length}.`;

  const xmlFingerprint = await computeDocxXmlFingerprint(zip);

  return {
    id,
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
    headerLines: Array.from(new Set(headerLines)).slice(0, 8),
    footerLines: Array.from(new Set(footerLines)).slice(0, 6),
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
    hasOriginalBinary,
    nestedTableCount,
    mergedCellCount,
    pageBreakCount,
    sectionCount,
    lineSpacingRule,
    alignmentProfile,
    shadingColors: Array.from(globalShadingColors).slice(0, 8),
    fontStylesSummary,
    templateSlots,
    totalSlotCount: templateSlots.length,
    xmlFingerprint,
  };
}

export function stripSampleTemplateMedia(
  profile: SampleDocxProfile | null | undefined,
  includeSlots = false
): Omit<SampleDocxProfile, 'logoBase64' | 'secondaryMediaBase64'> | undefined {
  if (!profile) return undefined;
  const { logoBase64: _l, secondaryMediaBase64: _s, templateSlots, ...light } = profile;
  if (!includeSlots) {
    return light;
  }
  return {
    ...light,
    templateSlots: templateSlots?.slice(0, 900),
  };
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
    | 'fontStylesSummary'
    | 'alignmentProfile'
    | 'shadingColors'
    | 'nestedTableCount'
    | 'mergedCellCount'
    | 'pageBreakCount'
    | 'sectionCount'
    | 'margins'
    | 'hasPageNumbers'
    | 'totalSlotCount'
  > | null | undefined
): string {
  if (!profile) return '';
  const parts: string[] = [
    `MASTER SAMPLE OUTPUT TEMPLATE: "${profile.fileName}"`,
    `Layout & Formatting: ${profile.summaryText}`,
  ];
  if (profile.margins) {
    parts.push(`Page Margins: ${formatMarginSummary(profile.margins)} | Sections: ${profile.sectionCount || 1} | Explicit Page Breaks: ${profile.pageBreakCount || 0} | Page Numbers: ${profile.hasPageNumbers ? 'Yes' : 'Default'}`);
  }
  if (profile.fontStylesSummary) {
    parts.push(`Typography & Styles: ${profile.fontStylesSummary}`);
  }
  if (profile.alignmentProfile) {
    parts.push(`Paragraph Alignment Distribution: ${profile.alignmentProfile}`);
  }
  if (profile.shadingColors?.length) {
    parts.push(`Cell Shading Colors: ${profile.shadingColors.join(', ')}`);
  }
  if (profile.headerLines?.length) {
    parts.push(`Header Lines: ${profile.headerLines.join(' | ')}`);
  }
  if (profile.footerLines?.length) {
    parts.push(`Footer Lines: ${profile.footerLines.join(' | ')}`);
  }
  if (profile.aiScrutinySummary) {
    parts.push(`AI Master Structural Audit:\n${profile.aiScrutinySummary}`);
  }
  const seq = profile.sectionSequence?.length ? profile.sectionSequence : profile.detectedHeadings;
  if (seq?.length) {
    parts.push(`Mandatory Exact Section & Subheading Sequence:\n${seq.map((s, i) => `${i + 1}. ${s}`).join('\n')}`);
  }
  if (profile.tableSchemas?.length) {
    const tblDesc = profile.tableSchemas
      .slice(0, 35)
      .map(
        (tb) =>
          `Table #${tb.index}${tb.depth ? ` [Nested d${tb.depth}]` : ''} (${tb.rows}x${tb.cols}${tb.mergedCellCount ? `, ${tb.mergedCellCount} merges` : ''}${tb.nestedTableCount ? `, ${tb.nestedTableCount} nested` : ''}${tb.gridColWidths?.length ? `, gridCols=[${tb.gridColWidths.slice(0, 8).join(',')}]` : ''}): headers=[${tb.headerCells.join(' | ')}]${tb.rowLabels.length ? `; rows=[${tb.rowLabels.slice(0, 12).join(', ')}]` : ''}`
      )
      .join('\n');
    parts.push(`Exact Table & Nested Table Structures:\n${tblDesc}`);
  }
  if (profile.blueprintExcerpt && !profile.aiScrutinySummary) {
    parts.push(`Sample Structure Excerpt:\n${profile.blueprintExcerpt.slice(0, 9000)}`);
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
