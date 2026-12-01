/**
 * Editor tools for creating and changing tables, and the toolbar menu that runs them.
 */

import { getSelectedBlocks } from './blockTools.js';
import { applyEdit, closestInEditor, getEditorRange, placeCaret, placeCaretAtEnd, setRange } from './selection.js';

/**
 * Largest number of rows or columns a new table can have.
 * @type {number}
 */
const MaxSize = 20;

/**
 * Number of rows and columns a new table starts with.
 * @type {number}
 */
const DefaultSize = 3;

/**
 * Actions in the table menu, in the order they're shown.
 * @readonly
 * @enum {string}
 */
const Actions = Object.freeze({
    rowAbove: 'Add row above',
    rowBelow: 'Add row below',
    columnLeft: 'Add column left',
    columnRight: 'Add column right',
    alignLeft: 'Align column left',
    alignCenter: 'Align column center',
    alignRight: 'Align column right',
    deleteRow: 'Delete row',
    deleteColumn: 'Delete column',
    deleteTable: 'Delete table',
});

/**
 * Actions that need every row to have the same cells.
 * @type {string[]}
 */
const GridActions = ['rowAbove', 'rowBelow', 'columnLeft', 'columnRight', 'alignLeft', 'alignCenter', 'alignRight', 'deleteRow', 'deleteColumn'];

/**
 * Selection each menu was opened with, since using the menu's inputs moves the selection out of the editor.
 * @type {WeakMap<HTMLElement, Range>}
 */
const savedRanges = new WeakMap();

/**
 * Create an empty cell.
 * @param {string} tag Either td or th.
 * @param {string|null} [align] Alignment of the column.
 * @returns {HTMLTableCellElement} New cell.
 */
function createCell(tag, align = null) {
    const cell = document.createElement(tag);
    if (align) {
        cell.setAttribute('align', align);
    }
    cell.appendChild(document.createElement('br'));
    return cell;
}

/**
 * Check whether a row is the header row of its table.
 * @param {HTMLTableRowElement} row Row to check.
 * @returns {boolean} True for the header row.
 */
function isHeaderRow(row) {
    return row === row.closest('table').rows[0]
      && (row.parentElement.nodeName === 'THEAD' || [...row.cells].every(cell => cell.nodeName === 'TH'));
}

/**
 * Check whether any cells in a table span more than one row or column.
 * @param {HTMLTableElement} table Table to check.
 * @returns {boolean} True if there are merged cells.
 */
function hasMergedCells(table) {
    return [...table.querySelectorAll('td, th')].some(cell => cell.colSpan > 1 || cell.rowSpan > 1);
}

/**
 * Find the cell, row and table the range starts in.
 * @param {HTMLElement} editor Editable region.
 * @param {Range|null} range Selected range.
 * @returns {{cell: HTMLTableCellElement, row: HTMLTableRowElement, table: HTMLTableElement}|null} Position in a table, or null.
 */
function getPosition(editor, range) {
    const cell = range && closestInEditor(range.startContainer, 'td, th', editor);
    return cell ? { cell, row: cell.parentElement, table: cell.closest('table') } : null;
}

/**
 * Insert a new table after the current block. The first row is the header.
 * @param {HTMLElement} editor Editable region.
 * @param {number} rowCount Number of rows.
 * @param {number} columnCount Number of columns.
 */
export function insertTable(editor, rowCount, columnCount) {
    const range = getEditorRange(editor);
    if (!range || closestInEditor(range.startContainer, 'table, pre', editor)) {
        return;
    }
    const clamp = value => Math.min(Math.max(Math.trunc(value) || DefaultSize, 1), MaxSize);
    const columns = clamp(columnCount);
    const createRow = (tag) => {
        const row = document.createElement('tr');
        row.append(...Array.from({ length: columns }, () => createCell(tag)));
        return row;
    };

    applyEdit(editor, () => {
        const table = document.createElement('table');
        table.createTHead().appendChild(createRow('th'));
        const bodyRows = Array.from({ length: clamp(rowCount) - 1 }, () => createRow('td'));
        if (bodyRows.length) {
            table.appendChild(document.createElement('tbody')).append(...bodyRows);
        }

        const quote = closestInEditor(range.startContainer, 'blockquote', editor);
        const block = getSelectedBlocks(range, quote?.contains(range.endContainer) ? quote : editor)[0];
        if (!block) {
            editor.appendChild(table);
        } else if (block.nodeName === 'P' && !block.textContent.trim() && !block.querySelector('img, input')) {
            block.replaceWith(table);
        } else {
            block.after(table);
        }
        placeCaret(table.rows[0].cells[0], 0);
    });
}

/**
 * Add a row above or below the current one. Nothing can go above the header row.
 * @param {HTMLElement} editor Editable region.
 * @param {boolean} below Add the row below the current one.
 */
function insertRow(editor, below) {
    const position = getPosition(editor, getEditorRange(editor));
    if (!position || (!below && isHeaderRow(position.row))) {
        return;
    }
    const { cell, row, table } = position;

    applyEdit(editor, () => {
        const newRow = document.createElement('tr');
        newRow.append(...[...row.cells].map(x => createCell('td', x.getAttribute('align'))));
        if (row.parentElement.nodeName === 'THEAD') {
            const body = table.tBodies[0] ?? table.appendChild(document.createElement('tbody'));
            body.prepend(newRow);
        } else if (below) {
            row.after(newRow);
        } else {
            row.before(newRow);
        }
        placeCaret(newRow.cells[Math.min(cell.cellIndex, newRow.cells.length - 1)], 0);
    });
}

/**
 * Add a column to the left or right of the current one.
 * @param {HTMLElement} editor Editable region.
 * @param {boolean} right Add the column to the right of the current one.
 */
function insertColumn(editor, right) {
    const position = getPosition(editor, getEditorRange(editor));
    if (!position) {
        return;
    }
    const { cell, row, table } = position;
    const index = cell.cellIndex;

    applyEdit(editor, () => {
        for (const x of table.rows) {
            const reference = x.cells[index];
            if (!reference) {
                x.appendChild(createCell(isHeaderRow(x) ? 'th' : 'td'));
            } else if (right) {
                reference.after(createCell(reference.nodeName.toLowerCase()));
            } else {
                reference.before(createCell(reference.nodeName.toLowerCase()));
            }
        }
        placeCaret(row.cells[right ? index + 1 : index], 0);
    });
}

/**
 * Set the alignment of the current column.
 * @param {HTMLElement} editor Editable region.
 * @param {string} align Either left, center or right.
 */
function alignColumn(editor, align) {
    const position = getPosition(editor, getEditorRange(editor));
    if (!position) {
        return;
    }

    applyEdit(editor, () => {
        // uses the align attribute because the content security policy blocks inline styles
        for (const row of position.table.rows) {
            row.cells[position.cell.cellIndex]?.setAttribute('align', align);
        }
    });
}

/**
 * Remove a table, leaving an empty paragraph to type in.
 * @param {HTMLTableElement} table Table to remove.
 */
function removeTable(table) {
    const paragraph = document.createElement('p');
    paragraph.appendChild(document.createElement('br'));
    table.replaceWith(paragraph);
    placeCaret(paragraph, 0);
}

/**
 * Remove table sections that no longer have any rows.
 * @param {HTMLTableElement} table Table to clean up.
 */
function removeEmptySections(table) {
    table.querySelectorAll('thead, tbody, tfoot').forEach((section) => {
        if (!section.querySelector('tr')) {
            section.remove();
        }
    });
}

/**
 * Delete the current row. Deleting the header row makes the next row the header.
 * @param {HTMLElement} editor Editable region.
 */
function deleteRow(editor) {
    const position = getPosition(editor, getEditorRange(editor));
    if (!position) {
        return;
    }
    const { row, table } = position;

    applyEdit(editor, () => {
        if (table.rows.length === 1) {
            removeTable(table);
            return;
        }

        const index = row.rowIndex;
        const wasHeader = isHeaderRow(row);
        row.remove();
        if (wasHeader) {
            const header = document.createElement('tr');
            header.append(...[...table.rows[0].cells].map((x) => {
                const cell = document.createElement('th');
                [...x.attributes].forEach(attribute => cell.setAttribute(attribute.name, attribute.value));
                cell.append(...x.childNodes);
                return cell;
            }));
            table.rows[0].remove();
            table.createTHead().appendChild(header);
        }
        removeEmptySections(table);
        placeCaretAtEnd(table.rows[Math.min(index, table.rows.length - 1)].cells[0]);
    });
}

/**
 * Delete the current column.
 * @param {HTMLElement} editor Editable region.
 */
function deleteColumn(editor) {
    const position = getPosition(editor, getEditorRange(editor));
    if (!position) {
        return;
    }
    const { cell, row, table } = position;
    const index = cell.cellIndex;

    applyEdit(editor, () => {
        if ([...table.rows].every(x => x.cells.length <= 1)) {
            removeTable(table);
            return;
        }
        for (const x of [...table.rows]) {
            x.cells[index]?.remove();
            // uneven tables can have rows with nothing left in them
            if (!x.cells.length) {
                x.remove();
            }
        }
        removeEmptySections(table);
        const target = row.isConnected ? row : table.rows[0];
        placeCaretAtEnd(target.cells[Math.min(index, target.cells.length - 1)]);
    });
}

/**
 * Delete the current table.
 * @param {HTMLElement} editor Editable region.
 */
function deleteTable(editor) {
    const position = getPosition(editor, getEditorRange(editor));
    if (position) {
        applyEdit(editor, () => removeTable(position.table));
    }
}

/**
 * Run a table action on the editor's selection.
 * @param {HTMLElement} editor Editable region.
 * @param {string} action Name of the action.
 */
export function runTableAction(editor, action) {
    const position = getPosition(editor, getEditorRange(editor));
    if (position && GridActions.includes(action) && hasMergedCells(position.table)) {
        return;
    }

    const handlers = {
        rowAbove: () => insertRow(editor, false),
        rowBelow: () => insertRow(editor, true),
        columnLeft: () => insertColumn(editor, false),
        columnRight: () => insertColumn(editor, true),
        alignLeft: () => alignColumn(editor, 'left'),
        alignCenter: () => alignColumn(editor, 'center'),
        alignRight: () => alignColumn(editor, 'right'),
        deleteRow: () => deleteRow(editor),
        deleteColumn: () => deleteColumn(editor),
        deleteTable: () => deleteTable(editor),
    };
    handlers[action]?.();
}

/**
 * Build the toolbar button and menu for tables. Wysi copies the toolbar into each editor, so events are handled on the document.
 * @param {(label: string) => string} [translate] Translates an English label.
 * @returns {HTMLElement} Menu wrapper.
 */
export function renderTableMenu(translate = label => label) {
    const createButton = (action, label) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.tableAction = action;
        button.textContent = translate(label);
        return button;
    };
    const createSizeInput = (name, label) => {
        const element = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'number';
        // belonging to no form keeps it from being submitted, or blocking the post from saving
        input.setAttribute('form', 'wysi-detached');
        input.name = `wysi-table-${name}`;
        input.min = '1';
        input.max = `${MaxSize}`;
        input.setAttribute('value', `${DefaultSize}`);
        input.setAttribute(`data-table-${name}`, '');
        element.append(translate(label), input);
        return element;
    };

    const wrapper = document.createElement('div');
    wrapper.className = 'wysi-table';
    wrapper.innerHTML = `
        <button type="button" class="wysi-table-toggle" aria-expanded="false" aria-pressed="false" data-action="table">
            <svg><use href="#wysi-table"></use></svg>
        </button>
        <div class="wysi-table-menu" hidden>
            <div class="wysi-table-size"></div>
        </div>`;
    const toggle = wrapper.querySelector('.wysi-table-toggle');
    toggle.title = translate('Table');
    toggle.setAttribute('aria-label', translate('Table'));

    const menu = wrapper.querySelector('.wysi-table-menu');
    menu.querySelector('.wysi-table-size').append(createSizeInput('rows', 'Rows'), createSizeInput('columns', 'Columns'));
    menu.appendChild(createButton('insert', 'Insert table'));
    for (const [action, label] of Object.entries(Actions)) {
        const button = createButton(action, label);
        if (action === 'deleteTable') {
            // deleting a whole table asks first
            button.setAttribute('data-html-delete-table', '');
            const confirm = document.createElement('nilla-confirm');
            confirm.appendChild(button);
            menu.appendChild(confirm);
        } else {
            menu.appendChild(button);
        }
    }
    return wrapper;
}

/**
 * Show or hide a table menu, enabling the actions that apply to the selection.
 * @param {HTMLElement} wrapper Menu wrapper.
 * @param {boolean} open Show the menu.
 */
function setMenuOpen(wrapper, open) {
    wrapper.querySelector('.wysi-table-menu').hidden = !open;
    wrapper.querySelector('.wysi-table-toggle').setAttribute('aria-expanded', `${open}`);
    if (!open) {
        return;
    }

    const editor = wrapper.closest('.wysi-wrapper').querySelector('.wysi-editor');
    const range = getEditorRange(editor);
    if (range) {
        savedRanges.set(wrapper, range.cloneRange());
    } else {
        savedRanges.delete(wrapper);
    }
    const position = getPosition(editor, range);
    const merged = position ? hasMergedCells(position.table) : false;
    wrapper.querySelectorAll('[data-table-action]').forEach((button) => {
        const action = button.dataset.tableAction;
        if (action === 'insert') {
            button.disabled = !range || !!position || !!closestInEditor(range.startContainer, 'pre', editor);
        } else {
            button.disabled = !position || (merged && GridActions.includes(action));
        }
    });
}

/**
 * Run the menu action that was clicked.
 * @param {HTMLElement} wrapper Menu wrapper.
 * @param {string} action Name of the action.
 */
function runMenuAction(wrapper, action) {
    const editor = wrapper.closest('.wysi-wrapper').querySelector('.wysi-editor');
    const range = savedRanges.get(wrapper);
    if (range) {
        editor.focus();
        setRange(range);
    }
    if (action === 'insert') {
        insertTable(editor, Number(wrapper.querySelector('[data-table-rows]').value), Number(wrapper.querySelector('[data-table-columns]').value));
    } else {
        runTableAction(editor, action);
    }
    setMenuOpen(wrapper, false);
}

/**
 * Handle clicks for every table menu, closing menus when the click is elsewhere.
 * @param {MouseEvent} event Click event.
 */
export function handleTableMenuClick(event) {
    const wrapper = event.target.closest?.('.wysi-table');
    document.querySelectorAll('.wysi-table').forEach((x) => {
        if (x !== wrapper && !x.querySelector('.wysi-table-menu').hidden) {
            setMenuOpen(x, false);
        }
    });
    if (!wrapper) {
        return;
    }

    if (event.target.closest('.wysi-table-toggle')) {
        setMenuOpen(wrapper, wrapper.querySelector('.wysi-table-menu').hidden);
        return;
    }
    const button = event.target.closest('[data-table-action]');
    if (button && !button.disabled) {
        runMenuAction(wrapper, button.dataset.tableAction);
    }
}

/**
 * Close an editor's table menu when Escape is pressed anywhere in the editor.
 * @param {KeyboardEvent} event Key down event.
 */
function closeMenuFrom(event) {
    const wrapper = event.target.closest?.('.wysi-wrapper')?.querySelector('.wysi-table');
    const menu = wrapper?.querySelector('.wysi-table-menu');
    if (menu && !menu.hidden) {
        event.preventDefault();
        // hiding the menu would lose focus that's in it
        if (menu.contains(document.activeElement)) {
            wrapper.querySelector('.wysi-table-toggle').focus();
        }
        setMenuOpen(wrapper, false);
    }
}

/**
 * Keep the selection when menu buttons are pressed, and handle the Enter and Escape keys in the menu.
 * @param {Event} event Mouse down or key down event.
 */
export function handleTableMenuInput(event) {
    if (event.key === 'Escape') {
        closeMenuFrom(event);
        return;
    }
    const wrapper = event.target.closest?.('.wysi-table');
    if (!wrapper) {
        return;
    }
    if (event.type === 'mousedown') {
        if (event.target.closest('button')) {
            event.preventDefault();
        }
    } else if (event.key === 'Enter' && event.target.matches('input')) {
        event.preventDefault();
        runMenuAction(wrapper, 'insert');
    }
}
