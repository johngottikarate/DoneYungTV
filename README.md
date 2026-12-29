# oldschool-ui

A TV in your browser that looks and behaves like a mid-2000s satellite box. Each folder of mp4s becomes a station. Stations run on your PC's clock, so changing the channel drops you into the middle of whatever is on, like real TV. You can also pick any episode and play it from the start.

![The program guide](docs/guide.jpg)

## Run it

You need [Node.js](https://nodejs.org) 20 or newer. There is nothing to install.

```
git clone https://github.com/johngottikarate/oldschool-ui.git
cd oldschool-ui
npm start
```

Open <http://localhost:4206>. Until you add videos, you get a made-up demo lineup with color bars for a picture.

## Add a station

Make a folder in `media/` named with a channel number and a station name, and put mp4s in it:

```
media/
  101 Cartoon Attic/
    station.json                          (optional)
    logo.png                              (optional)
    Space Dogs - S01E01 - Lift Off.mp4
    Space Dogs - S01E02 - Moon Base.mp4
  202 Movie Vault/
    The Last Rental.mp4
```

New files show up within 30 seconds, without a restart. Show, season, episode and title come from the file name. Subfolders such as `Space Dogs/Season 1/S01E01.mp4` work too.

`station.json` fills in the rest. Every field is optional:

```json
{
  "callsign": "ATTIC",
  "category": "kids",
  "color": "#ff8a1f",
  "order": "shuffle",
  "shows": {
    "Space Dogs": { "rating": "TV-Y7" }
  },
  "episodes": {
    "The Last Rental.mp4": { "rating": "PG-13", "description": "Your own text goes here." }
  }
}
```

- `category`: `movies`, `sports`, `kids`, `comedy`, `music`, `news` or `variety`. These are the icons along the bottom of the guide.
- `order`: `shuffle` or `sequential`.

### Episode descriptions

Synopses are looked up on [TVmaze](https://www.tvmaze.com) from the show name plus the episode title or number, and saved so each show is only looked up once. TVmaze's data is licensed [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/).

If there's no confident match, the description stays blank and the terminal says why. To point a show at the right entry, add its TVmaze number to `station.json`: `"shows": { "Space Dogs": { "tvmaze": 123 } }`. Movies aren't on TVmaze, so they stay blank unless you write a description yourself.

### Video format

Videos need to be mp4s with H.264 video and AAC audio, because the browser does the playing. [HandBrake](https://handbrake.fr)'s "Fast 480p30" preset produces that.

## Controls

Click the picture to open the guide. Click any program to watch it: one that is on now joins in progress, and a later one plays from the start. Right-click a program for its details.

| Key | Watching | In the guide |
| --- | --- | --- |
| Up / Down | Change channel | Move between stations |
| Left / Right | Pick a banner icon | Move through time |
| Enter | Show the banner, or use the picked icon | Watch |
| 0-9 | Go to a channel number | Jump to a channel number |
| G | Open the guide | Close the guide |
| I | Show or hide the synopsis | Program details |
| E | All episodes on this station | All episodes on that station |
| C | | Next category |
| Esc | Hide the banner | Back to TV |

Anywhere: P previous channel, M mute, + and - volume, F full screen, V picture format, S old TV look, O power off.

## Options

Set these as environment variables: `PORT` (default 4206), `MEDIA_DIR` (default `media/`), and `HOST`. `HOST=0.0.0.0` lets other devices on your home network watch. There is no password, so don't expose it to the internet.

Working on the code? Start with [HANDOFF.md](HANDOFF.md).
