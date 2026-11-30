import BaseComponent from './BaseComponent.js';
import defineElement from '../utils/defineElement.js';

/**
 * Copy to clipboard web component.
 */
class CopyToClipboard extends BaseComponent {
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
                } catch {
                    // do nothing if clipboard write fails
                }
            }
        }
    }
}

defineElement('nilla-copy-to-clipboard', CopyToClipboard);

export default CopyToClipboard;
