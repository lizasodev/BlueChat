// Usuarios aislados: cada usuario que no es el admin trabaja en su carpeta (BLUECHAT_SANDBOX_ROOT/<usuario>)
// y Claude Code ejecuta sus comandos dentro del sandbox (bubblewrap): no ve el resto del servidor, no puede
// escribir fuera de su carpeta y solo sale a internet a los repositorios de paquetes.
import fs from 'fs';
import os from 'os';
import path from 'path';

export const sandboxRoot = () => path.resolve(process.env.BLUECHAT_SANDBOX_ROOT || '/srv/bluechat-users');

export function sandboxDirFor(username) {
  return path.join(sandboxRoot(), String(username));
}

/** Crea la carpeta del usuario si falta */
export function ensureSandboxDir(username) {
  const dir = sandboxDirFor(username);
  fs.mkdirSync(dir, { recursive: true, mode: 0o750 });
  return dir;
}

const NETWORK = ['pypi.org', 'files.pythonhosted.org', 'registry.npmjs.org', 'github.com', 'objects.githubusercontent.com', 'raw.githubusercontent.com'];

/** Ajustes de Claude Code para un usuario aislado (se mezclan con el resto de ajustes de la tarea) */
export function sandboxSettings(dir, extraReadDirs = []) {
  const home = os.homedir();
  const root = sandboxRoot();
  // Carpetas de otros usuarios: invisibles
  let others = [];
  try {
    others = fs.readdirSync(root, { withFileTypes: true })
      .filter(e => e.isDirectory() && path.join(root, e.name) !== dir)
      .map(e => path.join(root, e.name));
  } catch {}
  const hidden = [home, '/tmp', '/var/tmp', '/root', '/etc/ssh', '/etc/letsencrypt', ...others];
  const rule = (tool, p) => `${tool}(/${p}/**)`;
  const deny = [];
  for (const p of hidden) {
    if (extraReadDirs.some(d => d === p || d.startsWith(p + path.sep))) continue;
    for (const tool of ['Read', 'Edit', 'Write']) deny.push(rule(tool, p));
  }
  return {
    sandbox: {
      enabled: true,
      autoAllowBashIfSandboxed: true,
      allowUnsandboxedCommands: false,
      filesystem: { denyRead: hidden, allowWrite: [dir] },
      network: { allowedDomains: NETWORK }
    },
    permissions: { deny }
  };
}

/** Variables de entorno mínimas: sin contraseñas ni claves del servidor */
export function sandboxEnv(env, dir) {
  const keep = ['PATH', 'LANG', 'LC_ALL', 'TERM', 'TZ', 'ANTHROPIC_API_KEY', 'CLAUDE_CONFIG_DIR', 'MCP_TOOL_TIMEOUT', 'NODE_EXTRA_CA_CERTS'];
  const tmp = path.join(dir, '.tmp');
  // La carpeta temporal del sandbox va dentro de la del usuario (el /tmp del servidor no se ve)
  const out = { HOME: os.homedir(), USER: process.env.USER || 'bluechat', TMPDIR: tmp, CLAUDE_CODE_TMPDIR: tmp, CLAUDE_TMPDIR: tmp };
  for (const k of keep) if (env[k]) out[k] = env[k];
  fs.mkdirSync(tmp, { recursive: true });
  return out;
}
