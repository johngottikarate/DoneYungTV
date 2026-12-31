// Puts your settings on the TV: the volume, how the picture fits, the look, and the size of the screen.

import { showLook } from './look.js';
import { $ } from './page.js';
import { setScreen } from './screen.js';
import { save, settings } from './settings.js';
import { FORMATS } from './settings-pages.js';
import { toast } from './toast.js';

export function createPictureSettings({ video, web, bubbleMode }) {
  /** Call this after changing something in `settings`. */
  function apply() {
    video.volume = settings.volume;
    web.setSound(settings.volume, video.muted);
    video.dataset.format = settings.format;
    $('scanlines').hidden = !settings.scanlines;
    bubbleMode.checkLook();
    showLook();
    setScreen($('tv'), settings);
    web.fit();
  }

  return {
    apply,
    nextFormat() {
      const formats = ['fit', 'fill', 'stretch'];
      settings.format = formats[(formats.indexOf(settings.format) + 1) % formats.length];
      apply();
      save();
      toast(`Picture: ${FORMATS[settings.format]}`);
    },
    toggleScanlines() {
      settings.scanlines = !settings.scanlines;
      apply();
      save();
    },
  };
}
