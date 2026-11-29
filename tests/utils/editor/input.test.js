/**
 * Unit tests for the editor's keyboard and paste handling.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import setupDom from '../../testUtils/setupDom.js';

// Setup jsdom first
await setupDom();

const { handleEditorKeydown, handleEditorPaste } = await import('../../../src/utils/editor/input.js');

const table = '<table><tbody><tr><td>x</td><td>y</td></tr><tr><td>z</td><td>w</td></tr></tbody></table>';
const merged = '<table><tbody><tr><td colspan="2">x</td></tr><tr><td>z</td><td>w</td></tr></tbody></table>';

/**
 * Renders content and places the caret at the end of a cell.
 * @param {string} html Content to render.
 * @param {number} cell Position of the cell.
 * @returns {HTMLElement} Editor element.
 */
function render(html, cell = 0) {
    document.body.innerHTML = `<div>${html}</div>`;
    const editor = document.body.firstChild;
    const text = editor.querySelectorAll('td')[cell].firstChild;
    const range = document.createRange();
    range.setStart(text, text.nodeValue.length);
    document.getSelection().removeAllRanges();
    document.getSelection().addRange(range);
    return editor;
}

/**
 * Pastes HTML into the first cell and returns the cell's content.
 * @param {string} html HTML on the clipboard.
 * @returns {string} Content of the cell.
 */
function pasteHtml(html) {
    const editor = render(table);
    handleEditorPaste({ clipboardData: { getData: type => (type === 'text/html' ? html : '') }, preventDefault: () => {
    } }, editor);
    return editor.querySelector('td').innerHTML;
}

describe('editor cell paste', () => {
    it('keeps the space between words on separate lines of source', () => {
        assert.equal(pasteHtml('<span>Hello</span>\n<span>world</span>'), 'xHello world');
    });

    it('ignores source formatting between blocks', () => {
        assert.equal(pasteHtml('<div>\n<p>one</p>\n<p>two</p>\n</div>'), 'xone<br>two');
    });

    it('starts a new line after a block', () => {
        assert.equal(pasteHtml('<p>one</p><span>two</span>'), 'xone<br>two');
    });

    it('does not make Google Docs content bold', () => {
        const html = '<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1"><p>one</p><p><b>two</b></p></b>';

        assert.equal(pasteHtml(html), 'xone<br><strong>two</strong>');
    });

    it('keeps line breaks inside formatting', () => {
        assert.equal(pasteHtml('<strong><p>one</p><p>two</p></strong>'), 'x<strong>one<br>two</strong>');
    });

    it('puts each pasted cell on its own line', () => {
        assert.equal(pasteHtml('<table><tr><td>Name</td>\n<td>Value</td></tr></table>'), 'xName<br>Value');
    });

    it('moves a caret at the end of inline code out of it', () => {
        const editor = render(table);
        editor.querySelector('td').innerHTML = '<code>x</code>';
        const range = document.createRange();
        range.setStart(editor.querySelector('code').firstChild, 1);
        document.getSelection().removeAllRanges();
        document.getSelection().addRange(range);

        handleEditorPaste({ clipboardData: { getData: type => (type === 'text/plain' ? 'y' : '') }, preventDefault: () => {
        } }, editor);

        assert.equal(editor.querySelector('td').innerHTML, '<code>x</code>y');
    });

    it('drops formatting that has no content', () => {
        assert.equal(pasteHtml('<a href="/a"><img src="a.png"></a>text'), 'xtext');
    });
});

describe('editor keys', () => {
    it('leaves Tab alone in the last cell of an empty row', () => {
        const editor = render('<table><tbody><tr><td> </td></tr></tbody></table>');
        const event = new window.KeyboardEvent('keydown', { key: 'Tab', cancelable: true });

        handleEditorKeydown(event, editor);

        assert.equal(event.defaultPrevented, false);
        assert.equal(editor.querySelectorAll('tr').length, 1);
    });

    it('leaves Tab alone in the last cell of a merged table', () => {
        const editor = render(merged, 2);
        const event = new window.KeyboardEvent('keydown', { key: 'Tab', cancelable: true });

        handleEditorKeydown(event, editor);

        assert.equal(event.defaultPrevented, false);
        assert.ok(editor.querySelectorAll('td')[2].contains(document.getSelection().anchorNode));
    });
});
