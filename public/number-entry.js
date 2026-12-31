// Typing the number of a channel. It goes there after a moment, or right away with Enter.

/**
 * `entered(number)` is called with what you typed. `otherUse(digit)` is true on a screen where a digit is for
 * something else.
 */
export function createNumberEntry(el, { entered, otherUse }) {
  let typed = '';
  let timer;

  function add(digit) {
    typed = (el.hidden ? '' : typed) + digit;
    el.textContent = typed;
    el.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(enter, typed.length >= 4 ? 300 : 1600);
  }
  function enter() {
    clearTimeout(timer);
    el.hidden = true;
    entered(Number(typed));
  }

  return {
    /** Takes the digits, and Enter behind them. False if a button is for the rest of the TV. */
    press(key) {
      const isDigit = /^\d$/.test(key);
      if (isDigit && !otherUse(Number(key))) add(key);
      else if (key === 'select' && !el.hidden) enter();
      else return isDigit;
      return true;
    },
    close() { el.hidden = true; },
  };
}
