// Runs git in a folder, without windows or questions.
import { execFile } from 'node:child_process';

/** Gives a function: `await git('status')`. What git says about a problem is in err.stderr. */
export const gitIn = (dir, timeout = 20000) => (...args) => new Promise((resolve, reject) => {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', LC_ALL: 'C' };
  execFile('git', args, { cwd: dir, timeout, env, windowsHide: true }, (err, stdout, stderr) => {
    if (err) reject(Object.assign(err, { stderr })); else resolve(stdout.trimEnd());
  });
});
