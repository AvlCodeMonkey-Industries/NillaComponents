/**
 * Unit tests for nilla-file-to-textarea.
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import setupDom from '../testUtils/setupDom.js';
import isRendered from '../testUtils/isRendered.js';

// Setup jsdom first
await setupDom();

// jsdom's FileReader reads jsdom's File, so use jsdom's rather than Node's
global.FileReader = window.FileReader;

// Import the custom element after jsdom is set up
await import('../../src/components/FileToTextarea.js');

/**
 * Gets the nilla-file-to-textarea element.
 * @returns {HTMLElement | null} File to textarea element
 */
function getElement() {
    return document.querySelector('nilla-file-to-textarea');
}

/**
 * Selects a file in the file input and raises the change event.
 * @param {File} file - File to select.
 */
function selectFile(file) {
    const input = getElement().querySelector('[data-file-input]');
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new window.Event('change', { bubbles: true }));
}

/**
 * Waits for the textarea to have the expected value, as files are read asynchronously.
 * @param {string} expected - Expected textarea value.
 * @returns {Promise<void>}
 */
async function waitForValue(expected) {
    const textarea = getElement().querySelector('textarea');
    for (let i = 0; i < 50 && textarea.value !== expected; i++) {
        await new Promise(resolve => setTimeout(resolve, 10));
    }
}

describe('FileToTextarea', () => {
    beforeEach(async () => {
        document.body.innerHTML = `
            <nilla-file-to-textarea data-max-bytes="20" data-too-large="Too big">
                <input type="file" data-file-input />
                <p data-file-error hidden></p>
                <textarea>existing</textarea>
            </nilla-file-to-textarea>
        `;
        await isRendered(getElement);
    });

    it('should load the selected file into the textarea', async () => {
        selectFile(new window.File(['{"a":1}'], 'flags.json', { type: 'application/json' }));
        await waitForValue('{"a":1}');

        assert.strictEqual(getElement().querySelector('textarea').value, '{"a":1}');
        assert.strictEqual(getElement().querySelector('[data-file-error]').hidden, true);
    });

    it('should fire input and change on the textarea after loading a file', async () => {
        const textarea = getElement().querySelector('textarea');
        const events = [];
        for (const type of ['input', 'change']) {
            document.body.addEventListener(type, event => event.target === textarea && events.push(`${event.type}:${textarea.value}`));
        }

        selectFile(new window.File(['loaded'], 'a.txt'));
        await waitForValue('loaded');

        assert.deepEqual(events, ['input:loaded', 'change:loaded']);
    });

    it('should show an error and leave the textarea alone when the file is too large', async () => {
        selectFile(new window.File(['x'.repeat(21)], 'big.json', { type: 'application/json' }));

        const error = getElement().querySelector('[data-file-error]');
        assert.strictEqual(error.hidden, false);
        assert.strictEqual(error.textContent, 'Too big');
        assert.strictEqual(getElement().querySelector('textarea').value, 'existing');
    });

    it('should clear a previous error when a valid file is chosen', async () => {
        selectFile(new window.File(['x'.repeat(21)], 'big.json'));
        selectFile(new window.File(['{}'], 'ok.json'));
        await waitForValue('{}');

        assert.strictEqual(getElement().querySelector('[data-file-error]').hidden, true);
        assert.strictEqual(getElement().querySelector('textarea').value, '{}');
    });

    it('should ignore a read for an earlier file that finishes after a later selection', async () => {
        const realFileReader = global.FileReader;
        const readers = [];
        // reads that only finish when the test says so
        global.FileReader = class {
            constructor() {
                this.listeners = {};
                this.result = null;
                this.aborted = false;
                readers.push(this);
            }

            addEventListener(name, listener) {
                this.listeners[name] = listener;
            }

            readAsText(file) {
                this.file = file;
            }

            abort() {
                this.aborted = true;
            }

            finish(text) {
                this.result = text;
                this.listeners.load?.();
            }
        };

        try {
            selectFile(new window.File(['first'], 'first.json'));
            selectFile(new window.File(['second'], 'second.json'));
            assert.strictEqual(readers.length, 2);
            assert.strictEqual(readers[0].aborted, true, 'Should abort the earlier read');

            // second finishes first, then the stale first read completes anyway
            readers[1].finish('second');
            readers[0].finish('first');

            assert.strictEqual(getElement().querySelector('textarea').value, 'second');
        } finally {
            global.FileReader = realFileReader;
        }
    });

    it('should do nothing when no file is selected', async () => {
        const input = getElement().querySelector('[data-file-input]');
        Object.defineProperty(input, 'files', { value: [], configurable: true });
        input.dispatchEvent(new window.Event('change', { bubbles: true }));

        assert.strictEqual(getElement().querySelector('textarea').value, 'existing');
    });
});
