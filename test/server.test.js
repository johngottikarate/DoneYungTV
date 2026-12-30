import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

test('a letter that arrives in two pieces stays whole', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'server-'));
  for (const part of ['server.js', 'package.json', 'lib', 'public']) await cp(join(ROOT, part), join(dir, part), { recursive: true });
  for (const folder of ['.cache', 'media', 'cloud', 'stations']) await mkdir(join(dir, folder));
  await writeFile(join(dir, '.cache', 'settings.json'), '{"offline":true}');
  const port = await new Promise((done) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
  const tv = spawn(process.execPath, ['server.js'], { cwd: dir, stdio: 'ignore', env: { ...process.env, PORT: port, MEDIA_DIR: join(dir, 'media'), CLOUD_DIR: join(dir, 'cloud'), TV_SHORTCUT: 'off', TV_LINKS: 'off' } });
  t.after(async () => { const gone = new Promise((done) => tv.once('exit', done)); tv.kill(); await gone; await rm(dir, { recursive: true, force: true, maxRetries: 5 }); });
  for (let i = 0; i < 100 && !await fetch(`http://127.0.0.1:${port}/api/ping`).then((r) => r.ok, () => false); i++) await wait(100);

  const text = 'café 😀';
  const body = Buffer.from(JSON.stringify({ keep: { 'oldschool-tv': text } }));
  const cuts = [body.indexOf(Buffer.from('é')) + 1, body.indexOf(Buffer.from('😀')) + 2];
  const line = connect(port, '127.0.0.1').setNoDelay(true);
  let answer = '';
  line.on('data', (d) => { answer += d; });
  line.write(`POST /api/saved HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Type: application/json\r\nContent-Length: ${body.length}\r\nConnection: close\r\n\r\n`);
  for (const [from, to] of [[0, cuts[0]], cuts, [cuts[1], body.length]]) { await wait(60); line.write(body.subarray(from, to)); }
  await new Promise((done) => line.on('close', done));
  assert.match(answer, /^HTTP\/1\.1 20/);
  assert.equal(JSON.parse(await readFile(join(dir, '.cache', 'saved.json'), 'utf8'))['oldschool-tv'], text);
});
