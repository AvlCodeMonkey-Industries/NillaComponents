/**
 * Unit tests for notifyChange.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import setupDom from '../testUtils/setupDom.js';

await setupDom();

const { default: notifyChange } = await import('../../src/utils/notifyChange.js');

describe('notifyChange', () => {
    it('should fire bubbling input and then change when called for an element', () => {
        document.body.innerHTML = '<form><input></form>';
        const events = [];
        for (const type of ['input', 'change']) {
            document.querySelector('form').addEventListener(type, event => events.push(`${event.type}:${event.target.nodeName}`));
        }

        notifyChange(document.querySelector('input'));

        assert.deepStrictEqual(events, ['input:INPUT', 'change:INPUT']);
    });
});
