// Made-up stations shown until there are mp4s in media/, so a fresh clone looks alive.
const show = (title, minutes, rating) => ({ show: title, title: '', duration: minutes * 60, rating });

const lineup = [
  [101, 'Toon Attic', 'TOON', 'kids', '#ff8a1f', [
    show('Captain Biscuit', 30, 'TV-Y7'),
    show('Robot Recess', 30, 'TV-Y7'),
    show('Moon Mice', 30, 'TV-Y'),
    show('Toon Attic Movie Night', 90, 'TV-G')]],
  [108, 'Laugh Track', 'LAFF', 'comedy', '#ffd23f', [
    show('Upstairs Dave', 30, 'TV-PG'),
    show('Third Shift Diner', 30, 'TV-PG'),
    show('The Carpool', 30, 'TV-PG')]],
  [140, 'Backyard Sports', 'BYS', 'sports', '#4fc36b', [
    show('Wiffle Ball Tonight', 60, 'No Rating'),
    show('Driveway Hoops Classic', 120, 'No Rating')]],
  [202, 'Reel 2', 'REEL', 'movies', '#e2483d', [
    show('The Last Rental', 120, 'PG-13'),
    show('Asteroid Alley', 90, 'PG'),
    show('Midnight at Pier Nine', 120, 'PG-13')]],
  [265, 'Headline 24', 'HL24', 'news', '#5aa9ff', [
    show('News on the Half Hour', 30, 'No Rating'),
    show('The Long Interview', 60, 'No Rating')]],
  [331, 'Loud Music TV', 'LOUD', 'music', '#c86bff', [
    show('Video Countdown', 60, 'TV-14'),
    show('Garage Sessions', 30, 'TV-14')]],
  [390, 'Rewind', 'RWND', 'variety', '#35c9c0', [
    show('Game Show Vault', 30, 'TV-G'),
    show('Strange But Probably', 60, 'TV-PG')]],
];

export const demoStations = lineup.map(([number, name, callsign, category, color, episodes]) => ({
  number, name, callsign, category, color, order: 'shuffle', logo: null,
  episodes: episodes.map((e, i) => ({ id: `demo-${number}-${i}`, src: null, ...e })),
}));
