/**
 * Unit tests for storage.
 */

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import setupDom from '../testUtils/setupDom.js';

await setupDom();

const { readStorage, writeStorage } = await import('../../src/utils/storage.js');

describe('storage', () => {
    beforeEach(() => {
        window.localStorage.clear();
    });

    it('should return a value when it was saved', () => {
        writeStorage('localStorage', 'key', 'value');

        assert.equal(readStorage('localStorage', 'key'), 'value');
    });

    it('should remove a value when saving null', () => {
        writeStorage('localStorage', 'key', 'value');

        writeStorage('localStorage', 'key', null);

        assert.equal(readStorage('localStorage', 'key'), null);
    });

    it('should carry on without saving when storage is blocked', () => {
        const original = Object.getOwnPropertyDescriptor(window, 'localStorage');
        Object.defineProperty(window, 'localStorage', {
            configurable: true,
            get() {
                throw new Error('SecurityError');
            },
        });
        try {
            assert.doesNotThrow(() => writeStorage('localStorage', 'key', 'value'));
            assert.equal(readStorage('localStorage', 'key'), null);
        } finally {
            Object.defineProperty(window, 'localStorage', original);
        }
    });
});
