/**
 * Unit tests for nilla-file-to-textarea.
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import setupDom from '../testUtils/setupDom.js';
import isRendered from '../testUtils/isRendered.js';
import tick from '../testUtils/tick.js';

// Setup jsdom first
await setupDom();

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
    await isRendered(() => textarea.value === expected);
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

    it('should fire input and change on the textarea when a file has loaded', async () => {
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

    /**
     * Makes a file whose reading only finishes when the test says so.
     * @returns {{ file: File, finish: (text: string) => void, fail: () => void }} File and ways to end its read.
     */
    function slowFile() {
        const file = new window.File(['x'], 'slow.txt');
        const read = Promise.withResolvers();
        file.text = () => read.promise;
        return { file, finish: read.resolve, fail: () => read.reject(new Error('Unreadable')) };
    }

    it('should ignore a read for an earlier file that finishes after a later selection', async () => {
        const first = slowFile();
        const second = slowFile();
        selectFile(first.file);
        selectFile(second.file);

        // second finishes first, then the stale first read completes anyway
        second.finish('second');
        await tick();
        first.finish('first');
        await tick();

        assert.strictEqual(getElement().querySelector('textarea').value, 'second');
    });

    it('should ignore an earlier read when the later file is too large', async () => {
        const first = slowFile();
        selectFile(first.file);
        selectFile(new window.File(['x'.repeat(21)], 'big.json'));

        first.finish('first');
        await tick();

        assert.strictEqual(getElement().querySelector('textarea').value, 'existing');
    });

    it('should leave the textarea alone and report it when a file cannot be read', async (t) => {
        const logged = t.mock.method(console, 'error', () => {
        });
        const unreadable = slowFile();
        selectFile(unreadable.file);

        unreadable.fail();
        await tick();

        assert.strictEqual(getElement().querySelector('textarea').value, 'existing');
        assert.strictEqual(logged.mock.callCount(), 1);
    });

    it('should do nothing when no file is selected', async () => {
        const input = getElement().querySelector('[data-file-input]');
        Object.defineProperty(input, 'files', { value: [], configurable: true });
        input.dispatchEvent(new window.Event('change', { bubbles: true }));

        assert.strictEqual(getElement().querySelector('textarea').value, 'existing');
    });
});

describe('FileToTextarea error', () => {
    it('should be an alert, so it is read out when it is shown', () => {
        document.body.innerHTML = '<nilla-file-to-textarea><p data-file-error hidden></p></nilla-file-to-textarea>';

        assert.strictEqual(document.querySelector('[data-file-error]').getAttribute('role'), 'alert');
    });
});

describe('FileToTextarea default message', () => {
    it('should be in the language of the page', async () => {
        await import('../../src/locales/es.js');
        document.body.innerHTML = `<div lang="es"><nilla-file-to-textarea data-max-bytes="1">
            <input type="file" data-file-input><p data-file-error hidden></p><textarea></textarea>
        </nilla-file-to-textarea></div>`;

        selectFile(new window.File(['xx'], 'big.txt'));

        assert.strictEqual(document.querySelector('[data-file-error]').textContent, 'El archivo es demasiado grande.');
    });
});
