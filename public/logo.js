// Our own logo, at the top right of every menu. It's drawn from the app's name in brand.js, so a
// new name gives a new logo. The colors are the shared ones in style.css.
import { NAME } from './brand.js';
import { esc } from './html.js';

/** The name with a swoosh under it. "TV" at the end gets the orange of whatever is picked. */
export function logo(name = NAME) {
  const [, first, tv = ''] = name.match(/^(.+?)(TV)?$/i);
  const width = Math.round(name.length * 25 + 24); // the letters are fitted to this, so any font gives the same size
  const letters = `<tspan class="name">${esc(first)}</tspan><tspan class="tv">${esc(tv)}</tspan>`; // a space between them would show
  return `<svg class="logo" viewBox="0 0 ${width} 62" role="img" aria-label="${esc(name)}">
    <defs>
      <linearGradient id="logo-name" x2="0" y2="1">
        <stop offset=".3" class="light"/><stop offset="1" class="blue"/>
      </linearGradient>
      <linearGradient id="logo-tv" x2="0" y2="1">
        <stop offset=".2" class="pale"/><stop offset=".55" class="orange"/><stop offset="1" class="dark"/>
      </linearGradient>
      <linearGradient id="logo-swoosh">
        <stop class="blue" stop-opacity="0"/><stop offset=".45" class="blue"/><stop offset="1" class="yellow"/>
      </linearGradient>
    </defs>
    <path class="swoosh" d="M4 49 C${width * 0.32} 64 ${width * 0.8} 64 ${width - 3} 17 C${width * 0.82} 53 ${width * 0.34} 56 4 49Z"/>
    <text x="8" y="41" textLength="${width - 32}" lengthAdjust="spacingAndGlyphs">${letters}</text>
    <path class="star" d="M${width - 5} 3 l2.2 8.8 8.8 2.2 -8.8 2.2 -2.2 8.8 -2.2 -8.8 -8.8 -2.2 8.8 -2.2Z" transform="translate(-7 0)"/>
  </svg>`;
}
