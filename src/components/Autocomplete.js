import notifyChange from '../utils/notifyChange.js';
import autocomplete from '../vendor/autocomplete.js';
import BaseComponent from './BaseComponent.js';
import defineElement from '../utils/defineElement.js';
import fetchJsonArray from '../utils/fetchJsonArray.js';
import numberSetting from '../utils/numberSetting.js';
import requestTimeout from '../utils/requestTimeout.js';

/**
 * @typedef AutocompleteItem
 * @type {object}
 * @property {string} label Label to display for the item.
 * @property {string} value Value to use when selecting the item.
 */

/**
 * @typedef {import("autocompleter").AutocompleteResult} AutocompleteResult
 */

/**
 * Web component for an input autocomplete.
 */
class Autocomplete extends BaseComponent {
    /**
     * Suggestion list for the input, while the element is in the page.
     * @type {AutocompleteResult|undefined}
     */
    #autocompleter;

    /**
     * Clear the selected value when the search text changes.
     */
    constructor() {
        super('autocomplete');

        const inputs = this.#getInputs();
        if (!inputs) {
            return;
        }
        const { displayInput, valueInput } = inputs;

        // clear out the value in the hidden input when changing the search value. it'll get re-set in onSelect
        displayInput.addEventListener('change', () => {
            if (displayInput.value !== displayInput.dataset.label) {
                displayInput.value = '';
                if (valueInput.value) {
                    valueInput.value = '';
                    notifyChange(valueInput);
                }
            }
        });
    }

    /**
     * Gets the inputs, when the component has everything it needs to suggest.
     * @returns {{ displayInput: HTMLInputElement, valueInput: HTMLInputElement }|null} Input the user types in and the
     *   hidden input that's submitted, or null if either, or `data-src-url`, is missing.
     */
    #getInputs() {
        const displayInput = /** @type {HTMLInputElement|null|undefined} */ (this.getElement('display'));
        const valueInput = /** @type {HTMLInputElement|null|undefined} */ (this.getElement('value'));
        return this.dataset.srcUrl && displayInput && valueInput ? { displayInput, valueInput } : null;
    }

    /**
     * Start suggesting. The autocompleter listens on the window and document, so it's created each time the element is
     * added to the page, including when it's moved.
     */
    connectedCallback() {
        const inputs = this.#getInputs();
        if (!inputs) {
            return;
        }
        const { displayInput, valueInput } = inputs;
        const { srcUrl, emptyMessage } = this.dataset;

        const timeout = requestTimeout(this.dataset.timeout);

        this.#autocompleter = autocomplete({
            minLength: numberSetting(this.dataset.minLength, 2, { integer: true }),
            preventSubmit: 2, // PreventSubmit.OnSelect
            emptyMsg: emptyMessage,
            input: displayInput,
            debounceWaitMs: numberSetting(this.dataset.delay, 250, { allowZero: true }),
            async fetch(query, update) {
                if (!query) {
                    update([]);
                    return;
                }

                let suggestions;
                try {
                    const url = new URL(srcUrl, window.location.href);
                    url.search = new URLSearchParams([['query', query]]).toString();
                    suggestions = await fetchJsonArray(url, { timeout });
                } catch (ex) {
                    console.error(ex);
                    suggestions = [];
                }
                update(suggestions);
            },
            onSelect(/** @type {AutocompleteItem} */ item) {
                const previous = valueInput.value;
                valueInput.value = item.value;
                displayInput.value = item.label;
                displayInput.dataset.label = item.label;
                // not on the display input, since an input event there would search again
                if (valueInput.value !== previous) {
                    notifyChange(valueInput);
                }
            },
        });
    }

    /**
     * Remove the autocompleter and its listeners.
     */
    disconnectedCallback() {
        this.#autocompleter?.destroy();
        this.#autocompleter = undefined;
        super.disconnectedCallback();
    }
}

defineElement('nilla-autocomplete', Autocomplete);

export default Autocomplete;
