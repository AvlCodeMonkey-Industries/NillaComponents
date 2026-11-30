/**
 * Unit tests for numberSetting.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import numberSetting from '../../src/utils/numberSetting.js';

describe('numberSetting', () => {
    it('should return the number when the value is positive', () => {
        assert.equal(numberSetting('2.5', 10), 2.5);
    });

    for (const value of [undefined, '', '  ', '0', '-1', 'ten', '10s', 'Infinity']) {
        it(`should return the fallback when the value is ${JSON.stringify(value) ?? 'missing'}`, () => {
            assert.equal(numberSetting(value, 10), 10);
        });
    }

    it('should accept zero when zero is allowed', () => {
        assert.equal(numberSetting('0', 10, { allowZero: true }), 0);
    });

    it('should return the fallback when a whole number is required and the value is not one', () => {
        assert.equal(numberSetting('2.5', 10, { integer: true }), 10);
    });
});
