// Listens to a song in the background, so the picture doesn't stand still meanwhile. What it does is in beat.js.
import { study } from './beat.js';

addEventListener('message', ({ data: { channels, rate } }) => postMessage(study(channels, rate)));
