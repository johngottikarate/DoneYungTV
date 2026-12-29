// Reads the running time of an mp4 without ffmpeg, by walking its box headers.
import { open } from 'node:fs/promises';

const CONTAINERS = new Set(['moov', 'mvex', 'moof', 'traf', 'trak', 'mdia']);

async function readAt(fh, pos, len) {
  const buf = Buffer.alloc(len);
  const { bytesRead } = await fh.read(buf, 0, len, pos);
  return buf.subarray(0, bytesRead);
}

/** Yields every box we care about, descending into containers. */
async function* boxes(fh, start, end) {
  let pos = start;
  while (pos + 8 <= end) {
    const head = await readAt(fh, pos, 16);
    if (head.length < 8) return;
    let size = head.readUInt32BE(0);
    const type = head.toString('latin1', 4, 8);
    let headerLen = 8;
    if (size === 1) {
      if (head.length < 16) return;
      size = Number(head.readBigUInt64BE(8));
      headerLen = 16;
    } else if (size === 0) {
      size = end - pos; // box runs to the end of the file
    }
    if (size < headerLen) return; // corrupt
    const body = pos + headerLen;
    const bodyEnd = Math.min(pos + size, end);
    yield { type, body, len: bodyEnd - body };
    if (CONTAINERS.has(type)) yield* boxes(fh, body, bodyEnd);
    pos += size;
  }
}

/** Duration + timescale from an mvhd/mdhd body (both share this layout). */
function timing(buf) {
  if (buf[0] === 1) {
    return { timescale: buf.readUInt32BE(20), duration: Number(buf.readBigUInt64BE(24)) };
  }
  const duration = buf.readUInt32BE(16);
  return { timescale: buf.readUInt32BE(12), duration: duration === 0xffffffff ? 0 : duration };
}

/** Returns seconds, or null when the file is not a readable mp4. */
export async function mp4Duration(path) {
  const fh = await open(path, 'r');
  try {
    const { size } = await fh.stat();
    let movie = null;
    let fragmentedDuration = 0;
    // Fragmented files (screen recorders, some downloaders) leave mvhd at 0,
    // so the length has to be added up from the fragments.
    const scales = new Map();
    const defaults = new Map();
    let track = 0;
    let frag = null;
    let longest = 0;

    for await (const { type, body, len } of boxes(fh, 0, size)) {
      if (type === 'mvhd') {
        movie = timing(await readAt(fh, body, 36));
        if (movie.duration) break;
      } else if (type === 'mehd') {
        const b = await readAt(fh, body, 12);
        fragmentedDuration = b[0] === 1 ? Number(b.readBigUInt64BE(4)) : b.readUInt32BE(4);
      } else if (type === 'tkhd') {
        const b = await readAt(fh, body, 24);
        track = b.readUInt32BE(b[0] === 1 ? 20 : 12);
      } else if (type === 'mdhd') {
        scales.set(track, timing(await readAt(fh, body, 36)).timescale);
      } else if (type === 'trex') {
        const b = await readAt(fh, body, 16);
        defaults.set(b.readUInt32BE(4), b.readUInt32BE(12));
      } else if (type === 'tfhd') {
        const b = await readAt(fh, body, Math.min(len, 32));
        const flags = b.readUInt32BE(0) & 0xffffff;
        const id = b.readUInt32BE(4);
        let p = 8 + (flags & 1 ? 8 : 0) + (flags & 2 ? 4 : 0);
        frag = { id, time: 0, perSample: flags & 8 ? b.readUInt32BE(p) : defaults.get(id) ?? 0 };
      } else if (type === 'tfdt' && frag) {
        const b = await readAt(fh, body, 12);
        frag.time = b[0] === 1 ? Number(b.readBigUInt64BE(4)) : b.readUInt32BE(4);
      } else if (type === 'trun' && frag) {
        const b = await readAt(fh, body, len);
        const flags = b.readUInt32BE(0) & 0xffffff;
        const count = b.readUInt32BE(4);
        if (flags & 0x100) {
          const stride = [0x100, 0x200, 0x400, 0x800].filter((f) => flags & f).length * 4;
          let p = 8 + (flags & 1 ? 4 : 0) + (flags & 4 ? 4 : 0);
          for (let i = 0; i < count; i++, p += stride) frag.time += b.readUInt32BE(p);
        } else {
          frag.time += count * frag.perSample;
        }
        longest = Math.max(longest, frag.time / (scales.get(frag.id) || Infinity));
      }
    }
    if (!movie?.timescale) return null;
    const seconds = (movie.duration || fragmentedDuration) / movie.timescale || longest;
    return seconds > 0 ? seconds : null;
  } catch (err) {
    if (err instanceof RangeError) return null; // truncated or damaged file
    throw err;
  } finally {
    await fh.close();
  }
}
