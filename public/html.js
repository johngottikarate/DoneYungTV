// Pieces of HTML that every screen needs.

/** Names, titles and messages come from elsewhere. This shows them as plain text, whatever is in them. */
export const esc = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** You go through the TV with the arrow keys, so Tab skips its buttons. `attributes` is the rest: the class, the title, what it does. */
export const button = (attributes, inside) => `<button type="button" tabindex="-1" ${attributes}>${inside}</button>`;
