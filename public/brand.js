// The name of the app. This is the only place it's written: everything else imports it.
//
// To rename it:  npm run rename -- "New Name"
// Once that's in main, the update gives everyone the new name: the window, the desktop icon
// and the .exe for a friend. See "Renaming the app" in HANDOFF.md.

export const NAME = "DoneYungTV";
/** Names it had before, newest first. */
export const BEFORE = ["Oldschool UI"];
/** The shared Google Drive folder, when the app makes a new one. An existing one can have any name. */
export const FOLDER = "Oldschool TV";

/** Works as a file name on Windows, and is safe to put anywhere in the app. */
export const goodName = (name) => /^[\p{L}\p{N}](?:[\p{L}\p{N} .!+-]{0,38}[\p{L}\p{N}!+])?$/u.test(name)
  && !/  /.test(name)
  && !/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name); // Windows keeps these for itself
