// Proyectos de cada usuario (como en ChatGPT): una lista con nombre y carpeta. Las conversaciones de un
// proyecto son las que trabajan en su carpeta; en la barra lateral salen dentro del proyecto y no en Recientes.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { DATA_DIR } from './paths.js';
import { isPathAllowed } from './accessPolicy.js';
import { projectsRoot, slugify, freeFolder } from './projectCreator.js';

const FILE = path.join(DATA_DIR, 'projects.json');
const MAX_PROJECTS = 100;

function readAll() {
  try {
    const data = JSON.parse(fs.readFileSync(FILE, 'utf-8'));
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

function writeAll(data) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, FILE);
}

const samePath = (a, b) => path.resolve(a) === path.resolve(b);

// Icono (nombre de la lista de la web) y color (#rrggbb) de cada proyecto
const cleanIcon = (v) => (typeof v === 'string' && /^[a-z0-9-]{1,24}$/.test(v) ? v : null);
const cleanColor = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null);

export function listProjects(username) {
  const list = readAll()[username];
  return Array.isArray(list) ? list : [];
}

function saveProjects(username, list) {
  const all = readAll();
  all[username] = list.slice(0, MAX_PROJECTS);
  writeAll(all);
}

/** Añade una carpeta como proyecto (si ya lo es, devuelve el existente) */
export function registerProject(user, dir, name, { icon, color } = {}) {
  const resolved = path.resolve(dir);
  const list = listProjects(user.username);
  const existing = list.find(p => samePath(p.path, resolved));
  if (existing) return existing;
  const project = {
    id: crypto.randomUUID(),
    name: String(name || path.basename(resolved) || resolved).trim().slice(0, 80),
    path: resolved,
    icon: cleanIcon(icon) || 'folder',
    color: cleanColor(color) || '#1e63f0',
    createdAt: new Date().toISOString()
  };
  saveProjects(user.username, [project, ...list]);
  return project;
}

/** Proyecto nuevo: con carpeta propia dentro de la de proyectos, o una carpeta existente */
export function createUserProject(user, { name, path: existingPath, icon, color } = {}) {
  const cleanName = String(name || '').trim().slice(0, 80);
  if (existingPath) {
    const dir = path.resolve(String(existingPath));
    if (!isPathAllowed(user, dir)) throw new Error('No tienes acceso a esa carpeta.');
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new Error('Esa carpeta no existe.');
    return registerProject(user, dir, cleanName || path.basename(dir), { icon, color });
  }
  if (!cleanName) throw new Error('Ponle un nombre al proyecto.');
  const root = projectsRoot(user);
  if (!root) throw new Error('No tienes ninguna carpeta donde crear proyectos.');
  const dir = freeFolder(root, slugify(cleanName));
  if (!isPathAllowed(user, dir)) throw new Error('No tienes acceso a la carpeta de proyectos.');
  fs.mkdirSync(dir, { recursive: true });
  return registerProject(user, dir, cleanName, { icon, color });
}

export function updateProject(username, id, patch = {}) {
  const list = listProjects(username);
  const project = list.find(p => p.id === id);
  if (!project) throw new Error('Ese proyecto no existe.');
  if (typeof patch.name === 'string' && patch.name.trim()) project.name = patch.name.trim().slice(0, 80);
  if (cleanIcon(patch.icon)) project.icon = cleanIcon(patch.icon);
  if (cleanColor(patch.color)) project.color = cleanColor(patch.color);
  saveProjects(username, list);
  return project;
}

/** Quitar de la lista (la carpeta y sus archivos no se tocan) */
export function removeProject(username, id) {
  const list = listProjects(username);
  if (!list.some(p => p.id === id)) throw new Error('Ese proyecto no existe.');
  saveProjects(username, list.filter(p => p.id !== id));
}
