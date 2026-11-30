import DefaultTimeout from '../constants/Fetch.js';
import ajaxHeaders from '../utils/ajaxHeaders.js';
import isSameOrigin from '../utils/isSameOrigin.js';
import notifyChange from '../utils/notifyChange.js';
import HttpMethods from '../constants/HttpMethods.js';
import FetchError from '../errors/FetchError.js';
import autocomplete from '../vendor/autocomplete.js';
import BaseComponent from './BaseComponent.js';
import defineElement from '../utils/defineElement.js';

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
    /** @type {AutocompleteResult|undefined} */
    autocompleter;

    /**
     * Clear the selected value when the search text changes.
     */
    constructor() {
        super('autocomplete');

        const displayInput = /** @type {HTMLInputElement|null|undefined} */ (this.getElement('display'));
        const valueInput = /** @type {HTMLInputElement|null|undefined} */ (this.getElement('value'));
        if (!(this.dataset.srcUrl && displayInput && valueInput)) {
            return;
        }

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
     * Start suggesting. The autocompleter listens on the window and document, so it's created each time the element is
     * added to the page, including when it's moved.
     */
    connectedCallback() {
        /**
         * Input shown to the user to interact with.
         * @type {HTMLInputElement}
         */
        const displayInput = this.getElement('display');

        /**
         * Hidden input that stores the selected value from the autocomplete
         * @type {HTMLInputElement}
         */
        const valueInput = this.getElement('value');

        const { srcUrl, emptyMessage } = this.dataset;
        if (!(srcUrl && displayInput && valueInput)) {
            return;
        }

        this.autocompleter = autocomplete({
            minLength: 2,
            preventSubmit: 2, // PreventSubmit.OnSelect
            emptyMsg: emptyMessage,
            input: displayInput,
            debounceWaitMs: 250,
            async fetch(query, update) {
                if (!query) {
                    update([]);
                    return;
                }

                let suggestions;
                try {
                    if (!isSameOrigin(srcUrl)) {
                        throw new FetchError(`Request to '${srcUrl}' was not sent, since it isn't on this site.`);
                    }
                    const url = new URL(srcUrl, window.location.href);
                    url.search = new URLSearchParams([['query', query]]).toString();

                    const response = await fetch(url, {
                        method: HttpMethods.GET,
                        signal: AbortSignal.timeout(DefaultTimeout),
                        headers: ajaxHeaders(),
                    });

                    if (!response.ok) {
                        throw new FetchError(`HTTP ${response.status}: ${response.statusText}`);
                    }

                    /** @type {object[]} */
                    const json = await response.json();
                    if (!(json && Array.isArray(json))) {
                        throw new FetchError(`Request to '${srcUrl}' returned invalid response.`);
                    }

                    suggestions = json ?? [];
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
        this.autocompleter?.destroy();
        this.autocompleter = undefined;
        super.disconnectedCallback();
    }
}

defineElement('nilla-autocomplete', Autocomplete);

export default Autocomplete;
