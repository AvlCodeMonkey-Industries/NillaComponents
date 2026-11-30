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

        this.interceptClicks(['dialogContent', 'dialogOk'], (_element, { dialogContent, dialogOk }) => {
            this.showDialog(dialogContent, dialogOk);
        });
    }

    /**
     * Manually show the modal.
     */
    show() {
        const { dialogContent, dialogOk } = this.dataset;
        if (dialogContent && dialogOk) {
            this.showDialog(dialogContent, dialogOk);
        }
    }
}

defineElement('nilla-info', InfoDialog);

export default InfoDialog;
