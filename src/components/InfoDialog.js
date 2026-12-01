import BaseDialog from './BaseDialog.js';
import defineElement from '../utils/defineElement.js';
import { getText } from '../utils/locale.js';

/**
 * Extend the custom dialog class to create the alert web component.
 */
class InfoDialog extends BaseDialog {
    /**
     * Initialize component.
     */
    constructor() {
        super();

        this.interceptClicks((_element, data) => this.#show(data));
    }

    /**
     * Manually show the modal.
     */
    show() {
        if (this.dataset.dialogContent) {
            this.#show(this.dataset);
        }
    }

    /**
     * Show the modal with the given text.
     * @param {DOMStringMap} data Dialog text.
     */
    #show({ dialogContent, dialogOk }) {
        this.showDialog(dialogContent, dialogOk || getText('ok', this));
    }
}

defineElement('nilla-info', InfoDialog);

export default InfoDialog;
