/**
 * Unit tests for the editor's code and quote tools.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import setupDom from '../../testUtils/setupDom.js';

// Setup jsdom first
await setupDom();

const { getPlainText, getSelectedBlocks, toggleInlineCode } = await import('../../../src/utils/editor/blockTools.js');

/**
 * Renders content and returns the element holding it.
 * @param {string} html Content to render.
 * @returns {HTMLElement} Container element.
 */
function render(html) {
    document.body.innerHTML = `<div>${html}</div>`;
    return document.body.firstChild;
}

describe('editor block tools', () => {
    it('reads text with a line for each break and block', () => {
        const container = render('<p>a&nbsp;b<br>c</p><ul><li>d</li><li>e</li></ul>');

        assert.equal(getPlainText(container), 'a b\nc\nd\ne');
    });

    it('treats an end position in the container as exclusive', () => {
        const container = render('<p>a</p><p>b</p><p>c</p>');
        const range = document.createRange();
        range.setStart(container, 0);
        range.setEnd(container, 2);

        assert.deepEqual(getSelectedBlocks(range, container).map(x => x.textContent), ['a', 'b']);
    });

    it('includes a last block that is selected up to the start of formatting inside it', () => {
        const container = render('<p>a</p><p>b <strong>c</strong></p><p>d</p>');
        const range = document.createRange();
        range.setStart(container.firstChild.firstChild, 0);
        range.setEnd(container.querySelector('strong').firstChild, 0);

        assert.equal(getSelectedBlocks(range, container).length, 2);

        range.setEnd(container.lastChild.firstChild, 0);
        assert.equal(getSelectedBlocks(range, container).length, 2);
    });

    it('does not turn text across a line break into inline code', () => {
        const container = render('<p>alpha<br>beta</p>');
        const paragraph = container.firstChild;
        const range = document.createRange();
        range.selectNodeContents(paragraph);
        document.getSelection().removeAllRanges();
        document.getSelection().addRange(range);

        toggleInlineCode(container);

        assert.equal(container.innerHTML, '<p>alpha<br>beta</p>');
    });
});
