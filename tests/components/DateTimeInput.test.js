/**
 * Unit tests for nilla-datetime-input.
 */

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import isRendered from '../testUtils/isRendered.js';
import setupDom from '../testUtils/setupDom.js';
import tick from '../testUtils/tick.js';

// Setup jsdom first
await setupDom();

// Import the custom element after jsdom is set up
await import('../../src/components/DateTimeInput.js');

const html = `
    <div>
        <nilla-datetime-input>
            <input type="datetime-local" data-datetime-local>
            <input type="hidden" value="2024-06-01T12:34:56Z" data-datetime-hidden>
        </nilla-datetime-input>
    </div>
`;

/**
 * Gets the component custom element.
 * @returns {HTMLElement | null | undefined} Component element
 */
function getComponent() {
    return document.body.querySelector('nilla-datetime-input');
}

describe('DateTimeInput', () => {
    beforeEach(async () => {
        document.body.innerHTML = html;
        await isRendered(getComponent);
    });

    it('should set local input value from hidden UTC value on load', async () => {
        const container = getComponent();
        const localInputAfter = container.querySelector('[data-datetime-local]');

        assert.ok(localInputAfter.value, 'Local input should be set from hidden UTC value');
        // Should be formatted as 'YYYY-MM-DDTHH:mm:ss.SSS' || 'YYYY-MM-DDTHH:mm:ss'
        assert.match(localInputAfter.value, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?$/, 'Local input value should match expected format');
    });

    it('should clear local input if hidden UTC value is invalid', async () => {
        const container = getComponent();
        const hiddenInput = container.querySelector('[data-datetime-hidden]');
        hiddenInput.value = 'not-a-date';
        container.innerHTML = `
            <input type="datetime-local" data-datetime-local>
            <input type="hidden" data-datetime-hidden value="not-a-date">
        `;
        customElements.upgrade(container);

        const localInputAfter = container.querySelector('[data-datetime-local]');
        assert.strictEqual(localInputAfter.value, '', 'Local input should be empty for invalid UTC value');
    });

    it('should set hidden input to UTC when local input changes', async () => {
        const container = getComponent();
        const localInput = container.querySelector('[data-datetime-local]');
        const hiddenInput = container.querySelector('[data-datetime-hidden]');
        localInput.value = '2024-06-01T12:34:56';
        // Trigger change event
        localInput.dispatchEvent(new window.Event('change'));
        await tick();

        assert.ok(hiddenInput.value, 'Hidden input should be set');
        assert.match(hiddenInput.value, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/, 'Hidden input should be valid UTC string');
    });

    it('should clear hidden input if local input is invalid', async () => {
        const container = getComponent();
        const localInput = container.querySelector('[data-datetime-local]');
        const hiddenInput = container.querySelector('[data-datetime-hidden]');
        localInput.value = 'not-a-date';
        localInput.dispatchEvent(new window.Event('change'));
        await tick();

        assert.strictEqual(hiddenInput.value, '', 'Hidden input should be empty for invalid local value');
    });

    it('should clear hidden input if local input is empty', async () => {
        const container = getComponent();
        const localInput = container.querySelector('[data-datetime-local]');
        const hiddenInput = container.querySelector('[data-datetime-hidden]');
        localInput.value = '';
        hiddenInput.value = 'should-be-cleared';
        localInput.dispatchEvent(new window.Event('change'));
        await tick();

        assert.strictEqual(hiddenInput.value, '', 'Hidden input should be empty if local input is empty');
    });
});

describe('DateTimeInput with a hidden value that has no time zone', () => {
    it('should read the hidden value as UTC when it has no time zone', async () => {
        document.body.innerHTML = html.replace('2024-06-01T12:34:56Z', '2024-06-01T12:34:56');
        await isRendered(getComponent);
        const local = getComponent().querySelector('[data-datetime-local]');
        const expected = new Date('2024-06-01T12:34:56Z');

        assert.equal(new Date(local.value).getTime(), expected.getTime());
    });
});

describe('DateTimeInput steps', () => {
    /**
     * Renders a date input.
     * @param {string} value Hidden value.
     * @param {string} [attributes] Attributes for the date input.
     * @returns {HTMLInputElement} Date input.
     */
    function render(value, attributes = '') {
        document.body.innerHTML = html.replace('2024-06-01T12:34:56Z', value).replace('data-datetime-local', `data-datetime-local ${attributes}`);
        return document.querySelector('[data-datetime-local]');
    }

    it('should accept any step when the stored time has seconds', () => {
        assert.equal(render('2024-06-01T12:34:56Z').step, 'any');
    });

    it('should leave the step alone when the stored time is a whole minute', () => {
        assert.equal(render('2024-06-01T12:34:00Z').hasAttribute('step'), false);
    });

    it('should leave the step alone when the page sets one', () => {
        assert.equal(render('2024-06-01T12:34:56Z', 'step="2"').step, '2');
    });
});

describe('DateTimeInput changed from code', () => {
    it('should show the hidden value when it changes', () => {
        document.body.innerHTML = html;
        const local = document.querySelector('[data-datetime-local]');
        const hidden = document.querySelector('[data-datetime-hidden]');

        hidden.value = '2025-01-02T03:04:00Z';
        hidden.dispatchEvent(new window.Event('change'));
        assert.equal(new Date(local.value).getTime(), Date.parse('2025-01-02T03:04:00Z'));

        hidden.value = '';
        hidden.dispatchEvent(new window.Event('change'));
        assert.equal(local.value, '');
        assert.equal(hidden.value, '');
    });
});
