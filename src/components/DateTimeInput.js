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
                // convert utc time to local value for date input to use
                const date = parseUtcDate(hiddenInput.value);
                if (Number.isNaN(date.getTime())) {
                    localInput.value = '';
                } else {
                    // input expects date in format "yyyy-MM-ddThh:mm" followed by optional ":ss" or ":ss.SSS".
                    localInput.value = formatDate(date, 'YYYY-MM-DDTHH:mm:ss'); // .toISOString().replace('Z', '');
                }
            };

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
}

defineElement('nilla-datetime-input', DateTimeInput);

export default DateTimeInput;
