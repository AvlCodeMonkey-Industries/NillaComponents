/**
 * Unit tests for isSameOrigin.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import setupDom from '../testUtils/setupDom.js';

await setupDom(undefined, 'https://app.example/flags/list');

const { default: isSameOrigin } = await import('../../src/utils/isSameOrigin.js');

describe('isSameOrigin', () => {
    it('should accept relative URLs', () => {
        assert.equal(isSameOrigin('/api/flags'), true);
        assert.equal(isSameOrigin('data.json'), true);
    });

    it('should accept absolute URLs on the same origin', () => {
        assert.equal(isSameOrigin('https://app.example/api/flags'), true);
        assert.equal(isSameOrigin(new URL('https://app.example/x')), true);
    });

    it('should reject other hosts, schemes, and ports', () => {
        assert.equal(isSameOrigin('https://evil.example/api'), false);
        assert.equal(isSameOrigin('http://app.example/api'), false);
        assert.equal(isSameOrigin('https://app.example:8443/api'), false);
        assert.equal(isSameOrigin('//evil.example/api'), false);
    });

    it('should reject URLs that cannot be parsed', () => {
        assert.equal(isSameOrigin('http://[bad'), false);
    });
});
