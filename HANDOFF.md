# Handoff for Chris

Last updated December 29, 2026.

## What we're making

A TV in the browser that feels like an old DirecTV box. We make our own stations out of folders of mp4s. You flip channels or click a program in the guide, and it plays.

**It works today:** the guide, channel banner, program details, channel flipping, mp4 playback, real episode synopses, picking any episode to watch, and four free stations that stream from the web. What it needs next is our own stations and polish.

## Start here

1. Install [Node.js](https://nodejs.org) 20 or newer.
2. Clone the repo, run `npm start`, and open <http://localhost:4206>. There's nothing else to install.
3. Click the screen, then press G for the guide. All the keys are in [README.md](README.md#controls).
4. Mark up the [free shows list](#free-shows-to-keep-or-drop). It's the quickest thing you can do.
5. Start on your first task below.

You need to be added as a collaborator on GitHub before you can push. Send over your GitHub username.

## Who does what

The split is by file, so we can both work at once without conflicts.

| | Chris | Repo owner |
| --- | --- | --- |
| **Files** | `public/schedule.js`, `test/schedule.test.js` | `public/app.js`, `public/style.css`, `server.js`, `lib/`, `stations/` |
| **First** | Mark the free shows list keep or drop | Remove whatever we drop |
| **Next** | Commercials and bumpers | Real station names, numbers and logos |
| **Then** | Time blocks | Group short clips in the guide, then sounds |

Both of us add shows. That's only files in the shared folder, so it can't conflict with code.

### Chris: commercials and bumpers

Shows run back to back now, so they start at odd times like 7:52. We want them to start on the hour and half hour, like the real thing.

1. In `airings()` in `schedule.js`, after each episode, fill the time up to the next half hour with clips from the station's commercials.
2. Mark those entries `filler: true`. The player already plays whatever `airings()` returns.
3. Assume `station.fillers` is a list shaped like `station.episodes`. The owner will fill it from a `Commercials` folder inside each station, and hide `filler` entries in the guide.
4. If a station has no commercials, keep today's back-to-back behavior.
5. Add tests: no gaps or overlaps, and episodes start on a half hour.

### Chris: time blocks

Cartoons in the morning, movies at night. Suggested shape for `station.json`:

```json
{ "blocks": [{ "from": "06:00", "to": "12:00", "shows": ["Show Name"] }] }
```

Blocks go by local time. If we're in different time zones, we'd see different things, so agree on that first.

### Working together

- One branch per task, then a pull request. Run `npm test` before you push.
- If you need a change in the other person's file, ask for it rather than making it.

## Sharing shows so they appear on both TVs

GitHub shares the code, not the videos: mp4s are huge and the repo is public, so git ignores them. To have a show one of us adds appear for both of us, we both point the app at the same synced folder. **We haven't tried this yet.**

1. Set up one folder that syncs between our PCs. [Syncthing](https://syncthing.net) is free with no storage limit. Dropbox or Google Drive work too, but free space runs out fast.
2. With Dropbox or Google Drive, set the folder to stay available offline. The app needs the actual files on the disk.
3. Tell the app where it is, once, then open a new terminal and run `npm start`:
   - Windows: `setx MEDIA_DIR "D:\OldschoolTV"`
   - Mac: `echo 'export MEDIA_DIR="$HOME/OldschoolTV"' >> ~/.zshrc`
4. Put station folders in it, laid out as in [the README](README.md#add-a-station).

A new show appears within 30 seconds of finishing its sync. With the same files, we see the same program at the same moment.

## Free shows to keep or drop

These are in the app now, on channels 710 to 740. They stream from the Internet Archive, so nobody has to store them. Write `keep` or `drop` in the last column. To drop one yourself, delete its entry from the file in `stations/`.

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
| [Popeye Meets Sindbad the Sailor](https://archive.org/details/POPEYEMeetsSindbadTheSailor1936) (1936) | 17 min | Marked public domain | |

### Channel 730: Classic Movies

| Title | Length | License | Keep? |
| --- | --- | --- | --- |
| [Night of the Living Dead](https://archive.org/details/NightOfTheLivingDead1968-Restored) (1968) | 96 min | Marked public domain | |
| [House on Haunted Hill](https://archive.org/details/The_House_On_Haunted_Hill) (1959) | 75 min | Marked public domain | |
| [Carnival of Souls](https://archive.org/details/CarnivalofSouls) (1962) | 83 min | Marked public domain | |
| [Charade](https://archive.org/details/charade-1963-cary-grant-audrey-hepburn-comedy-mystery-romance-thriller-full-movie) (1963) | 113 min | Marked public domain | |
| [His Girl Friday](https://archive.org/details/his_girl_friday) (1940) | 92 min | Marked public domain | |
| [The General](https://archive.org/details/TheGeneral_201312) (1926) | 79 min | None stated; old enough to be public domain in the US | |
| [Nosferatu](https://archive.org/details/Nosferatu1922) (1922) | 92 min | CC0 | |

### Channel 740: Retro Reels

Old educational and promo films from the Prelinger collection, all marked public domain. These could also work as filler between shows.

| Title | Length | Keep? |
| --- | --- | --- |
| [Duck and Cover](https://archive.org/details/DuckandC1951) (1951) | 9 min | |
| [Design for Dreaming](https://archive.org/details/Designfo1956) (1956) | 9 min | |
| [Are You Popular?](https://archive.org/details/AreYouPo1947) (1947) | 10 min | |
| [A Date with Your Family](https://archive.org/details/DateWith1950) (1950) | 10 min | |
| [Leave It to Roll-Oh](https://archive.org/details/LeaveItt1940) (1940) | 9 min | |
| [Century 21 Calling](https://archive.org/details/Century21964) (1964) | 14 min | |

**Left out on purpose:** The Beverly Hillbillies, Dragnet, One Step Beyond and Betty Boop. Episodes are on the Archive, but it isn't clear they're free to use.

## Things we've already decided

- **Descriptions are never made up.** Synopses come from [TVmaze](https://www.tvmaze.com), matched on show name plus episode title or number. If there's no confident match, the description stays blank. The free shows use text copied from Wikipedia and the Internet Archive.
- **Nothing is locked to its time slot.** Stations run on the PC's clock, but any episode can be played from the start at any time.
- **No on-screen remote.** We had one and cut it because it looked bad. Control is by clicking programs and using the arrow keys.
- **No real DirecTV or network logos in the app.** Those are other people's trademarks.

## How the code fits together

| File | Job |
| --- | --- |
| `server.js` | Serves the page, the lineup (`/api/lineup`) and the videos (`/file/<id>`) |
| `lib/scan.js` | Turns station folders and `stations/` files into a lineup, and reads episode names |
| `stations/*.json` | The free stations: web addresses, lengths and descriptions |
| `lib/synopsis.js` | Looks up synopses on TVmaze and saves them in `.cache/` |
| `lib/mp4.js` | Reads how long an mp4 is, so we don't need ffmpeg |
| `public/schedule.js` | Decides what is on, for any station at any time |
| `public/app.js` | Everything you see and press: player, banner, guide, details |
| `public/style.css` | The look |
| `public/icons.js`, `public/demo.js` | Icon drawings, and made-up stations that only show if there are no real ones |

- **No build step.** Edit a file in `public/` and refresh. Restart `npm start` after editing `server.js` or `lib/`.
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

- [FieldStation42](https://github.com/shane-mason/FieldStation42): fake cable system for Raspberry Pi and Linux. The best place to look before starting on commercials and time blocks.
- [Television Simulator '99](https://github.com/zshall/program-guide): browser-based, 90s cable guide look.
- [RetroIPTVGuide](https://github.com/thehack904/RetroIPTVGuide): retro guide for people who already have IPTV feeds.

## What hasn't been tested

Everything above was tried in one browser on Windows, using short generated clips and the free web stations. Still to try:

- Our own full-length episodes, and large libraries.
- How it sounds. The audio plays without errors, but nobody has listened to it yet.
- Firefox, Safari, phones and smart TVs.
- The synced folder.
