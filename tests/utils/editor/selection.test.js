/**
 * Unit tests for the editor selection helpers.
 */

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import setupDom from '../../testUtils/setupDom.js';

// Setup jsdom first
await setupDom();

const { applyEdit, closestInEditor, contentChanged, crossesCells, getEditorRange, insertAtRange, placeCaretAtEnd, setRange }
    = await import('../../../src/utils/editor/selection.js');

const getEditor = () => document.getElementById('editor');
const getCells = () => getEditor().querySelectorAll('td');

/**
 * Creates and selects a range.
 * @param {Node} start Node where the selection starts.
 * @param {number} startOffset Position in the start node.
 * @param {Node} [end] Node where the selection ends.
 * @param {number} [endOffset] Position in the end node.
 * @returns {Range} The selected range.
 */
function select(start, startOffset, end = start, endOffset = startOffset) {
    const range = document.createRange();
    range.setStart(start, startOffset);
    range.setEnd(end, endOffset);
    setRange(range);
    return range;
}

describe('editor selection', () => {
    beforeEach(() => {
        document.body.innerHTML = '<div><p id="outside">out</p><div id="editor"><p>text</p>'
          + '<table><tbody><tr><td>one</td><td>two<br></td></tr></tbody></table></div></div>';
    });

    it('finds ancestors only within the editor', () => {
        const text = getEditor().querySelector('p').firstChild;

        assert.equal(closestInEditor(text, 'p', getEditor()), text.parentElement);
        assert.equal(closestInEditor(text, 'div', getEditor()), null);
    });

    it('ignores a selection outside the editor', () => {
        select(document.getElementById('outside').firstChild, 1);

        assert.equal(getEditorRange(getEditor()), null);
        assert.equal(getEditorRange(null), null);
    });

    it('knows when a selection crosses the edge of a cell', () => {
        const [first, second] = getCells();
        const paragraph = getEditor().querySelector('p');

        assert.equal(crossesCells(getEditor(), select(first.firstChild, 0, first.firstChild, 2)), false);
        assert.equal(crossesCells(getEditor(), select(first.firstChild, 0, second.firstChild, 2)), true);
        assert.equal(crossesCells(getEditor(), select(paragraph.firstChild, 0, first.firstChild, 2)), false);
        assert.equal(crossesCells(getEditor(), null), false);
    });

    it('places the caret before a trailing line break', () => {
        placeCaretAtEnd(getCells()[1]);

        assert.equal(document.getSelection().anchorNode, getCells()[1]);
        assert.equal(document.getSelection().anchorOffset, 1);
    });

    it('places the caret next to images, checkboxes and rules rather than inside them', () => {
        getEditor().innerHTML = '<p>a<img src="a.png"></p><hr>';
        const [paragraph, rule] = getEditor().children;

        placeCaretAtEnd(paragraph);
        assert.equal(document.getSelection().anchorNode, paragraph);
        assert.equal(document.getSelection().anchorOffset, 2);

        placeCaretAtEnd(rule);
        assert.equal(document.getSelection().anchorNode, getEditor());
        assert.equal(document.getSelection().anchorOffset, 2);
    });

    it('replaces the selection and places the caret after it', () => {
        const text = getEditor().querySelector('p').firstChild;

        insertAtRange(select(text, 1, text, 3), document.createTextNode('-'));

        assert.equal(getEditor().querySelector('p').textContent, 't-t');
        assert.equal(document.getSelection().isCollapsed, true);
    });

    it('raises an input event after making a change', () => {
        let content;
        getEditor().addEventListener('input', () => {
            content = getEditor().innerHTML;
        });

        applyEdit(getEditor(), () => {
            getEditor().innerHTML = '<p>changed</p>';
        });

        assert.equal(content, '<p>changed</p>');
    });

    it('raises an input event when content changes', () => {
        let raised = false;
        getEditor().addEventListener('input', () => {
            raised = true;
        });

        contentChanged(getEditor());

        assert.equal(raised, true);
    });
});
