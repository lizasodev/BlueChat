// Biblioteca (como en ChatGPT): los documentos e imágenes que hay en las carpetas de los proyectos y de los
// chats del usuario. Solo lee nombres y fechas; los archivos se abren con /api/files/download.
import fs from 'fs';
import path from 'path';
import { isPathAllowed } from './accessPolicy.js';

const KINDS = {
  pdf: 'pdf',
  doc: 'doc', docx: 'doc', odt: 'doc', rtf: 'doc', md: 'doc', txt: 'doc',
  xls: 'sheet', xlsx: 'sheet', ods: 'sheet', csv: 'sheet',
  ppt: 'slides', pptx: 'slides', odp: 'slides', key: 'slides',
  png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', webp: 'image', svg: 'image'
};
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.cache', 'vendor', 'venv', '.venv', '__pycache__', 'coverage', 'target', 'public', 'static', 'assets', 'src', 'res', 'icons', 'fonts']);
const SKIP_FILES = new Set(['readme.md', 'license.md', 'changelog.md', 'security.md', 'contributing.md', 'claude.md', 'agents.md']);
const MAX_ENTRIES_PER_ROOT = 4000;
const MAX_RESULTS = 400;

export const fileKind = (name) => KINDS[path.extname(name).slice(1).toLowerCase()] || null;

function scanFolder(root, out, seen, maxDepth) {
  let visited = 0;
  const walk = (dir, depth) => {
    if (depth > maxDepth || visited > MAX_ENTRIES_PER_ROOT) return;
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      if (++visited > MAX_ENTRIES_PER_ROOT) return;
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) walk(full, depth + 1);
        continue;
      }
      if (!entry.isFile() || seen.has(full)) continue;
      const kind = fileKind(entry.name);
      if (!kind || SKIP_FILES.has(entry.name.toLowerCase())) continue;
      let stat;
      try { stat = fs.statSync(full); } catch { continue; }
      seen.add(full);
      out.push({ name: entry.name, path: full, root, relative: path.relative(root, full), kind, size: stat.size, modifiedAt: stat.mtimeMs });
    }
  };
  walk(root, 0);
}

/**
 * Archivos de las carpetas dadas (proyectos y carpetas de los chats), del más reciente al más antiguo.
 * folders: [{ path, label, depth }]: en los proyectos se mira dentro de subcarpetas; en el resto, solo la carpeta
 */
export function listLibrary(user, folders) {
  const out = [];
  const seen = new Set();
  const roots = [];
  for (const folder of folders) {
    if (!folder?.path) continue;
    const dir = path.resolve(folder.path);
    if (roots.some(r => r.path === dir) || !isPathAllowed(user, dir)) continue;
    try { if (!fs.statSync(dir).isDirectory()) continue; } catch { continue; }
    roots.push({ path: dir, label: folder.label || path.basename(dir) || dir, depth: folder.depth ?? 0 });
  }
  for (const root of roots) {
    const before = out.length;
    scanFolder(root.path, out, seen, root.depth);
    for (let i = before; i < out.length; i++) out[i].folder = root.label;
  }
  out.sort((a, b) => b.modifiedAt - a.modifiedAt);
  return out.slice(0, MAX_RESULTS);
}
