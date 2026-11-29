/**
 * Selection helpers shared by the HTML editor tools.
 */

/**
 * Find the closest element matching a selector, without leaving the editable region.
 * @param {Node} node Node to start from.
 * @param {string} selector Selector to match.
 * @param {HTMLElement} editor Editable region.
 * @returns {HTMLElement|null} Matching element, or null.
 */
export function closestInEditor(node, selector, editor) {
    const element = node.nodeType === 1 ? node : node.parentElement;
    const match = element?.closest(selector);
    return match && match !== editor && editor.contains(match) ? match : null;
}

/**
 * Get the selected range if it's inside the editable region.
 * @param {HTMLElement} editor Editable region.
 * @returns {Range|null} Selected range, or null.
 */
export function getEditorRange(editor) {
    const selection = document.getSelection();
    if (!editor || !selection?.rangeCount) {
        return null;
    }
    const range = selection.getRangeAt(0);
    return editor.contains(range.startContainer) && editor.contains(range.endContainer) ? range : null;
}

/**
 * Replace the current selection.
 * @param {Range} range Range to select.
 */
export function setRange(range) {
    const selection = document.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
}

/**
 * Place the caret.
 * @param {Node} node Node to place the caret in.
 * @param {number} offset Position within the node.
 */
export function placeCaret(node, offset) {
    const range = document.createRange();
    range.setStart(node, offset);
    range.collapse(true);
    setRange(range);
}

/**
 * Place the caret after the last thing in an element, but before a trailing line break.
 * @param {Node} node Element to place the caret in.
 */
export function placeCaretAtEnd(node) {
    // these can't hold the caret, so it goes next to them instead
    const isEmptyElement = x => !!x?.matches?.('br, img, input, hr');
    if (isEmptyElement(node)) {
        placeCaret(node.parentNode, Array.prototype.indexOf.call(node.parentNode.childNodes, node) + 1);
        return;
    }

    let target = node;
    while (target.lastChild && !isEmptyElement(target.lastChild)) {
        target = target.lastChild;
    }
    if (target.nodeType === 3) {
        placeCaret(target, target.nodeValue.length);
    } else {
        placeCaret(target, target.childNodes.length - (target.lastChild?.nodeName === 'BR' ? 1 : 0));
    }
}

/**
 * Replace the selection with a node and place the caret after it.
 * @param {Range} range Selected range.
 * @param {Node} node Node to insert, which may be a fragment.
 */
export function insertAtRange(range, node) {
    const last = node.nodeType === 11 ? node.lastChild : node;
    range.deleteContents();
    range.insertNode(node);
    if (last) {
        const caret = document.createRange();
        caret.setStartAfter(last);
        caret.collapse(true);
        setRange(caret);
    }
}

/**
 * Check whether a selection starts in one table cell and ends in another. Changing it would break the table.
 * @param {HTMLElement} editor Editable region.
 * @param {Range|null} range Selected range.
 * @returns {boolean} True if the selection goes from one cell to another.
 */
export function crossesCells(editor, range) {
    if (!range) {
        return false;
    }
    const start = closestInEditor(range.startContainer, 'td, th', editor);
    const end = closestInEditor(range.endContainer, 'td, th', editor);
    return !!start && !!end && start !== end;
}

/**
 * Tell the editor its content changed, so the textarea gets updated.
 * @param {HTMLElement} editor Editable region.
 */
export function contentChanged(editor) {
    editor.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * Change the content directly, then tell the editor about it.
 * @param {HTMLElement} editor Editable region.
 * @param {() => void} change Makes the change.
 */
export function applyEdit(editor, change) {
    change();
    contentChanged(editor);
}
