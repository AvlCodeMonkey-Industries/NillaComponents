import BaseComponent from './BaseComponent.js';
import defineElement from '../utils/defineElement.js';

/**
 * Dismissable alert web component.
 */
class Alert extends BaseComponent {
    constructor() {
        super('alert');

        this.getElements('dismiss').forEach(btn => btn.addEventListener('click', this));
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
