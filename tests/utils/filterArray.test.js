/**
 * Unit tests for filterArray function.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import filterArray from '../../src/utils/filterArray.js';

describe('filterArray', () => {
    it('filters objects containing the search string in any property', () => {
        const arr = [
            { name: 'Alice', city: 'Wonderland' },
            { name: 'Bob', city: 'London' },
            { name: 'Charlie', city: 'Paris' },
        ];
        const result = arr.filter(filterArray.bind(null, 'Alice', null));
        assert.deepStrictEqual(result, [{ name: 'Alice', city: 'Wonderland' }]);
    });

    it('is case insensitive', () => {
        const arr = [
            { name: 'Alice', city: 'Wonderland' },
            { name: 'Bob', city: 'London' },
        ];
        const result = arr.filter(filterArray.bind(null, 'alice', null));
        assert.deepStrictEqual(result, [{ name: 'Alice', city: 'Wonderland' }]);
    });

    it('matches words found in different properties', () => {
        const arr = [
            { name: 'Ada Lovelace', team: 'Platform' },
            { name: 'Ada Hopper', team: 'Web' },
            { name: 'Grace', team: 'Platform' },
        ];
        const result = arr.filter(filterArray.bind(null, 'ada platform', null));
        assert.deepStrictEqual(result, [{ name: 'Ada Lovelace', team: 'Platform' }]);
    });

    it('does not match null or undefined values as text', () => {
        const arr = [{ name: 'A', note: null }, { name: 'B', note: undefined }, { name: 'C', note: 'null pointer' }];
        assert.deepStrictEqual(arr.filter(filterArray.bind(null, 'null', null)), [{ name: 'C', note: 'null pointer' }]);
    });

    it('filters with multiple tokens', () => {
        const arr = [
            { name: 'Alice Wonderland', city: 'London' },
            { name: 'Wonderland Alice', city: 'Paris' },
            { name: 'Bob', city: 'Wonderland' },
        ];
        const result = arr.filter(filterArray.bind(null, 'Alice Wonderland', null));
        assert.deepStrictEqual(result, [
            { name: 'Alice Wonderland', city: 'London' },
            { name: 'Wonderland Alice', city: 'Paris' },
        ]);
    });

    it('returns all objects for empty search string', () => {
        const arr = [
            { name: 'Alice', city: 'Wonderland' },
            { name: 'Bob', city: 'London' },
        ];
        const result = arr.filter(filterArray.bind(null, '', null));
        assert.deepStrictEqual(result, arr);
    });

    it('returns empty array when no objects match', () => {
        const arr = [
            { name: 'Alice', city: 'Wonderland' },
            { name: 'Bob', city: 'London' },
        ];
        const result = arr.filter(filterArray.bind(null, 'Charlie', null));
        assert.deepStrictEqual(result, []);
    });

    it('filters with partial matches', () => {
        const arr = [
            { name: 'Alice', city: 'Wonderland' },
            { name: 'Bob', city: 'London' },
        ];
        const result = arr.filter(filterArray.bind(null, 'Ali', null));
        assert.deepStrictEqual(result, [{ name: 'Alice', city: 'Wonderland' }]);
    });

    it('does not search internal properties that start with an underscore', () => {
        const arr = [{ name: 'Alice', _index: 1 }, { name: 'Bob', _index: 2 }];
        const result = arr.filter(filterArray.bind(null, '1', null));
        assert.deepStrictEqual(result, []);
    });

    it('ignores extra spaces between words', () => {
        const arr = [{ name: 'Alice', city: 'Wonderland' }, { name: 'Bob', city: 'Builder' }];
        const result = arr.filter(filterArray.bind(null, '  wonder   land ', null));
        assert.deepStrictEqual(result, [{ name: 'Alice', city: 'Wonderland' }]);
    });

    it('returns empty array for empty input array', () => {
        const arr = [];
        const result = arr.filter(filterArray.bind(null, 'Alice', null));
        assert.deepStrictEqual(result, []);
    });

    it('searches only the given properties', () => {
        const arr = [{ id: 1, name: 'Alice' }, { id: 2, name: 'Bob 1' }];
        const result = arr.filter(filterArray.bind(null, '1', ['name']));
        assert.deepStrictEqual(result, [{ id: 2, name: 'Bob 1' }]);
    });
});
