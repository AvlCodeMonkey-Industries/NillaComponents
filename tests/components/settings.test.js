/**
 * Unit tests for the optional settings that override the components' default values.
 */

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import isRendered from '../testUtils/isRendered.js';
import setupDom from '../testUtils/setupDom.js';
import tick from '../testUtils/tick.js';

await setupDom('<!DOCTYPE html><html><body></body></html>', 'https://localhost/');

await import('../../src/components/Table.js');
await import('../../src/components/Autocomplete.js');
await import('../../src/components/HtmlEditor.js');
await import('../../src/components/PJax.js');

const originalFetch = global.fetch;
const originalTimeout = AbortSignal.timeout;

/** @type {number[]} Timeouts requests asked for, in milliseconds. */
let timeouts;
/** @type {string[]} Requested URLs. */
let requests;

/**
 * Builds a table of the given number of rows.
 * @param {string} attributes Attributes for the table component.
 * @param {number} count Rows the server returns.
 */
async function renderTable(attributes, count = 8) {
    global.fetch = async () => ({ ok: true, json: async () => Array.from({ length: count }, (_, i) => ({ name: `${i}` })) });
    document.body.innerHTML = `<nilla-table data-src-url="/api" ${attributes}>
        <table><thead><tr><th data-property="name">Name</th></tr></thead><tbody><template><tr><td>{{name}}</td></tr></template></tbody></table>
    </nilla-table>`;
    await isRendered(() => document.querySelector('tbody td'));
}

/**
 * Types into an autocomplete.
 * @param {string} attributes Attributes for the autocomplete component.
 * @param {string} text Text to type.
 */
function typeInAutocomplete(attributes, text) {
    global.fetch = async (url) => {
        requests.push(`${url}`);
        return { ok: true, json: async () => [] };
    };
    document.body.innerHTML = `<nilla-autocomplete data-src-url="/names" ${attributes}>
        <input data-autocomplete-display><input type="hidden" data-autocomplete-value>
    </nilla-autocomplete>`;
    const input = document.querySelector('[data-autocomplete-display]');
    input.focus();
    input.value = text;
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
}

describe('component settings', () => {
    beforeEach(() => {
        sessionStorage.clear();
        window.history.replaceState(null, '', '/');
        timeouts = [];
        requests = [];
        AbortSignal.timeout = (milliseconds) => {
            timeouts.push(milliseconds);
            return originalTimeout.call(AbortSignal, milliseconds);
        };
    });

    afterEach(() => {
        document.body.innerHTML = '';
        global.fetch = originalFetch;
        AbortSignal.timeout = originalTimeout;
    });

    const rows = () => document.querySelectorAll('tbody tr').length;

    it('should show data-page-size rows per page when it is set', async () => {
        await renderTable('data-page-size="3"');

        assert.equal(rows(), 3);
    });

    for (const value of ['', '0', '-2', '2.5', 'many']) {
        it(`should show 10 rows per page when data-page-size is "${value}"`, async () => {
            await renderTable(`data-page-size="${value}"`, 12);

            assert.equal(rows(), 10);
        });
    }

    it('should wait data-timeout seconds when the table and autocomplete set it', async () => {
        await renderTable('data-timeout="30"');
        typeInAutocomplete('data-timeout="1.5" data-delay="0"', 'ab');
        await isRendered(() => requests.length);

        assert.deepStrictEqual(timeouts, [30000, 1500]);
    });

    it('should wait 5 seconds when no timeout is set', async () => {
        await renderTable('');

        assert.deepStrictEqual(timeouts, [5000]);
    });

    it('should search when data-min-length characters are typed', async () => {
        typeInAutocomplete('data-min-length="1" data-delay="0"', 'a');
        await isRendered(() => requests.length);

        assert.equal(requests.length, 1);
    });

    it('should not search when fewer than data-min-length characters are typed', async () => {
        typeInAutocomplete('data-min-length="4" data-delay="0"', 'abc');
        // with no delay, a search would have started by now
        await tick();
        await tick();

        assert.equal(requests.length, 0);
    });

    it('should make the editor data-height pixels tall when it is set', async () => {
        document.body.innerHTML = '<nilla-html-editor data-height="150"><textarea data-html-input></textarea></nilla-html-editor>';
        await isRendered(() => document.querySelector('.wysi-editor'));

        assert.equal(document.querySelector('.wysi-editor').style.minHeight, '150px');
    });

    it('should let a form override data-timeout when it has data-pjax-timeout', async () => {
        global.fetch = async () => new Response('<p>Next</p>', { headers: { 'Content-Type': 'text/html' } });
        document.body.innerHTML = `<nilla-pjax data-timeout="20">
            <a href="https://localhost/next">Next</a>
            <form action="https://localhost/save" method="post" data-pjax-timeout="60"></form>
            <form action="https://localhost/other" method="post"></form>
            <div data-pjax-target></div>
        </nilla-pjax>`;
        await tick();

        const target = document.querySelector('[data-pjax-target]');
        const loaded = () => target.textContent === 'Next' && !target.hasAttribute('aria-busy');
        document.querySelector('a').click();
        await isRendered(loaded);
        for (const form of document.querySelectorAll('form')) {
            target.textContent = '';
            form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
            await isRendered(loaded);
        }

        assert.deepStrictEqual(timeouts, [20000, 60000, 20000]);
    });
});
