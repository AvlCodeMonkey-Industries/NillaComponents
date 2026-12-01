/**
 * Unit tests for nilla-unsaved-changes.
 * Browser's own prompt can't be tested, so only the event that asks for it is checked.
 */

import assert from 'node:assert/strict';
import { after, afterEach, beforeEach, describe, it } from 'node:test';
import isRendered from '../testUtils/isRendered.js';
import setupDom from '../testUtils/setupDom.js';
import tick from '../testUtils/tick.js';

// Setup jsdom first
await setupDom();

// jsdom doesn't implement the dialog methods
const originalShowModal = HTMLDialogElement.prototype.showModal;
const originalClose = HTMLDialogElement.prototype.close;
HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
};
HTMLDialogElement.prototype.close = function close(returnValue) {
    this.returnValue = returnValue;
    this.removeAttribute('open');
    this.dispatchEvent(new window.Event('close'));
};

// Import the custom element after jsdom is set up
await import('../../src/components/UnsavedChanges.js');
const { default: PJaxNavigatingEvent } = await import('../../src/events/PJaxNavigatingEvent.js');

const html = `
    <nilla-unsaved-changes data-message="Discard changes?" data-ok="Leave" data-cancel="Stay">
        <form>
            <input id="Title" name="Title" type="text" value="Original" />
            <input id="File" name="File" type="file" />
            <span data-unsaved-indicator hidden>Unsaved</span>
        </form>
    </nilla-unsaved-changes>
`;

/**
 * Gets the element under test.
 * @returns {HTMLElement | null} Component element
 */
function getComponent() {
    return document.body.querySelector('nilla-unsaved-changes');
}

/**
 * Changes the title like a user would.
 * @param {string} value New value for the title.
 */
function changeTitle(value) {
    const input = document.getElementById('Title');
    input.value = value;
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
}

/**
 * Raises the event PJax sends before it navigates.
 * @returns {{ event: PJaxNavigatingEvent, proceeded: boolean, canceled: boolean }} The event, and whether it was proceeded or canceled.
 */
function navigate() {
    const result = { event: undefined, proceeded: false, canceled: false };
    result.event = new PJaxNavigatingEvent(new URL('http://localhost/Post'), async () => {
        result.proceeded = true;
    }, () => {
        result.canceled = true;
    });
    document.dispatchEvent(result.event);
    return result;
}

/**
 * Fires the event the browser sends when the page unloads.
 * @returns {boolean} True if the component asked for the browser's prompt.
 */
function unload() {
    const event = new window.Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
}

describe('UnsavedChanges', () => {
    beforeEach(async () => {
        document.body.innerHTML = html;
        await isRendered(getComponent);
        await tick();
    });

    afterEach(() => {
        // removing the component clears its listeners
        document.body.innerHTML = '';
        document.querySelectorAll('dialog').forEach(x => x.remove());
    });

    after(() => {
        HTMLDialogElement.prototype.showModal = originalShowModal;
        HTMLDialogElement.prototype.close = originalClose;
    });

    it('should not prompt or show the indicator when nothing changed', () => {
        assert.equal(unload(), false);
        assert.equal(document.querySelector('[data-unsaved-indicator]').hidden, true);
        assert.equal(navigate().event.defaultPrevented, false);
    });

    it('should show the indicator and prompt when a value changes', () => {
        changeTitle('Changed');

        assert.equal(document.querySelector('[data-unsaved-indicator]').hidden, false);
        assert.equal(unload(), true);
    });

    it('should hide the indicator and stop prompting when the change is undone', () => {
        changeTitle('Changed');
        changeTitle('Original');

        assert.equal(document.querySelector('[data-unsaved-indicator]').hidden, true);
        assert.equal(unload(), false);
    });

    it('should detect a value that changed without a user event once an event announces it', () => {
        document.getElementById('Title').value = 'Pasted';
        document.getElementById('Title').dispatchEvent(new window.Event('input', { bubbles: true }));

        assert.equal(document.querySelector('[data-unsaved-indicator]').hidden, false);
    });

    it('should ask before navigating and wait for the answer', () => {
        changeTitle('Changed');

        const result = navigate();

        assert.equal(result.event.defaultPrevented, true);
        assert.equal(result.proceeded, false);
        assert.equal(result.canceled, false);
        assert.ok(document.querySelector('dialog').textContent.includes('Discard changes?'));
    });

    it('should cancel the navigation when the user chooses to stay', () => {
        changeTitle('Changed');
        const result = navigate();

        document.querySelector('dialog button[value="cancel"]').click();

        assert.equal(result.canceled, true);
        assert.equal(result.proceeded, false);
        assert.equal(document.querySelector('dialog'), null);
        assert.equal(document.querySelector('[data-unsaved-indicator]').hidden, false);
    });

    it('should continue the navigation when the user chooses to leave', () => {
        changeTitle('Changed');
        const result = navigate();

        document.querySelector('dialog button[value="ok"]').click();

        assert.equal(result.proceeded, true);
        assert.equal(result.canceled, false);
    });

    it('should not ask when there are no changes', () => {
        assert.equal(navigate().event.defaultPrevented, false);
        assert.equal(document.querySelector('dialog'), null);
    });

    it('should ignore white space between tags', async () => {
        document.body.innerHTML = html.replace('value="Original"', 'value="&lt;p&gt;a&lt;/p&gt; &lt;p&gt;b&lt;/p&gt; "');
        await isRendered(getComponent);
        await tick();

        changeTitle('<p>a</p><p>b</p>');
        assert.equal(unload(), false);

        changeTitle('<p>a</p><p>c</p>');
        assert.equal(unload(), true);
    });

    it('should continue only the latest navigation when asked again before an answer', () => {
        changeTitle('Changed');
        const first = navigate();
        const second = navigate();

        document.querySelector('dialog button[value="ok"]').click();

        assert.equal(first.proceeded, false);
        assert.equal(second.proceeded, true);
    });

    it('should stop listening when removed', () => {
        changeTitle('Changed');
        getComponent().remove();

        assert.equal(unload(), false);
        assert.equal(navigate().event.defaultPrevented, false);
    });

    it('should not warn after the form is submitted, and warn again after the next change', () => {
        changeTitle('Changed');
        document.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));

        assert.equal(unload(), false, 'saving the form should not ask to leave');
        assert.equal(navigate().event.defaultPrevented, false);
        assert.equal(document.querySelector('[data-unsaved-indicator]').hidden, false, 'the changes are still unsaved until the page changes');

        changeTitle('Changed again');
        assert.equal(unload(), true, 'a change after submitting needs saving again');
    });

    it('should keep warning when moved to another place in the page', () => {
        changeTitle('Changed');
        const section = document.createElement('section');
        document.body.append(section);
        section.append(getComponent());

        assert.equal(unload(), true);
        assert.equal(navigate().event.defaultPrevented, true);
    });
});

describe('UnsavedChanges with values that were not saved', () => {
    beforeEach(async () => {
        document.body.innerHTML = html.replace('data-message', 'data-unsaved="true" data-message');
        await isRendered(getComponent);
        await tick();
    });

    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('should warn before anything changes', () => {
        assert.equal(document.querySelector('[data-unsaved-indicator]').hidden, false);
        assert.equal(unload(), true);
    });
});

describe('UnsavedChanges missing form', () => {
    it('should not throw when there is no form', async () => {
        document.body.innerHTML = '<nilla-unsaved-changes></nilla-unsaved-changes>';
        await isRendered(getComponent);

        assert.equal(unload(), false);
    });
});

describe('UnsavedChanges without dialog text', () => {
    it('should ask with default text when no dialog text is given', async () => {
        HTMLDialogElement.prototype.showModal = function showModal() {
        };
        document.body.innerHTML = '<nilla-unsaved-changes data-unsaved="true"><form><input name="a"></form></nilla-unsaved-changes>';
        await tick();

        navigate();

        const dialog = document.querySelector('dialog');
        assert.equal(dialog.querySelector('p').textContent, 'Leave without saving?');
        assert.deepEqual([...dialog.querySelectorAll('button')].map(x => x.textContent), ['Stay', 'Leave']);
        document.body.innerHTML = '';
        HTMLDialogElement.prototype.showModal = originalShowModal;
    });
});

describe('UnsavedChanges language', () => {
    it('should ask in the language of the page', async () => {
        await import('../../src/locales/es.js');
        HTMLDialogElement.prototype.showModal = () => {
        };
        document.body.innerHTML = '<div lang="es"><nilla-unsaved-changes data-unsaved="true"><form><input name="a"></form></nilla-unsaved-changes></div>';
        await tick();

        navigate();

        const dialog = document.querySelector('dialog');
        assert.equal(dialog.querySelector('p').textContent, '¿Salir sin guardar?');
        assert.deepEqual([...dialog.querySelectorAll('button')].map(x => x.textContent), ['Quedarse', 'Salir']);
        document.body.innerHTML = '';
        HTMLDialogElement.prototype.showModal = originalShowModal;
    });
});
