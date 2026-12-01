/**
 * Element screen readers watch for messages.
 * @type {HTMLElement|undefined}
 */
let region;

/**
 * Time between adding or clearing the element and filling it, in milliseconds. Screen readers miss changes made at once.
 * @type {number}
 */
const Delay = 100;

/**
 * Tells screen reader users about a change they can't see, such as how many rows a search found.
 * @param {string|undefined} text Message. Nothing is said without one.
 */
export default function announce(text) {
    const message = text?.replace(/\s+/g, ' ').trim();
    if (!message) {
        return;
    }

    // the rest of the page is inert while a modal dialog is open
    const parent = document.querySelector('dialog[open]') ?? document.body;
    if (region?.parentNode !== parent) {
        region?.remove();
        region = document.createElement('div');
        region.setAttribute('role', 'status');
        // out of sight, but not hidden from screen readers
        Object.assign(region.style, { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' });
        parent.append(region);
    }

    // clear it first, so the same message is said again
    const current = region;
    current.textContent = '';
    setTimeout(() => {
        current.textContent = message;
    }, Delay);
}
