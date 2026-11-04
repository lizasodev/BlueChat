import zlib from 'zlib';

/**
 * Extracción de texto de adjuntos binarios (sin dependencias) para que los agentes puedan leerlos:
 * Word/Excel/PowerPoint (OOXML), OpenDocument y PDF (best-effort).
 */

const MAX_TEXT_CHARS = 2_000_000;

// --- ZIP -------------------------------------------------------------------

function readZipEntries(buf) {
  // Buscar el End Of Central Directory desde el final
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return null;
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let n = 0; n < count && p + 46 <= buf.length; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOff = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    entries.set(name, { method, compSize, localOff });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return {
    names: [...entries.keys()],
    read(name) {
      const e = entries.get(name);
      if (!e || buf.readUInt32LE(e.localOff) !== 0x04034b50) return null;
      const start = e.localOff + 30 + buf.readUInt16LE(e.localOff + 26) + buf.readUInt16LE(e.localOff + 28);
      const data = buf.subarray(start, start + e.compSize);
      if (e.method === 0) return data.toString('utf8');
      if (e.method === 8) return zlib.inflateRawSync(data).toString('utf8');
      return null;
    }
  };
}

function decodeXml(s) {
  return s
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, '&');
}

/**
 * XML -> texto en una sola pasada: las etiquetas se descartan (o marcan saltos/tabuladores)
 * y las entidades se decodifican sin volver a interpretarse como marcado.
 */
function xmlToText(xml, { para, cell }) {
  let out = '';
  for (const [tok] of xml.matchAll(/<[^>]*>|[^<]+/g)) {
    if (tok[0] !== '<') { out += decodeXml(tok); continue; }
    const tag = tok.match(/^<\/?([\w:.-]+)/)?.[1] || '';
    const closing = tok[1] === '/';
    if (tag === 'w:tab' || tag === 'text:tab') out += '\t';
    else if (tag === 'w:br' || tag === 'text:line-break') out += '\n';
    else if (closing && para.includes(tag)) out += '\n';
    else if (closing && cell?.includes(tag)) out += '\t';
  }
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

/** Texto de un fragmento XML (sin estructura). */
function innerText(xml) {
  let out = '';
  for (const [tok] of xml.matchAll(/<[^>]*>|[^<]+/g)) if (tok[0] !== '<') out += decodeXml(tok);
  return out;
}

function byNumber(a, b) {
  return (parseInt(a.match(/(\d+)\.xml$/)?.[1] || 0)) - (parseInt(b.match(/(\d+)\.xml$/)?.[1] || 0));
}

function extractDocx(zip) {
  const parts = ['word/document.xml', ...zip.names.filter(n => /^word\/(header|footer|footnotes|endnotes)\d*\.xml$/.test(n))];
  return parts.map(n => zip.read(n)).filter(Boolean)
    .map(x => xmlToText(x, { para: ['w:p'], cell: ['w:tc'] })).join('\n\n');
}

function extractPptx(zip) {
  return zip.names.filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort(byNumber)
    .map((n, i) => `--- Diapositiva ${i + 1} ---\n` + xmlToText(zip.read(n) || '', { para: ['a:p'] })).join('\n\n');
}

function extractXlsx(zip) {
  const shared = [];
  const ss = zip.read('xl/sharedStrings.xml');
  if (ss) for (const m of ss.matchAll(/<si>([\s\S]*?)<\/si>/g)) shared.push(innerText(m[1]));
  return zip.names.filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort(byNumber).map((n, i) => {
    const xml = zip.read(n) || '';
    const rows = [...xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map(r =>
      [...r[1].matchAll(/<c([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map(c => {
        const attrs = c[1]; const body = c[2] || '';
        const v = body.match(/<v>([\s\S]*?)<\/v>/)?.[1];
        if (/t="s"/.test(attrs)) return shared[+v] ?? '';
        if (/t="inlineStr"/.test(attrs)) return innerText(body);
        return v != null ? decodeXml(v) : '';
      }).join('\t'));
    return `--- Hoja ${i + 1} ---\n` + rows.join('\n');
  }).join('\n\n');
}

function extractOdf(zip) {
  const xml = zip.read('content.xml');
  return xml ? xmlToText(xml, { para: ['text:p', 'text:h'], cell: ['table:table-cell'] }) : '';
}

// --- PDF (best-effort: texto de streams FlateDecode con operadores Tj/TJ) -----

function pdfString(s) {
  return s.replace(/\\([nrtbf()\\]|[0-7]{1,3})/g, (_, e) => {
    const map = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' };
    return map[e] ?? String.fromCharCode(parseInt(e, 8));
  });
}

function extractPdf(buf) {
  const raw = buf.toString('latin1');
  const out = [];
  const re = /stream\r?\n/g;
  let m;
  while ((m = re.exec(raw))) {
    const start = m.index + m[0].length;
    const end = raw.indexOf('endstream', start);
    if (end < 0) break;
    const dict = raw.slice(Math.max(0, m.index - 400), m.index);
    let content;
    try {
      const data = buf.subarray(start, end);
      content = /FlateDecode/.test(dict.slice(dict.lastIndexOf('<<'))) ? zlib.inflateSync(data, { finishFlush: zlib.constants.Z_SYNC_FLUSH }).toString('latin1') : data.toString('latin1');
    } catch { re.lastIndex = end; continue; }
    if (!/T[jJ*]|'/.test(content)) { re.lastIndex = end; continue; }
    let text = '';
    for (const t of content.matchAll(/\[((?:\\.|[^\]\\])*)\]\s*TJ|\(((?:\\.|[^\\)])*)\)\s*(?:Tj|'|")|(T\*|Td|TD|ET)/g)) {
      if (t[3]) { text += t[3] === 'ET' ? '\n' : (t[3] === 'Td' || t[3] === 'TD' || t[3] === 'T*') ? '\n' : ''; continue; }
      if (t[2] != null) { text += pdfString(t[2]); continue; }
      for (const part of t[1].matchAll(/\(((?:\\.|[^\\)])*)\)|(-?\d+\.?\d*)/g)) {
        if (part[1] != null) text += pdfString(part[1]);
        else if (+part[2] < -200) text += ' ';
      }
    }
    if (text.trim()) out.push(text);
    re.lastIndex = end;
  }
  const text = out.join('\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  // Si casi todo es ilegible (fuentes con codificación propia), no sirve
  const printable = (text.match(/[\p{L}\p{N}\s.,;:()\-]/gu) || []).length;
  return text.length > 20 && printable / text.length > 0.85 ? text : '';
}

// --- API -------------------------------------------------------------------

const ZIP_EXTRACTORS = {
  docx: extractDocx, docm: extractDocx, dotx: extractDocx,
  pptx: extractPptx, pptm: extractPptx,
  xlsx: extractXlsx, xlsm: extractXlsx,
  odt: extractOdf, ods: extractOdf, odp: extractOdf
};

/** Formatos que necesitan conversión a texto. */
export function needsTextExtraction(name) {
  const ext = String(name).toLowerCase().split('.').pop();
  return ext === 'pdf' || ext in ZIP_EXTRACTORS;
}

/**
 * Devuelve el texto del documento o '' si no se pudo extraer.
 * @param {string} name
 * @param {Buffer} buf
 */
export function extractText(name, buf) {
  const ext = String(name).toLowerCase().split('.').pop();
  try {
    let text = '';
    if (ext === 'pdf') text = extractPdf(buf);
    else if (ext in ZIP_EXTRACTORS) {
      const zip = readZipEntries(buf);
      if (zip) text = ZIP_EXTRACTORS[ext](zip);
    }
    return text.length > MAX_TEXT_CHARS ? text.slice(0, MAX_TEXT_CHARS) + '\n[...truncado]' : text;
  } catch {
    return '';
  }
}
