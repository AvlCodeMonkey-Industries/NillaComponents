import BaseDialog from './BaseDialog.js';
import defineElement from '../utils/defineElement.js';
import { getText } from '../utils/locale.js';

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
        this.showDialog(dialogContent, dialogOk || getText('ok', this), dialogCancel || getText('cancel', this), (returnValue) => {
            if (returnValue === 'ok') {
                this.clickThrough(element);
            }
        });
    }
}

defineElement('nilla-confirm', ConfirmDialog);

export default ConfirmDialog;
