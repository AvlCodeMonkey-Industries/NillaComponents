/**
 * Unit tests for randomId.
 */

import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import randomId from '../../src/utils/randomId.js';

/** Matches a version 4 UUID. */
const UuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('randomId', () => {
    afterEach(() => {
        // remove any stand-in, so the built-in method on the prototype shows again
        delete crypto.randomUUID;
    });

    it('should return a UUID when crypto.randomUUID exists', () => {
        assert.match(randomId(), UuidPattern);
    });

    it('should return a UUID when crypto.randomUUID is unavailable, as on a plain HTTP page', () => {
        Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true });
        const ids = Array.from({ length: 200 }, () => randomId());

        ids.forEach(id => assert.match(id, UuidPattern));
        assert.equal(new Set(ids).size, ids.length);
    });
});
