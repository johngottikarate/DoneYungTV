// The avatar next to a profile in the main menu: the person somebody made (menu-avatar.js), standing there. They greet you when you
// open the profile, and you can turn them around. On your own profile without one, there's a button to make one.

import { cleanAvatar } from './avatar-choices.js';
import { button } from './html.js';
import { comeBack } from './menu-way.js';

/** `tv` is where it goes. `who()` is the id of whose profile it is, or null on another screen, and `avatarOf(id)` what they made. */
export function createProfileAvatar(tv, { who, avatarOf }) {
  const el = document.createElement('div');
  el.id = 'avatar';
  el.hidden = true;
  tv.append(el);
  el.addEventListener('click', (e) => { if (e.target.closest('[data-make]')) comeBack('avatar'); });

  let stage = null; // loaded when somebody has an avatar, as it's a lot
  let shown = '';
  let asked = 0;

  async function stand(avatar) {
    const turn = ++asked;
    el.classList.remove('ready');
    try {
      const { createStage } = await import('./avatar-stage.js');
      if (turn !== asked) return;
      stage ??= createStage(el);
      stage.front();
      await stage.wear(avatar);
      if (turn !== asked) return;
      el.classList.add('ready');
      stage.play(avatar.greeting);
    } catch (err) { // no 3D on this PC: the profile is fine without
      console.warn('avatar', err);
      el.hidden = true;
    }
  }
  /** Call it whenever something may have changed. */
  function draw() {
    const id = who();
    const made = id && avatarOf(id);
    const avatar = made ? cleanAvatar(made) : null;
    const now = id ? `${id} ${JSON.stringify(made)}` : '';
    if (now === shown) return;
    shown = now;
    const own = id === 'me';
    el.hidden = !avatar && !own;
    el.classList.toggle('empty', !avatar);
    tv.classList.toggle('with-avatar', !el.hidden);
    for (const old of el.querySelectorAll('p, button')) old.remove();
    if (avatar) el.insertAdjacentHTML('beforeend', '<p class="wait">Getting dressed…</p>');
    if (own) {
      const words = avatar ? '' : '<p>Make yourself in 3D. Your friends see you here.</p>';
      el.insertAdjacentHTML('beforeend', words + button('class="make" data-make="yes"', avatar ? 'Change' : 'Make my avatar'));
    }
    if (avatar) stand(avatar);
    else asked++;
  }
  return { draw };
}
