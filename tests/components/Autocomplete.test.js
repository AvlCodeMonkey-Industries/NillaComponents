/**
 * Unit tests for nilla-autocomplete.
 * Doesn't try to test 3rd party autocompleter library.
 */

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import isRendered from '../testUtils/isRendered.js';
import setupDom from '../testUtils/setupDom.js';

// Setup jsdom first
await setupDom();

// Import the custom element after jsdom is set up
await import('../../src/components/Autocomplete.js');

const autocompleteHtml = `
    <nilla-autocomplete data-empty-message="No matching results." data-src-url="/AuditLog/UserList">
        <input data-autocomplete-value type="hidden" value="" />
        <input autocomplete="off" data-autocomplete-display type="text" />
    </nilla-autocomplete>
`;

const noSrcAutocompleteHtml = `
    <nilla-autocomplete data-empty-message="No matching results.">
        <input data-autocomplete-value type="hidden" value="" />
        <input autocomplete="off" data-autocomplete-display type="text" />
    </nilla-autocomplete>
`;

const noValueInputAutocompleteHtml = `
    <nilla-autocomplete data-empty-message="No matching results." data-src-url="/AuditLog/UserList">
        <input autocomplete="off" data-autocomplete-display type="text" />
    </nilla-autocomplete>
`;

/**
 * Gets the autocomplete element.
 * @returns {HTMLElement | null | undefined} Autocomplete element
 */
function getAutocomplete() {
    return document.body.querySelector('nilla-autocomplete');
}

/**
 * Gets the value input element.
 * @returns {HTMLElement | null | undefined} Value input element
 */
function getValueInput() {
    return getAutocomplete()?.querySelector('[data-autocomplete-value]');
}

/**
 * Gets the display input element.
 * @returns {HTMLElement | null | undefined} Display input element
 */
function getDisplayInput() {
    return getAutocomplete()?.querySelector('[data-autocomplete-display]');
}

describe('autocomplete requests', () => {
    /**
     * Types into the display input, as the user would.
     * @param {string} text Text to type.
     */
    function type(text) {
        const input = getDisplayInput();
        input.focus();
        input.value = text;
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
    }

    it('should request suggestions from its own site', async () => {
        const originalFetch = globalThis.fetch;
        let requestedUrl;
        globalThis.fetch = async (url) => {
            requestedUrl = new URL(url);
            return { ok: true, json: async () => [{ label: 'Apple', value: 'apple' }] };
        };
        document.body.innerHTML = autocompleteHtml;
        await isRendered(getAutocomplete);

        type('ap');
        await isRendered(() => requestedUrl);
        getAutocomplete().remove();
        globalThis.fetch = originalFetch;

        assert.equal(requestedUrl.pathname, '/AuditLog/UserList');
        assert.equal(requestedUrl.searchParams.get('query'), 'ap');
    });

    it('should keep the query string when the address already has one', async () => {
        const originalFetch = globalThis.fetch;
        let requestedUrl;
        globalThis.fetch = async (url) => {
            requestedUrl = new URL(url);
            return { ok: true, json: async () => [] };
        };
        document.body.innerHTML = autocompleteHtml.replace('/AuditLog/UserList', '/AuditLog/UserList?type=a&type=b&query=old');
        await isRendered(getAutocomplete);

        type('ap');
        await isRendered(() => requestedUrl);
        getAutocomplete().remove();
        globalThis.fetch = originalFetch;

        assert.equal(requestedUrl.search, '?type=a&type=b&query=ap');
    });

    it('should not request suggestions from another site', async () => {
        const originalFetch = globalThis.fetch;
        let requested = false;
        globalThis.fetch = async () => {
            requested = true;
            return { ok: true, json: async () => [] };
        };
        const originalError = console.error;
        let logged;
        console.error = (error) => {
            logged = error;
        };
        document.body.innerHTML = autocompleteHtml.replace('data-src-url="/AuditLog/UserList"', 'data-src-url="https://evil.example/users"');
        await isRendered(getAutocomplete);

        type('ap');
        await isRendered(() => logged);
        getAutocomplete().remove();
        globalThis.fetch = originalFetch;
        console.error = originalError;

        assert.equal(requested, false);
        assert.match(`${logged.message}`, /isn't on this site/);
    });
});

describe('autocomplete moved in the page', () => {
    it('should keep suggesting when moved to another place in the page', async () => {
        const originalFetch = globalThis.fetch;
        let requests = 0;
        globalThis.fetch = async () => {
            requests++;
            return { ok: true, json: async () => [{ label: 'Apple', value: 'apple' }] };
        };
        document.body.innerHTML = `${autocompleteHtml}<div id="elsewhere"></div>`;
        await isRendered(getAutocomplete);
        document.getElementById('elsewhere').append(getAutocomplete());

        const input = getDisplayInput();
        input.focus();
        input.value = 'app';
        input.dispatchEvent(new window.Event('input', { bubbles: true }));

        await isRendered(() => requests > 0 && document.querySelector('.autocomplete'));
        assert.equal(requests, 1, 'only the current autocompleter should be listening');
        globalThis.fetch = originalFetch;
    });
});

describe('autocomplete events', () => {
    let events;

    /**
     * Records the input and change events that reach the body from the value input.
     */
    function record() {
        events = [];
        for (const type of ['input', 'change']) {
            getAutocomplete().addEventListener(type, (event) => {
                if (event.target === getValueInput()) {
                    events.push(event.type);
                }
            });
        }
    }

    it('should fire input and change on the value input when a suggestion is chosen', async () => {
        const originalFetch = globalThis.fetch;
        globalThis.fetch = async () => ({ ok: true, json: async () => [{ label: 'Apple', value: 'apple' }] });
        document.body.innerHTML = autocompleteHtml;
        await isRendered(getAutocomplete);
        record();

        const input = getDisplayInput();
        input.focus();
        input.value = 'app';
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        await isRendered(() => document.querySelector('.autocomplete > div'));
        document.querySelector('.autocomplete > div').click();

        assert.equal(getValueInput().value, 'apple');
        assert.deepEqual(events, ['input', 'change']);
        globalThis.fetch = originalFetch;
    });

    it('should fire input and change only when editing the search text clears a value', async () => {
        document.body.innerHTML = autocompleteHtml;
        await isRendered(getAutocomplete);
        record();
        getValueInput().value = 'apple';
        getDisplayInput().dataset.label = 'Apple';
        getDisplayInput().value = 'App';

        getDisplayInput().dispatchEvent(new window.Event('change', { bubbles: true }));
        getDisplayInput().dispatchEvent(new window.Event('change', { bubbles: true }));

        assert.deepEqual(events, ['input', 'change']);
    });
});

describe('autocomplete with valid markup', () => {
    beforeEach(async () => {
        document.body.innerHTML = autocompleteHtml;
        await isRendered(getAutocomplete);
    });

    it('should have custom attributes added', async () => {
        const autocomplete = getAutocomplete();
        const displayInput = getDisplayInput();
        const valueInput = getValueInput();
        const popupAttr = displayInput.attributes['aria-haspopup'];

        assert.ok(autocomplete, 'Autocomplete element should exist');
        assert.ok(displayInput, 'Display input should exist');
        assert.ok(valueInput, 'Value input should exist');
        assert.ok(popupAttr, 'aria-haspopup attribute should exist');
        assert.strictEqual(popupAttr.value, 'listbox', 'aria-haspopup value should be listbox');
    });

    it('should clear value input when display input changes', async () => {
        const displayInput = getDisplayInput();
        const valueInput = getValueInput();

        // Simulate a selection
        displayInput.value = 'Test Label';
        displayInput.dataset.label = 'Test Label';
        valueInput.value = 'Test Value';

        // Change display input to something else
        displayInput.value = 'Changed';
        displayInput.dispatchEvent(new window.Event('change'));

        assert.strictEqual(displayInput.value, '', 'Display input should be cleared');
        assert.strictEqual(valueInput.value, '', 'Value input should be cleared');
    });

    it('should remove the suggestion list and its input attributes when removed', () => {
        const input = getDisplayInput();
        assert.ok(input.hasAttribute('aria-haspopup'));

        getAutocomplete().remove();

        assert.ok(!input.hasAttribute('aria-haspopup'), 'the autocompleter should be destroyed');
    });
});

describe('autocomplete with no src attribute', () => {
    beforeEach(async () => {
        document.body.innerHTML = noSrcAutocompleteHtml;
        await isRendered(getAutocomplete);
    });

    it('should not have custom attributes added', async () => {
        const autocomplete = getAutocomplete();
        const displayInput = getDisplayInput();
        const valueInput = getValueInput();
        const popupAttr = displayInput.attributes['aria-haspopup'];

        assert.ok(autocomplete, 'Autocomplete element should exist');
        assert.ok(displayInput, 'Display input should exist');
        assert.ok(valueInput, 'Value input should exist');
        assert.ok(!popupAttr, 'aria-haspopup attribute should not exist');
    });
});

describe('autocomplete with no value input', () => {
    beforeEach(async () => {
        document.body.innerHTML = noValueInputAutocompleteHtml;
        await isRendered(getAutocomplete);
    });

    it('should not have custom attributes added', async () => {
        const autocomplete = getAutocomplete();
        const displayInput = getDisplayInput();
        const valueInput = getValueInput();
        const popupAttr = displayInput.attributes['aria-haspopup'];

        assert.ok(autocomplete, 'Autocomplete element should exist');
        assert.ok(displayInput, 'Display input should exist');
        assert.ok(!valueInput, 'Value input should not exist');
        assert.ok(!popupAttr, 'aria-haspopup attribute should not exist');
    });
});
