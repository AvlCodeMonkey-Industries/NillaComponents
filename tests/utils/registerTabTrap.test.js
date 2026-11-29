/**
 * Unit tests for registerTabTrap function.
 */

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import registerTabTrap from '../../src/utils/registerTabTrap.js';
import setupDom from '../testUtils/setupDom.js';

await setupDom();

// Polyfill for HTMLDialogElement in jsdom
if (global.window.HTMLDialogElement && !global.window.HTMLDialogElement.prototype.showModal) {
    global.window.HTMLDialogElement.prototype.showModal = function showModal() {
        this.setAttribute('open', '');
    };
}

if (global.window.HTMLDialogElement && !global.window.HTMLDialogElement.prototype.close) {
    global.window.HTMLDialogElement.prototype.close = function close() {
        this.removeAttribute('open');
    };
}

describe('registerTabTrap', () => {
    beforeEach(() => {
        document.body.innerHTML = '';
    });

    it('returns a cleanup function', () => {
        const dialog = document.createElement('dialog');
        dialog.innerHTML = '<button>Test</button>';
        document.body.appendChild(dialog);

        const cleanup = registerTabTrap(dialog);

        assert.strictEqual(typeof cleanup, 'function');
    });

    it('cleanup function removes event listeners', () => {
        const dialog = document.createElement('dialog');
        dialog.innerHTML = '<button>Test</button>';
        document.body.appendChild(dialog);

        const cleanup = registerTabTrap(dialog);
        dialog.showModal();

        // Get initial listener count by checking if focus is trapped
        const firstBtn = dialog.querySelector('button');
        firstBtn.focus();
        const reverseTab = new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
        firstBtn.dispatchEvent(reverseTab);
        assert.strictEqual(reverseTab.defaultPrevented, true);

        // Call cleanup
        cleanup();

        // After cleanup, tab should not be trapped
        firstBtn.focus();
        const reverseTabAfter = new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
        firstBtn.dispatchEvent(reverseTabAfter);
        assert.strictEqual(reverseTabAfter.defaultPrevented, false);
    });

    it('traps focus from first to last element on tab', () => {
        const dialog = document.createElement('dialog');
        dialog.innerHTML = '<button id="first">First</button><button id="last">Last</button>';
        document.body.appendChild(dialog);

        registerTabTrap(dialog);
        dialog.showModal();

        const firstBtn = dialog.querySelector('#first');
        const lastBtn = dialog.querySelector('#last');

        firstBtn.focus();
        const forwardTab = new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        lastBtn.dispatchEvent(forwardTab);

        assert.strictEqual(document.activeElement, firstBtn);
        assert.strictEqual(forwardTab.defaultPrevented, true);
    });

    it('traps focus from last to first element on shift+tab', () => {
        const dialog = document.createElement('dialog');
        dialog.innerHTML = '<button id="first">First</button><button id="last">Last</button>';
        document.body.appendChild(dialog);

        registerTabTrap(dialog);
        dialog.showModal();

        const firstBtn = dialog.querySelector('#first');
        const lastBtn = dialog.querySelector('#last');

        firstBtn.focus();
        const reverseTab = new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
        firstBtn.dispatchEvent(reverseTab);

        assert.strictEqual(document.activeElement, lastBtn);
        assert.strictEqual(reverseTab.defaultPrevented, true);
    });

    it('returns focus to first element when focus leaves the dialog', () => {
        const dialog = document.createElement('dialog');
        dialog.innerHTML = '<button id="first">First</button><button id="second">Second</button>';
        document.body.appendChild(dialog);

        registerTabTrap(dialog);
        dialog.showModal();

        const firstBtn = dialog.querySelector('#first');

        // Focus outside the dialog
        document.body.focus();
        document.dispatchEvent(new window.FocusEvent('focusin', { bubbles: true, relatedTarget: document.body }));

        assert.strictEqual(document.activeElement, firstBtn);
    });

    it('excludes disabled buttons from tabbable elements', () => {
        const dialog = document.createElement('dialog');
        dialog.innerHTML = '<button id="enabled">Enabled</button><button id="disabled" disabled>Disabled</button>';
        document.body.appendChild(dialog);

        registerTabTrap(dialog);
        dialog.showModal();

        const enabledBtn = dialog.querySelector('#enabled');

        enabledBtn.focus();
        const reverseTab = new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
        enabledBtn.dispatchEvent(reverseTab);

        // Should wrap to enabled, not disabled
        assert.strictEqual(document.activeElement, enabledBtn);
    });

    it('excludes disabled inputs from tabbable elements', () => {
        const dialog = document.createElement('dialog');
        dialog.innerHTML = '<input id="enabled"><input id="disabled" disabled>';
        document.body.appendChild(dialog);

        registerTabTrap(dialog);
        dialog.showModal();

        const enabledInput = dialog.querySelector('#enabled');

        enabledInput.focus();
        const reverseTab = new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
        enabledInput.dispatchEvent(reverseTab);

        // Should wrap to enabled, not disabled
        assert.strictEqual(document.activeElement, enabledInput);
    });

    it('excludes hidden elements from tabbable elements', () => {
        const dialog = document.createElement('dialog');
        dialog.innerHTML = '<button id="visible">Visible</button><button id="hidden" style="display:none">Hidden</button>';
        document.body.appendChild(dialog);

        registerTabTrap(dialog);
        dialog.showModal();

        const visibleBtn = dialog.querySelector('#visible');

        visibleBtn.focus();
        const reverseTab = new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
        visibleBtn.dispatchEvent(reverseTab);

        // Should wrap to visible, not hidden
        assert.strictEqual(document.activeElement, visibleBtn);
    });

    it('excludes elements with visibility hidden from tabbable elements', () => {
        const dialog = document.createElement('dialog');
        dialog.innerHTML = '<button id="visible">Visible</button><button id="invisible" style="visibility:hidden">Invisible</button>';
        document.body.appendChild(dialog);

        registerTabTrap(dialog);
        dialog.showModal();

        const visibleBtn = dialog.querySelector('#visible');

        visibleBtn.focus();
        const reverseTab = new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
        visibleBtn.dispatchEvent(reverseTab);

        // Should wrap to visible, not invisible
        assert.strictEqual(document.activeElement, visibleBtn);
    });

    it('skips a disabled last element when wrapping backwards', () => {
        const dialog = document.createElement('dialog');
        dialog.innerHTML = '<button id="first">First</button><button id="middle">Middle</button><button id="last" disabled>Last</button>';
        document.body.appendChild(dialog);

        registerTabTrap(dialog);
        dialog.showModal();

        const first = dialog.querySelector('#first');
        first.focus();
        first.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }));

        assert.strictEqual(document.activeElement, dialog.querySelector('#middle'));
    });

    it('includes selects and textareas, and skips tabindex -1 and anchors without href', () => {
        const dialog = document.createElement('dialog');
        dialog.innerHTML = '<a id="no-href">Text</a><select id="select"><option>One</option></select><textarea id="textarea"></textarea>'
          + '<div id="skipped" tabindex="-1">Skipped</div>';
        document.body.appendChild(dialog);

        registerTabTrap(dialog);
        dialog.showModal();

        const select = dialog.querySelector('#select');
        select.focus();
        select.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }));

        assert.strictEqual(document.activeElement, dialog.querySelector('#textarea'));
    });

    it('includes anchor elements in tabbable elements', () => {
        const dialog = document.createElement('dialog');
        dialog.innerHTML = '<a id="link" href="#">Link</a><button id="button">Button</button>';
        document.body.appendChild(dialog);

        registerTabTrap(dialog);
        dialog.showModal();

        const link = dialog.querySelector('#link');
        const button = dialog.querySelector('#button');

        link.focus();
        const reverseTab = new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
        link.dispatchEvent(reverseTab);

        // Should wrap to button (last element)
        assert.strictEqual(document.activeElement, button);
    });

    it('handles dialog with no tabbable elements', () => {
        const dialog = document.createElement('dialog');
        dialog.innerHTML = '<div>No tabbable elements</div>';
        document.body.appendChild(dialog);

        const cleanup = registerTabTrap(dialog);

        // Should return a cleanup function even with no tabbable elements
        assert.strictEqual(typeof cleanup, 'function');

        // Calling cleanup should not throw
        assert.doesNotThrow(() => cleanup());
    });

    it('handles single tabbable element', () => {
        const dialog = document.createElement('dialog');
        dialog.innerHTML = '<button id="single">Single</button>';
        document.body.appendChild(dialog);

        registerTabTrap(dialog);
        dialog.showModal();

        const singleBtn = dialog.querySelector('#single');

        singleBtn.focus();
        const reverseTab = new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
        singleBtn.dispatchEvent(reverseTab);

        // Should wrap to itself
        assert.strictEqual(document.activeElement, singleBtn);
    });
});
