/**
 * Unit tests for nilla-html-editor.
 */

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import isRendered from '../testUtils/isRendered.js';
import setupDom from '../testUtils/setupDom.js';
import tick from '../testUtils/tick.js';

// Setup jsdom first
await setupDom();

// Import the custom element after jsdom is set up
await import('../../src/components/HtmlEditor.js');

const html = `
    <nilla-html-editor>
        <textarea data-html-input><p>Hello</p><script>alert('unsafe')</script></textarea>
    </nilla-html-editor>
`;

const htmlWithForm = `
    <form>
        <nilla-html-editor>
            <textarea data-html-input></textarea>
        </nilla-html-editor>
    </form>
`;

const htmlMissing = `
    <nilla-html-editor></nilla-html-editor>
`;

const htmlWithPaste = `
    <nilla-html-editor>
        <div class="html-editor-actions">
            <nilla-confirm>
                <button type="button" data-html-paste
                    data-dialog-content="Pasting will replace the existing content. Continue?"
                    data-dialog-ok="Paste" data-dialog-cancel="Cancel">Paste</button>
            </nilla-confirm>
        </div>
        <textarea id="Body" data-html-input>Existing content</textarea>
    </nilla-html-editor>
`;

const htmlWithCounter = (value = '') => `
    <nilla-html-editor>
        <textarea data-html-input maxlength="20">${value}</textarea>
        <small data-html-counter data-over-text="{{count}} over">
            <span data-html-count></span> / <span data-html-max></span>
            <span data-html-over></span>
        </small>
    </nilla-html-editor>
`;

/**
 * Gets the HtmlEditor custom element.
 * @returns {HTMLElement | null | undefined} Component element
 */
function getComponent() {
    return document.body.querySelector('nilla-html-editor');
}

/**
 * Gets the textarea element.
 * @returns {HTMLTextAreaElement | null | undefined} Textarea element
 */
function getTextarea() {
    return getComponent()?.querySelector('[data-html-input]');
}

/**
 * Gets the Wysi contenteditable editor.
 * @returns {HTMLElement | null | undefined} Contenteditable editor
 */
function getEditor() {
    return getTextarea()?.previousElementSibling?.querySelector('.wysi-editor');
}

/**
 * Delay before the editor sanitizes what was typed, in milliseconds.
 * @type {number}
 */
const DebounceDelay = 250;

describe('HtmlEditor initial value', () => {
    beforeEach(async () => {
        document.body.innerHTML = html;
        await isRendered(getComponent);
    });

    it('sanitizes the textarea value on initialization', () => {
        assert.strictEqual(getTextarea().value, '<p>Hello</p>');
    });
});

describe('HtmlEditor paste button', () => {
    beforeEach(async () => {
        HTMLDialogElement.prototype.showModal = () => {
        };
        HTMLDialogElement.prototype.close = function(returnValue) {
            this.returnValue = returnValue;
            this.dispatchEvent(new window.Event('close'));
        };
        document.body.innerHTML = htmlWithPaste;
        await isRendered(getComponent);
    });

    it('uses the view-provided button', () => {
        assert.ok(getComponent().querySelector('[data-html-paste]'));
    });

    it('replaces content with rich clipboard data after confirmation', async () => {
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: {
                read: async () => [{
                    types: ['text/html'],
                    getType: async () => new Blob(['<p>Pasted</p>'], { type: 'text/html' }),
                }],
            },
        });

        getComponent().querySelector('[data-html-paste]').click();
        await tick();
        assert.strictEqual(getTextarea().value, 'Existing content');

        document.querySelector('dialog button[value="ok"]').click();
        await tick();

        assert.ok(getTextarea().value.includes('<p>Pasted</p>'));
    });

    it('falls back to plain text and preserves content when cancelled', async () => {
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: { readText: async () => 'Plain pasted content' },
        });

        getComponent().querySelector('[data-html-paste]').click();
        await tick();
        document.querySelector('dialog button[value="cancel"]').click();
        await tick();

        assert.strictEqual(getTextarea().value, 'Existing content');

        getComponent().querySelector('[data-html-paste]').click();
        await tick();
        document.querySelector('dialog button[value="ok"]').click();
        await tick();

        assert.strictEqual(getTextarea().value, '<p>Plain pasted content</p>');
    });

    it('makes a paragraph for each line of plain text', async () => {
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: { readText: async () => 'one\r\n\r\nList<string> two\nthree' },
        });

        getComponent().querySelector('[data-html-paste]').click();
        await tick();
        document.querySelector('dialog button[value="ok"]').click();
        await tick();

        assert.strictEqual(getTextarea().value, '<p>one</p><p>List&lt;string&gt; two</p><p>three</p>');
    });

    it('falls back to plain text when rich clipboard access rejects', async () => {
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: {
                read: async () => {
                    throw new Error('Rich clipboard access unavailable');
                },
                readText: async () => 'Plain pasted content',
            },
        });

        getComponent().querySelector('[data-html-paste]').click();
        await tick();
        document.querySelector('dialog button[value="ok"]').click();
        await tick();

        assert.strictEqual(getTextarea().value, '<p>Plain pasted content</p>');
    });
});

describe('HtmlEditor counter', () => {
    const getCounter = () => getComponent().querySelector('[data-html-counter]');
    const text = selector => getCounter().querySelector(selector).textContent;

    it('shows the length and maximum of the HTML', async () => {
        document.body.innerHTML = htmlWithCounter('<p>Hello</p>');
        await isRendered(getComponent);

        assert.strictEqual(text('[data-html-count]'), '12');
        assert.strictEqual(text('[data-html-max]'), '20');
        assert.strictEqual(text('[data-html-over]'), '');
        assert.ok(!getCounter().hasAttribute('data-warning'));
    });

    it('should write numbers in the language of the page', async () => {
        document.body.innerHTML = `<div lang="de">${htmlWithCounter().replace('maxlength="20"', 'maxlength="20000"')}</div>`;
        await isRendered(getEditor);

        assert.strictEqual(getComponent().querySelector('[data-html-max]').textContent, '20.000');
    });

    it('warns when close to the maximum', async () => {
        document.body.innerHTML = htmlWithCounter('<p>Hello you!!</p>');
        await isRendered(getComponent);

        assert.ok(getCounter().hasAttribute('data-warning'));
        assert.ok(!getCounter().hasAttribute('data-over'));
    });

    it('shows how many characters are over the maximum', async () => {
        document.body.innerHTML = htmlWithCounter('<p>Hello there world</p>');
        await isRendered(getComponent);

        assert.strictEqual(text('[data-html-over]'), '4 over');
        assert.ok(getCounter().hasAttribute('data-over'));
        assert.ok(!getCounter().hasAttribute('data-warning'));
    });

    it('updates when the editor changes', async (t) => {
        document.body.innerHTML = htmlWithCounter('<p>Hi</p>');
        await isRendered(getComponent);

        t.mock.timers.enable({ apis: ['setTimeout'] });
        const editor = getEditor();
        editor.innerHTML = '<p>Hello there world</p>';
        editor.dispatchEvent(new window.Event('input', { bubbles: true }));
        t.mock.timers.tick(DebounceDelay);

        assert.strictEqual(text('[data-html-over]'), '4 over');
    });

    it('does nothing when the textarea has no maximum length', async () => {
        document.body.innerHTML = htmlWithCounter().replace(' maxlength="20"', '');
        await isRendered(getComponent);

        assert.strictEqual(text('[data-html-max]'), '');
    });
});

describe('HtmlEditor length limit', () => {
    /**
     * Gets the aria-invalid values of the textarea and the editable area.
     * @returns {Array<string|null>} Values.
     */
    const invalid = () => [getTextarea(), getEditor()].map(x => x.getAttribute('aria-invalid'));

    it('should mark the textarea and editor invalid only when over the limit', async (t) => {
        document.body.innerHTML = htmlWithCounter('<p>Hello there world</p>');
        await isRendered(getComponent);
        assert.deepStrictEqual(invalid(), ['true', 'true']);

        t.mock.timers.enable({ apis: ['setTimeout'] });
        getEditor().innerHTML = '<p>Hi</p>';
        getEditor().dispatchEvent(new window.Event('input', { bubbles: true }));
        t.mock.timers.tick(DebounceDelay);

        assert.deepStrictEqual(invalid(), [null, null]);
    });

    it('should mark them invalid when there is no counter', async () => {
        document.body.innerHTML = '<nilla-html-editor><textarea data-html-input maxlength="5"><p>Too long</p></textarea></nilla-html-editor>';
        await isRendered(getComponent);

        assert.deepStrictEqual(invalid(), ['true', 'true']);
    });

    it('should leave a server\'s aria-invalid alone when within the limit', async () => {
        document.body.innerHTML = htmlWithCounter('<p>Hi</p>').replace('data-html-input', 'data-html-input aria-invalid="true"');
        await isRendered(getComponent);

        assert.strictEqual(getTextarea().getAttribute('aria-invalid'), 'true');
    });
});

describe('HtmlEditor input', () => {
    beforeEach(async () => {
        document.body.innerHTML = html;
        await isRendered(getComponent);
    });

    it('should update and sanitize the textarea when the editor gets input', async (t) => {
        t.mock.timers.enable({ apis: ['setTimeout'] });
        const textarea = getTextarea();
        const editor = getEditor();
        editor.innerHTML = '<p>Updated</p><script>alert(\'unsafe\')</script>';
        editor.dispatchEvent(new window.Event('input', { bubbles: true }));

        t.mock.timers.tick(DebounceDelay);

        assert.ok(textarea.value.includes('<p>Updated</p>'));
        assert.ok(!textarea.value.includes('<script>'));
    });

    it('should sanitize the latest value when input events repeat', async (t) => {
        t.mock.timers.enable({ apis: ['setTimeout'] });
        const textarea = getTextarea();
        const editor = getEditor();
        editor.innerHTML = '<p>First</p><script>alert(\'unsafe\')</script>';
        editor.dispatchEvent(new window.Event('input', { bubbles: true }));
        editor.innerHTML = '<p>Second</p><img src="x" onerror="alert(\'unsafe\')">';
        editor.dispatchEvent(new window.Event('input', { bubbles: true }));

        t.mock.timers.tick(DebounceDelay);

        assert.ok(textarea.value.includes('<p>Second</p>'));
        assert.ok(!textarea.value.includes('onerror'));
    });
});

describe('HtmlEditor form submission', () => {
    beforeEach(async () => {
        document.body.innerHTML = htmlWithForm;
        await isRendered(getComponent);
    });

    it('sanitizes pending input before the form submits', () => {
        const textarea = getTextarea();
        const editor = getEditor();
        editor.innerHTML = '<p>Submitted</p><script>alert(\'unsafe\')</script>';
        editor.dispatchEvent(new window.Event('input', { bubbles: true }));

        getComponent().closest('form').dispatchEvent(new window.Event('submit'));

        assert.ok(textarea.value.includes('<p>Submitted</p>'));
        assert.ok(!textarea.value.includes('<script>'));
    });
});

describe('HtmlEditor moved in the page', () => {
    beforeEach(async () => {
        document.body.innerHTML = `${htmlWithForm}<form id="elsewhere"></form>`;
        await isRendered(getComponent);
    });

    /**
     * Moves the editor into the second form.
     * @returns {HTMLElement} Moved component.
     */
    function move() {
        const component = getComponent();
        document.getElementById('elsewhere').append(component);
        return component;
    }

    /**
     * Types into the editor.
     * @param {string} content HTML for the editor.
     */
    function typeInEditor(content) {
        const editor = getEditor();
        editor.innerHTML = content;
        editor.dispatchEvent(new window.Event('input', { bubbles: true }));
    }

    it('should have one working editor when moved', async (t) => {
        t.mock.timers.enable({ apis: ['setTimeout'] });
        move();

        assert.equal(getComponent().querySelectorAll('.wysi-wrapper').length, 1);
        typeInEditor('<p>After the move</p>');
        t.mock.timers.tick(DebounceDelay);
        assert.equal(getTextarea().value, '<p>After the move</p>');
    });

    it('should keep pending changes when moved before the debounce ends', () => {
        typeInEditor('<p>Pending</p><img src="x" onerror="alert(1)">');
        move();

        assert.ok(getTextarea().value.includes('<p>Pending</p>'));
        assert.ok(!getTextarea().value.includes('onerror'));
        assert.ok(getEditor().innerHTML.includes('<p>Pending</p>'));
    });

    it('should sanitize when its new form is submitted', () => {
        move();
        getTextarea().value = '<p>Safe</p><script>alert(1)</script>';

        document.getElementById('elsewhere').dispatchEvent(new window.Event('submit'));

        assert.equal(getTextarea().value, '<p>Safe</p>');
    });
});

describe('HtmlEditor missing elements', () => {
    beforeEach(async () => {
        document.body.innerHTML = htmlMissing;
        await isRendered(getComponent);
    });

    it('does not throw when the textarea is missing', () => {
        assert.doesNotThrow(() => getComponent());
    });
});

describe('HtmlEditor delete table text', () => {
    const text = () => {
        const { dialogContent, dialogOk, dialogCancel } = getComponent().querySelector('[data-html-delete-table]').dataset;
        return [dialogContent, dialogOk, dialogCancel];
    };

    it('should use default delete table text when none is given', async () => {
        document.body.innerHTML = '<nilla-html-editor><textarea data-html-input></textarea></nilla-html-editor>';
        await isRendered(getComponent);

        assert.deepStrictEqual(text(), ['Delete this table?', 'Delete', 'Cancel']);
    });

    it('should use the component\'s delete table text when it isn\'t empty', async () => {
        document.body.innerHTML = `<nilla-html-editor data-delete-table-content="Supprimer ?" data-delete-table-ok="" data-delete-table-cancel="Non">
            <textarea data-html-input></textarea></nilla-html-editor>`;
        await isRendered(getComponent);

        assert.deepStrictEqual(text(), ['Supprimer ?', 'Delete', 'Non']);
    });
});

describe('HtmlEditor confirmation', () => {
    // this file doesn't import the confirm dialog itself, as a page might not
    it('should register the confirm dialog when only the editor is imported', () => {
        assert.ok(customElements.get('nilla-confirm'));
    });
});

describe('HtmlEditor fields', () => {
    it('should submit only the textarea when the editor is in a form', async () => {
        document.body.innerHTML = htmlWithForm.replace('<textarea', '<textarea name="body"');
        await isRendered(getEditor);

        document.querySelectorAll('.wysi-popover input[type="radio"]').forEach((x) => {
            x.checked = true;
        });

        assert.deepStrictEqual([...new FormData(document.querySelector('form')).keys()], ['body']);
    });

    it('should name the editable area when the textarea has an aria-label', async () => {
        document.body.innerHTML = htmlWithForm.replace('<textarea', '<textarea aria-label="Post body"');
        await isRendered(getEditor);

        assert.strictEqual(getEditor().getAttribute('aria-label'), 'Post body');
    });

    it('should name the editable area when the textarea has a label', async () => {
        document.body.innerHTML = htmlWithForm.replace('<form>', '<form><label for="body">Post body</label>').replace('<textarea', '<textarea id="body"');
        await isRendered(getEditor);

        assert.strictEqual(getEditor().getAttribute('aria-label'), 'Post body');
    });
});

describe('HtmlEditor paste events', () => {
    it('should fire change as well as input when content is pasted', async () => {
        HTMLDialogElement.prototype.showModal = () => {
        };
        HTMLDialogElement.prototype.close = function(returnValue) {
            this.returnValue = returnValue;
            this.dispatchEvent(new window.Event('close'));
        };
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText: async () => 'Pasted' } });
        document.body.innerHTML = htmlWithPaste;
        await isRendered(getComponent);
        const events = [];
        getComponent().addEventListener('change', event => event.target === getTextarea() && events.push(getTextarea().value));

        getComponent().querySelector('[data-html-paste]').click();
        await tick();
        document.querySelector('dialog button[value="ok"]').click();
        await tick();

        assert.deepStrictEqual(events, ['<p>Pasted</p>']);
    });
});

describe('HtmlEditor unsafe content', () => {
    const originalExecCommand = document.execCommand;
    const unsafe = '"><img src="y" onerror="alert(1)"> $&';
    let inserted;

    beforeEach(async () => {
        inserted = undefined;
        document.execCommand = (command, _showUi, html) => {
            if (command === 'insertHTML') {
                inserted = html;
            }
            return true;
        };
        document.body.innerHTML = '<nilla-html-editor><textarea data-html-input><p>text</p></textarea></nilla-html-editor>';
        await isRendered(getEditor);
    });

    afterEach(() => {
        document.execCommand = originalExecCommand;
    });

    /**
     * Opens a toolbar popover and saves it.
     * @param {string} action Toolbar button to use.
     * @param {Record<string, string>} values Values to type, by attribute name.
     * @returns {HTMLTemplateElement} What was inserted.
     */
    function save(action, values) {
        const button = getComponent().querySelector(`.wysi-popover > button[data-action="${action}"]`);
        // the editor closes the popover on a click that didn't start with the mouse going down in it
        button.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        button.click();
        const popover = button.nextElementSibling;
        for (const [name, value] of Object.entries(values)) {
            popover.querySelector(`[data-attribute="${name}"]`).value = value;
        }
        popover.querySelector(`button[data-action="${action}"]`).click();
        const template = document.createElement('template');
        template.innerHTML = inserted;
        return template;
    }

    /**
     * Selects something in the editor.
     * @param {string} selector Element to select.
     */
    function select(selector) {
        document.getSelection().selectAllChildren(getEditor().querySelector(selector));
    }

    it('should keep an image\'s alt text as text when it has quotes and markup', () => {
        select('p');

        const { content } = save('image', { src: 'x.png', alt: unsafe });

        assert.strictEqual(content.querySelectorAll('img').length, 1);
        assert.strictEqual(content.querySelector('img').alt, unsafe);
        assert.strictEqual(content.querySelector('[onerror]'), null);
    });

    it('should keep a linked image\'s saved alt text as text when the image is edited', () => {
        getEditor().innerHTML = '<p><a href="/link"><img src="x.png" class="wysi-selected"></a></p>';
        getEditor().querySelector('img').alt = unsafe;
        select('p');

        const { content } = save('image', { src: 'x.png' });

        assert.strictEqual(content.querySelectorAll('a img').length, 1);
        assert.strictEqual(content.querySelector('a').getAttribute('href'), '/link');
        assert.strictEqual(content.querySelector('img').alt, unsafe);
        assert.strictEqual(content.querySelector('[onerror]'), null);
    });

    it('should keep a link\'s address as text when it has quotes and markup', () => {
        getEditor().innerHTML = '<p><a href="/link" class="wysi-selected">text</a></p>';
        select('p');

        const { content } = save('link', { href: unsafe });

        assert.strictEqual(content.querySelector('a').getAttribute('href'), unsafe);
        assert.strictEqual(content.querySelector('[onerror]'), null);
    });

    it('should sanitize what is pasted before it reaches the editor', async () => {
        HTMLDialogElement.prototype.showModal = () => {
        };
        HTMLDialogElement.prototype.close = function(returnValue) {
            this.returnValue = returnValue;
            this.dispatchEvent(new window.Event('close'));
        };
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: {
                read: async () => [{
                    types: ['text/html'],
                    getType: async () => new Blob(['<p><a href="javascript:alert(1)">Pasted</a></p>'], { type: 'text/html' }),
                }],
            },
        });
        document.body.innerHTML = htmlWithPaste;
        await isRendered(getEditor);

        getComponent().querySelector('[data-html-paste]').click();
        await tick();
        document.querySelector('dialog button[value="ok"]').click();
        await tick();

        assert.ok(getEditor().textContent.includes('Pasted'));
        assert.strictEqual(getEditor().querySelector('[href^="javascript:"]'), null);
    });
});
