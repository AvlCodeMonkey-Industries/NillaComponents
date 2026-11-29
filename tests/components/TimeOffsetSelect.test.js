/**
 * Unit tests for nilla-time-offset.
 */

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import isRendered from '../testUtils/isRendered.js';
import setupDom from '../testUtils/setupDom.js';

// Setup jsdom first
await setupDom();

// Import the custom element after jsdom is set up
await import('../../src/components/TimeOffsetSelect.js');

const offsets = [-720, -300, 0, 60, 330, 345, 840];

/**
 * Builds the component with a select that has UTC selected, as the server renders it.
 * @param {string} attributes Attributes for the component.
 * @returns {string} HTML.
 */
function html(attributes) {
    const options = offsets.map(x => `<option value="${x}"${x === 0 ? ' selected' : ''}>${x}</option>`).join('');
    return `<nilla-time-offset ${attributes}><label><select name="offset">${options}</select></label></nilla-time-offset>`;
}

/**
 * Renders the component into the page.
 * @param {string} attributes Attributes for the component.
 * @returns {Promise<void>} Resolves when it is rendered.
 */
async function render(attributes) {
    document.body.innerHTML = html(attributes);
    await isRendered(() => document.body.querySelector('nilla-time-offset'));
}

const select = () => document.body.querySelector('select');

describe('TimeOffsetSelect', () => {
    beforeEach(() => {
        document.body.innerHTML = '';
    });

    it('should select the browser offset for a new filter', async () => {
        await render('data-browser-default="true"');

        const expected = -new Date().getTimezoneOffset() || 0;
        if (offsets.includes(expected)) {
            assert.strictEqual(select().value, String(expected));
        } else {
            assert.strictEqual(select().value, '0', 'an offset that is not offered leaves UTC selected');
        }
    });

    it('should leave the rendered selection alone without the attribute', async () => {
        await render('');

        assert.strictEqual(select().value, '0');
    });

    it('should leave the rendered selection alone when the attribute is empty, as Razor renders a null data attribute', async () => {
        await render('data-browser-default=""');

        assert.strictEqual(select().value, '0');
    });

    it('should leave the selection alone when the select is missing', async () => {
        document.body.innerHTML = '<nilla-time-offset data-browser-default="true"></nilla-time-offset>';
        await isRendered(() => document.body.querySelector('nilla-time-offset'));

        assert.strictEqual(document.body.querySelector('select'), null);
    });
});
