// What time it is, and how the old guide writes times, dates and lengths. Times are in seconds, like in schedule.js.

export const now = () => Date.now() / 1000;

export const clock = (time) => new Date(time * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/** Like 12/31. */
export function day(time) {
  const date = new Date(time * 1000);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

/** Like Thu 12/31. */
export const weekday = (time) => `${new Date(time * 1000).toLocaleDateString('en-US', { weekday: 'short' })} ${day(time)}`;

/** Like 1 hr 30 min. */
export function runningTime(seconds) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(minutes / 60);
  return [
    hours && `${hours} hr${hours > 1 ? 's' : ''}`,
    minutes % 60 && `${minutes % 60} min`,
  ].filter(Boolean).join(' ');
}
