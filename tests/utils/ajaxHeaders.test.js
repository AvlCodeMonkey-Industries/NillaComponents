/**
 * Unit tests for ajaxHeaders.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import HttpHeaders from '../../src/constants/HttpHeaders.js';
import ajaxHeaders from '../../src/utils/ajaxHeaders.js';

describe('ajaxHeaders', () => {
    it('marks the request as ajax', () => {
        assert.deepEqual(ajaxHeaders(), { [HttpHeaders.RequestedWith]: 'XMLHttpRequest' });
    });

    it('includes extra headers', () => {
        assert.deepEqual(ajaxHeaders({ [HttpHeaders.PJax]: true }), {
            [HttpHeaders.RequestedWith]: 'XMLHttpRequest',
            [HttpHeaders.PJax]: true,
        });
    });

    it('returns a new object each call', () => {
        const first = ajaxHeaders();
        first.extra = 'x';
        assert.equal(ajaxHeaders().extra, undefined);
    });
});
