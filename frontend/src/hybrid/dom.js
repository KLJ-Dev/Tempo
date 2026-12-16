const $ = (s, e = document) => e.querySelector(s),
  $$ = (s, e = document) => Array.from(e.querySelectorAll(s));
const E = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const icons = {
  bot: '<rect x="4" y="7" width="16" height="13" rx="4"/><path d="M12 3v4M1 12v4m22-4v4M8 13h.1m7.9 0h.1M9 17h6"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6z"/>',
  shorts: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M7 4l3 5m4-5 3 5m-7 3 5 3-5 3z"/>',
  send: '<path d="m3 3 18 9-18 9 4-9-4-9Zm4 9h14"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
  plusSquare: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 7v10M7 12h10"/>',
  collection: '<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M8 2h11a3 3 0 0 1 3 3v13M8 10h8M8 14h8M8 18h5"/>',
  folder: '<path d="M3 7V5a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="m8 8 13 13M8 16 21 3"/>',
  clipboard: '<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="2" width="6" height="5" rx="1"/>',
  ellipsis: '<circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="m10 2-.6 2.3-2 .9-2.1-1.1-2.4 3.8 1.8 1.7v4.8l-1.8 1.7 2.4 3.8 2.1-1.1 2 .9L10 22h4l.6-2.3 2-.9 2.1 1.1 2.4-3.8-1.8-1.7V9.6l1.8-1.7-2.4-3.8-2.1 1.1-2-.9L14 2z"/>',
  ai: '<path d="M10 3q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9ZM19 2v6m-3-3h6M19 17v5m-2.5-2.5h5"/>',
  list: '<path d="M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13"/>',
  windows: '<rect x="3" y="3" width="18" height="7" rx="1"/><rect x="3" y="14" width="18" height="7" rx="1"/>',
  home: '<path d="m3 10 9-7 9 7v10H15v-7H9v7H3z"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  plug: '<path d="M8 3v5m8-5v5M5 8h14v3a7 7 0 0 1-14 0zM12 18v4"/>',
  archive: '<path d="M3 4h18v4H3zM5 8v12h14V8m-9 5h4"/>',
  tasks: '<path d="m3 6 2 2 3-4m3 3h10M3 15l2 2 3-4m3 3h10"/>',
  panel: '<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18m3-13h5"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 10h18M8 14h1m3 0h1m3 0h.1M8 17h1m3 0h1"/>',
  book: '<path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
  prev: '<path d="m15 6-6 6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  undo: '<path d="m9 5-5 5 5 5M4 10h10a6 6 0 0 1 6 6v2"/>',
  redo: '<path d="m15 5 5 5-5 5m5-5H10a6 6 0 0 0-6 6v2"/>',
  reset: '<path d="M3 11a9 9 0 1 1 2.4 7M3 5v6h6"/>',
  star: '<path d="M12 2.8 15 9l6.8.9-4.9 4.9 1.1 6.4-6-3.1-6 3.1 1.1-6.4-4.9-4.9L9 9z"/>',
  help: '<circle cx="12" cy="12" r="9.25"/><path d="M9 9a3 3 0 1 1 4.6 2.5c-1 .6-1.6.9-1.6 2.4M12 17h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  close: '<path d="M6 6l12 12M6 18 18 6"/>',
  grip:
    '<g fill="currentColor" stroke="none">' +
    [5, 12, 19]
      .map((y) => [8.6, 15.4].map((x) => '<circle cx="' + x + '" cy="' + y + '" r="1.85"/>').join(''))
      .join('') +
    '</g>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  share: '<path d="M12 15V3m-5 5 5-5 5 5M5 12H4v8h16v-8h-1"/>',
  edit: '<path d="m15.8 4.2 4 4M4 20l4.7-1L21 6.7c1.1-1.1-2.7-5.1-4-4L4.7 15z"/>',
  code: '<path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18M3 14.5h18M10 9v11"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
  note: '<path d="M6 3h12a3 3 0 0 1 3 3v9l-6 6H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM15 21v-4a2 2 0 0 1 2-2h4M7 8h9M7 12h6"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  save: '<path d="M6 18a4.7 4.7 0 0 1-.6-9.25A6.8 6.8 0 0 1 18.5 8a5 5 0 0 1-.5 10M8.5 15l3 3 5-5"/>',
  size: '<path d="M6 19 19 6m-5 13 5-5" stroke-width="2.4"/>',
  trash: '<path d="M3 6h18m-12 0V3h6v3M5 6l1 13a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-13M10 10v7m4-7v7"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M5 16H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h11a1 1 0 0 1 1 1v1"/>',
  focus: '<path d="M4 10V4h6M4 14v6h6m4 0h6v-6M14 4h6v6"/>',
  pencil: '<path d="M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M10 15l1-4 9-9 3 3-9 9z"/>',
};
function I(k, size = 18) {
  return (
    '<svg class="ic" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    icons[k] +
    '</svg>'
  );
}

const bIcon = (act, icon, title, more = '') =>
  '<button type="button" class="icon" data-act="' +
  act +
  '" title="' +
  E(title) +
  '" aria-label="' +
  E(title) +
  '" ' +
  more +
  '>' +
  I(icon) +
  '</button>';
icons.lock = '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M7 10V7a5 5 0 1 1 10 0v3M12 14v3"/>';
icons.sliders =
  '<path d="M3 7h5m5 0h8M3 17h9m5 0h4"/><circle cx="10.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>';
icons.info = '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9h.1"/>';
icons.place =
  '<rect x="3" y="4" width="18" height="16" rx="2.5" stroke-dasharray="3 3"/><path d="M12 8v8m-4-4h8"/>';
icons.image =
  '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="2"/><path d="m4 18 6-6 4 4 3-3 4 4"/>';

export { $, $$, E, I, bIcon };

