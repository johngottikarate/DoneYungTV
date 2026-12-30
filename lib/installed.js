// A TV that came as an .exe instead of with git. See tools/friend-exe.
//
// installed.json sits next to start.js and is written when the .exe is made:
//   { "commit": the version it has, "invite": the link to our shared Google Drive folder }
// The link is only in the .exe. Never put it in this project: that's public.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const SHOWS = 'My TV Shows';
export const GET_DRIVE = 'https://www.google.com/drive/download/';
const INVITE = /^https:\/\/drive\.google\.com\/drive\/folders\/[\w-]{10,100}$/;

/** { commit, invite, shows }, or null for a copy made with git. */
export function readInstalled(dir) {
  try {
    const { commit, invite } = JSON.parse(readFileSync(join(dir, 'installed.json'), 'utf8'));
    return { commit, invite: INVITE.test(invite) ? invite : null, shows: join(homedir(), SHOWS) };
  } catch { return null; }
}

const HELP = `Put your own shows here. They only play on your TV.

1. Drop mp4 files in this folder, or whole folders of them.
2. They play on channel 100, New Videos.

Do you want a channel of its own for a show? Make a folder that starts with a
number, like "201 Cartoons", and put the mp4s in there.

File names like "Show Name - S01E02 - Title.mp4" look best in the guide.
Only mp4 works, and the video has to be H.264 with AAC sound.

Taking the TV off this PC: close it, then delete the two TV icons on your desktop
and the folder "My TV App" in %LOCALAPPDATA%. Your shows in here stay.
`;
/** The folder for this person's own shows. */
export async function makeShows(folder) {
  await mkdir(folder, { recursive: true });
  const help = join(folder, 'How to add shows.txt');
  if (!existsSync(help)) await writeFile(help, HELP.replaceAll('\n', '\r\n'));
}

/** Opens a folder, or a shortcut to one, in File Explorer. */
export function openFolder(path) {
  if (process.env.TV_LINKS === 'off') return console.log(`Would open ${path}`); // for trying it out
  if (process.platform === 'win32') spawn('explorer.exe', [path], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
}

/** Opens a web page in the browser this person always uses, because that's where they're signed in to Google. */
export function openInBrowser(url) {
  if (process.env.TV_LINKS === 'off') return console.log(`Would open ${url}`); // for trying it out
  const [app, ...args] = process.platform === 'win32' ? ['rundll32.exe', 'url.dll,FileProtocolHandler', url] : process.platform === 'darwin' ? ['open', url] : ['xdg-open', url];
  spawn(app, args, { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
}
