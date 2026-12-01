import DialogText from '../constants/DialogText.js';
import BaseDialog from './BaseDialog.js';
import defineElement from '../utils/defineElement.js';

/**
 * Web component that wraps confirm logic around any links or buttons it contains.
 */
class ConfirmDialog extends BaseDialog {
    /**
     * Initialize component.
     */
    constructor() {
        super();

        this.interceptClicks((element, data) => this.#confirm(element, data));
    }

    /**
     * Ask before letting a click through.
     * @param {HTMLElement} element Link or button that was clicked.
     * @param {DOMStringMap} data Dialog text from the clicked element.
     */
    #confirm(element, { dialogContent, dialogOk, dialogCancel }) {
        const { ok, cancel } = DialogText.Buttons;
        this.showDialog(dialogContent, dialogOk || ok, dialogCancel || cancel, (returnValue) => {
            if (returnValue === 'ok') {
                this.clickThrough(element);
            }
        });
    }
}

defineElement('nilla-confirm', ConfirmDialog);

export default ConfirmDialog;
