/**
 * Unit tests for parseUtcDate.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import parseUtcDate from '../../src/utils/parseUtcDate.js';

describe('parseUtcDate', () => {
    const cases = [
        ['2024-06-01T12:00:00', '2024-06-01T12:00:00.000Z'],
        ['  2024-06-01T12:00:00 ', '2024-06-01T12:00:00.000Z'],
        ['2024-06-01T12:00:00Z', '2024-06-01T12:00:00.000Z'],
        ['2024-06-01T12:00:00-05:00', '2024-06-01T17:00:00.000Z'],
        ['2024-06-01T12:00:00+0530', '2024-06-01T06:30:00.000Z'],
        ['2024-06-01', '2024-06-01T00:00:00.000Z'],
        ['Sat, 01 Jun 2024 12:00:00 GMT', '2024-06-01T12:00:00.000Z'],
        ['2024-06-01 12:00:00 UTC', '2024-06-01T12:00:00.000Z'],
        ['Sat Jun 01 2024 08:00:00 GMT-0400 (Eastern Daylight Time)', '2024-06-01T12:00:00.000Z'],
        ['06/01/2024 12:00', '2024-06-01T12:00:00.000Z'],
    ];

    for (const [value, expected] of cases) {
        it(`should read ${expected} when given "${value}"`, () => {
            assert.equal(parseUtcDate(value).toISOString(), expected);
        });
    }

    it('should return an invalid date when the text is not a date', () => {
        assert.ok(Number.isNaN(parseUtcDate('soon').getTime()));
    });
});
