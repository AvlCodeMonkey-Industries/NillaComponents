import { formatDate } from '../vendor/formatDate.js';
import defineElement from '../utils/defineElement.js';
import pageLanguage from '../utils/pageLanguage.js';
import parseUtcDate, { DateOnlyPattern } from '../utils/parseUtcDate.js';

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
                // a date alone is that day everywhere. times without a time zone are UTC; JS converts them to local time
                const text = dateString.trim();
                const dateOnly = DateOnlyPattern.test(text);
                const date = dateOnly ? new Date(`${text}T00:00`) : parseUtcDate(text);
                if (!Number.isNaN(date.getTime())) {
                    const lang = pageLanguage(this);
                    const options = dateOnly ? { dateStyle: 'short' } : undefined;
                    this.textContent = this.#dateFormat ? formatDate(date, this.#dateFormat, lang) : date.toLocaleString(lang, options);
                }
            } catch {
                /* empty */
            }
        }
    }
}

defineElement('nilla-date', DateFormatter);

export default DateFormatter;
