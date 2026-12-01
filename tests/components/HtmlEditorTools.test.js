/**
 * Unit tests for the editing tools of nilla-html-editor: code, quotes, tables and other markdown content.
 */

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import isRendered from '../testUtils/isRendered.js';
import setupDom from '../testUtils/setupDom.js';
import tick from '../testUtils/tick.js';

// Setup jsdom first
await setupDom();

// jsdom doesn't implement the dialog methods
HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
};
HTMLDialogElement.prototype.close = function close(returnValue) {
    this.returnValue = returnValue;
    this.dispatchEvent(new window.Event('close'));
};

// Import the custom elements after jsdom is set up
await import('../../src/components/ConfirmDialog.js');
await import('../../src/components/HtmlEditor.js');

const table = '<table><thead><tr><th>A</th><th align="right">B</th></tr></thead>'
  + '<tbody><tr><td>1</td><td align="right">2</td></tr><tr><td></td><td align="right">4</td></tr></tbody></table>';

/**
 * Renders the editor with the given content.
 * @param {string} content HTML to edit.
 */
async function render(content) {
    const escaped = content.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
    document.body.innerHTML = `<nilla-html-editor data-delete-table-content="Delete this table?" data-delete-table-ok="Delete"
        data-delete-table-cancel="Cancel"><textarea data-html-input>${escaped}</textarea></nilla-html-editor>`;
    await isRendered(() => document.querySelector('.wysi-editor'));
}

const getEditor = () => document.querySelector('.wysi-editor');
const getValue = () => document.querySelector('textarea').value;
const getToolbarButton = action => document.querySelector(`.wysi-toolbar [data-action="${action}"]`);
const getTableButton = action => document.querySelector(`[data-table-action="${action}"]`);
const getCells = () => [...getEditor().querySelectorAll('th, td')];
const getRows = () => [...getEditor().querySelectorAll('tr')].map(row => [...row.cells].map(cell => cell.textContent).join('|'));

/**
 * Places the caret, or selects from one position to another.
 * @param {Node} start Node where the selection starts.
 * @param {number} [startOffset] Position in the start node.
 * @param {Node} [end] Node where the selection ends.
 * @param {number} [endOffset] Position in the end node.
 */
function select(start, startOffset = 0, end = start, endOffset = startOffset) {
    // focus first, since jsdom moves the selection when focus changes
    getEditor().focus();
    const range = document.createRange();
    range.setStart(start, startOffset);
    range.setEnd(end, endOffset);
    document.getSelection().removeAllRanges();
    document.getSelection().addRange(range);
}

/**
 * Opens the table menu and runs an action.
 * @param {string} action Name of the action.
 */
function runTable(action) {
    document.querySelector('.wysi-table-toggle').click();
    getTableButton(action).click();
}

/**
 * Presses a key in the editor.
 * @param {object} options Event options.
 * @returns {Event} The event.
 */
function press(options) {
    const event = new window.KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...options });
    getEditor().dispatchEvent(event);
    return event;
}

/**
 * Pastes into the editor.
 * @param {object} data Clipboard content by type.
 * @returns {Event} The event.
 */
function paste(data) {
    const event = new window.Event('paste', { bubbles: true, cancelable: true });
    event.clipboardData = { types: Object.keys(data), getData: type => data[type] ?? '' };
    getEditor().dispatchEvent(event);
    return event;
}

/**
 * Tells the editor its content changed.
 */
function edit() {
    getEditor().dispatchEvent(new window.Event('input', { bubbles: true }));
}

const existing = [
    '<h2>Title</h2>',
    '<pre><code>var a = 1;\n    var b = 2;\n</code></pre>',
    '<p>Use <code>a</code> here</p>',
    '<ol start="3">\n<li>Third</li>\n</ol>',
].join('\n');

describe('HtmlEditor markdown content', () => {
    it('keeps quotes, rules, tables, strikethrough, small headings, task lists and titles', async () => {
        await render('<blockquote><p>Quote</p></blockquote><hr><h5>Five</h5><h6>Six</h6><p><del>old</del> '
          + '<a href="/a" title="Link title">link</a> <img src="a.png" alt="a" title="Image title"></p>'
          + `<ul><li><input checked="" disabled="" type="checkbox"> done</li></ul>${table}`);
        edit();

        const value = getValue();
        assert.ok(value.includes('<blockquote><p>Quote</p></blockquote><hr><h5>Five</h5><h6>Six</h6>'), value);
        assert.ok(value.includes('<s>old</s>'), value);
        assert.ok(value.includes('title="Link title"'), value);
        assert.ok(value.includes('title="Image title"'), value);
        assert.ok(value.includes('type="checkbox"'), value);
        assert.ok(value.includes('<td></td><td align="right">4</td>'), value);
        assert.ok(value.includes('<th align="right">B</th>'), value);
    });

    it('removes inputs other than checkboxes', async () => {
        await render('<p>Text <input type="text" value="x"></p>');
        edit();

        assert.ok(!getValue().includes('<input'), getValue());
    });

    it('keeps links that open in a new tab', async () => {
        await render('<p><a href="https://example.com" target="_blank">new</a></p>');

        assert.ok(getValue().includes('target="_blank"'), getValue());
        assert.ok(getValue().includes('rel="noopener noreferrer"'), getValue());
    });

    it('does not treat pasted plain text as HTML', async () => {
        await render('');
        window.Wysi.setContent(document.querySelector('textarea'), 'Use List&lt;string&gt; here');

        assert.equal(getEditor().textContent, 'Use List<string> here');
        assert.equal(getEditor().querySelector('string'), null);
    });
});

describe('HtmlEditor labels and cleanup', () => {
    it('translates the toolbar and table menu', async () => {
        const labels = JSON.stringify({ 'editor.bold': 'Strong', 'editor.insertTable': 'Add table' });
        document.body.innerHTML = `<nilla-html-editor data-labels='${labels}'><textarea data-html-input></textarea></nilla-html-editor>`;
        await isRendered(() => document.querySelector('.wysi-editor'));

        assert.equal(getToolbarButton('bold').title, 'Strong');
        assert.equal(getTableButton('insert').textContent, 'Add table');
        assert.equal(getToolbarButton('italic').title, 'Italic', 'the rest stays as it is');
    });

    it('should use the language of the page when it has one', async () => {
        await import('../../src/locales/es.js');
        document.body.innerHTML = `<div lang="es-MX"><nilla-html-editor data-labels='{ "editor.italic": "Itálica" }'>
            <textarea data-html-input></textarea></nilla-html-editor></div>`;
        await isRendered(() => document.querySelector('.wysi-editor'));

        assert.equal(getToolbarButton('bold').title, 'Negrita');
        assert.equal(getToolbarButton('italic').title, 'Itálica', 'the editor\'s own label comes first');
        assert.equal(getTableButton('insert').textContent, 'Insertar tabla');
        assert.equal(document.querySelector('.wysi-format [data-option="h2"]').textContent, 'Título 2');
        assert.deepEqual({ ...getTableButton('deleteTable').dataset }.dialogContent, '¿Eliminar esta tabla?');
    });

    it('should show no keys when the language is English or unknown', async () => {
        for (const lang of ['en', 'xx']) {
            document.body.innerHTML = `<div lang="${lang}"><nilla-html-editor><textarea data-html-input></textarea></nilla-html-editor></div>`;
            await isRendered(() => document.querySelector('.wysi-editor'));

            const toolbar = document.querySelector('.wysi-toolbar');
            const titles = [...toolbar.querySelectorAll('[title]')].map(x => x.title);
            const names = [...toolbar.querySelectorAll('[aria-label]')].map(x => x.getAttribute('aria-label'));
            const texts = [toolbar.textContent, ...titles, ...names];
            assert.ok(texts.length > 15);
            assert.deepEqual(texts.filter(x => /editor\.|undefined/.test(x)), []);
        }
    });

    it('removes the editor when the component is removed', async () => {
        await render('<p>text</p>');
        const component = document.querySelector('nilla-html-editor');

        component.remove();

        assert.equal(component.querySelector('.wysi-wrapper'), null);
    });

    it('does not turn a Google Docs wrapper into bold text', async () => {
        await render('<b style="font-weight:normal"><p>plain</p></b>');
        edit();

        assert.equal(getValue(), '<p>plain</p>');
    });
});

describe('HtmlEditor quote and rule', () => {
    beforeEach(async () => {
        await render('<p>First</p><p>Second</p>');
    });

    it('adds and removes a quote around the selection', () => {
        const [first, second] = getEditor().querySelectorAll('p');
        select(first.firstChild, 0, second.firstChild, 3);
        getToolbarButton('quote').click();

        assert.equal(getValue(), '<blockquote><p>First</p><p>Second</p></blockquote>');

        getToolbarButton('quote').click();

        assert.equal(getValue(), '<p>First</p><p>Second</p>');
    });

    it('wraps loose text in a paragraph when removing a quote', () => {
        getEditor().innerHTML = '<blockquote>loose <strong>text</strong></blockquote>';
        select(getEditor().querySelector('blockquote').firstChild, 1);
        getToolbarButton('quote').click();

        assert.equal(getEditor().innerHTML, '<p>loose <strong>text</strong></p>');
    });

    it('leaves the quote with Ctrl+Enter', () => {
        select(getEditor().querySelector('p').firstChild, 1);
        getToolbarButton('quote').click();

        press({ key: 'Enter', ctrlKey: true });

        assert.equal(getEditor().querySelector('blockquote').nextElementSibling.outerHTML, '<p><br></p>');
    });

    it('only indents inside a list', () => {
        const commands = [];
        const original = document.execCommand;
        document.execCommand = command => commands.push(command);
        select(getEditor().querySelector('p').firstChild, 1);

        getToolbarButton('indent').click();
        assert.deepEqual(commands, []);

        getEditor().innerHTML = '<ul><li>item</li></ul>';
        select(getEditor().querySelector('li').firstChild, 1);
        getToolbarButton('indent').click();
        assert.deepEqual(commands, ['indent']);

        document.execCommand = original;
    });
});

describe('HtmlEditor existing content', () => {
    beforeEach(async () => {
        await render(existing);
    });

    it('keeps code blocks, inline code and list numbering after an edit', () => {
        getEditor().dispatchEvent(new window.Event('input', { bubbles: true }));

        assert.ok(getValue().includes('<pre><code>var a = 1;\n    var b = 2;\n</code></pre>'), getValue());
        assert.ok(getValue().includes('<p>Use <code>a</code> here</p>'), getValue());
        assert.ok(getValue().includes('<ol start="3">'), getValue());
    });

    it('has code buttons and no text alignment buttons', () => {
        assert.ok(getToolbarButton('code'));
        assert.ok(getToolbarButton('codeBlock'));
        assert.equal(document.querySelector('.wysi-toolbar [data-action^="align"]'), null);
    });
});

describe('HtmlEditor inline code', () => {
    beforeEach(async () => {
        await render('<p>Call the method</p><p>Next</p>');
    });

    it('wraps the selection and removes it again', () => {
        const text = getEditor().querySelector('p').firstChild;
        select(text, 5, text, 8);
        getToolbarButton('code').click();

        assert.ok(getValue().includes('<p>Call <code>the</code> method</p>'), getValue());

        getToolbarButton('code').click();

        assert.ok(!getValue().includes('<code>'), getValue());
        assert.equal(getEditor().querySelector('p').textContent, 'Call the method');
    });

    it('does nothing when the selection spans paragraphs', () => {
        const [first, second] = getEditor().querySelectorAll('p');
        select(first.firstChild, 0, second.firstChild, 2);
        getToolbarButton('code').click();

        assert.equal(getEditor().querySelector('code'), null);
    });

    it('does nothing without selected text', () => {
        select(getEditor().querySelector('p').firstChild, 2);
        getToolbarButton('code').click();

        assert.equal(getEditor().querySelector('code'), null);
    });
});

describe('HtmlEditor code block', () => {
    beforeEach(async () => {
        await render('<p>first &lt;line&gt;</p><p>second</p><p>after</p>');
    });

    it('turns the selected paragraphs into one block and back', () => {
        const [first, second] = getEditor().querySelectorAll('p');
        select(first.firstChild, 0, second.firstChild, 3);
        getToolbarButton('codeBlock').click();

        assert.ok(getValue().startsWith('<pre><code>first &lt;line&gt;\nsecond</code></pre>'), getValue());
        assert.ok(getValue().includes('<p>after</p>'));

        getToolbarButton('codeBlock').click();

        assert.equal(getEditor().querySelector('pre'), null);
        assert.ok(getValue().startsWith('<p>first &lt;line&gt;</p><p>second</p>'), getValue());
    });

    it('does not convert an image', () => {
        getEditor().innerHTML = '<p><img src="a.png">text</p>';
        select(getEditor().querySelector('p').lastChild, 1);
        getToolbarButton('codeBlock').click();

        assert.equal(getEditor().querySelector('pre'), null);
    });

    it('adds a new line on Enter and leaves the block on Ctrl+Enter', () => {
        select(getEditor().querySelector('p').firstChild, 0);
        getToolbarButton('codeBlock').click();
        const code = getEditor().querySelector('code');
        select(code.firstChild, code.textContent.length);

        assert.equal(press({ key: 'Enter' }).defaultPrevented, true);
        assert.equal(getEditor().querySelector('pre').textContent, 'first <line>\n\n');

        press({ key: 'Enter', ctrlKey: true });

        assert.equal(getEditor().querySelector('pre').nextElementSibling.outerHTML, '<p><br></p>');
    });

    it('leaves Enter alone outside a code block', () => {
        select(getEditor().querySelector('p').firstChild, 1);

        assert.equal(press({ key: 'Enter' }).defaultPrevented, false);
    });

    it('pastes plain text into a code block', () => {
        select(getEditor().querySelector('p').firstChild, 0);
        getToolbarButton('codeBlock').click();
        const code = getEditor().querySelector('code');
        select(code.firstChild, 0);
        const event = new window.Event('paste', { bubbles: true, cancelable: true });
        event.clipboardData = {
            types: ['text/plain', 'text/html'],
            getData: type => (type === 'text/plain' ? 'if (a) {\r\n    b();\r\n}\r\n' : '<div>formatted</div>'),
        };
        getEditor().querySelector('code').dispatchEvent(event);

        assert.equal(event.defaultPrevented, true);
        assert.ok(getEditor().querySelector('pre').textContent.startsWith('if (a) {\n    b();\n}\n'));
        assert.ok(!getValue().includes('formatted'));
    });
});

describe('HtmlEditor code tools', () => {
    it('does not replace everything when the selection is the whole editor', async () => {
        await render('<p>First</p><p>Second</p>');
        select(getEditor(), 0, getEditor(), 2);
        getToolbarButton('code').click();

        assert.equal(getEditor().innerHTML, '<p>First</p><p>Second</p>');
    });

    it('does not drop links', async () => {
        await render('<p>See <a href="/a">this</a> page</p>');
        const paragraph = getEditor().querySelector('p');
        select(paragraph, 0, paragraph, 3);

        getToolbarButton('code').click();
        getToolbarButton('codeBlock').click();

        assert.ok(getEditor().querySelector('a'));
        assert.equal(getEditor().querySelector('code, pre'), null);
    });

    it('does not flatten lists or tables', async () => {
        await render(`<ul><li>one</li></ul>${table}`);
        select(getEditor().querySelector('li').firstChild, 1);
        getToolbarButton('codeBlock').click();
        select(getCells()[0].firstChild, 0);
        getToolbarButton('codeBlock').click();

        assert.equal(getEditor().querySelector('pre'), null);
    });

    it('replaces non-breaking spaces', async () => {
        await render('<p>a&nbsp;&nbsp;b</p>');
        select(getEditor().querySelector('p').firstChild, 0);
        getToolbarButton('codeBlock').click();

        assert.equal(getEditor().querySelector('pre').textContent, 'a  b');
    });
});

describe('HtmlEditor format list', () => {
    it('leaves a code block alone', async () => {
        await render('<pre><code>a\nb</code></pre>');
        const commands = [];
        const original = document.execCommand;
        document.execCommand = command => commands.push(command);
        select(getEditor().querySelector('code').firstChild, 1);

        document.querySelector('[data-action="format"][data-option="p"]').click();

        assert.deepEqual(commands, []);
        document.execCommand = original;
    });
});

describe('HtmlEditor table menu', () => {
    beforeEach(async () => {
        await render(`<p>Intro</p>${table}`);
        select(getCells()[2].firstChild, 0);
    });

    it('enables the actions that apply to the selection', () => {
        document.querySelector('.wysi-table-toggle').click();

        assert.equal(getTableButton('insert').disabled, true);
        assert.equal(getTableButton('rowBelow').disabled, false);

        document.body.click();
        assert.equal(document.querySelector('.wysi-table-menu').hidden, true);

        select(getEditor().querySelector('p').firstChild, 0);
        document.querySelector('.wysi-table-toggle').click();

        assert.equal(getTableButton('insert').disabled, false);
        assert.equal(getTableButton('rowBelow').disabled, true);
    });

    it('closes with Escape', () => {
        document.querySelector('.wysi-table-toggle').click();
        getTableButton('insert').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

        assert.equal(document.querySelector('.wysi-table-menu').hidden, true);
    });

    it('should close when Escape is pressed in the editing area', () => {
        document.querySelector('.wysi-table-toggle').click();
        const event = new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });

        getEditor().dispatchEvent(event);

        assert.equal(document.querySelector('.wysi-table-menu').hidden, true);
        assert.equal(event.defaultPrevented, true);
    });

    it('should move focus from the menu to its button when Escape closes it', () => {
        document.querySelector('.wysi-table-toggle').click();
        const input = document.querySelector('[data-table-rows]');
        input.focus();

        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

        assert.equal(document.activeElement, document.querySelector('.wysi-table-toggle'));
    });

    it('should leave Escape alone when the menu is closed', () => {
        const event = new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });

        getEditor().dispatchEvent(event);

        assert.equal(event.defaultPrevented, false);
    });

    it('inserts a table of the chosen size with Enter, replacing an empty paragraph', () => {
        getEditor().innerHTML = '<p><br></p>';
        select(getEditor().querySelector('p'), 0);
        document.querySelector('.wysi-table-toggle').click();
        document.querySelector('[data-table-rows]').value = '2';
        const columns = document.querySelector('[data-table-columns]');
        columns.value = '2';
        const event = new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
        columns.dispatchEvent(event);

        assert.equal(event.defaultPrevented, true);
        assert.equal(getValue(), '<table><thead><tr><th><br></th><th><br></th></tr></thead><tbody><tr><td><br></td><td><br></td></tr></tbody></table>');
    });

    it('adds rows below, keeping alignment', () => {
        runTable('rowBelow');

        assert.deepEqual(getRows(), ['A|B', '1|2', '|', '|4']);
        assert.equal(getEditor().querySelectorAll('tbody tr')[1].cells[1].getAttribute('align'), 'right');
    });

    it('adds a row above, but never above the header', () => {
        runTable('rowAbove');
        assert.deepEqual(getRows(), ['A|B', '|', '1|2', '|4']);

        select(getCells()[0].firstChild, 0);
        runTable('rowAbove');
        assert.equal(getRows().length, 4);

        runTable('rowBelow');
        assert.deepEqual(getRows(), ['A|B', '|', '|', '1|2', '|4']);
    });

    it('adds columns on both sides', () => {
        runTable('columnLeft');
        select(getEditor().querySelector('tbody td:last-child').firstChild, 0);
        runTable('columnRight');

        assert.deepEqual(getRows(), ['|A|B|', '|1|2|', '||4|']);
        assert.equal(getEditor().querySelector('thead tr').cells[3].nodeName, 'TH');
    });

    it('aligns a column', () => {
        runTable('alignCenter');

        assert.ok([...getEditor().querySelectorAll('tr')].every(row => row.cells[0].getAttribute('align') === 'center'));
    });

    it('deletes rows, making the next row the header when needed', () => {
        select(getCells()[0].firstChild, 0);
        runTable('deleteRow');

        assert.deepEqual(getRows(), ['1|2', '|4']);
        assert.equal(getEditor().querySelector('thead th').textContent, '1');
        assert.equal(getEditor().querySelectorAll('tbody tr').length, 1);
    });

    it('deletes columns, and the table with its last column', () => {
        runTable('deleteColumn');
        assert.deepEqual(getRows(), ['B', '2', '4']);

        select(getCells()[0].firstChild, 0);
        runTable('deleteColumn');
        assert.equal(getEditor().querySelector('table'), null);
    });

    it('asks before deleting the table', async () => {
        runTable('deleteTable');
        assert.ok(getEditor().querySelector('table'));
        assert.ok(document.querySelector('dialog').textContent.includes('Delete this table?'));

        document.querySelector('dialog button[value="ok"]').click();
        await tick();

        assert.equal(getEditor().querySelector('table'), null);
    });

    it('disables row and column actions for merged cells', () => {
        getCells()[0].setAttribute('colspan', '2');
        document.querySelector('.wysi-table-toggle').click();

        assert.equal(getTableButton('columnLeft').disabled, true);
        assert.equal(getTableButton('deleteTable').disabled, false);
    });
});

describe('HtmlEditor table keys and paste', () => {
    beforeEach(async () => {
        await render(table);
    });

    it('moves between cells with Tab, adding a row at the end', () => {
        select(getCells()[0].firstChild, 0);
        press({ key: 'Tab' });
        assert.ok(getCells()[1].contains(document.getSelection().anchorNode));

        press({ key: 'Tab', shiftKey: true });
        assert.ok(getCells()[0].contains(document.getSelection().anchorNode));

        select(getCells()[5].firstChild, 0);
        press({ key: 'Tab' });
        assert.equal(getRows().length, 4);
        assert.ok(getCells()[6].contains(document.getSelection().anchorNode));
    });

    it('adds a line within a cell on Enter and leaves the table on Ctrl+Enter', () => {
        select(getCells()[2].firstChild, 1);
        assert.equal(press({ key: 'Enter' }).defaultPrevented, true);
        assert.equal(getCells()[2].innerHTML, '1<br><br>');

        press({ key: 'Enter', ctrlKey: true });
        assert.equal(getEditor().querySelector('table').nextElementSibling.outerHTML, '<p><br></p>');
    });

    it('does not change a selection that crosses cells', () => {
        select(getCells()[0].firstChild, 0, getCells()[1].firstChild, 1);
        const before = getEditor().innerHTML;

        for (const inputType of ['insertText', 'deleteContentForward', 'deleteByCut']) {
            const event = new window.Event('beforeinput', { bubbles: true, cancelable: true });
            event.inputType = inputType;
            getEditor().dispatchEvent(event);
            assert.equal(event.defaultPrevented, true, inputType);
        }
        assert.equal(press({ key: 'Enter' }).defaultPrevented, true);
        assert.equal(paste({ 'text/plain': 'x' }).defaultPrevented, true);
        assert.equal(getEditor().innerHTML, before);
    });

    it('pastes only text, links and basic formatting into a cell', () => {
        select(getCells()[2].firstChild, 1);
        paste({
            'text/html': '<style>p {}</style><p class="x"><b>bold</b> <a href="/a" onclick="x()">link</a></p>'
              + '<table><tr><td><a href="javascript:alert(1)">bad</a></td></tr></table>',
        });

        assert.equal(getCells()[2].innerHTML, '1<strong>bold</strong> <a href="/a">link</a><br><a>bad</a>');
        assert.equal(getEditor().querySelectorAll('table').length, 1);
    });

    it('pastes plain text lines into a cell', () => {
        select(getCells()[2].firstChild, 1);
        paste({ 'text/plain': 'a <b>\r\nc' });

        assert.equal(getCells()[2].innerHTML, '1a &lt;b&gt;<br>c');
    });

    it('ignores a paste with nothing usable into a cell', () => {
        select(getCells()[2].firstChild, 0, getCells()[2].firstChild, 1);

        assert.equal(paste({ Files: '' }).defaultPrevented, true);
        assert.equal(getCells()[2].textContent, '1');
    });
});
