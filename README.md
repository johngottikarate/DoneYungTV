# DoneYungTV

A TV for your PC that looks and behaves like a mid-2000s satellite box. It has live channels from YouTube, and every folder of mp4s you add becomes a channel too. Channels run on your PC's clock, so changing the channel drops you into the middle of whatever is on, like real TV. You can also pick any episode and play it from the start. With friends you can see what the others watch, chat, and watch along.

![The guide in two of its looks: Original and Frutiger Aero](docs/looks.png)

It's a proof of concept that two friends build together, so it changes often.

## The main menu

![The main menu in the original look](docs/menu.png)

![The main menu in Frutiger Aero](docs/menu-aero.png)

The first thing you see is a ball with apps on it. DoneYungTV is on the front, and the TV starts when you pick it. Q brings you back to the menu.

The menu has the same two looks as the TV, and you can make it your own: another ball, background, colors, rings, how it moves, or a whole theme. You can save themes, and give one to a friend as a code.

![A few ways the main menu can look](docs/menu-themes.jpg)

**Your avatar** is part of your Profile: make a cartoon of yourself in 3D, with gear and moves, and your friends see you there ([credits](public/avatar/CREDITS.md)).

Settings is on the top of the ball: press Up, or drag the ball down. **Customize** is there, and T opens it right away. Under **Sound** you choose how loud the menu is and which sounds it makes ([credits](public/menu-sounds/CREDITS.md)). In the menu, + and - change that too, and M turns the sounds off.

**Chat and Profile are on the ball too.** Press Right for Chat: one chat for everyone with the [shared folder](#shared-cloud), with GIFs and photos. It clears after 3 days. Point at something and click **Clip** to keep it forever in **Clips**, where everyone sees it. Press Down for your profile, the same one as on the TV, with your friends and what they're using right now next to it. Press A to add, accept and remove friends.

**The ball can dance.** Go to **Dance** in the Settings on the ball, and pick one of twelve dances. It moves to the beat of a song, or shakes with the bass. Put a music file in your [shared folder](#shared-cloud), and everyone in it has that song. Or pick one of your own on your PC.

## Run it

You need [Node.js](https://nodejs.org) 20 or newer. There is nothing to install.

```
git clone https://github.com/johngottikarate/DoneYungTV.git
cd DoneYungTV
npm start
```

Open <http://localhost:4206>. You see the main menu: drag the bubble to spin it, and click DoneYungTV or press Enter to start the TV. It runs its startup checks and opens the guide, with your last channel in the small picture. Pick a show and press Enter to watch it. On Windows, this also puts a **DoneYungTV** shortcut on your desktop, so next time you can just double-click that. Ten stations (channels 102 to 110, and 113) are YouTube live streams, so there's something on right away. You need an internet connection for those.

### For a friend: one file

On Windows, `npm run friend -- <link to your shared Google Drive folder>` makes `dist/DoneYungTV Setup.exe`. Your friend opens it and has the TV, without installing Node.js or Git, and it gets its updates by itself. It also makes a **My TV Shows** folder for their own mp4s, and helps them into the shared folder. The link is inside the file, so only send it to people you want in there.

### Sound when it opens

Browsers don't let a page make sound until you press or click something. If yours blocks it, the picture starts right away and the sound comes on at your first key or click. To get sound from the start, open your browser's settings for this site (the icon left of the address) and allow sound or autoplay.

### The desktop app

The shortcut opens the TV in a window of its own, with no terminal and no browser tabs. It uses Chrome, or Edge if you don't have Chrome. That window is kept apart from your normal browser: no sign-in, no sync, no extensions. Sound is on from the start, and closing the window turns everything off a few seconds later.

- `npm run app` opens the same window from a terminal.
- `npm run shortcut` puts the shortcut back if you deleted it, or if you installed Node.js somewhere else.
- If the window doesn't open, look in `.cache/app.log`.

The shortcut is Windows only for now. On a Mac, `npm run app` should work, but nobody has tried it.

The window opens the way you left it: the same size and place, also on a second screen, maximized or in full screen. F leaves full screen.

### What happens at startup

![The startup checks](docs/startup.png)

Each line on the startup screen is a real check. Press any key to skip ahead to the guide; the rest finishes in the background.

| Check | What it does |
| --- | --- |
| Internet connection | Finds out if this PC is online |
| Newest version | Gets updates from GitHub |
| Desktop shortcut | Adds it the first time |
| Videos on this PC | Scans your `media/` folder |
| Shared cloud videos | Reads the shared Google Drive folder, and puts it on your desktop the first time |
| Shows from web links | Finds out which movies, videos and links still play, and hides the ones that don't. What's on now goes first, the rest follows in the background |
| Live streams | Finds out which streams are online, and hides the ones that aren't |
| Program guide | Builds the schedule |

### Looks

Press T for Settings and open **Look**. **Original** is the satellite TV look, and what you get until you pick something else. Click the logo at the top right of a menu and it bounces around a black screen, like on an old DVD player. Any key or click brings you back. **Frutiger Aero** is bright, round and glossy. It only changes your own TV.

With Frutiger Aero on, there's a **Wallpaper** row with five wallpapers: real pictures from 2007 by the studio Asadal ([credits](public/wallpapers/CREDITS.md)). On any of them, or on the normal background with the bubbles, click the logo at the top right of a menu and bubbles float around: drag them, throw them, or click them to pop them. Click the logo again to stop.

You can give each look your own colors. Go to **Background** or **Highlight** and click a color, or press Enter and use the arrow keys: you see it on the whole TV right away. Enter keeps it and Esc undoes it. The three sliders make a color of your own, **Surprise me** picks two at random, and **Normal colors** puts the look back. Original has one more **Background**: **Chrome**, polished grey metal.

### Settings, and fitting your screen

Open Settings with the last icon in the guide, or press T. Under **Picture**:

- **Picture:** how a show fits when its shape is different from the screen's.
- **Screen size:** what screen you're on. See below.
- **Shape:** Keep, or Stretch if everything looks squeezed on a CRT.
- **CRT edges:** leaves room around the menus, for an old TV that cuts off the edges.
- **Old TV look:** scan lines.

These are saved on each PC, so they don't change anyone else's TV.

### Screen size

Press Z, or the button with the two arrows at the bottom of the guide, to go straight to the list.

- **Automatic** uses the whole screen, whatever its shape.
- **CRT** does the same, and turns on CRT edges.
- **Classic 4:3** keeps everything in a 4:3 box, like an old TV. It's what you get until you pick something else.
- **25 resolutions**, from 640 x 480 to 4K and ultrawide. Each is drawn at exactly that size in the middle of the window, or shrunk to fit if the window is smaller.

This changes how the TV is drawn, not your monitor's own resolution. To use it on a second monitor, drag the window there and press F.

### Offline mode

With no internet, the TV plays only the videos on this PC. It switches by itself, also while you're watching, and switches back within about 15 seconds of the internet returning. To stay offline on purpose, press T for Settings and set Internet to Offline.

This is about your PC's connection. A YouTube stream being offline is separate: only that channel disappears.

### Updates

`npm start` and the shortcut get the newest version from GitHub at startup, show what changed, and restart into it. It only does this on the `main` branch, and it never overwrites your own changes: if they clash, it says so and starts the version you have. It doesn't update in offline mode. To skip it, run `node server.js` instead.

Every change is tested on GitHub first, and your TV only takes versions that passed. If a new version still doesn't work on your PC, the TV goes back to the last one that did, by itself.

While the TV is on, it looks every 3 minutes. When there's something new, it says so, and D restarts the TV into it. The window stays open.

What's new in each version is in [CHANGELOG.md](CHANGELOG.md). Yours is in Settings, at **Check again**.

## Shared cloud

The shared cloud is a Google Drive folder named **Oldschool TV**. The app finds it by itself and turns what's in it into channels, for everyone it's shared with. Videos stream from the cloud, so they don't fill your PC. It's free, and there are no keys or passwords in this repo: Google Drive does the signing in.

**Everyone, once**

1. Install [Google Drive for desktop](https://www.google.com/drive/download/), or run `winget install -e --id Google.GoogleDrive`.
2. Sign in, and leave it on **Stream files**. "Mirror files" would copy everything to your PC.

**One of you**

3. Open the TV, open Settings (press T, or use the last icon in the guide), pick **Shared cloud** and press Enter. That makes the folder.
4. On [drive.google.com](https://drive.google.com), right-click the **Oldschool TV** folder, choose Share, and add the Google address of everyone who joins as **Editor**. Leave general access on **Restricted**.

**Everyone else**

5. On [drive.google.com](https://drive.google.com), open **Shared with me**, right-click **Oldschool TV**, and choose Organize, then **Add shortcut**, then My Drive.

**From then on**

The next time the TV starts, it puts an **Oldschool TV** folder on your desktop (on Windows). Drop mp4s in there, inside a channel folder like `201 Cartoons`. They show up on everyone's TV once they've uploaded. An mp4 dropped in without a channel folder plays on channel 100, New Videos.

- **Space:** a Google account comes with up to 15 GB free, shared with its Gmail and Photos. Each video counts against whoever added it, so with two people there's up to 30 GB. As a rough guess, 15 GB is 60 to 100 half-hour episodes at 480p.
- **Deleting** a video there removes it for everyone.
- **Keep your originals.** Google can block files it decides break its rules, copyrighted shows included.
- **Offline mode** leaves the cloud out. For a video you want offline, put a copy in `media/` with the same folder and file name. Your TV then plays the copy, and the schedule stays the same.

## Watch together

Add friends, see what they are watching, join them, and write to each other while it plays. Everyone needs the same [shared cloud](#shared-cloud).

1. Press W, or pick the icon with the two people in the banner. Pick a username, once on each PC. Only one person can have it, and you can change it later under **Username** in the Friends tab.
2. Add each other as friends, once. Press A, or click the people icon at the bottom of the guide, and go to **Find people**. Search for their username and choose **Add friend**. They get a request to answer, also if their TV is off right now. This can take a minute or more, because Google Drive has to pass the first files on.
3. From then on the panel shows what your friend is watching. How long you've been friends is on their profile. Adding and removing friends is always under A.
4. Click **+** next to a friend to invite them. To come to them instead, click their name and choose **Ask to join**. The other person gets a pop-up and presses J to accept or N to decline. After a yes you're in the same chat, and you both keep watching your own channel.
   - Want to watch what they're watching? Click the play button next to their name, or press J. You then see the same moment, and go where they go, until you change the channel yourself or press J again. You stay in the chat.
   - **Leave** ends the chat for you.
5. Press W to write. Enter sends, and Esc closes the panel. Messages pop up while it's closed.
6. Press R for a quick reaction, like a laugh or a wow. Left and Right pick one, and R or Enter sends it.
7. Click GIF in the chat to search for a GIF, and click one to send it. **Modern** ones come from [Tenor](https://tenor.com), and **Old school** ones from [GifCities](https://gifcities.org). Neither needs an account. Nobody checks them for us, so an odd one can show up.
   - Want to take a message back? Point at it and click **Delete**. It goes away for everyone, and the chat says who deleted a message.

For a **profile picture**, press W and click the square with your letter. Pick an original Xbox 360 picture, a PS3 picture, or a photo from your PC.

**Stay in sync:** when you're in a chat and on the same live channel, the TVs line up by themselves, so you see the same moment. The one that's ahead plays a little slower until the other one is there too. Press K to turn that off or on.

**Go live:** press L to share a window or your screen with friends, like a game or a home movie. Pick what to share and turn on the sound there. Friends press J to watch, or find you in the guide from channel 901 up. Press L twice to stop. It goes straight from your PC to theirs, for at most 5 people at a time, so a fast upload helps. Some video players protect their picture, and those show up black.

### Profiles and reviews

Press U for your profile, or click the star at the bottom of the guide. It lists your favorites, what you've been watching and your reviews, and your friends can see it, also while your TV is off. To see a friend's, press A and choose **Profile** next to their name.

To make a show a favorite, press H while it's on, or on it in the guide. Press H again to take it off.

To rate a show or movie, press Y while it's on, or click the star in the channel banner. In the guide, Y rates the program you're on. You can also pick something from a watched list, or choose **Rate and Review** in a program's details. Give it up to 5 stars, halves too, and write something if you like.

Under **Edit** you can write a line about yourself and pick a banner, any picture from your PC.

Something counts as watched after 5 minutes. To keep that list to yourself, turn off **Friends see what I watched** there.

### Sound and privacy

A short sound plays when a message or reaction comes in. Turn it off in the Settings of the TV, under Chat sounds.

**What is shared:** your name, what you're watching, your profile with what you watched and your reviews, your messages, and your PC's internet address, so the two PCs can connect directly. Anyone with the shared folder can see your name, and your Xbox 360 or PS3 picture if you picked one. The app shows the rest only to friends, also your own photo. Once you have added someone, your photo, your profile, what you watch, and messages that can't go directly, are in a file in that folder, so someone with the folder could still open it. A public Google server is asked for that address. To connect quickly, your PC and your friends' PCs find each other through ntfy.sh, a free message service. It sees your internet address and when you connect, but what the PCs tell each other there is scrambled, so it can't read it. Your chat and streams don't go through it. It's off until you pick a username, and you can turn it off in Settings. If your networks don't allow a direct connection, messages go through the shared folder and take longer. Your GIF searches go to Tenor or GifCities, and both TVs load the GIFs you send from there. Xbox 360 and PS3 pictures load from Microsoft and Sony.

## Add a station
Make a folder in `media/` named with a channel number and a station name, and put mp4s in it:

```
media/
  201 Cartoon Attic/
    station.json                          (optional)
    logo.png                              (optional)
    Space Dogs - S01E01 - Lift Off.mp4
    Space Dogs - S01E02 - Moon Base.mp4
  202 Movie Vault/
    The Last Rental.mp4
```

Numbers 101 to 159 are taken by the channels we have now. With one of those, your videos join that channel.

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

- `category`: `movies`, `sports`, `kids`, `comedy`, `music`, `news` or `variety`. This is the genre in the guide's menu, on C. You can also make up your own, like `nature`: it's in the menu as soon as a channel has it.
- `order`: `shuffle` or `sequential`.

### Stations that stream from the web

Files in `stations/` work like station folders, but each episode is a web address instead of a file. To drop a show, delete its entry. To drop a station, delete its file. If a folder in `media/` has the same channel number, your videos join that station.

```json
{
  "category": "movies",
  "episodes": [
    { "show": "The Last Rental", "url": "https://example.com/the-last-rental.mp4", "duration": 6785 }
  ]
}
```

`duration` is in seconds.

A station can also be a YouTube live stream. Use the 11 characters after `v=` in the link:

```json
{
  "category": "kids",
  "episodes": [{ "show": "Gravity Falls", "youtube": "eE1L08hNdW8" }]
}
```

It plays in YouTube's own player, so ads and YouTube's branding can appear, and the stream's owner has to allow embedding. Channels are hidden while their stream is offline. If a stream ends for good, put the new link's id in the file.

A Twitch channel works the same way, with its name from the link: `{ "show": "The Show", "twitch": "channelname" }`. It pauses while the guide or Settings is open, because Twitch doesn't allow its player that small.

**Ordinary YouTube videos** work too, without downloading them. Each one needs its length in seconds, and then it plays on the guide's schedule like an mp4:

```json
{
  "category": "kids",
  "order": "sequential",
  "episodes": [{ "show": "The Show", "title": "Episode 1", "youtubeVideo": "abcdefghijk", "duration": 1380 }]
}
```

`"order": "sequential"` plays them in the order of the file. Leave it out to shuffle. After the last video it starts again at the first. If the shared folder has a folder with the same number, its videos join in, unless you add `"replacesCloud": true`. For a whole playlist, this writes the file for you:

```
npm run playlist -- "<playlist link>" 144 "Channel Name"
```

The playlist has to be public or unlisted. Videos that are gone, private or not allowed outside YouTube are left out of the channel. A video added to the playlist later isn't added by itself: delete the file and run it again.

### Episode descriptions

The app doesn't look descriptions up anywhere, so they're blank unless we add them. For your own videos, put a `description` in `station.json`, like in the example above. For a file in `stations/`, put it on the episode. If it's copied from somewhere, add `"source"` with the page's address, and the TV shows where it came from.

### Video format

Videos need to be mp4s with H.264 video and AAC audio, because the browser does the playing. [HandBrake](https://handbrake.fr)'s "Fast 480p30" preset produces that.

## Controls

Click the picture to see what's on, with its description and the icons for the guide and everything else. Click again to hide it. In the guide, click any program to watch it: one that is on now joins in progress, and a later one plays from the start. Right-click a program for its details.

| Key | Watching | In the guide |
| --- | --- | --- |
| Up / Down | Change channel | Move between stations |
| Left / Right | Pick a banner icon | Move through time |
| Enter | Show the banner, or use the picked icon | Watch |
| 0-9 | Go to a channel number | Jump to a channel number |
| G | Open the guide | Close the guide |
| I | Show or hide the description | Program details |
| E | All episodes on this station | All episodes on that station |
| C | Open the guide with the genres | Genres |
| B | Open On Demand | Open On Demand |
| X | Open your mail | Open your mail |
| Esc | Hide the banner | Back to TV |

Anywhere: P previous channel, M mute, + and - volume (or click the speaker in the banner, then click or drag the bar, or use the arrow keys), F full screen, V picture format, Z screen size, W watch together, K stay in sync, L go live, J invite, accept or watch along, N decline, A friends, U your profile, Y rate and review, H favorite, D get an update that's ready, R reactions, S old TV look, T settings, Q main menu, O power off.

**On Demand** (B, or the button next to the genres) has every movie and show that isn't live. Pick one and it starts from the beginning, whatever time it is. Up and Down move, Right goes to the titles, Left goes back to the genres.

Very short programs share a cell in the guide, shown like "Superman: 2 episodes" or "Duck and Cover +1". Left and Right still step through each one, and clicking picks the one under the mouse.

## Options

Set these as environment variables: `PORT` (default 4206), `MEDIA_DIR` (default `media/`), `CLOUD_DIR` (the shared folder, if it isn't found by itself), `TV_SHORTCUT=off` (don't put anything on the desktop), and `HOST`. `HOST=0.0.0.0` lets other devices on your home network watch. There is no password, so don't expose it to the internet.

Working on the code? Start with [HANDOFF.md](HANDOFF.md).
