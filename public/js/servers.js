// Servidores de BlueChat: el mismo programa en dos VPS. Se cambia de uno a otro con un toque
// (cada uno tiene sus usuarios y sus chats; la app de Android sigue la dirección y la recuerda).
export const SERVERS = [
  { id: 'bluechat', name: 'BlueChat', desc: 'Servidor principal', url: 'https://bluechat.zer0dev.es' },
  { id: 'betachat', name: 'BetaChat', desc: 'Segundo servidor', url: 'https://betachat.zer0dev.es' }
];

export const currentServer = () => SERVERS.find(s => new URL(s.url).host === location.host) || null;

const esc = (v) => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Filas para elegir servidor dentro de un contenedor */
export function renderServerSwitch(container) {
  if (!container) return;
  const current = currentServer();
  container.innerHTML = SERVERS.map(s => `
    <a class="server-row${current?.id === s.id ? ' current' : ''}" href="${esc(s.url)}/" data-server="${esc(s.id)}">
      <img class="server-dot server-dot-${esc(s.id)}" src="/logo-mark.png?v=1" alt="" aria-hidden="true">
      <span class="server-text"><span class="server-name">${esc(s.name)}</span><span class="server-desc">${esc(new URL(s.url).host)}</span></span>
      ${current?.id === s.id ? '<span class="server-here">Aquí</span>' : '<svg class="server-go"><use href="#i-chevron-right"/></svg>'}
    </a>`).join('');
  container.querySelectorAll('.server-row.current').forEach(a => a.addEventListener('click', e => e.preventDefault()));
}
