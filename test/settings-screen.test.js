import test from 'node:test';
import assert from 'node:assert/strict';

// Settings needs a page and the browser's storage. These do just enough to open it and press its buttons.
const element = () => ({
  dataset: {}, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [],
});
const elements = {};
globalThis.document = { getElementById: (id) => (elements[id] ??= element()), documentElement: element(), addEventListener() {} };
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.addEventListener = () => {};
const { screen, show } = await import('../public/open-screen.js');
const { createSettingsScreen } = await import('../public/settings-screen.js');
const openScreen = async () => (await import('../public/open-screen.js')).screen;

const settings = createSettingsScreen(element(), {
  openGuide: () => show('guide'), backTo: show, apply() {}, press() {}, loadLineup() {}, shareState() {}, openFriends() {}, startup: () => ({ checks: null }),
});

test('settings: T closes it where you opened it, from any page in it', async () => {
  for (const from of ['guide', 'tv']) {
    show(from);
    settings.toggle();
    assert.equal(await openScreen(), 'settings');
    settings.toggle();
    assert.equal(await openScreen(), from);

    settings.toggle();
    settings.press('down');
    settings.press('select');
    settings.toggle();
    assert.equal(await openScreen(), from, 'also from a page further in');
  }
  assert.ok(screen);
});
