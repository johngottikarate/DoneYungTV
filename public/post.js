/** Sends something to our own server (server.js), and gives its answer. */
export const post = (path, data = {}) => fetch(path, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data),
});
