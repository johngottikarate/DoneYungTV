// Small silver pictograms in the spirit of the old guide's icon row. 24x24.
const LINES = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"';
const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true" ${LINES}>${body}</svg>`;
const solid = 'fill="currentColor" stroke="none"';

export const icons = {
  // genres in the guide. One without its own picture gets the box of variety
  all: svg('<rect x="3" y="5" width="18" height="12" rx="1"/><path d="M8 21h8M12 17v4"/>'),
  movies: svg(`<circle cx="12" cy="12" r="9"/><g ${solid}><circle cx="12" cy="7.2" r="2"/><circle cx="16.6" cy="10.5" r="2"/><circle cx="14.8" cy="15.9" r="2"/><circle cx="9.2" cy="15.9" r="2"/><circle cx="7.4" cy="10.5" r="2"/></g>`),
  size: svg('<rect x="2.5" y="4" width="19" height="16" rx="1.5"/><path d="M13.5 7.5h4.5v4.5M18 7.5l-4.5 4.5M10.5 16.5H6V12M6 16.5l4.5-4.5"/>'), // not a category: the screen size button
  kids: svg('<rect x="8" y="3" width="8" height="8"/><rect x="3" y="13" width="8" height="8"/><rect x="13" y="13" width="8" height="8"/><path d="M10.5 9L12 5l1.5 4M5.5 15v4M17 15v4"/>'),
  music: svg(`<path d="M9 18V5l11-2v13"/><g ${solid}><ellipse cx="6.5" cy="18" rx="3" ry="2.4"/><ellipse cx="17.5" cy="16" rx="3" ry="2.4"/></g>`),
  news: svg('<path d="M3 5h15v14H5a2 2 0 0 1-2-2zM18 9h3v8a2 2 0 0 1-2 2"/><path d="M6 9h9M6 12.5h4M6 15.5h4M13 12.5h2v3h-2z"/>'),
  variety: svg('<path d="M12 2l9 4.5v11L12 22l-9-4.5v-11zM3 6.5l9 4.5 9-4.5M12 11v11"/>'),
  live: svg(`<circle cx="12" cy="12" r="3" ${solid}/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.5 4.5a10.6 10.6 0 0 0 0 15M19.5 4.5a10.6 10.6 0 0 1 0 15"/>`), // also the Go live button
  // banner actions
  guide: svg(`<g ${solid}><rect x="3" y="4" width="5" height="4"/><rect x="10" y="4" width="11" height="4"/><rect x="3" y="10" width="5" height="4"/><rect x="10" y="10" width="6" height="4"/><rect x="17.5" y="10" width="3.5" height="4"/><rect x="3" y="16" width="5" height="4"/><rect x="10" y="16" width="11" height="4"/></g>`),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v.1"/>'),
  episodes: svg('<path d="M8 6h13M8 12h13M8 18h13M3 6h1.5M3 12h1.5M3 18h1.5"/>'),
  previous: svg('<path d="M9 5L3 11l6 6"/><path d="M3 11h11a6 6 0 0 1 0 9h-3"/>'),
  restart: svg(`<path d="M5 5v14" /><path d="M20 5L9 12l11 7z" ${solid}/>`),
  muted: svg(`<path d="M3 9h4l6-5v16l-6-5H3z" ${solid}/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>`),
  sound: svg(`<path d="M3 9h4l6-5v16l-6-5H3z" ${solid}/><path d="M16.5 8.5c2 2 2 5 0 7M19 6c3.5 3.5 3.5 8.5 0 12"/>`),
  format: svg('<rect x="2.5" y="5" width="19" height="14" rx="1"/><path d="M7 5v14M17 5v14"/>'),
  scanlines: svg('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M6 8h12M6 12h12M6 16h12"/>'),
  together: svg('<circle cx="8.5" cy="8" r="3.5"/><path d="M2 20c0-4 3-6.5 6.5-6.5S15 16 15 20"/><circle cx="17" cy="9" r="2.7"/><path d="M17.5 14.2c2.6.3 4.5 2.3 4.5 5.3"/>'),
  rate: svg('<path d="M12 3l2.8 5.8 6.4.9-4.6 4.4 1.1 6.3-5.7-3-5.7 3 1.1-6.3L2.8 9.7l6.4-.9z"/>'),
  // the list of who's online
  invite: svg('<path d="M12 5v14M5 12h14"/>'),
  yes: svg('<path d="M4.5 12.5l5 5 10-11"/>'),
  no: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  watch: svg(`<path d="M7 4.5v15l12-7.5z" ${solid}/>`),
  stop: svg(`<rect x="6" y="6" width="12" height="12" ${solid}/>`),
  ondemand: svg(`<rect x="2.5" y="7" width="19" height="13" rx="1.5"/><path d="M5 4h14"/><path d="M10 10.2v6.6l5.4-3.3z" ${solid}/>`),
  mail: svg('<rect x="3" y="5.5" width="18" height="13.5" rx="1.5"/><path d="M3.6 6.6L12 13.4l8.4-6.8"/>'),
  mailRead: svg('<path d="M3 10.2V19a1.5 1.5 0 0 0 1.5 1.5h15A1.5 1.5 0 0 0 21 19v-8.8L12 3.6z"/><path d="M3.4 10.8L12 16.4l8.6-5.6"/>'),
  chat: svg('<path d="M4 5h16v11H11l-5 4v-4H4z"/><path d="M8 9h8M8 12h5"/>'),
  friends: svg('<circle cx="9" cy="8" r="3"/><path d="M3 19c0-4 2.500-6 6-6s6 2 6 6"/><circle cx="17" cy="9" r="2.300"/><path d="M17 13.500c2.600 0 4 1.700 4 4.500"/>'),
  profile: svg('<circle cx="12" cy="8" r="4"/><path d="M4.500 20c0-4.500 3-7 7.500-7s7.500 2.500 7.500 7"/>'),
  menu: svg('<circle cx="12" cy="12" r="6.5"/><path d="M9 9.5a4.5 4.5 0 0 1 2.5-1.5M5.7 14.5c-2.6 1.9-3.7 3.5-3.2 4.2.9 1.3 6-.9 11-4.8s8.4-8 7.5-9.3c-.5-.7-2.3-.4-4.7.7"/>'),
  settings: svg('<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h7M15 18h5"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="13" cy="18" r="2"/>'),
  fullscreen: svg('<path d="M3 9V4h6M15 4h6v5M21 15v5h-6M9 20H3v-5"/>'),
};
