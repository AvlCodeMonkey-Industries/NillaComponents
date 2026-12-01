import { formatDate } from '../vendor/formatDate.js';
import BaseComponent from './BaseComponent.js';
import parseUtcDate from '../utils/parseUtcDate.js';
import defineElement from '../utils/defineElement.js';

/**
 * Web component that synchronizes a datetime-local input with a hidden UTC datetime input.
 */
class DateTimeInput extends BaseComponent {
    constructor() {
        super('datetime');

        const localInput = this.getElement('local');
        const hiddenInput = this.getElement('hidden');
        if (localInput && hiddenInput) {
            if (hiddenInput.value && !localInput.value) {
                DateTimeInput.#showValue(localInput, hiddenInput.value);
            }

            // the hidden input can be changed from code, such as when a table restores its filters
            hiddenInput.addEventListener('change', () => DateTimeInput.#showValue(localInput, hiddenInput.value));

            localInput.addEventListener('change', () => {
                if (!localInput.value) {
                    hiddenInput.value = '';
                    return;
                }

                // convert value from date input to UTC for saving
                const date = new Date(localInput.value);
                if (Number.isNaN(date.getTime())) {
                    hiddenInput.value = '';
                } else {
                    hiddenInput.value = date.toISOString();
                }
            });
        }
    }

    /**
     * Shows a UTC value in the date input as local time.
     * @param {HTMLInputElement} localInput Date input.
     * @param {string} value UTC date.
     */
    static #showValue(localInput, value) {
        const date = parseUtcDate(value);
        if (Number.isNaN(date.getTime())) {
            localInput.value = '';
            return;
        }

        // the browser only accepts whole minutes by default, so a value with seconds would block the form
        if (date.getSeconds() && !localInput.step) {
            localInput.step = 'any';
        }
        // input expects date in format "yyyy-MM-ddThh:mm" followed by optional ":ss" or ":ss.SSS".
        localInput.value = formatDate(date, 'YYYY-MM-DDTHH:mm:ss');
    }
}

defineElement('nilla-datetime-input', DateTimeInput);

export default DateTimeInput;
