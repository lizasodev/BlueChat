// Iconos y colores para los proyectos (trazos de 24×24, como el resto de iconos de BlueChat)
export const PROJECT_ICONS = {
  folder: '<path d="M3.5 7.5A2 2 0 0 1 5.5 5.5h3.6l2 2h7.4a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  code: '<path d="m8.5 8-4 4 4 4M15.5 8l4 4-4 4M13.5 5.5l-3 13"/>',
  braces: '<path d="M8 4.5H7a2 2 0 0 0-2 2v3a2.5 2.5 0 0 1-1.5 2.5A2.5 2.5 0 0 1 5 14.5v3a2 2 0 0 0 2 2h1M16 4.5h1a2 2 0 0 1 2 2v3a2.5 2.5 0 0 0 1.5 2.5 2.5 2.5 0 0 0-1.5 2.5v3a2 2 0 0 1-2 2h-1"/>',
  terminal: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="m7 10 3 2.5L7 15M12.5 15.5H17"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.5 3.5 5.3 3.5 8.5s-1.1 6-3.5 8.5c-2.4-2.5-3.5-5.3-3.5-8.5s1.1-6 3.5-8.5z"/>',
  rocket: '<path d="M12 15.5 8.5 12c1-4.8 3.8-7.8 9.5-8.5-.7 5.7-3.7 8.5-8.5 9.5"/><path d="M8.5 12 6 11.5 4 13.5l3.5 1M12 15.5l.5 2.5-2 2-1-3.5M15 9a1.2 1.2 0 1 1-2.4 0A1.2 1.2 0 0 1 15 9z"/>',
  bot: '<rect x="4.5" y="8" width="15" height="11" rx="3"/><path d="M12 4.5V8M9 13v.5M15 13v.5M9.5 16.5h5M2.5 12.5v2M21.5 12.5v2"/>',
  chat: '<path d="M20 12a7.5 7.5 0 0 1-10.9 6.7L4 20l1.4-4.6A7.5 7.5 0 1 1 20 12z"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 17.5h2"/>',
  laptop: '<rect x="5" y="5" width="14" height="10" rx="1.8"/><path d="M3 18.5h18"/>',
  database: '<ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5"/>',
  server: '<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/><path d="M7.5 7.5h.01M7.5 16.5h.01"/>',
  cloud: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4 1.6A3.8 3.8 0 0 1 17 18.5z"/>',
  chart: '<path d="M4 19.5h16M7 16v-4M11.5 16V8M16 16v-6.5"/>',
  book: '<path d="M5 5.5A2 2 0 0 1 7 3.5h12v15H7a2 2 0 0 0-2 2zM5 20.5V5.5M9 7.5h6"/>',
  cap: '<path d="m2.5 9.5 9.5-5 9.5 5-9.5 5z"/><path d="M6.5 11.5v4.5c0 1.4 2.5 3 5.5 3s5.5-1.6 5.5-3v-4.5M21.5 9.5v5"/>',
  briefcase: '<rect x="3.5" y="7.5" width="17" height="12" rx="2.2"/><path d="M9 7.5V6a1.8 1.8 0 0 1 1.8-1.8h2.4A1.8 1.8 0 0 1 15 6v1.5M3.5 12.5h17"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="14" rx="2.2"/><path d="M8 3.5v4M16 3.5v4M4 10h16"/>',
  pencil: '<path d="M16.5 4.5a2.1 2.1 0 0 1 3 3L8.5 18.5 4 20l1.5-4.5z"/>',
  palette: '<path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.1 0 1.8-.8 1.8-1.7 0-1.1-.9-1.4-.9-2.4 0-.9.7-1.6 1.7-1.6H17a3.5 3.5 0 0 0 3.5-3.5c0-4.3-3.8-7.8-8.5-7.8z"/><path d="M7.5 11h.01M10 7.5h.01M14.5 7.5h.01"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="m20.5 16-4.5-4.5-8.5 8"/>',
  camera: '<path d="M4 8.5A2 2 0 0 1 6 6.5h2l1.5-2h5l1.5 2h2a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2.2"/><path d="m16 10.5 5-3v9l-5-3"/>',
  music: '<path d="M9 17.5V5.5l10-2v12"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/>',
  game: '<path d="M7 8h10a4 4 0 0 1 3.9 4.9l-.8 3.4a2.2 2.2 0 0 1-3.8.9L14.5 15h-5l-1.8 2.2a2.2 2.2 0 0 1-3.8-.9l-.8-3.4A4 4 0 0 1 7 8z"/><path d="M8.5 10.5v3M7 12h3M15.5 11.5h.01M17 13h.01"/>',
  heart: '<path d="M12 19.5s-7.5-4.4-7.5-9.7A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.4c0 5.3-7.5 9.7-7.5 9.7z"/>',
  star: '<path d="m12 3.8 2.5 5.1 5.6.8-4 4 .9 5.6L12 16.7l-5 2.6.9-5.6-4-4 5.6-.8z"/>',
  bolt: '<path d="M13 3 5 13.5h6l-1 7.5 8-10.5h-6z"/>',
  flame: '<path d="M12 20.5a6 6 0 0 0 6-6c0-3.6-2.8-5.6-3.5-9-1.6 1.2-2.5 3-2.5 5-1-.8-1.8-2-2-3.2C7.6 9 6 11.4 6 14.5a6 6 0 0 0 6 6z"/>',
  leaf: '<path d="M5.5 18.5c0-8.5 5-13 14-13 0 9-4.5 14-13 14"/><path d="M5.5 18.5 13 11"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  home: '<path d="M4 11 12 4.5l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-4v-6h-5v6h-4A1.5 1.5 0 0 1 4 19z"/>',
  cart: '<path d="M3.5 4.5h2.3l2 11h10.4l1.8-7.5H7"/><circle cx="9.5" cy="19" r="1.3"/><circle cx="16.5" cy="19" r="1.3"/>',
  money: '<rect x="3" y="6.5" width="18" height="11" rx="2.2"/><circle cx="12" cy="12" r="2.5"/><path d="M6.5 9.5v.01M17.5 14.5v.01"/>',
  shield: '<path d="M12 21s7.5-3.6 7.5-9.5V5.5L12 3 4.5 5.5v6C4.5 17.4 12 21 12 21z"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8.5-8.5M16 7l2.5 2.5M14 9l2 2"/>',
  flask: '<path d="M9.5 3.5h5M10.5 3.5v5.5L5 18.5a1.5 1.5 0 0 0 1.3 2h11.4a1.5 1.5 0 0 0 1.3-2L13.5 9V3.5M7.5 14.5h9"/>',
  brain: '<path d="M9 4.5a3 3 0 0 0-3 3 3 3 0 0 0-1.5 5.3A3 3 0 0 0 7.5 18 2.5 2.5 0 0 0 12 19.5V5.5a2.5 2.5 0 0 0-3-1zM15 4.5a3 3 0 0 1 3 3 3 3 0 0 1 1.5 5.3 3 3 0 0 1-3 5.2A2.5 2.5 0 0 1 12 19.5"/>',
  puzzle: '<path d="M5 8.5h3a2 2 0 1 1 4 0h3v3a2 2 0 1 1 0 4v3h-3a2 2 0 1 0-4 0H5v-3a2 2 0 1 0 0-4z"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  dino: '<path d="M6 20.5v-5.5c-1.8-.6-2.5-2-2.5-3.5C3.5 8 6.5 4 11 4h3.5c3.3 0 6 2 6 4.8 0 1.4-1 2.2-2.4 2.2H14v3l-2 2.5v4"/><path d="M15.5 7.5h.01M10 20.5v-3"/>',
  // Salud y enfermería
  medical: '<path d="M9.5 3.5h5v6h6v5h-6v6h-5v-6h-6v-5h6z"/>',
  stethoscope: '<path d="M6 3.5H5a1.5 1.5 0 0 0-1.5 1.5v4a5 5 0 0 0 10 0V5A1.5 1.5 0 0 0 12 3.5h-1"/><path d="M8.5 14v1.5a5 5 0 0 0 10 0V13"/><circle cx="18.5" cy="11" r="2"/>',
  syringe: '<path d="m18 3.5 2.5 2.5M19.2 4.8l-3.4 3.4M16.5 5.5l2 2M15 7 6 16l-.5 3 3-.5 9-9M9.5 12.5l2 2M12 10l2 2M5.5 18.5l-2 2"/>',
  pill: '<path d="M10.5 20.5a5 5 0 0 1-7-7l6-6a5 5 0 0 1 7 7z"/><path d="m7.5 10.5 6 6"/>',
  pulse: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
  hospital: '<path d="M4.5 20.5V6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v14M2.5 20.5h19M12 7.5v5M9.5 10h5M10 20.5v-4h4v4"/>',
  bandage: '<rect x="2.6" y="8.2" width="18.8" height="7.6" rx="3.8" transform="rotate(-45 12 12)"/><path d="M10.5 10.5h.01M13.5 13.5h.01M13.5 10.5h.01M10.5 13.5h.01"/>',
  heartbeat: '<path d="M12 19.5s-7.5-4.4-7.5-9.7A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.4c0 5.3-7.5 9.7-7.5 9.7z"/><path d="M6.5 12.5h3l1.5-2.5 2 4 1.5-2h3"/>'
};

export const PROJECT_COLORS = [
  '#1e63f0', '#22b5e8', '#14b8a6', '#16a34a', '#84cc16', '#eab308',
  '#f59e0b', '#f97316', '#ef4444', '#e5487a', '#d946ef', '#9b5cf6',
  '#6366f1', '#64748b', '#a16207', '#0f172a'
];

export function projectIconSvg(icon, cls = '') {
  const paths = PROJECT_ICONS[icon] || PROJECT_ICONS.folder;
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
}
