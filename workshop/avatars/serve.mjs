import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x');
  try {
    if (q.method === 'POST' && u.pathname === '/save') { const b = []; for await (const c of q) b.push(c); fs.writeFileSync('shot-' + u.searchParams.get('n').replace(/[^a-z0-9-]/g, '') + '.jpg', Buffer.concat(b)); return r.end('ok'); }
    if (u.pathname === '/person') { const t = fs.statSync('person.mjs').mtimeMs + fs.statSync('human.mjs').mtimeMs + (fs.existsSync('hair.mjs') ? fs.statSync('hair.mjs').mtimeMs : 0); const m = await import('./person.mjs?' + t); const b = m.pack(JSON.parse(u.searchParams.get('r') || '{}')); r.setHeader('content-type', 'application/octet-stream'); return r.end(b); }
    const p = u.pathname.startsWith('/mh/') ? path.join('..', decodeURIComponent(u.pathname)) : '.' + (u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname));
    if (path.normalize(p).includes('..' + path.sep + '..')) throw 0;
    r.setHeader('content-type', types[path.extname(p)] || 'application/octet-stream'); r.setHeader('cache-control', p.endsWith('.png') ? 'max-age=3600' : 'no-store'); r.end(fs.readFileSync(p));
  } catch (e) { r.statusCode = 500; r.end(String(e.stack || e)); }
}).listen(6881, '127.0.0.1');
