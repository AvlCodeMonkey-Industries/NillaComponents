/**
 * Unit tests for announce.
 */

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import announce from '../../src/utils/announce.js';
import isRendered from '../testUtils/isRendered.js';
import setupDom from '../testUtils/setupDom.js';

await setupDom();

const regions = () => [...document.querySelectorAll('[role="status"]')];

describe('announce', () => {
    beforeEach(() => {
        document.body.innerHTML = '';
    });

    it('should fill one region after adding it', async () => {
        announce('  Two\n  rows ');
        assert.equal(regions()[0].textContent, '', 'screen readers miss text that arrives with the region');
        await isRendered(() => regions()[0].textContent === 'Two rows');

        announce('Three rows');
        await isRendered(() => regions()[0].textContent === 'Three rows');

        assert.equal(regions().length, 1);
    });

    it('should clear the region first when the message repeats', async () => {
        announce('Same');
        await isRendered(() => regions()[0].textContent === 'Same');

        announce('Same');
        assert.equal(regions()[0].textContent, '');
        await isRendered(() => regions()[0].textContent === 'Same');
    });

    it('should use the open dialog, since the rest of the page is inert', () => {
        announce('Page');
        document.body.insertAdjacentHTML('beforeend', '<dialog open></dialog>');

        announce('Dialog');

        assert.equal(regions().length, 1);
        assert.equal(regions()[0].parentElement.localName, 'dialog');
    });

    it('should say nothing when there is no text', () => {
        announce(' ');
        announce(undefined);

        assert.equal(regions().length, 0);
    });
});
