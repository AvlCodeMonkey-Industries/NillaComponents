import BaseComponent from './BaseComponent.js';
import announce from '../utils/announce.js';
import defineElement from '../utils/defineElement.js';

/**
 * How long to show that the text was copied, in milliseconds.
 * @type {number}
 */
const StatusTime = 3000;

/**
 * Copy to clipboard web component.
 */
class CopyToClipboard extends BaseComponent {
    /**
     * Timer for hiding the status.
     * @type {number|undefined}
     */
    #statusTimer;

    constructor() {
        super('copy');

        const btn = this.getElement('button');
        if (btn) {
            btn.addEventListener('click', this);
        }
    }

    /**
     * Copy the text to clipboard when the button is clicked.
     */
    async handleEvent() {
        const contentInput = this.getElement('content');
        if (contentInput) {
            const textToCopy = (contentInput.value || contentInput.textContent || '').trim();
            if (textToCopy) {
                try {
                    await navigator.clipboard.writeText(textToCopy);
                    this.#showStatus();
                } catch {
                    // do nothing if clipboard write fails
                }
            }
        }
    }

    /**
     * Shows that the text was copied, for a moment.
     */
    #showStatus() {
        const status = this.getElement('status');
        if (status) {
            status.hidden = false;
            announce(status.textContent);
            clearTimeout(this.#statusTimer);
            this.#statusTimer = setTimeout(() => {
                status.hidden = true;
            }, StatusTime);
        }
    }
}

defineElement('nilla-copy-to-clipboard', CopyToClipboard);

export default CopyToClipboard;
