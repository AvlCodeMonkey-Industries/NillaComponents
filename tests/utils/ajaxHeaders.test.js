/**
 * Unit tests for ajaxHeaders.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import HttpHeaders from '../../src/constants/HttpHeaders.js';
import ajaxHeaders from '../../src/utils/ajaxHeaders.js';

describe('ajaxHeaders', () => {
    it('should mark the request as ajax', () => {
        assert.deepEqual(ajaxHeaders(), { [HttpHeaders.RequestedWith]: 'XMLHttpRequest' });
    });

    it('should include extra headers when given', () => {
        assert.deepEqual(ajaxHeaders({ [HttpHeaders.PJax]: true }), {
            [HttpHeaders.RequestedWith]: 'XMLHttpRequest',
            [HttpHeaders.PJax]: true,
        });
    });

    it('should return a new object on each call', () => {
        const first = ajaxHeaders();
        first.extra = 'x';
        assert.equal(ajaxHeaders().extra, undefined);
    });
});
