import ConfirmClickEvent from '../events/ConfirmClickEvent.js';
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

        const required = ['dialogContent', 'dialogOk', 'dialogCancel'];
        this.interceptClicks(required, (event, data) => this.#confirm(/** @type {ConfirmClickEvent} */ (event), data));
    }

    /**
     * Ask before letting a click through.
     * @param {ConfirmClickEvent} event Click that was stopped.
     * @param {DOMStringMap} data Dialog text from the clicked element.
     */
    #confirm(event, { dialogContent, dialogOk, dialogCancel }) {
        this.showDialog(dialogContent, dialogOk, dialogCancel, (returnValue) => {
            if (returnValue === 'ok') {
                event.isConfirmed = true;

                // re-dispatch event on the original target
                event.target.dispatchEvent(event);
            }
        });
    }
}

defineElement('nilla-confirm', ConfirmDialog);

export default ConfirmDialog;
