# Handoff for Chris

Last updated December 29, 2026.

## Where this stands

This is a proof of concept. It's a TV in the browser that feels like an old DirecTV box, with our own stations. The point of this version is to have something real to click on while we work out what we actually want. **Nothing here is final, including the channels in it now.**

This is a shared project. Nobody has a fixed job: build whatever you see fit, in any part of it. Most of the work so far has gone into the UI, so the channels are the most open part, but that's a pointer and not an assignment. Everything below is ideas and background to use or ignore.

## New since you stopped

Your `youtube-channels` branch is in `main`, under your name. These were built on top of it:

- **It's a desktop app now.** The next time you run `npm start` and open the page, it puts an **Oldschool UI** shortcut on your desktop. After that, double-click it: the TV opens in its own window, with no terminal. This is Windows only so far.
- **A startup screen that does real work.** It checks this PC's internet, updates, your videos, all 42 free links, every YouTube stream, descriptions and the guide, and shows each result as it comes in.
- **Offline mode.** With no internet, the TV plays only the videos on this PC, and it switches back by itself. You can also turn it on in the new Settings screen (press T).
- **PC offline and stream offline are now two different things.** Your check treated a dropped connection as the stream being offline. Now it asks whether this PC is online first, so channels come back as soon as the internet does.
- **Your "Still to check" about YouTube's rules is fixed.** [YouTube](https://developers.google.com/youtube/terms/required-minimum-functionality) doesn't allow anything over its player and wants at least 200x200 pixels. The picture now moves out from under our banner and pop-ups, scan lines are off on those channels, and the small picture stays at 200 pixels or more. In a window too small for that, the stream pauses.

## Pick anything from here

Nobody owns any of these. Tell the other person which one you're taking, so we don't both build it.

| What | Why | Where to start |
| --- | --- | --- |
| Save free shows for offline | Offline mode is empty until you have your own mp4s. The shows on 710 to 740 could be downloaded, YouTube can't | `lib/scan.js`, a new file in `lib/`, Settings in `public/app.js` |
| More channels | See the [open questions](#open-questions-about-the-channels) | `stations/` |
| Commercials and bumpers | Shows could start on the hour and half hour | `public/schedule.js` |
| Time blocks | Cartoons in the morning, movies at night | `public/schedule.js` |
| Try the shared folder | It's how we'd both get each other's shows, and nobody has tested it | [Shared folder](#idea-one-shared-folder) |
| Guide sounds | The old box beeped as you moved around | `public/app.js` |
| Mac shortcut | Only if one of us uses a Mac | `lib/shortcut.js` |

## This changes often, so stay up to date

We're updating this all the time, so what you saw last time may already be different. Both `npm start` and the desktop shortcut get the newest version from GitHub at startup, show what changed, and restart into it. **Open it that way each time, and you're looking at the current build.**

- **Don't see a startup screen with a list of checks?** Your copy is from before this was added. Run `git checkout main`, then `git pull`, then `npm start`.
- **Already running?** Close the app and open it again. In a terminal, stop it with Ctrl+C and run `npm start`.
- **It only updates the `main` branch.** On your own branch, bring in the newest version with `git pull origin main`.
- **It never overwrites your work.** If your changes clash with an update, it tells you and starts the version you have.
- **It works both ways.** Once your change is on `main`, everyone else gets it the next time they start. Test before you put something there.

## Try it first

1. Install [Node.js](https://nodejs.org) 20 or newer.
2. Clone the repo, run `npm start`, and open <http://localhost:4206>. There's nothing else to install.
3. It runs its startup checks and starts playing by itself. If there's no sound, press any key. Press G for the guide and T for settings. All the keys are in [README.md](README.md#controls).

To push changes, you need to be added as a collaborator on GitHub. Send over your username.

## Open questions about the channels

We haven't decided any of this. Add your thoughts here, or just build something and see how it feels.

### Which channels do we want?

A place to drop ideas, even half ones. The first row is only an example.

| Number | Name | What's on it | Where the videos come from | Sure or maybe? |
| --- | --- | --- | --- | --- |
| 720 | Classic Cartoons | 1940s Superman, Popeye | Streams from the web | Maybe |
| 750 | Phineas and Ferb | Season 1, around the clock | YouTube live stream | Added by Chris |
| 751 | Super Hero Squad | The Super Hero Squad Show | YouTube live stream | Added by Chris |
| 752 | Gravity Falls | Season 1, around the clock | YouTube live stream | Added by Chris |
| | | | | |

There's also a list of [free shows](#free-shows-we-could-use) you can mark keep or drop.

### What can we use?

| Source | In the app today? | Good for | Watch out for |
| --- | --- | --- | --- |
| Our own mp4 files | Yes | Shows we already have | Big files. We'd each need a copy, or a shared folder |
| Web links straight to an mp4 | Yes | Free and public domain shows | Links can die, and some files use formats browsers can't play |
| YouTube live streams | Yes | Shows, news and weather that run around the clock | Has to use YouTube's own player, so ads may show. Streams can go offline |
| Other live streams | No | Real live channels | Needs new code, and permission to use the stream |
| Regular YouTube videos | No | Clips, old commercials | Has to use YouTube's own player, so ads and its controls may show |
| A media server like Jellyfin or Plex | No | A big library that one of us hosts | One computer has to stay on, plus new code to connect it |

The "No" rows are only things we haven't built. Any of them is fair game if you want to try it.

### How do we put them in?

What works now, all described in the [README](README.md#add-a-station):

- **A folder of mp4s** in `media/`, named like `101 Cartoons`.
- **A file in `stations/`** that lists web links, named like `720 Classic Cartoons.json`. Copy an existing one to start.
- **A YouTube live stream**, also a file in `stations/`. See [channels 750 to 752](#channels-750-to-752-youtube-live-streams).

Either way, the guide, schedule and episode list pick it up on their own.

Still open:

- **Where our own videos live.** GitHub can't hold them: they're huge and the repo is public. The main idea so far is a [shared folder](#idea-one-shared-folder).
- **Commercials.** Do we want them between shows? They'd also let shows start on the hour and half hour. Right now shows run back to back.
- **Time blocks.** Should a channel change through the day, like cartoons in the morning and movies at night? Or does each channel always play its own mix?
- **Order.** Shuffled or in episode order? Each station can already do either.

## Working at the same time

Any file is open to either of us. To avoid overwriting each other:

- Use a branch for each change and open a pull request.
- If you're starting something big, say so first, so we don't both build it.
- Run `npm test` before you push.

Where to look for what you want to change:

| To change | Look in |
| --- | --- |
| Channels and shows | `stations/`, `media/` |
| How videos and their details are found | `lib/`, `server.js` |
| What plays when | `public/schedule.js` |
| How it looks and what the keys do | `public/app.js`, `public/style.css`, `public/blocks.js` |

There's more detail in [how the code fits together](#how-the-code-fits-together).

## Idea: one shared folder

If we both point the app at the same synced folder, a show either of us adds appears on both TVs. **We haven't tried this yet.**

1. Set up one folder that syncs between our PCs. [Syncthing](https://syncthing.net) is free with no storage limit. Dropbox or Google Drive work too, but free space runs out fast, and the folder has to be set to stay available offline.
2. Tell the app where it is, once, then open a new terminal and run `npm start`:
   - Windows: `setx MEDIA_DIR "D:\OldschoolTV"`
   - Mac: `echo 'export MEDIA_DIR="$HOME/OldschoolTV"' >> ~/.zshrc`
3. Put station folders in it, laid out as in [the README](README.md#add-a-station).

A new show appears within 30 seconds of finishing its sync. With the same files, we see the same program at the same moment.

## Free shows we could use

These are placeholders so there's something to watch while we figure out the real lineup. They're in the app now, on channels 710 to 740. They stream from the Internet Archive, so nobody has to store them. Write `keep` or `drop` in the last column. To drop one yourself, delete its entry from the file in `stations/`.

The license is what the Archive page or the film's makers state; we haven't checked it any further than that.

### Channel 710: Open Movies

| Title | Length | License | Keep? |
| --- | --- | --- | --- |
| [Big Buck Bunny](https://archive.org/details/BigBuckBunny_124) | 10 min | CC BY | |
| [Sintel](https://archive.org/details/Sintel) | 15 min | CC BY | |
| [Tears of Steel](https://archive.org/details/Tears-of-Steel) | 12 min | CC BY | |
| [Elephants Dream](https://archive.org/details/ElephantsDream) | 11 min | CC BY | |
| [Cosmos Laundromat](https://archive.org/details/CosmosLaundromatFirstCycle) | 12 min | CC BY | |
| [Sprite Fright](https://archive.org/details/sprite-fright) | 10 min | CC BY | |
| [Spring](https://archive.org/details/spring_blenderopenmovie) | 8 min | Marked public domain | |
| [Caminandes 1: Llama Drama](https://archive.org/details/Caminandes1LlamaDrama) | 2 min | CC BY | |
| [Caminandes 2: Gran Dillama](https://archive.org/details/Caminandes2GranDillama) | 2 min | CC BY | |
| [Caminandes 3: Llamigos](https://archive.org/details/CaminandesLlamigos) | 3 min | CC BY | |
| [Sita Sings the Blues](https://archive.org/details/Sita_Sings_the_Blues) | 82 min | CC0 | |

### Channel 720: Classic Cartoons

The Superman cartoons were made during World War II. Some, such as Japoteurs, Eleventh Hour, Jungle Drums and Electric Earthquake, have plots built on racial stereotypes of the time. Decide whether you want those in.

| Title | Length | License | Keep? |
| --- | --- | --- | --- |
| [Superman, the 1940s cartoons](https://archive.org/details/superman-the-complete-collection-fleischerfamous-studios) (17 episodes) | 8 to 10 min each | Marked public domain | |
| [Popeye Meets Sindbad the Sailor](https://archive.org/details/popeye-the-sailor-meets-sindbad-the-sailor-1936) (1936) | 17 min | Marked public domain | |

### Channel 730: Classic Movies

| Title | Length | License | Keep? |
| --- | --- | --- | --- |
| [Night of the Living Dead](https://archive.org/details/NightOfTheLivingDead1968-Restored) (1968) | 96 min | Marked public domain | |
| [House on Haunted Hill](https://archive.org/details/The_House_On_Haunted_Hill) (1959) | 75 min | Marked public domain | |
| [Carnival of Souls](https://archive.org/details/CarnivalofSouls) (1962) | 83 min | Marked public domain | |
| [Charade](https://archive.org/details/charade-1963-cary-grant-audrey-hepburn-comedy-mystery-romance-thriller-full-movie) (1963) | 113 min | Marked public domain | |
| [His Girl Friday](https://archive.org/details/his_girl_friday) (1940) | 92 min | Marked public domain | |
| [The General](https://archive.org/details/TheGeneral_201312) (1926, silent, and this copy has no music) | 79 min | None stated; old enough to be public domain in the US | |
| [Nosferatu](https://archive.org/details/Nosferatu1922) (1922) | 92 min | CC0 | |

### Channel 740: Retro Reels

Old educational and promo films from the Prelinger collection, all marked public domain. These could also work as filler between shows.

| Title | Length | Keep? |
| --- | --- | --- |
| [Duck and Cover](https://archive.org/details/gov.ntis.ava11109vnb1) (1951) | 9 min | |
| [Design for Dreaming](https://archive.org/details/Designfo1956) (1956) | 9 min | |
| [Are You Popular?](https://archive.org/details/AreYouPo1947) (1947) | 10 min | |
| [A Date with Your Family](https://archive.org/details/DateWith1950) (1950) | 10 min | |
| [Leave It to Roll-Oh](https://archive.org/details/LeaveItt1940) (1940) | 9 min | |
| [Century 21 Calling](https://archive.org/details/Century21964) (1964) | 14 min | |

### Channels 750 to 752: YouTube live streams

Unlike the shows above, these aren't free to copy. They play in YouTube's own player, from channels that allow embedding. All three were playing in the app on December 29, 2026. 752 had dropped offline for a few minutes earlier that day, on YouTube's side.

| Channel | Show | Streamed by |
| --- | --- | --- |
| 750 | [Phineas and Ferb](https://www.youtube.com/watch?v=_HviSyC7zSU) | Disney Channel Animation |
| 751 | [The Super Hero Squad Show](https://www.youtube.com/watch?v=YwcYohyLl54) | Marvel HQ |
| 752 | [Gravity Falls](https://www.youtube.com/watch?v=eE1L08hNdW8) | Disney Channel Animation |

- There's no episode schedule to read, so the guide shows the series name in two-hour blocks.
- **Only add streams that are online.** Tune to the channel and watch the picture move first. YouTube can label a stream live while it's offline.
- **Offline channels hide themselves.** The app checks every stream when it starts and about every 2 minutes while it's open. A channel disappears while its stream is offline and returns when it's back. If you're watching one that goes offline, the TV moves to the first channel.
- If a stream ends for good, its channel stays hidden until someone puts the new video id in its file in `stations/`. The terminal says which channels are offline.
- The check reads YouTube's normal watch page, so a change on YouTube's side could break it. If it can't understand the page, it leaves the channel as it was.
- YouTube's ads and branding can appear. Leave them alone.

**Left out on purpose:** The Beverly Hillbillies, Dragnet, One Step Beyond and Betty Boop. Episodes are on the Archive, but it isn't clear they're free to use.

## What we've asked for so far

These came up while building the proof of concept. They can change.

- **Real descriptions only.** Nothing written by AI. Synopses come from [TVmaze](https://www.tvmaze.com), matched on show name plus episode title or number. The free shows use text copied from Wikipedia and the Internet Archive. If there's no confident match, it stays blank.
- **Nothing is locked to its time slot.** Stations run on the PC's clock, but any episode can be played from the start at any time.
- **No "click to start" screen.** Whatever is on starts playing when the page opens. Browsers can block sound until the first key or click, so it starts silent where that happens.
- **No on-screen remote.** We tried one and it looked bad. Control is by clicking programs and using the arrow keys.

One suggestion we haven't talked about: keep the real DirecTV and network logos out of the app, since they're trademarks and the repo is public.

## How the code fits together

| File | Job |
| --- | --- |
| `server.js` | Serves the page, the lineup (`/api/lineup`) and the videos (`/file/<id>`) |
| `start.js` | What `npm start` and the shortcut run: starts the server, opens the window, and restarts after an update |
| `lib/startup.js`, `public/startup.js` | The startup checks, and the screen that shows them |
| `lib/net.js` | Is this PC online? |
| `lib/links.js` | Checks that the free shows' links still work |
| `lib/update.js`, `lib/shortcut.js`, `lib/window.js` | Gets the newest version, adds the desktop shortcut, opens the app window |
| `lib/scan.js` | Turns station folders and `stations/` files into a lineup, and reads episode names |
| `stations/*.json` | The free stations: web addresses, lengths and descriptions |
| `lib/synopsis.js` | Looks up synopses on TVmaze and saves them in `.cache/` |
| `lib/live.js` | Checks which YouTube streams are online |
| `lib/mp4.js` | Reads how long an mp4 is, so we don't need ffmpeg |
| `public/schedule.js` | Decides what is on, for any station at any time |
| `public/app.js` | Everything you see and press: player, banner, guide, details |
| `public/blocks.js` | Lets very short shows share a guide cell so their names can be read |
| `public/youtube.js` | YouTube's player, for stations that are live streams |
| `public/style.css` | The look |
| `public/icons.js`, `public/demo.js` | Icon drawings, and made-up stations that only show if there are no real ones |

- **No build step.** Edit a file in `public/` and refresh. Restart `npm start` after editing `server.js` or `lib/`; the page reloads by itself.
- **The page and server stay connected.** The server sends startup progress and internet changes over `/api/events`. In the desktop app, that connection closing is also how the server knows to stop.
- **To add a startup check,** add a label and a `step()` in `lib/startup.js`. Only add real work, never a delay for show.
- **The schedule is calculated, not saved.** `schedule.js` lays a station's episodes end to end from a fixed date in 2006 and works out where "now" lands. The guide and the player both ask it, so they can't disagree. Adding or removing files changes that station's schedule.
- **Sizes are in 2006 pixels.** The CSS treats the screen as 640x480, and `1rem` is 10 of those pixels. If something is 153 pixels wide in the reference footage, it's `15.3rem`.
- **One function handles keys.** They all go through `press()` in `app.js`. To add a shortcut, add it to `KEYS` and handle it there.

## The real thing we're copying

The main reference is [this recording of a DirecTV box from April 2006](https://www.youtube.com/watch?v=5pzPW9BYjSw). Positions were measured from it.

| Time | Screen | What to notice |
| --- | --- | --- |
| 0:05 | Channel banner with description | Black logo block, yellow-green status line, row of icons |
| 0:50 | Channel banner, short version | The same thing without the description |
| 2:10 | Guide | Five channels, 90 minutes, live picture in the corner, orange selection |
| 2:20 | Program details | Numbered menu on the left, info panel on the right |
| 2:28 | Guide showing the current time | Small arrows above and below the grid mark "now"; pointed ends mean a show runs past the edge |

The tape is dark, so our colors are brighter than what's on it. All the colors are at the top of `style.css`.

More footage we haven't gone through: [2003 menus](https://www.youtube.com/watch?v=72jwuhcpOn4), [2009 menus](https://www.youtube.com/watch?v=zp_EdyNU3XY).

Similar projects, for ideas (none of their code is in here):

- [FieldStation42](https://github.com/shane-mason/FieldStation42): fake cable system for Raspberry Pi and Linux. The best place to look for how others handle channels, commercials and time blocks.
- [Television Simulator '99](https://github.com/zshall/program-guide): browser-based, 90s cable guide look.
- [RetroIPTVGuide](https://github.com/thehack904/RetroIPTVGuide): retro guide for people who already have IPTV feeds.

## What hasn't been tested

Everything here was tried in one browser on Windows, using short generated clips and the free web stations. Still to try:

- Our own full-length episodes, and large libraries.
- How it sounds. The audio plays without errors, but nobody has listened to it yet.
- Firefox, Safari, phones and smart TVs.
- The shared folder.
- Pulling the plug for real. Offline mode was tested by blocking the server's connections, not by turning off Wi-Fi.
- The desktop app in Edge, or on a Mac.
