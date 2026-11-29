import { formatDate } from '../vendor/formatDate.js';
import defineElement from '../utils/defineElement.js';

/**
 * Matches a date string that ends with a time zone: `Z`, or an offset like `+05:30`, `-05:00`, or `-0500`.
 * @type {RegExp}
 */
const TimeZonePattern = /(?:z|[+-]\d{2}:?\d{2})$/i;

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
                if (!TimeZonePattern.test(dateString)) {
                    dateString = `${dateString}Z`;
                }
                const date = new Date(dateString);
                if (date && date.toString() !== 'Invalid Date') {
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
