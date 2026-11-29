/**
 * Unit tests for nilla-list drag-and-drop reordering with SortableJS.
 * Uses a fake SortableJS, since jsdom can't run real drag events.
 */

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import isRendered from '../testUtils/isRendered.js';
import setupDom from '../testUtils/setupDom.js';
import tick from '../testUtils/tick.js';

// Setup jsdom first
await setupDom();

const { default: List } = await import('../../src/components/List.js');

/**
 * Records calls to `create` and `destroy`, like the parts of SortableJS that the list uses.
 */
const fakeSortable = {
    /** @type {{ el: HTMLElement, options: object, destroyed: boolean }[]} */
    instances: [],
    create(el, options) {
        const instance = { el, options, destroyed: false, destroy() {
            this.destroyed = true;
        } };
        this.instances.push(instance);
        return instance;
    },
};

const listHtml = (withHandle = true) => `
    <nilla-list>
        <template data-list-template>
            <div data-list-item>
                <span>Item</span>
                ${withHandle ? '<button type="button" data-list-drag-handle>Drag</button>' : ''}
                <button type="button" data-list-remove-button>Remove</button>
            </div>
        </template>
        <div data-list-container></div>
        <span data-list-empty-message hidden>No items</span>
        <button type="button" data-list-add-button>Add</button>
    </nilla-list>
`;

/**
 * Gets the nilla-list element from the DOM.
 * @returns {HTMLElement|null} List element.
 */
function getList() {
    return document.body.querySelector('nilla-list');
}

describe('nilla-list reordering', () => {
    beforeEach(() => {
        fakeSortable.instances = [];
        document.body.innerHTML = '';
    });

    it('does not enable reordering before SortableJS is registered', async () => {
        document.body.innerHTML = listHtml();
        await isRendered(getList);

        assert.equal(fakeSortable.instances.length, 0);
    });

    it('enables reordering on lists already in the page when SortableJS is registered', async () => {
        document.body.innerHTML = listHtml();
        await isRendered(getList);

        List.useSortable(fakeSortable);

        assert.equal(fakeSortable.instances.length, 1);
        const [instance] = fakeSortable.instances;
        assert.equal(instance.el, getList().querySelector('[data-list-container]'));
        assert.equal(instance.options.handle, '[data-list-drag-handle]');
        assert.equal(instance.options.draggable, '[data-list-item]');
    });

    it('enables reordering only once per list', async () => {
        List.useSortable(fakeSortable);
        document.body.innerHTML = listHtml();
        await isRendered(getList);

        /** @type {List} */ (getList()).enableSorting();
        List.useSortable(fakeSortable);

        assert.equal(fakeSortable.instances.length, 1);
    });

    it('does not enable reordering without a drag handle', async () => {
        List.useSortable(fakeSortable);
        document.body.innerHTML = listHtml(false);
        await isRendered(getList);

        assert.equal(fakeSortable.instances.length, 0);
    });

    it('dispatches a reorder event when a drag ends', async () => {
        List.useSortable(fakeSortable);
        document.body.innerHTML = listHtml();
        await isRendered(getList);
        const list = getList();
        list.querySelector('[data-list-add-button]').click();
        await tick();

        let reordered = false;
        list.addEventListener('nilla-list:reorder', () => {
            reordered = true;
        });
        fakeSortable.instances[0].options.onEnd();

        assert.ok(reordered, 'reorder event should fire');
        assert.ok(list.querySelector('[data-list-empty-message]').hidden, 'empty message stays hidden while items exist');
    });

    it('destroys the SortableJS instance when removed', async () => {
        List.useSortable(fakeSortable);
        document.body.innerHTML = listHtml();
        await isRendered(getList);

        getList().remove();

        assert.ok(fakeSortable.instances[0].destroyed);
    });
});
