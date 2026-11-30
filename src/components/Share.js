import defineElement from '../utils/defineElement.js';

/**
 * Web component for sharing content using the Web Share API.
 * In browsers without it, the link works as an ordinary link.
 */
class Share extends HTMLElement {
    constructor() {
        super();

        const link = this.querySelector('a');
        if (link) {
            link.addEventListener('click', this);
        }
    }

    /**
     * Share the content when the link is clicked.
     * @param {MouseEvent} event Click event from the link.
     */
    async handleEvent(event) {
        const link = this.querySelector('a');
        if (!(link && navigator.share)) {
            return;
        }

        event.preventDefault();
        const url = link.href || '';
        const text = link.title || link.getAttribute('alt') || link.textContent?.trim() || '';

        try {
            await navigator.share({ text, url, title: text });
        } catch {
            // do nothing if share fails (e.g., user cancelled)
        }
    }
}

defineElement('nilla-share', Share);

export default Share;
