// npm start: get the newest version first, then turn the TV on.
// The server is loaded after the update, so it runs the new code.
import { fileURLToPath } from 'node:url';
import { update } from './lib/update.js';

console.log('Checking for updates...');
console.log(await update(fileURLToPath(new URL('.', import.meta.url))));
await import('./server.js');
