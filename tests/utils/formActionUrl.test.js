/**
 * Unit tests for formActionUrl.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import setupDom from '../testUtils/setupDom.js';

await setupDom(undefined, 'https://localhost/list?page=2');

const { default: formActionUrl } = await import('../../src/utils/formActionUrl.js');

describe('formActionUrl', () => {
    it('should resolve a relative action when given one', () => {
        assert.equal(formActionUrl('save').href, 'https://localhost/save');
    });

    for (const value of ['', null, undefined]) {
        it(`should return the current page when the action is ${JSON.stringify(value) ?? 'undefined'}`, () => {
            assert.equal(formActionUrl(value).href, 'https://localhost/list?page=2');
        });
    }

    it('should return null when the value is not a URL', () => {
        assert.equal(formActionUrl('https://'), null);
    });
});
