import { findClosestComponent } from '../utils/findClosestComponent.js';
import defineElement from '../utils/defineElement.js';

/**
 * Dismissable alert web component.
 */
class Alert extends HTMLElement {
    constructor() {
        super();

        const componentName = this.nodeName;
        this.querySelectorAll('[data-dismiss]').forEach((btn) => {
            const el = findClosestComponent(btn, componentName);
            if (el && el === this) {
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
