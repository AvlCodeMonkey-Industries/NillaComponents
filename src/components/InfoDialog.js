import DialogText from '../constants/DialogText.js';
import BaseDialog from './BaseDialog.js';
import defineElement from '../utils/defineElement.js';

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
        this.showDialog(dialogContent, dialogOk || DialogText.Buttons.ok);
    }
}

defineElement('nilla-info', InfoDialog);

export default InfoDialog;
