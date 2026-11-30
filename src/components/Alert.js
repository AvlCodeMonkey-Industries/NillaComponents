import defineElement from '../utils/defineElement.js';

/**
 * Dismissable alert web component.
 */
class Alert extends HTMLElement {
    constructor() {
        super();

        this.querySelectorAll('[data-dismiss]').forEach((btn) => {
            // skip buttons that belong to a nested alert
            if (btn.closest(this.localName) === this) {
                btn.addEventListener('click', this);
            }
        });
    }

    /**
     * Hide the alert when the dismiss button is clicked.
     */
    handleEvent() {
        this.hidden = true;
    }
}

defineElement('nilla-alert', Alert);

export default Alert;
