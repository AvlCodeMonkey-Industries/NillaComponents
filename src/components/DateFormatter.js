import { formatDate } from '../vendor/formatDate.js';
import defineElement from '../utils/defineElement.js';
import parseUtcDate from '../utils/parseUtcDate.js';

/**
 * Web component for displaying dates in a friendly way.
 */
class DateFormatter extends HTMLElement {
    /** @type {string} */
    #dateFormat;

    constructor() {
        super();

        this.#dateFormat = this.dataset.dateFormat;
        this.#updateTextContent(this.textContent || this.dataset.dateValue);
    }

    static get observedAttributes() {
        return ['data-date-value'];
    }

    attributeChangedCallback(name, oldValue, newValue) {
        if (name === 'data-date-value' && oldValue !== newValue) {
            this.#updateTextContent(newValue);
        }
    }

    #updateTextContent(dateString) {
        if (dateString) {
            try {
                // dates without a time zone are UTC; JS converts them to local time
                const date = parseUtcDate(dateString);
                if (!Number.isNaN(date.getTime())) {
                    this.textContent = this.#dateFormat ? formatDate(date, this.#dateFormat) : date.toLocaleString();
                }
            } catch {
                /* empty */
            }
        }
    }
}

defineElement('nilla-date', DateFormatter);

export default DateFormatter;
