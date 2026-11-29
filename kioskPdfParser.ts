import { KioskTransaction, KioskTransactionStatus } from '../types/banking';
import { KO_ID_DEFAULT, REPORT_DATE_DEFAULT } from '../data/mockKioskTransactions';
import {
  auditKioskTransactions,
  getTransactionCashImpact,
  parseKioskDateTimeMs,
  reconcileKioskRunningBalances,
  RunningBalanceAuditResult,
  TransactionAuditSummary
} from './kioskTransactionAuditor';

export interface ParsedKioskReportResult {
  koId: string;
  reportDate: string; // Primary date (DD-MM-YYYY)
  fromDate?: string;
  toDate?: string;
  openingHolding?: number;
  datesFound: string[]; // All unique DD-MM-YYYY dates present across extracted transactions
  transactions: KioskTransaction[];
  audit: TransactionAuditSummary;
  runningAudit?: RunningBalanceAuditResult;
  success: boolean;
  messageMr: string;
  pageCount?: number;
  rawTextSample?: string;
}

interface PdfTextToken {
  x: number;
  y: number;
  font: string;
  text: string;
}

interface PdfObjectEntry {
  dict: string;
  rawStream: Uint8Array | null;
}

function bytesToLatin1(bytes: Uint8Array, start = 0, end = bytes.length): string {
  const CHUNK = 0x8000;
  let out = '';
  for (let i = start; i < end; i += CHUNK) {
    const slice = bytes.subarray(i, Math.min(i + CHUNK, end));
    out += String.fromCharCode(...slice);
  }
  return out;
}

function latin1ToBytes(str: string): Uint8Array {
  const arr = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    arr[i] = str.charCodeAt(i) & 0xff;
  }
  return arr;
}

async function decompressFlateBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'undefined') {
    for (const format of ['deflate', 'deflate-raw'] as const) {
      try {
        const copy = new Uint8Array(compressed.byteLength);
        copy.set(compressed);
        const ds = new DecompressionStream(format);
        const stream = new Blob([copy.buffer]).stream().pipeThrough(ds);
        const ab = await new Response(stream).arrayBuffer();
        return new Uint8Array(ab);
      } catch {
        // Try next format
      }
    }
  }
  throw new Error('FlateDecode decompression is not supported or stream is corrupted.');
}

/**
 * Parses PDF indirect objects using byte-accurate slicing so binary Flate streams remain intact.
 */
function parsePdfObjects(pdfBytes: Uint8Array): Map<string, PdfObjectEntry> {
  const latin1 = bytesToLatin1(pdfBytes);
  const objects = new Map<string, PdfObjectEntry>();

  // Pass 1: record simple scalar objects (used to resolve indirect /Length N 0 R references)
  const scalarInts = new Map<string, number>();
  for (const sm of latin1.matchAll(/\b(\d+)\s+\d+\s+obj\s*(\d+)\s*endobj\b/g)) {
    scalarInts.set(sm[1], parseInt(sm[2], 10));
  }

  const objRegex = /(\d+)\s+\d+\s+obj\b/g;
  let m: RegExpExecArray | null;

  while ((m = objRegex.exec(latin1)) !== null) {
    const objId = m[1];
    const bodyStart = m.index + m[0].length;
    const firstEndObjIdx = latin1.indexOf('endobj', bodyStart);
    if (firstEndObjIdx === -1) continue;

    // Locate a real ">> stream" marker before endobj
    const preEndObj = latin1.slice(bodyStart, firstEndObjIdx);
    const streamHeaderMatch = preEndObj.match(/([\s\S]*?>>\s*)stream\b/);

    if (streamHeaderMatch && streamHeaderMatch.index !== undefined) {
      const dict = streamHeaderMatch[1];
      let sStart = bodyStart + streamHeaderMatch.index + streamHeaderMatch[0].length;
      if (pdfBytes[sStart] === 13 && pdfBytes[sStart + 1] === 10) sStart += 2; // \r\n
      else if (pdfBytes[sStart] === 10 || pdfBytes[sStart] === 13) sStart += 1; // \n or \r

      let streamLen: number | null = null;
      const directLenMatch = dict.match(/\/Length\s+(\d+)\b(?!\s+\d+\s+R)/);
      if (directLenMatch) {
        streamLen = parseInt(directLenMatch[1], 10);
      } else {
        const refLenMatch = dict.match(/\/Length\s+(\d+)\s+0\s+R\b/);
        if (refLenMatch && scalarInts.has(refLenMatch[1])) {
          streamLen = scalarInts.get(refLenMatch[1])!;
        }
      }

      if (streamLen !== null && sStart + streamLen <= pdfBytes.length) {
        objects.set(objId, {
          dict,
          rawStream: pdfBytes.subarray(sStart, sStart + streamLen)
        });
        const realEndObj = latin1.indexOf('endobj', sStart + streamLen);
        objRegex.lastIndex = realEndObj !== -1 ? realEndObj + 6 : sStart + streamLen;
        continue;
      }

      // Fallback when /Length is unavailable: strip strictly one EOL before endstream
      const endStreamKwIdx = latin1.indexOf('endstream', sStart);
      if (endStreamKwIdx !== -1) {
        let sEnd = endStreamKwIdx;
        if (sEnd >= sStart + 2 && pdfBytes[sEnd - 2] === 13 && pdfBytes[sEnd - 1] === 10) {
          sEnd -= 2;
        } else if (sEnd > sStart && (pdfBytes[sEnd - 1] === 10 || pdfBytes[sEnd - 1] === 13)) {
          sEnd -= 1;
        }
        objects.set(objId, {
          dict,
          rawStream: pdfBytes.subarray(sStart, Math.max(sStart, sEnd))
        });
        const realEndObj = latin1.indexOf('endobj', endStreamKwIdx + 9);
        objRegex.lastIndex = realEndObj !== -1 ? realEndObj + 6 : endStreamKwIdx + 9;
        continue;
      }
    }

    objects.set(objId, {
      dict: preEndObj,
      rawStream: null
    });
    objRegex.lastIndex = firstEndObjIdx + 6;
  }

  return objects;
}

async function getDecompressedObjectText(
  objId: string,
  objects: Map<string, PdfObjectEntry>,
  cache: Map<string, string>
): Promise<string | null> {
  if (cache.has(objId)) return cache.get(objId)!;
  const entry = objects.get(objId);
  if (!entry || !entry.rawStream) return null;

  let bytes = entry.rawStream;
  if (/\/FlateDecode\b/.test(entry.dict)) {
    bytes = await decompressFlateBytes(bytes);
  }
  const text = bytesToLatin1(bytes);
  cache.set(objId, text);
  return text;
}

/**
 * Parses a /ToUnicode CMap stream into a CID -> Unicode string map.
 */
function parseToUnicodeCMap(cmapText: string): Map<number, string> {
  const map = new Map<number, string>();

  const decodeHexUtf16 = (hex: string): string => {
    const clean = hex.trim();
    if (!clean) return '';
    if (clean.length <= 4) {
      return String.fromCodePoint(parseInt(clean, 16));
    }
    let out = '';
    for (let i = 0; i < clean.length; i += 4) {
      const slice = clean.slice(i, i + 4);
      if (slice) out += String.fromCodePoint(parseInt(slice, 16));
    }
    return out;
  };

  for (const bm of cmapText.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const pm of bm[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) {
      const src = parseInt(pm[1], 16);
      map.set(src, decodeHexUtf16(pm[2]));
    }
  }

  for (const bm of cmapText.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const pm of bm[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(?:<([0-9a-fA-F]+)>|\[([^\]]+)\])/g)) {
      const start = parseInt(pm[1], 16);
      const end = parseInt(pm[2], 16);
      if (pm[3]) {
        let dst = parseInt(pm[3], 16);
        for (let code = start; code <= end; code++, dst++) {
          map.set(code, String.fromCodePoint(dst));
        }
      } else if (pm[4]) {
        const items = Array.from(pm[4].matchAll(/<([0-9a-fA-F]+)>/g)).map(x => x[1]);
        for (let code = start, idx = 0; code <= end && idx < items.length; code++, idx++) {
          map.set(code, decodeHexUtf16(items[idx]));
        }
      }
    }
  }

  return map;
}

function unescapePdfLiteralBytes(rawStr: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < rawStr.length; i++) {
    const ch = rawStr.charCodeAt(i);
    if (ch === 92) {
      i++;
      if (i >= rawStr.length) break;
      const esc = rawStr[i];
      if (esc === 'n') bytes.push(10);
      else if (esc === 'r') bytes.push(13);
      else if (esc === 't') bytes.push(9);
      else if (esc === 'b') bytes.push(8);
      else if (esc === 'f') bytes.push(12);
      else if (esc === '(') bytes.push(40);
      else if (esc === ')') bytes.push(41);
      else if (esc === '\\') bytes.push(92);
      else if (esc === '\r') {
        if (i + 1 < rawStr.length && rawStr[i + 1] === '\n') i++;
      } else if (esc === '\n') {
        // line continuation
      } else if (esc >= '0' && esc <= '7') {
        let oct = esc;
        if (i + 1 < rawStr.length && rawStr[i + 1] >= '0' && rawStr[i + 1] <= '7') {
          oct += rawStr[++i];
          if (i + 1 < rawStr.length && rawStr[i + 1] >= '0' && rawStr[i + 1] <= '7') {
            oct += rawStr[++i];
          }
        }
        bytes.push(parseInt(oct, 8));
      } else {
        bytes.push(rawStr.charCodeAt(i) & 0xff);
      }
    } else {
      bytes.push(ch & 0xff);
    }
  }
  return bytes;
}

function hexStringToBytes(hexStr: string): number[] {
  const clean = hexStr.replace(/\s+/g, '');
  const padded = clean.length % 2 === 1 ? `${clean}0` : clean;
  const bytes: number[] = [];
  for (let i = 0; i < padded.length; i += 2) {
    bytes.push(parseInt(padded.slice(i, i + 2), 16));
  }
  return bytes;
}

function decodePdfBytesWithCMap(bytes: number[], cmap?: Map<number, string>): string {
  if (!cmap || cmap.size === 0) {
    return bytes.map(b => (b >= 32 && b <= 126 ? String.fromCharCode(b) : b === 0 ? '' : String.fromCharCode(b))).join('');
  }

  // Detect 2-byte Identity-H vs 1-byte simple font CMap
  const maxKey = Math.max(...cmap.keys());
  const looksTwoByte = bytes.length >= 2 && bytes.length % 2 === 0 && (bytes[0] === 0 || maxKey > 255);

  if (looksTwoByte) {
    let out = '';
    for (let i = 0; i + 1 < bytes.length; i += 2) {
      const cid = (bytes[i] << 8) | bytes[i + 1];
      out += cmap.get(cid) ?? '';
    }
    return out;
  }

  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += cmap.get(bytes[i]) ?? '';
  }
  return out;
}

/**
 * Extracts positioned text tokens from a PDF content stream.
 */
function extractTokensFromContentStream(
  contentStream: string,
  fontMaps: Map<string, Map<number, string>>
): PdfTextToken[] {
  const tokens: PdfTextToken[] = [];

  for (const bt of contentStream.matchAll(/\bBT\b([\s\S]*?)\bET\b/g)) {
    const blk = bt[1];
    let x = 0;
    let y = 0;
    let font = '/F1';
    let leading = 12;
    let i = 0;

    const readLiteral = (startIdx: number): { raw: string; endIdx: number } => {
      let j = startIdx + 1;
      let depth = 1;
      let s = '';
      while (j < blk.length && depth > 0) {
        const ch = blk[j];
        if (ch === '\\' && j + 1 < blk.length) {
          s += ch + blk[j + 1];
          j += 2;
          continue;
        }
        if (ch === '(') depth++;
        else if (ch === ')') {
          depth--;
          if (depth === 0) break;
        }
        s += ch;
        j++;
      }
      return { raw: s, endIdx: j };
    };

    while (i < blk.length) {
      const ch = blk[i];

      // Literal string followed by Tj or ' or "
      if (ch === '(') {
        const { raw, endIdx } = readLiteral(i);
        const rest = blk.slice(endIdx + 1);
        const opMatch = rest.match(/^\s*(Tj|'|")\b/) || rest.match(/^\s*(')/);
        if (opMatch) {
          if (opMatch[1] === "'") y -= leading;
          const bytes = unescapePdfLiteralBytes(raw);
          const decoded = decodePdfBytesWithCMap(bytes, fontMaps.get(font)).trim();
          if (decoded) {
            tokens.push({ x, y, font, text: decoded });
          }
          i = endIdx + 1 + opMatch[0].length;
          continue;
        }
        i = endIdx + 1;
        continue;
      }

      // Hex string <...> followed by Tj
      if (ch === '<' && blk[i + 1] !== '<') {
        const closeIdx = blk.indexOf('>', i + 1);
        if (closeIdx !== -1) {
          const hex = blk.slice(i + 1, closeIdx);
          const rest = blk.slice(closeIdx + 1);
          const tjMatch = rest.match(/^\s*Tj\b/);
          if (tjMatch) {
            const bytes = hexStringToBytes(hex);
            const decoded = decodePdfBytesWithCMap(bytes, fontMaps.get(font)).trim();
            if (decoded) {
              tokens.push({ x, y, font, text: decoded });
            }
            i = closeIdx + 1 + tjMatch[0].length;
            continue;
          }
          i = closeIdx + 1;
          continue;
        }
      }

      // Array [...] TJ
      if (ch === '[') {
        let j = i + 1;
        let combined = '';
        while (j < blk.length && blk[j] !== ']') {
          if (blk[j] === '(') {
            let k = j + 1;
            let depth = 1;
            let raw = '';
            while (k < blk.length && depth > 0) {
              if (blk[k] === '\\' && k + 1 < blk.length) {
                raw += blk[k] + blk[k + 1];
                k += 2;
                continue;
              }
              if (blk[k] === '(') depth++;
              else if (blk[k] === ')') {
                depth--;
                if (depth === 0) break;
              }
              raw += blk[k];
              k++;
            }
            combined += decodePdfBytesWithCMap(unescapePdfLiteralBytes(raw), fontMaps.get(font));
            j = k + 1;
          } else if (blk[j] === '<' && blk[j + 1] !== '<') {
            const closeIdx = blk.indexOf('>', j + 1);
            if (closeIdx !== -1) {
              const hex = blk.slice(j + 1, closeIdx);
              combined += decodePdfBytesWithCMap(hexStringToBytes(hex), fontMaps.get(font));
              j = closeIdx + 1;
            } else {
              j++;
            }
          } else {
            j++;
          }
        }
        const rest = blk.slice(j + 1);
        const tjArrMatch = rest.match(/^\s*TJ\b/);
        if (tjArrMatch) {
          const clean = combined.trim();
          if (clean) tokens.push({ x, y, font, text: clean });
          i = j + 1 + tjArrMatch[0].length;
          continue;
        }
      }

      const sub = blk.slice(i);
      let mm: RegExpMatchArray | null;
      if ((mm = sub.match(/^([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+Tm\b/))) {
        x = parseFloat(mm[5]);
        y = parseFloat(mm[6]);
        i += mm[0].length;
        continue;
      }
      if ((mm = sub.match(/^([-\d.]+)\s+([-\d.]+)\s+Td\b/))) {
        x += parseFloat(mm[1]);
        y += parseFloat(mm[2]);
        i += mm[0].length;
        continue;
      }
      if ((mm = sub.match(/^([-\d.]+)\s+([-\d.]+)\s+TD\b/))) {
        leading = -parseFloat(mm[2]);
        x += parseFloat(mm[1]);
        y += parseFloat(mm[2]);
        i += mm[0].length;
        continue;
      }
      if ((mm = sub.match(/^T\*\b/))) {
        y -= leading;
        i += mm[0].length;
        continue;
      }
      if ((mm = sub.match(/^([-\d.]+)\s+TL\b/))) {
        leading = parseFloat(mm[1]);
        i += mm[0].length;
        continue;
      }
      if ((mm = sub.match(/^(\/F[A-Za-z0-9_-]+)\s+[-\d.]+\s+Tf\b/))) {
        font = mm[1];
        i += mm[0].length;
        continue;
      }

      i++;
    }
  }

  return tokens;
}

/**
 * Resolves font -> ToUnicode CMap mappings from a page dictionary (including parent Resources).
 */
async function buildFontMapsForDict(
  dictStr: string,
  objects: Map<string, PdfObjectEntry>,
  streamCache: Map<string, string>
): Promise<Map<string, Map<number, string>>> {
  const fontMaps = new Map<string, Map<number, string>>();

  // Expand /Resources ref if indirect
  let resolvedDict = dictStr;
  const resRef = dictStr.match(/\/Resources\s+(\d+)\s+0\s+R/);
  if (resRef) {
    resolvedDict += ' ' + (objects.get(resRef[1])?.dict || '');
  }
  const fontDictRef = resolvedDict.match(/\/Font\s+(\d+)\s+0\s+R/);
  if (fontDictRef) {
    resolvedDict += ' ' + (objects.get(fontDictRef[1])?.dict || '');
  }

  for (const fm of resolvedDict.matchAll(/(\/[A-Za-z0-9_-]+)\s+(\d+)\s+0\s+R/g)) {
    const fontKey = fm[1];
    const fontObjId = fm[2];
    const fontObj = objects.get(fontObjId);
    if (!fontObj) continue;
    const toUniMatch = fontObj.dict.match(/\/ToUnicode\s+(\d+)\s+0\s+R/);
    if (toUniMatch) {
      const cmapText = await getDecompressedObjectText(toUniMatch[1], objects, streamCache);
      if (cmapText) {
        fontMaps.set(fontKey, parseToUnicodeCMap(cmapText));
      }
    }
  }

  return fontMaps;
}

/**
 * Collects Page object IDs in true document order via Catalog -> Pages -> Kids tree.
 */
function collectPageObjectIds(objects: Map<string, PdfObjectEntry>): string[] {
  const ordered: string[] = [];
  const visited = new Set<string>();

  const walk = (nodeId: string) => {
    if (visited.has(nodeId)) return;
    visited.add(nodeId);
    const obj = objects.get(nodeId);
    if (!obj) return;
    if (/\/Type\s*\/Pages\b/.test(obj.dict)) {
      const kidsMatch = obj.dict.match(/\/Kids\s*\[([^\]]+)\]/);
      if (kidsMatch) {
        for (const rm of kidsMatch[1].matchAll(/(\d+)\s+0\s+R/g)) {
          walk(rm[1]);
        }
      }
    } else if (/\/Type\s*\/Page\b/.test(obj.dict)) {
      ordered.push(nodeId);
    }
  };

  // Start from Catalog -> /Pages ref, or directly from root /Pages node
  for (const [, entry] of objects) {
    if (/\/Type\s*\/Catalog\b/.test(entry.dict)) {
      const pagesRef = entry.dict.match(/\/Pages\s+(\d+)\s+0\s+R/);
      if (pagesRef) walk(pagesRef[1]);
    }
  }

  if (ordered.length === 0) {
    for (const [id, entry] of objects) {
      if (/\/Type\s*\/Page\b(?!s)/.test(entry.dict)) ordered.push(id);
    }
  }

  return ordered;
}

interface ColumnBounds {
  srMax: number;
  dtStart: number; dtEnd: number;
  refStart: number; refEnd: number;
  typeStart: number; typeEnd: number;
  nameStart: number; nameEnd: number;
  fromStart: number; fromEnd: number;
  toStart: number; toEnd: number;
  amtStart: number; amtEnd: number;
  chgStart: number; chgEnd: number;
  jrnStart: number; jrnEnd: number;
  statusStart: number; statusEnd: number;
  revStart: number; revEnd: number;
  settlStart: number; settlEnd: number;
  holdStart: number; holdEnd: number;
  cspStart: number;
}

const DEFAULT_SBI_COLUMN_BOUNDS: ColumnBounds = {
  srMax: 44.5,
  dtStart: 44.5, dtEnd: 130.5,
  refStart: 130.5, refEnd: 247.5,
  typeStart: 247.5, typeEnd: 322.5,
  nameStart: 322.5, nameEnd: 422.5,
  fromStart: 422.5, fromEnd: 512.5,
  toStart: 512.5, toEnd: 588.5,
  amtStart: 588.5, amtEnd: 645.5,
  chgStart: 645.5, chgEnd: 715.5,
  jrnStart: 715.5, jrnEnd: 780.5,
  statusStart: 780.5, statusEnd: 827.5,
  revStart: 827.5, revEnd: 900.5,
  settlStart: 900.5, settlEnd: 997.5,
  holdStart: 997.5, holdEnd: 1082.5,
  cspStart: 1082.5
};

/**
 * Extracts vertical column border X positions drawn in the data rows of a JasperReports PDF content stream.
 */
function detectTableVerticalBorders(contentStream: string, maxTopY: number): number[] {
  const counts = new Map<number, number>();
  for (const m of contentStream.matchAll(/([-\d.]+)\s+([-\d.]+)\s+m\s+([-\d.]+)\s+([-\d.]+)\s+l\s+S/g)) {
    const x1 = parseFloat(m[1]);
    const y1 = parseFloat(m[2]);
    const x2 = parseFloat(m[3]);
    const y2 = parseFloat(m[4]);
    const topY = Math.max(y1, y2);
    if (Math.abs(x1 - x2) < 0.8 && Math.abs(y1 - y2) > 12 && topY <= maxTopY) {
      const rounded = Math.round(x1 * 2) / 2;
      counts.set(rounded, (counts.get(rounded) || 0) + 1);
    }
  }
  const lines = Array.from(counts.entries())
    .filter(([, count]) => count >= 2)
    .map(([x]) => x)
    .sort((a, b) => a - b);

  const merged: number[] = [];
  for (const x of lines) {
    if (merged.length === 0 || x - merged[merged.length - 1] > 3) {
      merged.push(x);
    }
  }
  return merged;
}

/**
 * Extracts horizontal row border Y positions drawn in the data rows of a JasperReports PDF content stream.
 */
function detectTableHorizontalBorders(
  contentStream: string,
  maxTopY: number,
  minBottomY: number
): number[] {
  const ys: number[] = [];
  for (const m of contentStream.matchAll(/([-\d.]+)\s+([-\d.]+)\s+m\s+([-\d.]+)\s+([-\d.]+)\s+l\s+S/g)) {
    const x1 = parseFloat(m[1]);
    const y1 = parseFloat(m[2]);
    const x2 = parseFloat(m[3]);
    const y2 = parseFloat(m[4]);
    if (Math.abs(y1 - y2) < 0.8 && Math.abs(x1 - x2) > 20) {
      const yRounded = Math.round(y1 * 2) / 2;
      if (yRounded <= maxTopY && yRounded >= minBottomY) {
        ys.push(yRounded);
      }
    }
  }
  ys.sort((a, b) => b - a);
  const merged: number[] = [];
  for (const y of ys) {
    if (merged.length === 0 || merged[merged.length - 1] - y > 4) {
      merged.push(y);
    }
  }
  return merged;
}

function isMissingHoldingText(raw: string): boolean {
  const s = (raw || '').trim().toLowerCase();
  return !s || s === 'na' || s === 'n/a' || s === 'null' || s === '-' || s === '--';
}

function normalizeStatus(raw: string): KioskTransactionStatus {
  const s = raw.trim().toLowerCase();
  if (s.includes('succ') || s.includes('approv') || s.includes('complet')) return 'Success';
  if (s.includes('pend') || s.includes('wait') || s.includes('process')) return 'Pending';
  if (s.includes('fail') || s.includes('declin') || s.includes('reject') || s.includes('error') || s.includes('revers')) return 'Failure';
  return raw.trim() ? (raw.trim() as KioskTransactionStatus) : 'Failure';
}

function cleanCollapse(str: string): string {
  return str.replace(/\s+/g, ' ').trim();
}

function normalizeDateTime(raw: string, fallbackDate: string): { dateTime: string; dateKey: string } {
  const cleaned = cleanCollapse(raw);
  const fullMatch = cleaned.match(/(\d{2}[-/]\d{2}[-/]\d{4})\s+(\d{1,2}:\d{2}:\d{2}(?:\s*(?:AM|PM))?)/i);
  if (fullMatch) {
    const dateKey = fullMatch[1].replace(/\//g, '-');
    return { dateTime: `${dateKey} ${fullMatch[2].toUpperCase()}`, dateKey };
  }
  const dateOnly = cleaned.match(/(\d{2}[-/]\d{2}[-/]\d{4})/);
  if (dateOnly) {
    const dateKey = dateOnly[1].replace(/\//g, '-');
    return { dateTime: cleaned.replace(/\//g, '-'), dateKey };
  }
  return { dateTime: cleaned || `${fallbackDate}`, dateKey: fallbackDate };
}

function parseNumericAmount(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  const isParensNeg = /^\(.*\)$/.test(trimmed);
  const isTrailingNeg = /-\s*$/.test(trimmed) || /\bDR\b/i.test(trimmed);
  const cleaned = trimmed.replace(/[₹,\s()]/g, '').replace(/(CR|DR)$/i, '');
  const m = cleaned.match(/-?\d+(?:\.\d+)?/);
  if (!m) return 0;
  let val = parseFloat(m[0]);
  if ((isParensNeg || isTrailingNeg) && val > 0) val = -val;
  return Number.isFinite(val) ? val : 0;
}

/**
 * Extracts header metadata & rows from positioned tokens of an SBI Kiosk PDF.
 */
function parseSbiPdfPageTokens(
  pagesTokens: PdfTextToken[][],
  pageStreams: string[],
  fallbackDate: string,
  fallbackKoId: string
): {
  koId: string;
  fromDate?: string;
  toDate?: string;
  openingHolding?: number;
  transactions: KioskTransaction[];
} {
  let koId = fallbackKoId;
  let fromDate: string | undefined;
  let toDate: string | undefined;
  let openingHolding: number | undefined;
  let bounds: ColumnBounds = { ...DEFAULT_SBI_COLUMN_BOUNDS };

  // Inspect Page 1 tokens for report metadata (KO ID, From Date, To Date, Opening Balance) and header cutoff
  const p1Tokens = pagesTokens[0] || [];
  let page1HeaderMinY = 486;

  // Locate header row tokens (around "Sr.", "Amount", "Status")
  const srHeader = p1Tokens.find(t => /^Sr\.?$/i.test(t.text) || /^Sr\.?\s*No\.?$/i.test(t.text));
  const statusHeader = p1Tokens.find(t => /^Status$/i.test(t.text) && t.x > 600);
  if (srHeader || statusHeader) {
    const refY = srHeader?.y ?? statusHeader!.y;
    page1HeaderMinY = refY - 16;

    // Locate metadata row above header row (y > refY + 8)
    const metaTokens = p1Tokens
      .filter(t => t.y > refY + 8 && t.y < refY + 90)
      .sort((a, b) => (Math.abs(a.y - b.y) > 4 ? b.y - a.y : a.x - b.x));

    const koLabelIdx = metaTokens.findIndex(t => /KO\s*ID/i.test(t.text));
    if (koLabelIdx !== -1 && metaTokens[koLabelIdx + 1]) {
      const candidate = metaTokens[koLabelIdx + 1].text.trim();
      if (/^[0-9A-Z]{6,12}$/i.test(candidate)) koId = candidate;
    }

    const metaDates = metaTokens.filter(t => /\d{2}-\d{2}-\d{4}/.test(t.text));
    if (metaDates[0]) fromDate = metaDates[0].text.match(/(\d{2}-\d{2}-\d{4})/)?.[1];
    if (metaDates[1]) toDate = metaDates[1].text.match(/(\d{2}-\d{2}-\d{4})/)?.[1];

    // Check if an explicit Opening Balance / Opening Holding exists in the PDF header area
    const openingIdx = metaTokens.findIndex(t =>
      /opening\s*(bal|balance|holding)/i.test(t.text) || /^opening$/i.test(t.text.trim())
    );
    if (openingIdx !== -1) {
      const lbl = metaTokens[openingIdx];
      const sameLineAfter = metaTokens
        .slice(openingIdx + 1)
        .filter(t => Math.abs(t.y - lbl.y) <= 8 && t.x > lbl.x && /[-()\d]/.test(t.text));
      const joinedCandidate = sameLineAfter
        .map(t => t.text.trim())
        .join('')
        .replace(/^[:\s]+/, '');
      if (/-?\d/.test(joinedCandidate)) {
        openingHolding = parseNumericAmount(joinedCandidate);
      }
    }
  }

  // Dynamically calibrate 15-column table borders using data-row vertical lines strictly below header
  const detectedBorders = pageStreams[0] ? detectTableVerticalBorders(pageStreams[0], page1HeaderMinY + 12) : [];
  if (detectedBorders.length === 16) {
    const b = detectedBorders;
    bounds = {
      srMax: b[1] - 0.5,
      dtStart: b[1] - 0.5, dtEnd: b[2] - 0.5,
      refStart: b[2] - 0.5, refEnd: b[3] - 0.5,
      typeStart: b[3] - 0.5, typeEnd: b[4] - 0.5,
      nameStart: b[4] - 0.5, nameEnd: b[5] - 0.5,
      fromStart: b[5] - 0.5, fromEnd: b[6] - 0.5,
      toStart: b[6] - 0.5, toEnd: b[7] - 0.5,
      amtStart: b[7] - 0.5, amtEnd: b[8] - 0.5,
      chgStart: b[8] - 0.5, chgEnd: b[9] - 0.5,
      jrnStart: b[9] - 0.5, jrnEnd: b[10] - 0.5,
      statusStart: b[10] - 0.5, statusEnd: b[11] - 0.5,
      revStart: b[11] - 0.5, revEnd: b[12] - 0.5,
      settlStart: b[12] - 0.5, settlEnd: b[13] - 0.5,
      holdStart: b[13] - 0.5, holdEnd: b[14] - 0.5,
      cspStart: b[14] - 0.5
    };
  }

  const effectiveDefaultDate = fromDate || fallbackDate;
  const transactions: KioskTransaction[] = [];

  for (let pageIdx = 0; pageIdx < pagesTokens.length; pageIdx++) {
    const tokens = pagesTokens[pageIdx];
    if (tokens.length === 0) continue;

    // Exclude page footer ("@ State Bank of India", "Page X of Y")
    const footerTokens = tokens.filter(t => /State Bank of India|^Page\s+\d+/i.test(t.text) && t.y < 60);
    const footerCutoffY = footerTokens.length > 0 ? Math.max(...footerTokens.map(t => t.y)) + 8 : 30;

    // Detect if this page repeats the column header or starts immediately with data rows
    const pageSrHeader =
      pageIdx === 0
        ? srHeader
        : tokens.find(t => t.x < bounds.srMax + 10 && /^Sr\.?$/i.test(t.text));
    const headerCutoffY = pageSrHeader ? pageSrHeader.y - 6 : 585;

    // Strategy A: Use exact horizontal table grid borders drawn in JasperReports PDF streams
    const hBorders = pageStreams[pageIdx]
      ? detectTableHorizontalBorders(pageStreams[pageIdx], headerCutoffY + 4, footerCutoffY - 5)
      : [];

    interface RowSlice {
      srNo: number;
      yMax: number;
      yMin: number;
    }
    const rowSlices: RowSlice[] = [];

    if (hBorders.length >= 2) {
      for (let r = 0; r < hBorders.length - 1; r++) {
        const yTop = hBorders[r];
        const yBottom = hBorders[r + 1];
        if (yTop - yBottom < 12) continue;
        // Join wrapped digit tokens in Sr. No. column (e.g. "326" + "2" => 3262) top-to-bottom
        const srTokens = tokens
          .filter(
            t =>
              t.x < bounds.srMax &&
              t.y <= yTop + 1 &&
              t.y >= yBottom - 1 &&
              /^\d{1,5}$/.test(t.text.trim())
          )
          .sort((a, b) => b.y - a.y);
        if (srTokens.length === 0) continue;
        const srNo = parseInt(srTokens.map(t => t.text.trim()).join(''), 10);
        if (!Number.isFinite(srNo)) continue;
        rowSlices.push({ srNo, yMax: yTop + 1, yMin: yBottom - 1 });
      }
    }

    // Strategy B: Fallback to grouped Sr. No. anchors when no horizontal gridlines exist
    if (rowSlices.length === 0) {
      const rawAnchors = tokens
        .filter(
          t =>
            t.x < bounds.srMax &&
            t.y < headerCutoffY &&
            t.y > footerCutoffY &&
            /^\d{1,5}$/.test(t.text.trim())
        )
        .sort((a, b) => b.y - a.y);

      const groupedAnchors: { srNo: number; y: number }[] = [];
      for (const tok of rawAnchors) {
        const last = groupedAnchors[groupedAnchors.length - 1];
        if (last && last.y - tok.y < 16) {
          last.srNo = parseInt(`${last.srNo}${tok.text.trim()}`, 10);
        } else {
          groupedAnchors.push({ srNo: parseInt(tok.text.trim(), 10), y: tok.y });
        }
      }

      for (let idx = 0; idx < groupedAnchors.length; idx++) {
        const anchor = groupedAnchors[idx];
        const yMax = idx === 0 ? Math.min(headerCutoffY, anchor.y + 24) : (groupedAnchors[idx - 1].y + anchor.y) / 2;
        const yMin = idx === groupedAnchors.length - 1 ? Math.max(footerCutoffY, anchor.y - 24) : (anchor.y + groupedAnchors[idx + 1].y) / 2;
        rowSlices.push({ srNo: anchor.srNo, yMax, yMin });
      }
    }

    for (const slice of rowSlices) {
      const rowTokens = tokens
        .filter(t => t.y <= slice.yMax && t.y > slice.yMin)
        .sort((a, b) => (Math.abs(a.y - b.y) > 2.5 ? b.y - a.y : a.x - b.x));

      const col = (x0: number, x1: number, sep = ' '): string =>
        cleanCollapse(
          rowTokens
            .filter(t => t.x >= x0 && t.x < x1)
            .map(t => t.text)
            .join(sep)
        );

      const srNo = slice.srNo;
      const rawDateTime = col(bounds.dtStart, bounds.dtEnd, ' ');
      const { dateTime, dateKey } = normalizeDateTime(rawDateTime, effectiveDefaultDate);
      const referenceNumber = col(bounds.refStart, bounds.refEnd, '');
      const typeOfTransaction = col(bounds.typeStart, bounds.typeEnd, ' ') || 'Other';
      const customerName = col(bounds.nameStart, bounds.nameEnd, ' ') || 'null';
      const fromAccount = col(bounds.fromStart, bounds.fromEnd, '') || 'XXXXXX';
      const toAccount = col(bounds.toStart, bounds.toEnd, '') || 'XXXXXX';
      const amount = parseNumericAmount(col(bounds.amtStart, bounds.amtEnd, ''));
      const customerCharge = parseNumericAmount(col(bounds.chgStart, bounds.chgEnd, ''));
      const journalNumber = col(bounds.jrnStart, bounds.jrnEnd, '') || 'null';
      const rawStatus = col(bounds.statusStart, bounds.statusEnd, ' ');
      const status = normalizeStatus(rawStatus);
      const reversalStatus = col(bounds.revStart, bounds.revEnd, ' ') || 'null';
      const settlementAccount = col(bounds.settlStart, bounds.settlEnd, ' ') || 'BC';
      const rawHold = col(bounds.holdStart, bounds.holdEnd, '');
      const koHoldingMissing = isMissingHoldingText(rawHold);
      const koHolding = koHoldingMissing ? 0 : parseNumericAmount(rawHold);
      const rawCsp = col(bounds.cspStart, 2000, '');
      const cspId = rawCsp.match(/1A[0-9A-Z]{6,10}/)?.[0] || rawCsp || koId;

      if (!referenceNumber && amount === 0 && !rawStatus) continue;

      const baseTxn: KioskTransaction = {
        id: `TXN-${dateKey}-${String(srNo).padStart(4, '0')}`,
        srNo,
        dateTime,
        dateKey,
        referenceNumber: referenceNumber || `REF-${srNo}`,
        typeOfTransaction,
        customerName,
        fromAccount,
        toAccount,
        amount,
        customerCharge,
        journalNumber,
        status,
        reversalStatus,
        settlementAccount,
        koHolding,
        koHoldingMissing,
        cspId: cspId.slice(0, 12),
        isVerified: true
      };

      const impact = getTransactionCashImpact(baseTxn);
      baseTxn.cashImpact = impact.type;
      baseTxn.cashImpactNoteMr = impact.labelMr;
      baseTxn.remarks = `${baseTxn.typeOfTransaction} — ${impact.statusTextMr}`;

      transactions.push(baseTxn);
    }
  }

  transactions.sort((a, b) => {
    const dtDiff = parseKioskDateTimeMs(a.dateTime) - parseKioskDateTimeMs(b.dateTime);
    if (dtDiff !== 0) return dtDiff;
    return (a.srNo || 0) - (b.srNo || 0);
  });

  return { koId, fromDate, toDate, openingHolding, transactions };
}

/**
 * Parses CSV / TSV / pasted structured text reports dynamically.
 */
export function parseKioskReportText(rawText: string, fallbackDate: string = REPORT_DATE_DEFAULT): ParsedKioskReportResult {
  const koMatch = rawText.match(/KO\s*ID\s*[:\s]*([0-9A-Z]{6,12})/i) || rawText.match(/\b(1A[0-9A-Z]{6,10})\b/);
  const koId = koMatch ? koMatch[1] : KO_ID_DEFAULT;

  const dateMatch = rawText.match(/(\d{2}-\d{2}-\d{4})/);
  const reportDate = dateMatch ? dateMatch[1] : fallbackDate;

  const openingMatch = rawText.match(/Opening\s*(?:Balance|Holding|Bal)\s*[:\s₹]*(-?\s*[\d,]+(?:\.\d+)?)/i);
  const openingHolding = openingMatch ? parseNumericAmount(openingMatch[1]) : undefined;

  const lines = rawText
    .replace(/\uFEFF/g, '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  const splitCsvLine = (line: string): string[] => {
    if (line.includes('\t') && !line.includes(',')) {
      return line.split('\t').map(c => c.trim().replace(/^"|"$/g, ''));
    }
    const cols: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cols.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    cols.push(cur.trim());
    return cols;
  };

  const transactions: KioskTransaction[] = [];

  for (let i = 0; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    if (cols.length < 6) continue;
    if (/sr\.?\s*no/i.test(cols[0])) continue; // header line

    const srNo = parseInt(cols[0], 10);
    if (!Number.isFinite(srNo)) continue;

    // Standard 15-column SBI KO CSV layout or 13-column layout
    const { dateTime, dateKey } = normalizeDateTime(cols[1] || '', reportDate);
    const referenceNumber = cleanCollapse(cols[2] || '');
    const typeOfTransaction = cleanCollapse(cols[3] || 'Other');
    const customerName = cleanCollapse(cols[4] || 'null');
    const fromAccount = cleanCollapse(cols[5] || 'XXXXXX');
    const toAccount = cleanCollapse(cols[6] || 'XXXXXX');
    const amount = parseNumericAmount(cols[7] || '0');
    const customerCharge = cols.length >= 13 ? parseNumericAmount(cols[8] || '0') : 0;
    const journalNumber = cleanCollapse((cols.length >= 13 ? cols[9] : cols[8]) || 'null');
    const status = normalizeStatus((cols.length >= 13 ? cols[10] : cols[9]) || 'Failure');
    const reversalStatus = cleanCollapse((cols.length >= 13 ? cols[11] : 'null') || 'null');
    const settlementAccount = cleanCollapse((cols.length >= 13 ? cols[12] : 'BC') || 'BC');
    const rawHold = cols.length >= 14 ? cols[13] : '';
    const koHoldingMissing = isMissingHoldingText(rawHold);
    const koHolding = koHoldingMissing ? 0 : parseNumericAmount(rawHold);
    const cspId = cleanCollapse((cols.length >= 15 ? cols[14] : koId) || koId);

    const txn: KioskTransaction = {
      id: `TXN-${dateKey}-${String(srNo).padStart(4, '0')}`,
      srNo,
      dateTime,
      dateKey,
      referenceNumber,
      typeOfTransaction,
      customerName,
      fromAccount,
      toAccount,
      amount,
      customerCharge,
      journalNumber,
      status,
      reversalStatus,
      settlementAccount,
      koHolding,
      koHoldingMissing,
      cspId,
      isVerified: true
    };
    const impact = getTransactionCashImpact(txn);
    txn.cashImpact = impact.type;
    txn.cashImpactNoteMr = impact.labelMr;
    txn.remarks = `${txn.typeOfTransaction} — ${impact.statusTextMr}`;
    transactions.push(txn);
  }

  if (transactions.length === 0) {
    return {
      koId,
      reportDate,
      datesFound: [],
      transactions: [],
      audit: auditKioskTransactions([]),
      success: false,
      messageMr: 'दिलेल्या मजकुरात/CSV फाईलमध्ये वैध SBI Kiosk व्यवहार सापडले नाहीत. कृपया योग्य फाईल निवडा.'
    };
  }

  transactions.sort((a, b) => {
    const dtDiff = parseKioskDateTimeMs(a.dateTime) - parseKioskDateTimeMs(b.dateTime);
    if (dtDiff !== 0) return dtDiff;
    return (a.srNo || 0) - (b.srNo || 0);
  });

  const datesFound = Array.from(new Set(transactions.map(t => t.dateKey || reportDate)));
  const audit = auditKioskTransactions(transactions);
  const runningAudit = reconcileKioskRunningBalances(transactions, {
    pdfHeaderOpeningBalance: openingHolding
  });
  return {
    koId,
    reportDate: datesFound[0] || reportDate,
    openingHolding,
    datesFound,
    transactions,
    audit,
    runningAudit,
    success: true,
    messageMr: `अहवाल यशस्वीरीत्या वाचला! ${transactions.length} व्यवहार (${audit.typeBreakdown.length} प्रकार) पडताळले.`
  };
}

/**
 * Parses an SBI Kiosk PDF binary buffer directly in the browser using dynamic ToUnicode CMaps.
 */
export async function parseKioskPdfBytes(
  pdfBytes: Uint8Array,
  fallbackDate: string = REPORT_DATE_DEFAULT,
  fallbackKoId: string = KO_ID_DEFAULT
): Promise<ParsedKioskReportResult> {
  const objects = parsePdfObjects(pdfBytes);
  const streamCache = new Map<string, string>();
  const pageIds = collectPageObjectIds(objects);

  // Also grab parent /Pages Resources if page objects inherit them
  let inheritedParentDict = '';
  for (const [, obj] of objects) {
    if (/\/Type\s*\/Pages\b/.test(obj.dict) && /\/Resources\b/.test(obj.dict)) {
      inheritedParentDict += ' ' + obj.dict;
    }
  }

  const pagesTokens: PdfTextToken[][] = [];
  const pageStreams: string[] = [];

  for (const pageId of pageIds) {
    const pageObj = objects.get(pageId);
    if (!pageObj) continue;

    const fontMaps = await buildFontMapsForDict(`${inheritedParentDict} ${pageObj.dict}`, objects, streamCache);

    // Collect /Contents object IDs (single ref or array of refs)
    const contentIds: string[] = [];
    const arrMatch = pageObj.dict.match(/\/Contents\s*\[([^\]]+)\]/);
    if (arrMatch) {
      for (const rm of arrMatch[1].matchAll(/(\d+)\s+0\s+R/g)) contentIds.push(rm[1]);
    } else {
      const singleMatch = pageObj.dict.match(/\/Contents\s+(\d+)\s+0\s+R/);
      if (singleMatch) contentIds.push(singleMatch[1]);
    }

    let combinedStream = '';
    for (const cid of contentIds) {
      const txt = await getDecompressedObjectText(cid, objects, streamCache);
      if (txt) combinedStream += '\n' + txt;
    }

    if (combinedStream) {
      pageStreams.push(combinedStream);
      pagesTokens.push(extractTokensFromContentStream(combinedStream, fontMaps));
    }
  }

  // Build ordered text lines from extracted tokens for AI context / varied PDF fallback
  const rawTextLines: string[] = [];
  for (let p = 0; p < pagesTokens.length; p++) {
    const sorted = [...pagesTokens[p]].sort((a, b) =>
      Math.abs(a.y - b.y) > 3 ? b.y - a.y : a.x - b.x
    );
    let currentY: number | null = null;
    let lineWords: string[] = [];
    for (const tok of sorted) {
      if (currentY !== null && Math.abs(tok.y - currentY) > 3) {
        if (lineWords.length > 0) rawTextLines.push(lineWords.join(' '));
        lineWords = [];
      }
      currentY = tok.y;
      lineWords.push(tok.text);
    }
    if (lineWords.length > 0) rawTextLines.push(lineWords.join(' '));
  }
  const rawTextSample = rawTextLines.join('\n').slice(0, 20000);

  const extracted = parseSbiPdfPageTokens(pagesTokens, pageStreams, fallbackDate, fallbackKoId);
  if (extracted.transactions.length === 0) {
    return {
      koId: extracted.koId,
      reportDate: extracted.fromDate || fallbackDate,
      fromDate: extracted.fromDate,
      toDate: extracted.toDate,
      datesFound: [],
      transactions: [],
      audit: auditKioskTransactions([]),
      pageCount: pageIds.length,
      rawTextSample,
      success: false,
      messageMr: 'या पीडीएफ मधून कोणतेही SBI Kiosk व्यवहार वाचता आले नाहीत. कृपया मूळ SBI Kiosk "Transaction Detailed Report" PDF अपलोड करा (स्कॅन केलेला फोटो PDF नसावा).'
    };
  }

  const datesFound = Array.from(
    new Set(extracted.transactions.map(t => t.dateKey || extracted.fromDate || fallbackDate))
  );
  const primaryDate = extracted.fromDate || datesFound[0] || fallbackDate;
  const audit = auditKioskTransactions(extracted.transactions);
  const runningAudit = reconcileKioskRunningBalances(extracted.transactions, {
    pdfHeaderOpeningBalance: extracted.openingHolding
  });

  return {
    koId: extracted.koId,
    reportDate: primaryDate,
    fromDate: extracted.fromDate,
    toDate: extracted.toDate,
    openingHolding: extracted.openingHolding,
    datesFound,
    transactions: extracted.transactions,
    audit,
    runningAudit,
    pageCount: pageIds.length,
    rawTextSample,
    success: true,
    messageMr: `पीडीएफ अहवाल यशस्वीरीत्या तपासला गेला! ${extracted.transactions.length} व्यवहार (${audit.typeBreakdown.length} प्रकार) पडताळले.`
  };
}

/**
 * Parses any uploaded file (PDF, CSV, or Text) genuinely without mock fallback.
 */
export async function parseUploadedKioskFile(file: File): Promise<ParsedKioskReportResult> {
  const fileName = file.name.toLowerCase();

  let extractedDate = REPORT_DATE_DEFAULT;
  const dateInName = file.name.match(/(\d{2})[-_]?(\d{2})[-_]?(\d{4})/);
  if (dateInName) {
    extractedDate = `${dateInName[1]}-${dateInName[2]}-${dateInName[3]}`;
  }

  let extractedKoId = KO_ID_DEFAULT;
  const koInName = file.name.match(/\b(1A[0-9A-Z]{6})\b/i);
  if (koInName) {
    extractedKoId = koInName[1].toUpperCase();
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  // Detect PDF by magic bytes %PDF or extension
  const isPdfHeader = bytes.length >= 4 && latin1ToBytes('%PDF').every((b, idx) => bytes[idx] === b);
  if (isPdfHeader || fileName.endsWith('.pdf') || file.type === 'application/pdf') {
    try {
      return await parseKioskPdfBytes(bytes, extractedDate, extractedKoId);
    } catch (err: any) {
      return {
        koId: extractedKoId,
        reportDate: extractedDate,
        datesFound: [],
        transactions: [],
        audit: auditKioskTransactions([]),
        success: false,
        messageMr: `पीडीएफ वाचताना तांत्रिक त्रुटी आली: ${err?.message || 'अवैध PDF रचना'}`
      };
    }
  }

  if (fileName.endsWith('.csv') || fileName.endsWith('.txt') || fileName.endsWith('.tsv')) {
    const text = new TextDecoder('utf-8').decode(bytes);
    return parseKioskReportText(text, extractedDate);
  }

  return {
    koId: extractedKoId,
    reportDate: extractedDate,
    datesFound: [],
    transactions: [],
    audit: auditKioskTransactions([]),
    success: false,
    messageMr: 'कृपया फक्त .pdf, .csv किंवा .txt स्वरूपातील बँक व्यवहार अहवाल अपलोड करा.'
  };
}
