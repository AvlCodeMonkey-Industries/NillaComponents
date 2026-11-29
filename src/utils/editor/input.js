/**
 * Keyboard and paste handling for code blocks, quotes and table cells.
 */

import { getPlainText } from './blockTools.js';
import { isUnboldWrapper, LineElements } from './elements.js';
import { applyEdit, closestInEditor, crossesCells, getEditorRange, insertAtRange, placeCaret, placeCaretAtEnd, setRange } from './selection.js';
import { runTableAction } from './tableTools.js';

/**
 * Elements that can be kept when pasting into a table cell, and the element each becomes.
 * @readonly
 * @enum {string}
 */
const CellElements = Object.freeze({
    A: 'a',
    B: 'strong',
    BR: 'br',
    CODE: 'code',
    DEL: 's',
    EM: 'em',
    I: 'em',
    S: 's',
    STRIKE: 's',
    STRONG: 'strong',
});

/**
 * Pasted elements that start a new line in a table cell.
 * @type {string}
 */
const PastedBlockSelector = `${LineElements}, div, td, th`;

/**
 * Insert a new line inside the element the caret is in.
 * @param {HTMLElement} editor Editable region.
 * @param {Range} range Selected range.
 * @param {HTMLElement} container Code block or table cell.
 * @param {() => Node} createLine Creates the node that ends a line.
 */
function insertNewLine(editor, range, container, createLine) {
    applyEdit(editor, () => {
        const line = createLine();
        insertAtRange(range, line);
        // new lines at the very end only show up if something follows them
        const rest = document.createRange();
        rest.setStartAfter(line);
        rest.setEnd(container, container.childNodes.length);
        if (!rest.toString() && !rest.cloneContents().querySelector('br')) {
            line.parentNode.insertBefore(createLine(), line.nextSibling);
        }
    });
}

/**
 * Handle the Enter key in code blocks, quotes and tables. Ctrl+Enter or Cmd+Enter leaves them.
 * @param {KeyboardEvent} event Key down event.
 * @param {HTMLElement} editor Editable region.
 * @param {Range} range Selected range.
 */
function handleEnter(event, editor, range) {
    if (crossesCells(editor, range) && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        return;
    }

    const pre = closestInEditor(range.startContainer, 'pre', editor);
    const cell = closestInEditor(range.startContainer, 'td, th', editor);

    if (event.ctrlKey || event.metaKey) {
        const container = cell?.closest('table') ?? pre ?? closestInEditor(range.startContainer, 'blockquote', editor);
        if (container) {
            event.preventDefault();
            applyEdit(editor, () => {
                const paragraph = document.createElement('p');
                paragraph.appendChild(document.createElement('br'));
                container.after(paragraph);
                placeCaret(paragraph, 0);
            });
        }
    } else if (pre) {
        event.preventDefault();
        insertNewLine(editor, range, pre, () => document.createTextNode('\n'));
    } else if (cell && !closestInEditor(range.startContainer, 'li', editor)) {
        event.preventDefault();
        insertNewLine(editor, range, cell, () => document.createElement('br'));
    }
}

/**
 * Move between table cells with Tab and Shift+Tab. Tab in the last cell adds a row, unless that row is empty.
 * @param {KeyboardEvent} event Key down event.
 * @param {HTMLElement} editor Editable region.
 * @param {Range} range Selected range.
 */
function handleTab(event, editor, range) {
    const cell = closestInEditor(range.startContainer, 'td, th', editor);
    if (!cell) {
        return;
    }
    const table = cell.closest('table');
    const cells = [...table.querySelectorAll('td, th')].filter(x => x.closest('table') === table);
    const next = cells[cells.indexOf(cell) + (event.shiftKey ? -1 : 1)];
    if (next) {
        event.preventDefault();
        placeCaretAtEnd(next);
    } else if (!event.shiftKey && cell.parentElement.textContent.trim()) {
        const rowCount = table.rows.length;
        const rowIndex = cell.parentElement.rowIndex;
        runTableAction(editor, 'rowBelow');
        // merged tables don't get new rows, so Tab is left to move focus on
        if (table.rows.length > rowCount) {
            event.preventDefault();
            placeCaret(table.rows[rowIndex + 1].cells[0], 0);
        }
    }
}

/**
 * Handle keys the browser would get wrong in code blocks, quotes and tables.
 * @param {KeyboardEvent} event Key down event.
 * @param {HTMLElement} editor Editable region.
 */
export function handleEditorKeydown(event, editor) {
    if (event.isComposing) {
        return;
    }

    const key = event.key.toLowerCase();
    const range = getEditorRange(editor);
    if (!range) {
        return;
    }
    if (key === 'enter') {
        handleEnter(event, editor, range);
    } else if (key === 'tab') {
        handleTab(event, editor, range);
    }
}

/**
 * Handle changes the browser is about to make, whether from typing, cutting, dropping, or the edit menu.
 * @param {InputEvent} event Before input event.
 * @param {HTMLElement} editor Editable region.
 */
export function handleEditorBeforeInput(event, editor) {
    if (/^(insert|delete)/.test(event.inputType) && crossesCells(editor, getEditorRange(editor))) {
        event.preventDefault();
    }
}

/**
 * Get the nearest sibling that isn't a comment.
 * @param {Node} node Node to start from.
 * @param {'previousSibling'|'nextSibling'} direction Direction to look in.
 * @returns {Node|null} Sibling, or null.
 */
function getSibling(node, direction) {
    let sibling = node[direction];
    while (sibling?.nodeType === 8) {
        sibling = sibling[direction];
    }
    return sibling;
}

/**
 * Check whether a pasted node sits on the same line as its neighbors.
 * @param {Node|null} node Node to check.
 * @returns {boolean} True for text and inline elements.
 */
function isInline(node) {
    return !!node && (node.nodeType === 3 || (node.nodeType === 1 && !node.matches(`${PastedBlockSelector}, br, table, ul, ol, tbody`)));
}

/**
 * Check whether the last thing in the pasted content is a line break.
 * @param {Node} node Content to check.
 * @returns {boolean} True if it ends with a line break.
 */
function endsWithBreak(node) {
    for (let child = node.lastChild; child; child = child.previousSibling) {
        if (child.nodeName === 'BR') {
            return true;
        }
        if (child.textContent) {
            return child.nodeType === 1 && endsWithBreak(child);
        }
    }
    return false;
}

/**
 * Start a new line in the pasted content, unless it's empty or already on a new line.
 * @param {Node} target Node to add the line break to.
 * @param {DocumentFragment} root All of the pasted content.
 */
function addLineBreak(target, root) {
    if (root.textContent && !endsWithBreak(root)) {
        target.appendChild(document.createElement('br'));
    }
}

/**
 * Copy pasted text, dropping line breaks that are only source formatting.
 * @param {Text} node Pasted text.
 * @param {Node} target Node to add the copy to.
 */
function copyText(node, target) {
    const text = node.nodeValue;
    // line breaks between blocks are formatting, but between words they're a space
    const isFormatting = !text.trim() && text.includes('\n')
      && !(isInline(getSibling(node, 'previousSibling')) && isInline(getSibling(node, 'nextSibling')));
    if (!isFormatting) {
        target.appendChild(document.createTextNode(text.replace(/[\r\n]+/g, ' ')));
    }
}

/**
 * Copy a pasted element, keeping it only if it's a link or basic formatting. Its content is kept either way.
 * @param {Element} element Pasted element.
 * @param {Node} target Node to add the copy to.
 * @param {DocumentFragment} root All of the copied content.
 */
function copyElement(element, target, root) {
    const tag = isUnboldWrapper(element) ? undefined : CellElements[element.nodeName];
    if (!tag) {
        copyCellContent(element, target, root);
        return;
    }

    const copy = document.createElement(tag);
    const href = element.getAttribute('href');
    if (tag === 'a' && href && !/^\s*(javascript|data|vbscript):/i.test(href)) {
        copy.setAttribute('href', href);
    }
    // added before its content, so line breaks inside it can see what came earlier
    target.appendChild(copy);
    copyCellContent(element, copy, root);
    if (tag !== 'br' && !copy.hasChildNodes()) {
        copy.remove();
    }
}

/**
 * Copy pasted content, keeping only what fits in a table cell: text, line breaks, links and basic formatting.
 * @param {Node} source Pasted content.
 * @param {Node} target Node to add the copy to.
 * @param {DocumentFragment} root All of the copied content.
 */
function copyCellContent(source, target, root) {
    source.childNodes.forEach((child) => {
        if (child.nodeType === 3) {
            copyText(child, target);
        } else if (child.nodeType === 1 && !child.matches('style, script, title, meta')) {
            const isBlock = child.matches(PastedBlockSelector);
            if (isBlock) {
                addLineBreak(target, root);
            }
            copyElement(child, target, root);
            const next = getSibling(child, 'nextSibling');
            if (isBlock && isInline(next) && next.textContent.trim()) {
                addLineBreak(target, root);
            }
        }
    });
}

/**
 * Build the content to insert into a table cell from the clipboard.
 * @param {DataTransfer} clipboardData Clipboard content.
 * @returns {DocumentFragment} Content to insert.
 */
function getCellFragment(clipboardData) {
    const fragment = document.createDocumentFragment();
    const html = clipboardData.getData('text/html');
    if (html) {
        const template = document.createElement('template');
        template.innerHTML = html.trim();
        copyCellContent(template.content, fragment, fragment);
        return fragment;
    }

    const text = clipboardData.getData('text/plain');
    if (text) {
        text.split(/\r\n?|\n/).forEach((line, index) => {
            if (index) {
                fragment.appendChild(document.createElement('br'));
            }
            fragment.appendChild(document.createTextNode(line));
        });
    }
    return fragment;
}

/**
 * Move a caret at the end of inline code out of it, since what's pasted there is meant to follow the code.
 * @param {HTMLElement} editor Editable region.
 * @param {Range} range Selected range.
 */
function leaveInlineCode(editor, range) {
    const code = closestInEditor(range.startContainer, 'code', editor);
    if (!code || !range.collapsed || closestInEditor(code, 'pre', editor)) {
        return;
    }
    const rest = document.createRange();
    rest.setStart(range.startContainer, range.startOffset);
    rest.setEnd(code, code.childNodes.length);
    if (!rest.toString()) {
        range.setStartAfter(code);
        range.collapse(true);
        setRange(range);
    }
}

/**
 * Handle pasting into code and table cells, where pasted formatting doesn't fit.
 * @param {ClipboardEvent} event Paste event.
 * @param {HTMLElement} editor Editable region.
 * @returns {boolean} True if the paste was handled.
 */
export function handleEditorPaste(event, editor) {
    const range = getEditorRange(editor);
    if (!range) {
        return false;
    }
    if (crossesCells(editor, range)) {
        event.preventDefault();
        return true;
    }

    leaveInlineCode(editor, range);

    let content;
    if (closestInEditor(range.startContainer, 'pre, code', editor)) {
        const text = event.clipboardData.getData('text/plain');
        content = text && document.createTextNode(getPlainText(document.createTextNode(text)).replace(/\r\n?/g, '\n'));
    } else if (closestInEditor(range.startContainer, 'td, th', editor)) {
        const fragment = getCellFragment(event.clipboardData);
        content = fragment.hasChildNodes() && fragment;
    } else {
        return false;
    }

    event.preventDefault();
    // nothing usable on the clipboard, such as an image, leaves the selection alone
    if (content) {
        applyEdit(editor, () => insertAtRange(range, content));
    }
    return true;
}
