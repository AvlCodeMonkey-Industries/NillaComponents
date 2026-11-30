/**
 * Unit tests for requestTimeout.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import DefaultTimeout from '../../src/constants/Fetch.js';
import requestTimeout from '../../src/utils/requestTimeout.js';

describe('requestTimeout', () => {
    it('should return milliseconds when given seconds', () => {
        assert.equal(requestTimeout('1.5'), 1500);
    });

    it('should return the default timeout when there is no value', () => {
        assert.equal(requestTimeout(undefined), DefaultTimeout);
    });

    it('should return the given fallback when the value is not a positive number', () => {
        assert.equal(requestTimeout('0', 20000), 20000);
    });
});
