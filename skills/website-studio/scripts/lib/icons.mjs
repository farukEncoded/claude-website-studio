// A few small line drawings, made for this skill (24 x 24, one stroke). They only support words, never replace them.
const D = {
  arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  phone: '<path d="M6.5 3.5h3l1.6 4.4-2.2 1.6a13 13 0 0 0 5.6 5.6l1.6-2.2 4.4 1.6v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z"/>',
  chat: '<path d="M4 19.5l1.3-3.9A8 8 0 1 1 8.5 18.7z"/><path d="M8.8 10h6.4M8.8 13.2h4"/>',
  mail: '<path d="M3.5 6h17v12h-17z"/><path d="M3.5 7l8.5 6 8.5-6"/>',
  pin: '<path d="M12 21s6.8-6.1 6.8-11.2a6.8 6.8 0 0 0-13.6 0C5.2 14.9 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  menu: '<path d="M4 8h16M4 16h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  copy: '<path d="M9 9h10.5v10.5H9z"/><path d="M15 9V4.5H4.5V15H9"/>',
};
export const icon = (name, cls = '') => `<svg class="i${cls ? ` ${cls}` : ''}${name === 'arrow' ? ' flip' : ''}" viewBox="0 0 24 24" aria-hidden="true">${D[name] || ''}</svg>`;
