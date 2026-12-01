/**
 * Unit tests for sortedCompare function.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import sortedCompare from '../../src/utils/sortedCompare.js';
import SortDirection from '../../src/constants/SortDirection.js';

describe('sortedCompare', () => {
    it('returns 0 when sorts is empty', () => {
        const a = { name: 'A' };
        const b = { name: 'B' };
        assert.strictEqual(sortedCompare([], a, b), 0);
    });

    it('sorts ascending by property', () => {
        const sorts = [{ property: 'name', direction: SortDirection.Asc }];
        const a = { name: 'A' };
        const b = { name: 'B' };
        assert.strictEqual(sortedCompare(sorts, a, b), -1);
        assert.strictEqual(sortedCompare(sorts, b, a), 1);
        assert.strictEqual(sortedCompare(sorts, a, a), 0);
    });

    it('sorts descending by property', () => {
        const sorts = [{ property: 'name', direction: SortDirection.Desc }];
        const a = { name: 'A' };
        const b = { name: 'B' };
        assert.strictEqual(sortedCompare(sorts, a, b), 1);
        assert.strictEqual(sortedCompare(sorts, b, a), -1);
        assert.strictEqual(sortedCompare(sorts, a, a), 0);
    });

    it('should ignore case when comparing text', () => {
        const sorts = [{ property: 'name', direction: SortDirection.Asc }];
        const names = ['Zebra', 'apple', 'Mango'].map(name => ({ name }));
        assert.deepStrictEqual(names.sort(sortedCompare.bind(null, sorts)).map(x => x.name), ['apple', 'Mango', 'Zebra']);
    });

    it('should compare numbers inside text as numbers', () => {
        const sorts = [{ property: 'code', direction: SortDirection.Asc }];
        const codes = ['item 10', 'item 9', 'item 100', '2'].map(code => ({ code }));
        assert.deepStrictEqual(codes.sort(sortedCompare.bind(null, sorts)).map(x => x.code), ['2', 'item 9', 'item 10', 'item 100']);
    });

    it('should sort accented letters with their base letter', () => {
        const sorts = [{ property: 'name', direction: SortDirection.Asc }];
        const names = ['Zoë', 'Émile', 'Eve'].map(name => ({ name }));
        assert.deepStrictEqual(names.sort(sortedCompare.bind(null, sorts)).map(x => x.name), ['Émile', 'Eve', 'Zoë']);
    });

    it('should compare real numbers numerically', () => {
        const sorts = [{ property: 'n', direction: SortDirection.Asc }];
        assert.strictEqual(sortedCompare(sorts, { n: 9 }, { n: 10 }), -1);
        assert.strictEqual(sortedCompare(sorts, { n: 10 }, { n: 9 }), 1);
    });

    it('should sort missing properties last like nulls', () => {
        const sorts = [{ property: 'name', direction: SortDirection.Desc }];
        assert.strictEqual(sortedCompare(sorts, {}, { name: 'B' }), 1);
        assert.strictEqual(sortedCompare(sorts, { name: 'B' }, {}), -1);
    });

    it('handles null values', () => {
        const sorts = [{ property: 'name', direction: SortDirection.Asc }];
        const a = { name: null };
        const b = { name: 'B' };
        assert.strictEqual(sortedCompare(sorts, a, b), 1);
        assert.strictEqual(sortedCompare(sorts, b, a), -1);
    });

    it('treats two null values as equal and falls through to the next sort', () => {
        const sorts = [
            { property: 'name', direction: SortDirection.Asc },
            { property: 'age', direction: SortDirection.Asc },
        ];
        const a = { name: null, age: 20 };
        const b = { name: null, age: 30 };
        assert.strictEqual(sortedCompare(sorts, a, b), -1);
        assert.strictEqual(sortedCompare(sorts, b, a), 1);
        assert.strictEqual(sortedCompare(sorts, a, { name: null, age: 20 }), 0);
    });

    it('sorts by multiple properties', () => {
        const sorts = [
            { property: 'name', direction: SortDirection.Asc },
            { property: 'age', direction: SortDirection.Desc },
        ];
        const a = { name: 'A', age: 30 };
        const b = { name: 'A', age: 20 };
        assert.strictEqual(sortedCompare(sorts, a, b), -1); // age descending
        assert.strictEqual(sortedCompare(sorts, b, a), 1);
    });
});

describe('sortedCompare language', () => {
    it('should sort as the page\'s language does', () => {
        const sorts = [{ property: 'name', direction: 'asc' }];
        const order = (lang) => {
            globalThis.document = { documentElement: { lang } };
            try {
                return [{ name: 'z' }, { name: 'ö' }].sort((a, b) => sortedCompare(sorts, a, b)).map(x => x.name).join('');
            } finally {
                delete globalThis.document;
            }
        };

        assert.strictEqual(order('de'), 'öz');
        assert.strictEqual(order('sv'), 'zö');
    });
});
