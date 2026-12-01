/**
 * Unit tests for the editor's table tools.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import setupDom from '../../testUtils/setupDom.js';

// Setup jsdom first
await setupDom();

const { insertTable, renderTableMenu, runTableAction } = await import('../../../src/utils/editor/tableTools.js');

/**
 * Renders content and places the caret at the start of the first match.
 * @param {string} html Content to render.
 * @param {string} selector Element to place the caret in.
 * @returns {HTMLElement} Editor element.
 */
function render(html, selector) {
    document.body.innerHTML = `<div>${html}</div>`;
    const editor = document.body.firstChild;
    const range = document.createRange();
    range.setStart(editor.querySelector(selector).firstChild, 0);
    document.getSelection().removeAllRanges();
    document.getSelection().addRange(range);
    return editor;
}

describe('editor table tools', () => {
    it('inserts a table when the selection starts in a quote and ends outside it', () => {
        const editor = render('<blockquote><p>quoted</p></blockquote><p>after</p>', 'blockquote p');
        document.getSelection().getRangeAt(0).setEnd(editor.lastChild.firstChild, 2);

        insertTable(editor, 1, 1);

        assert.equal(editor.querySelector('blockquote').nextElementSibling.nodeName, 'TABLE');
    });

    it('limits the size of a new table', () => {
        const editor = render('<p>text</p>', 'p');

        insertTable(editor, 500, 0);

        assert.equal(editor.querySelectorAll('tr').length, 20);
        assert.equal(editor.querySelector('tr').cells.length, 3);
    });

    it('deletes a column from an uneven table', () => {
        const html = '<table><tbody><tr><td>a</td><td>b</td></tr><tr><td>c</td></tr></tbody></table>';
        const editor = render(html, 'tr:last-child td');

        runTableAction(editor, 'deleteColumn');

        assert.equal(editor.innerHTML, '<table><tbody><tr><td>b</td></tr></tbody></table>');
    });

    it('builds a menu with translated labels', () => {
        const menu = renderTableMenu(label => `*${label}`);

        assert.equal(menu.querySelector('.wysi-table-toggle').title, '*editor.table');
        assert.equal(menu.querySelector('[data-table-action="rowAbove"]').textContent, '*editor.rowAbove');
        assert.equal(menu.querySelector('.wysi-table-size label').textContent, '*editor.rows');
        assert.ok(menu.querySelector('nilla-confirm [data-html-delete-table]'));
    });
});
