// Vista previa de archivos para el panel de la derecha: PDF por páginas (imágenes), Word/ODT/RTF con pandoc a
// HTML, hojas de cálculo como tablas y texto tal cual. Todo se limpia en la web con DOMPurify antes de mostrarse.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execFile } from 'child_process';
import { DATA_DIR } from './paths.js';

const CACHE = path.join(DATA_DIR, '.thumbs');
const MAX_PAGES = 40;
const MAX_TEXT = 400 * 1024;

const run = (cmd, args, opts = {}) => new Promise((resolve, reject) => {
  execFile(cmd, args, { timeout: 30000, maxBuffer: 20 * 1024 * 1024, ...opts }, (err, stdout) => err ? reject(err) : resolve(stdout));
});

const cacheKey = (file, extra = '') => {
  const st = fs.statSync(file);
  return crypto.createHash('sha1').update(`${file}:${st.mtimeMs}:${st.size}:${extra}`).digest('hex');
};

export async function pdfPageCount(file) {
  const out = await run('pdfinfo', [file]);
  const m = /Pages:\s+(\d+)/.exec(out);
  return Math.min(m ? Number(m[1]) : 1, MAX_PAGES);
}

/** PNG de una página del PDF (en caché) */
export async function pdfPageImage(file, page, width = 1100) {
  fs.mkdirSync(CACHE, { recursive: true });
  const out = path.join(CACHE, cacheKey(file, `p${page}w${width}`));
  if (!fs.existsSync(`${out}.png`)) {
    await run('pdftoppm', ['-png', '-f', String(page), '-l', String(page), '-scale-to', String(width), '-singlefile', file, out]);
  }
  return `${out}.png`;
}

const esc = (v) => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function csvToHtml(text) {
  const rows = text.split(/\r?\n/).filter(Boolean).slice(0, 500);
  const sep = (rows[0] || '').split(';').length > (rows[0] || '').split(',').length ? ';' : ',';
  return `<table>${rows.map((r, i) => `<tr>${r.split(sep).map(c => i === 0 ? `<th>${esc(c)}</th>` : `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`;
}

const XLSX_SCRIPT = `
import sys, html, openpyxl
wb = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True)
out = []
for ws in wb.worksheets[:5]:
    out.append('<h3>' + html.escape(ws.title) + '</h3><table>')
    for i, row in enumerate(ws.iter_rows(values_only=True)):
        if i >= 300: break
        tag = 'th' if i == 0 else 'td'
        out.append('<tr>' + ''.join('<%s>%s</%s>' % (tag, html.escape('' if v is None else str(v)), tag) for v in row) + '</tr>')
    out.append('</table>')
print(''.join(out))
`;

/** Qué se puede enseñar de un archivo: { type: 'pdf', pages } | { type: 'html', html } | { type: 'text' | 'markdown', text } | { type: 'image' } | { type: 'none' } */
export async function previewFile(file) {
  const ext = path.extname(file).slice(1).toLowerCase();
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) return { type: 'image' };
  if (ext === 'pdf') return { type: 'pdf', pages: await pdfPageCount(file) };
  if (ext === 'md') return { type: 'markdown', text: fs.readFileSync(file, 'utf-8').slice(0, MAX_TEXT) };
  if (['txt', 'log', 'json'].includes(ext)) return { type: 'text', text: fs.readFileSync(file, 'utf-8').slice(0, MAX_TEXT) };
  if (ext === 'csv') return { type: 'html', html: csvToHtml(fs.readFileSync(file, 'utf-8').slice(0, MAX_TEXT)) };
  if (['xlsx', 'xlsm'].includes(ext)) return { type: 'html', html: await run('python3', ['-c', XLSX_SCRIPT, file]) };
  if (['docx', 'odt', 'rtf', 'html', 'htm', 'epub'].includes(ext)) {
    // Imágenes del documento incrustadas como data: para que se vean sin más peticiones
    const html = await run('pandoc', [file, '-t', 'html5', '--embed-resources', '--standalone', '--metadata', 'pagetitle=documento']);
    const body = /<body[^>]*>([\s\S]*)<\/body>/i.exec(html);
    return { type: 'html', html: (body ? body[1] : html).slice(0, 8 * 1024 * 1024) };
  }
  return { type: 'none' };
}
