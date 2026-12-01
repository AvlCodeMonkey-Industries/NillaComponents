/**
 * Unit tests for formatDate function.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatDate } from '../../src/vendor/formatDate.js';

describe('formatDate', () => {
    it('formats a date using the default mask', () => {
        const date = new Date('2023-04-05T14:23:45');
        // default: 'ddd MMM DD YYYY HH:mm:ss'
        assert.strictEqual(formatDate(date), 'Wed Apr 05 2023 14:23:45');
    });

    it('formats a date using shortDate mask', () => {
        const date = new Date('2023-04-05T14:23:45');
        assert.strictEqual(formatDate(date, 'shortDate'), '4/5/23');
    });

    it('formats a date using mediumDate mask', () => {
        const date = new Date('2023-04-05T14:23:45');
        assert.strictEqual(formatDate(date, 'mediumDate'), 'Apr 5, 2023');
    });

    it('formats a date using longDate mask', () => {
        const date = new Date('2023-04-05T14:23:45');
        assert.strictEqual(formatDate(date, 'longDate'), 'April 5, 2023');
    });

    it('formats a date using fullDate mask', () => {
        const date = new Date('2023-04-05T14:23:45');
        assert.strictEqual(formatDate(date, 'fullDate'), 'Wednesday, April 5, 2023');
    });

    it('formats a date using isoDate mask', () => {
        const date = new Date('2023-04-05T14:23:45');
        assert.strictEqual(formatDate(date, 'isoDate'), '2023-04-05');
    });

    it('formats a date using isoDateTime mask', () => {
        const date = new Date(Date.UTC(2023, 3, 5, 14, 23, 45));
        // The output depends on the system timezone, so we generate the expected value dynamically.
        const pad = n => n.toString().padStart(2, '0');
        const local = new Date(date);
        const year = local.getFullYear();
        const month = pad(local.getMonth() + 1);
        const day = pad(local.getDate());
        const hours = pad(local.getHours());
        const minutes = pad(local.getMinutes());
        const seconds = pad(local.getSeconds());
        const offset = -local.getTimezoneOffset();
        const sign = offset >= 0 ? '+' : '-';
        const absOffset = Math.abs(offset);
        const offsetHours = pad(Math.floor(absOffset / 60));
        const offsetMinutes = pad(absOffset % 60);
        const tz = `${sign}${offsetHours}:${offsetMinutes}`;
        const expected = `${year}-${month}-${day}T${hours}:${minutes}:${seconds}${tz}`;
        assert.strictEqual(formatDate(date, 'isoDateTime'), expected);
    });

    it('formats a date using shortTime mask', () => {
        const date = new Date('2023-04-05T04:05:09');
        assert.strictEqual(formatDate(date, 'shortTime'), '04:05');
    });

    it('formats a date using mediumTime mask', () => {
        const date = new Date('2023-04-05T04:05:09');
        assert.strictEqual(formatDate(date, 'mediumTime'), '04:05:09');
    });

    it('formats a date using longTime mask', () => {
        const date = new Date('2023-04-05T04:05:09.123');
        assert.strictEqual(formatDate(date, 'longTime'), '04:05:09.123');
    });

    it('formats a timestamp', () => {
        const timestamp = Date.UTC(2023, 3, 5, 14, 23, 45);
        assert.strictEqual(formatDate(timestamp, 'isoDate'), '2023-04-05');
    });

    it('throws on invalid date', () => {
        assert.throws(
            () => formatDate('not a date'),
            { message: 'Invalid Date pass to format' },
        );
    });

    it('formats ordinal days correctly', () => {
        const date = new Date('2023-04-01T00:00:00');
        assert.strictEqual(formatDate(date, 'Do'), '1st');
        assert.strictEqual(formatDate(new Date('2023-04-02T00:00:00'), 'Do'), '2nd');
        assert.strictEqual(formatDate(new Date('2023-04-03T00:00:00'), 'Do'), '3rd');
        assert.strictEqual(formatDate(new Date('2023-04-04T00:00:00'), 'Do'), '4th');
        assert.strictEqual(formatDate(new Date('2023-04-11T00:00:00'), 'Do'), '11th');
        assert.strictEqual(formatDate(new Date('2023-04-21T00:00:00'), 'Do'), '21st');
        assert.strictEqual(formatDate(new Date('2023-04-22T00:00:00'), 'Do'), '22nd');
        assert.strictEqual(formatDate(new Date('2023-04-23T00:00:00'), 'Do'), '23rd');
        assert.strictEqual(formatDate(new Date('2023-04-24T00:00:00'), 'Do'), '24th');
    });

    it('formats a date using a custom mask "YYYY-MM-DD hh:mm:ss A"', () => {
        const date = new Date('2023-04-05T14:23:45');
        const pad = n => n.toString().padStart(2, '0');
        const year = date.getFullYear();
        const month = pad(date.getMonth() + 1);
        const day = pad(date.getDate());
        let hours = date.getHours() % 12 || 12;
        const ampm = date.getHours() < 12 ? 'AM' : 'PM';
        hours = pad(hours);
        const minutes = pad(date.getMinutes());
        const seconds = pad(date.getSeconds());
        const expected = `${year}-${month}-${day} ${hours}:${minutes}:${seconds} ${ampm}`;
        assert.strictEqual(formatDate(date, 'YYYY-MM-DD hh:mm:ss A'), expected);
    });

    it('formats a morning time using custom mask "YYYY-MM-DD hh:mm:ss A"', () => {
        const date = new Date('2023-04-05T04:05:09');
        const pad = n => n.toString().padStart(2, '0');
        const year = date.getFullYear();
        const month = pad(date.getMonth() + 1);
        const day = pad(date.getDate());
        let hours = date.getHours() % 12 || 12;
        const ampm = date.getHours() < 12 ? 'AM' : 'PM';
        hours = pad(hours);
        const minutes = pad(date.getMinutes());
        const seconds = pad(date.getSeconds());
        const expected = `${year}-${month}-${day} ${hours}:${minutes}:${seconds} ${ampm}`;
        assert.strictEqual(formatDate(date, 'YYYY-MM-DD hh:mm:ss A'), expected);
    });
});

describe('formatDate quoted text', () => {
    const date = new Date(2026, 2, 4, 15, 6);

    it('should print quoted text without its quotes when the format has some', () => {
        assert.strictEqual(formatDate(date, 'D MMM "at" H:mm'), '4 Mar at 15:06');
        assert.strictEqual(formatDate(date, '\'Day\' D'), 'Day 4');
    });

    it('should not read tokens when they are inside quoted text', () => {
        assert.strictEqual(formatDate(date, '"MM DD" MM'), 'MM DD 03');
        assert.strictEqual(formatDate(date, '"" D'), ' 4');
    });
});

describe('formatDate fractions', () => {
    it('should not round up when showing part of a second', () => {
        const date = new Date(2023, 3, 5, 14, 23, 45, 996);
        assert.strictEqual(formatDate(date, 'S SS SSS'), '9 99 996');
    });
});

describe('formatDate languages', () => {
    const date = new Date(2026, 2, 4, 15, 6);

    it('should use English names without a language', () => {
        assert.strictEqual(formatDate(date, 'ddd dddd MMM MMMM h:mm a A'), 'Wed Wednesday Mar March 3:06 pm PM');
    });

    it('should use the names of the language', () => {
        assert.strictEqual(formatDate(date, 'ddd dddd MMM MMMM', 'es'), 'mié miércoles mar marzo');
        assert.strictEqual(formatDate(date, 'dddd MMMM', 'fr'), 'mercredi mars');
    });

    it('should write am and pm as the language does', () => {
        assert.match(formatDate(date, 'h A', 'es'), /^3 p\.\sm\.$/);
        assert.strictEqual(formatDate(date, 'h A', 'en-GB'), '3 PM');
    });

    it('should use the calendar of the numbers when the language usually uses another', () => {
        assert.strictEqual(formatDate(date, 'MMM MMMM', 'fa'), 'مارس مارس');
    });

    it('should add endings to days of the month in English only', () => {
        const days = [1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 30].map(x => formatDate(new Date(2026, 0, x), 'Do', 'en-US'));
        assert.deepStrictEqual(days, ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '30th']);
        assert.strictEqual(formatDate(date, 'Do', 'es'), '4');
    });

    it('should use the language of the page', () => {
        globalThis.document = { documentElement: { lang: 'es' } };
        try {
            assert.strictEqual(formatDate(date, 'MMMM'), 'marzo');
        } finally {
            delete globalThis.document;
        }
    });
});
