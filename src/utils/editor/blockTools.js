/**
 * Editor tools for inline code, code blocks and quotes.
 */

import { LineElements } from './elements.js';
import { applyEdit, closestInEditor, getEditorRange, placeCaretAtEnd, setRange } from './selection.js';

/**
 * Elements that start on their own line.
 * @type {string}
 */
const BlockSelector = `${LineElements}, ul, ol, hr, table`;

/**
 * Elements that inline code can sit inside of.
 * @type {string}
 */
const TextBlockSelector = 'p, h1, h2, h3, h4, h5, h6, li, td, th, blockquote';

/**
 * Content that would be lost by turning it into code.
 * @type {string}
 */
const UnconvertibleSelector = 'a, img, input';

/**
 * Get the text of a node, with a new line for each line break and block element.
 * Non-breaking spaces become normal spaces, since they break code that readers copy.
 * @param {Node} node Node to read.
 * @returns {string} Text of the node.
 */
export function getPlainText(node) {
    if (node.nodeType === 3) {
        return node.nodeValue.replaceAll('\u00a0', ' ');
    }
    if (node.nodeName === 'BR') {
        return '\n';
    }
    let text = '';
    node.childNodes.forEach((child) => {
        if (child.nodeType === 1 && child.matches(BlockSelector) && text && !text.endsWith('\n')) {
            text += '\n';
        }
        text += getPlainText(child);
    });
    return text;
}

/**
 * Get the direct children of a container that the selection touches.
 * @param {Range} range Selected range.
 * @param {HTMLElement} container Element whose children are wanted.
 * @returns {Node[]} Selected children.
 */
export function getSelectedBlocks(range, container) {
    const findChild = (node, offset) => {
        if (node === container) {
            return container.childNodes[Math.max(Math.min(offset, container.childNodes.length - 1), 0)];
        }
        let child = node;
        while (child.parentNode !== container) {
            child = child.parentNode;
        }
        return child;
    };

    const first = findChild(range.startContainer, range.startOffset);
    // end positions in the container point past the last selected child
    let last = findChild(range.endContainer, range.endContainer === container ? range.endOffset - 1 : range.endOffset);
    // selecting a whole line can end at the very start of the next one
    if (!range.collapsed && range.endContainer !== container && last !== first) {
        const selectedPart = document.createRange();
        selectedPart.setStart(last, 0);
        selectedPart.setEnd(range.endContainer, range.endOffset);
        if (!selectedPart.toString()) {
            last = last.previousSibling;
        }
    }
    if (!first) {
        return [];
    }

    const blocks = [first];
    while (blocks.at(-1) !== last && blocks.at(-1).nextSibling) {
        blocks.push(blocks.at(-1).nextSibling);
    }
    return blocks;
}

/**
 * Wrap the selected text in inline code, or remove the inline code around the selection.
 * @param {HTMLElement} editor Editable region.
 */
export function toggleInlineCode(editor) {
    const range = getEditorRange(editor);
    if (!range || closestInEditor(range.startContainer, 'pre', editor)) {
        return;
    }

    const existing = closestInEditor(range.startContainer, 'code', editor);
    if (existing) {
        applyEdit(editor, () => {
            const first = existing.firstChild;
            const last = existing.lastChild;
            existing.replaceWith(...existing.childNodes);
            if (first) {
                const selected = document.createRange();
                selected.setStartBefore(first);
                selected.setEndAfter(last);
                setRange(selected);
            }
        });
        return;
    }

    // inline code has to start and end in the same block, otherwise it would replace everything in between
    const block = closestInEditor(range.startContainer, TextBlockSelector, editor);
    const text = range.toString();
    if (!text || !block || block !== closestInEditor(range.endContainer, TextBlockSelector, editor)
      || range.cloneContents().querySelector(`${UnconvertibleSelector}, br`)) {
        return;
    }

    applyEdit(editor, () => {
        const code = document.createElement('code');
        code.textContent = text.replaceAll('\u00a0', ' ');
        range.deleteContents();
        range.insertNode(code);
        const selected = document.createRange();
        selected.selectNodeContents(code);
        setRange(selected);
    });
}

/**
 * Turn a code block back into a paragraph for each line.
 * @param {HTMLElement} editor Editable region.
 * @param {HTMLElement} pre Code block.
 */
function removeCodeBlock(editor, pre) {
    applyEdit(editor, () => {
        const paragraphs = getPlainText(pre).replace(/\n$/, '').split('\n').map((line) => {
            const paragraph = document.createElement('p');
            if (line) {
                paragraph.textContent = line;
            } else {
                paragraph.appendChild(document.createElement('br'));
            }
            return paragraph;
        });
        pre.replaceWith(...paragraphs);
        placeCaretAtEnd(paragraphs.at(-1));
    });
}

/**
 * Turn the selected paragraphs and headings into a code block, or turn the current code block back into paragraphs.
 * Lists, tables, links and images are left alone, since a code block can't hold them.
 * @param {HTMLElement} editor Editable region.
 */
export function toggleCodeBlock(editor) {
    const range = getEditorRange(editor);
    if (!range) {
        return;
    }

    const pre = closestInEditor(range.startContainer, 'pre', editor);
    if (pre) {
        removeCodeBlock(editor, pre);
        return;
    }

    const quote = closestInEditor(range.startContainer, 'blockquote', editor);
    const container = quote?.contains(range.endContainer) ? quote : editor;
    const blocks = getSelectedBlocks(range, container);
    const canConvert = block => block.nodeType === 3
      || (block.matches('p, h1, h2, h3, h4, h5, h6') && !block.querySelector(UnconvertibleSelector));
    if (!blocks.length || !blocks.every(canConvert)) {
        return;
    }

    applyEdit(editor, () => {
        const text = blocks.map(block => getPlainText(block).replace(/\n$/, '')).join('\n');
        const code = document.createElement('code');
        if (text) {
            code.textContent = text;
        } else {
            code.appendChild(document.createElement('br'));
        }
        const block = document.createElement('pre');
        block.appendChild(code);
        blocks[0].before(block);
        blocks.forEach(node => node.remove());
        placeCaretAtEnd(code);
    });
}

/**
 * Put the selected blocks in a quote, or take the content back out of the current quote.
 * @param {HTMLElement} editor Editable region.
 */
export function toggleQuote(editor) {
    const range = getEditorRange(editor);
    if (!range || closestInEditor(range.startContainer, 'table', editor)) {
        return;
    }

    const isInline = node => node.nodeType === 3 || !node.matches(BlockSelector);
    const quote = closestInEditor(range.startContainer, 'blockquote', editor);
    if (quote) {
        applyEdit(editor, () => {
            const content = [];
            let paragraph;
            [...quote.childNodes].forEach((node) => {
                if (!isInline(node)) {
                    paragraph = undefined;
                    content.push(node);
                } else if (paragraph || node.nodeType !== 3 || node.nodeValue.trim()) {
                    if (!paragraph) {
                        paragraph = document.createElement('p');
                        content.push(paragraph);
                    }
                    paragraph.appendChild(node);
                }
            });
            quote.replaceWith(...content);
            if (content.length) {
                placeCaretAtEnd(content.at(-1));
            }
        });
        return;
    }

    const blocks = getSelectedBlocks(range, editor);
    if (!blocks.length) {
        return;
    }
    applyEdit(editor, () => {
        const wrapper = document.createElement('blockquote');
        blocks[0].before(wrapper);
        let paragraph;
        blocks.forEach((node) => {
            if (isInline(node)) {
                if (!paragraph) {
                    paragraph = document.createElement('p');
                    wrapper.appendChild(paragraph);
                }
                paragraph.appendChild(node);
            } else {
                paragraph = undefined;
                wrapper.appendChild(node);
            }
        });
        placeCaretAtEnd(wrapper);
    });
}
