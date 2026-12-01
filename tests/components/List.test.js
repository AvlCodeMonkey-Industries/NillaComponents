/**
 * Unit tests for nilla-list.
 */

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import isRendered from '../testUtils/isRendered.js';
import setupDom from '../testUtils/setupDom.js';
import tick from '../testUtils/tick.js';

// Setup jsdom first
await setupDom();

// Import the custom element after jsdom is set up
await import('../../src/components/List.js');

const itemHtmlWithPlaceholder = `
    <div data-list-item data-index="{{index}}">
        <span>Item</span>
        <button data-list-remove-button>Remove</button>
    </div>
`;

const listHtmlWithPlaceholder = `
    <nilla-list data-index-placeholder="{{index}}">
        <template data-list-template>
            ${itemHtmlWithPlaceholder}
        </template>
        <div data-list-container></div>
        <span data-list-empty-message hidden>No items</span>
        <button data-list-add-button>Add</button>
    </nilla-list>
`;

const itemHtml = `
    <div data-list-item>
        <span>Item</span>
        <button data-list-remove-button>Remove</button>
    </div>
`;

const listHtml = `
    <nilla-list>
        <template data-list-template>
            ${itemHtml}
        </template>
        <div data-list-container></div>
        <span data-list-empty-message hidden>No items</span>
        <button data-list-add-button>Add</button>
    </nilla-list>
`;

/**
 * Gets the list element.
 * @returns {HTMLElement | null | undefined} List element
 */
function getList() {
    return document.body.querySelector('nilla-list');
}

/**
 * Gets the add button.
 * @returns {HTMLElement | null | undefined} Add button
 */
function getAddButton() {
    return getList()?.querySelector('[data-list-add-button]');
}

/**
 * Gets the container for items.
 * @returns {HTMLElement | null | undefined} Container element
 */
function getContainer() {
    return getList()?.querySelector('[data-list-container]');
}

/**
 * Gets the empty message element.
 * @returns {HTMLElement | null | undefined} Empty message element
 */
function getEmptyMessage() {
    return getList()?.querySelector('[data-list-empty-message]');
}

/**
 * Gets all item elements.
 * @returns {HTMLElement[]} Item elements
 */
function getItems() {
    return getContainer()?.querySelectorAll('[data-list-item]') ?? [];
}

describe('nilla-list', () => {
    describe('without indexPlaceholder', () => {
        beforeEach(async () => {
            document.body.innerHTML = listHtml;
            await isRendered(getList);
        });

        it('shows empty message when no items', async () => {
            const emptyMessage = getEmptyMessage();
            assert.ok(emptyMessage, 'Empty message element should exist');
            assert.ok(!emptyMessage.hidden, 'Empty message should be visible');
        });

        it('should fire input and change when an item is added or removed', async () => {
            const events = [];
            for (const type of ['input', 'change']) {
                getList().addEventListener(type, event => events.push(`${event.type}:${getItems().length}`));
            }

            getAddButton().click();
            await tick();
            getItems()[0].querySelector('[data-list-remove-button]').click();
            await tick();

            assert.deepEqual(events, ['input:1', 'change:1', 'input:0', 'change:0']);
        });

        it('adds item on add button click', async () => {
            const addButton = getAddButton();
            addButton?.click();
            await tick();

            const items = getItems();
            assert.strictEqual(items.length, 1, 'Should have one item after add');

            const emptyMessage = getEmptyMessage();
            assert.ok(emptyMessage.hidden, 'Empty message should be hidden after add');
        });

        it('removes item on remove button click', async () => {
            const addButton = getAddButton();
            addButton?.click();
            await tick();

            let items = getItems();
            assert.strictEqual(items.length, 1, 'Should have one item after add');

            const removeButton = items[0].querySelector('[data-list-remove-button]');
            removeButton?.click();
            await tick();

            items = getItems();
            assert.strictEqual(items.length, 0, 'Should have zero items after remove');

            const emptyMessage = getEmptyMessage();
            assert.ok(!emptyMessage.hidden, 'Empty message should be visible after remove');
        });

        it('hides empty message when item is present', async () => {
            const addButton = getAddButton();
            addButton?.click();
            await tick();

            const emptyMessage = getEmptyMessage();
            assert.ok(emptyMessage.hidden, 'Empty message should be hidden when item is present');
        });

        it('adds multiple items sequentially', async () => {
            const addButton = getAddButton();
            addButton?.click();
            await tick();
            addButton?.click();
            await tick();
            addButton?.click();
            await tick();

            const items = getItems();
            assert.strictEqual(items.length, 3, 'Should have three items after three adds');

            const emptyMessage = getEmptyMessage();
            assert.ok(emptyMessage.hidden, 'Empty message should be hidden when items are present');
        });

        it('removes items one by one until empty', async () => {
            const addButton = getAddButton();
            for (let i = 0; i < 3; i++) {
                addButton?.click();
                await tick();
            }

            let items = getItems();
            assert.strictEqual(items.length, 3, 'Should have three items after adds');

            // Remove items one by one
            for (let i = 0; i < 3; i++) {
                items = getItems();
                const removeButton = items[0].querySelector('[data-list-remove-button]');
                removeButton?.click();
                await tick();
            }

            items = getItems();
            assert.strictEqual(items.length, 0, 'Should have zero items after removing all');

            const emptyMessage = getEmptyMessage();
            assert.ok(!emptyMessage.hidden, 'Empty message should be visible after all items removed');
        });

        it('removes only the clicked item when multiple exist', async () => {
            const addButton = getAddButton();
            for (let i = 0; i < 3; i++) {
                addButton?.click();
                await tick();
            }

            let items = getItems();
            assert.strictEqual(items.length, 3, 'Should have three items after adds');

            // Remove the second item
            const secondRemoveButton = items[1].querySelector('[data-list-remove-button]');
            secondRemoveButton?.click();
            await tick();

            items = getItems();
            assert.strictEqual(items.length, 2, 'Should have two items after removing one');
        });

        it('does not add item if add button is disabled', async () => {
            const addButton = getAddButton();
            addButton.disabled = true;
            addButton.click();
            await tick();

            const items = getItems();
            assert.strictEqual(items.length, 0, 'Should not add item when add button is disabled');
        });

        it('does not throw if remove button is clicked when no items', async () => {
            const container = getContainer();
            // Simulate clicking a remove button when no items exist
            const fakeRemoveButton = document.createElement('button');
            fakeRemoveButton.dataset.listRemoveButton = '';
            container.appendChild(fakeRemoveButton);

            assert.doesNotThrow(() => {
                fakeRemoveButton.click();
            }, 'Clicking remove button with no items should not throw');

            fakeRemoveButton.remove();
        });
    });

    describe('with indexPlaceholder', () => {
        beforeEach(async () => {
            document.body.innerHTML = listHtmlWithPlaceholder;
            await isRendered(getList);
        });

        it('replaces indexPlaceholder with unique values for each item', async () => {
            const addButton = getAddButton();
            addButton?.click();
            await tick();
            addButton?.click();
            await tick();
            addButton?.click();
            await tick();

            const items = getItems();
            assert.strictEqual(items.length, 3, 'Should have three items after three adds');

            // Collect all index values
            const indices = Array.from(items).map(item => item.dataset.index);
            // All should be non-empty and unique
            assert.ok(indices.every(idx => idx && idx.length > 0), 'All items should have a non-empty index');
            const uniqueIndices = new Set(indices);
            assert.strictEqual(uniqueIndices.size, 3, 'All indices should be unique');
        });

        it('does not replace indexPlaceholder if not present in template', async () => {
            // Remove indexPlaceholder from template and re-render
            document.body.innerHTML = listHtml;
            await isRendered(getList);
            const addButton = getAddButton();
            addButton?.click();
            await tick();

            const items = getItems();
            assert.strictEqual(items.length, 1, 'Should have one item after add');
            assert.strictEqual(items[0].dataset.index, undefined, 'Item should not have data-index attribute');
        });

        it('removes items and maintains unique indices for remaining items', async () => {
            const addButton = getAddButton();
            addButton?.click();
            await tick();
            addButton?.click();
            await tick();
            addButton?.click();
            await tick();

            let items = getItems();
            const indicesBefore = Array.from(items).map(item => item.dataset.index);
            assert.strictEqual(new Set(indicesBefore).size, 3, 'All indices should be unique before remove');

            // Remove the second item
            const secondRemoveButton = items[1].querySelector('[data-list-remove-button]');
            secondRemoveButton?.click();
            await tick();

            items = getItems();
            const indicesAfter = Array.from(items).map(item => item.dataset.index);
            assert.strictEqual(items.length, 2, 'Should have two items after removing one');
            assert.strictEqual(new Set(indicesAfter).size, 2, 'Remaining indices should be unique');
            // removed index should not be present
            assert.ok(!indicesAfter.includes(indicesBefore[1]), 'Removed index should not be present');
        });
    });
});

describe('nilla-list on a plain HTTP page', () => {
    it('should still add items with unique IDs when crypto.randomUUID is unavailable', async () => {
        Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true });
        try {
            document.body.innerHTML = listHtmlWithPlaceholder;
            await isRendered(getList);

            getAddButton().click();
            getAddButton().click();
            await tick();

            const indexes = [...getItems()].map(x => x.dataset.index);
            assert.strictEqual(indexes.length, 2);
            assert.notStrictEqual(indexes[0], indexes[1]);
            assert.ok(!indexes.includes('{{index}}'));
        } finally {
            delete crypto.randomUUID;
        }
    });
});

describe('List keyboard use', () => {
    const item = name => `<div data-list-item id="${name}">
        <button type="button" data-list-drag-handle>Move</button><input value="${name}">
        <button type="button" data-list-remove-button>Remove</button>
    </div>`;
    const order = () => [...document.querySelectorAll('#list > [data-list-container] > [data-list-item]')].map(x => x.id).join('');
    const handle = name => document.querySelector(`#${name} > [data-list-drag-handle]`);
    const focused = () => `${document.activeElement.closest('[data-list-item]')?.id ?? ''} ${document.activeElement.textContent}`.trim();

    beforeEach(() => {
        document.body.innerHTML = `<nilla-list id="list">
            <div data-list-container>${['a', 'b', 'c'].map(item).join('')}</div>
            <button type="button" data-list-add-button>Add</button>
        </nilla-list>`;
    });

    /**
     * Presses a key on an element.
     * @param {Element} element Element with focus.
     * @param {string} key Key.
     * @returns {boolean} Whether the list handled it.
     */
    function press(element, key) {
        element.focus();
        return !element.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    }

    it('should move the item and keep focus when an arrow key is pressed on its handle', () => {
        const events = [];
        for (const type of ['nilla:list-reorder', 'input', 'change']) {
            document.getElementById('list').addEventListener(type, () => events.push(type));
        }

        assert.equal(press(handle('a'), 'ArrowDown'), true);
        assert.equal(order(), 'bac');
        assert.equal(document.activeElement, handle('a'));
        assert.deepEqual(events, ['nilla:list-reorder', 'input', 'change']);

        press(handle('a'), 'ArrowUp');
        assert.equal(order(), 'abc');
    });

    it('should read out the new position in the language of the page', async () => {
        press(handle('a'), 'ArrowDown');
        await isRendered(() => document.querySelector('body > [role="status"]')?.textContent === 'Position 2 of 3');

        await import('../../src/locales/es.js');
        document.getElementById('list').lang = 'es';
        press(handle('a'), 'ArrowDown');
        await isRendered(() => document.querySelector('body > [role="status"]')?.textContent === 'Posición 3 de 3');
    });

    it('should stay put without an event when the item is at the end', () => {
        let events = 0;
        document.getElementById('list').addEventListener('nilla:list-reorder', () => {
            events += 1;
        });

        press(handle('a'), 'ArrowUp');
        press(handle('c'), 'ArrowDown');

        assert.equal(order(), 'abc');
        assert.equal(events, 0);
    });

    it('should leave other keys and elements alone', () => {
        assert.equal(press(handle('a'), 'Enter'), false);
        assert.equal(press(document.querySelector('#a input'), 'ArrowDown'), false);
        assert.equal(order(), 'abc');
    });

    it('should leave arrow keys to a field inside a handle', () => {
        const row = document.querySelector('#a');
        row.setAttribute('data-list-drag-handle', '');

        assert.equal(press(row.querySelector('input'), 'ArrowDown'), false);
        assert.equal(order(), 'abc');
    });

    it('should move only the nested item when lists are nested', () => {
        const items = ['x', 'y', 'z'].map(item).join('');
        document.querySelector('#a').insertAdjacentHTML('beforeend', `<nilla-list><div data-list-container>${items}</div></nilla-list>`);

        press(handle('x'), 'ArrowDown');

        assert.equal(order(), 'abc');
        assert.deepEqual([...document.querySelectorAll('#a nilla-list [data-list-item]')].map(x => x.id), ['y', 'x', 'z']);
    });

    it('should focus the next remove button, then the one before, then the add button when items are removed', () => {
        const remove = (name) => {
            const button = document.querySelector(`#${name} [data-list-remove-button]`);
            button.focus();
            button.click();
        };

        remove('b');
        assert.equal(focused(), 'c Remove');
        remove('c');
        assert.equal(focused(), 'a Remove');
        remove('a');
        assert.equal(focused(), 'Add');
    });

    it('should focus the next item\'s own remove button when a list is nested before it', () => {
        const nested = `<nilla-list><div data-list-container>${item('x')}</div></nilla-list>`;
        document.querySelector('#b').insertAdjacentHTML('afterbegin', nested);
        const button = document.querySelector('#a [data-list-remove-button]');
        button.focus();

        button.click();

        assert.equal(focused(), 'b Remove');
    });

    it('should leave focus alone when it is outside the removed item', () => {
        document.querySelector('#a input').focus();

        document.querySelector('#b [data-list-remove-button]').click();

        assert.equal(document.activeElement, document.querySelector('#a input'));
    });
});
