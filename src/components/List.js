import ListReorderEvent from '../events/ListReorderEvent.js';
import BaseComponent from './BaseComponent.js';
import announce from '../utils/announce.js';
import defineElement from '../utils/defineElement.js';
import { getText } from '../utils/locale.js';
import notifyChange from '../utils/notifyChange.js';
import randomId from '../utils/randomId.js';
import renderTemplate from '../utils/renderTemplate.js';

/**
 * Enum for identifiers to query DOM elements.
 * @readonly
 * @enum {string}
 */
const Elements = Object.freeze({
    AddButton: 'add-button',
    RemoveButton: 'remove-button',
    Template: 'template',
    Container: 'container',
    EmptyMessage: 'empty-message',
    Item: 'item',
    DragHandle: 'drag-handle',
});

/**
 * Minimal shape of the SortableJS export used for drag-and-drop reordering.
 * @typedef {{ create: (el: HTMLElement, options: object) => { destroy: () => void } }} SortableLike
 */

/**
 * SortableJS, once registered with `List.useSortable()`.
 * @type {SortableLike|undefined}
 */
let sortableLibrary;

/**
 * Component to manage a list of items that can be added, deleted, and reordered.
 * Items with a `[data-list-drag-handle]` are reordered with the arrow keys on it. Dragging also needs SortableJS, registered
 * with `List.useSortable(Sortable)`.
 */
class List extends BaseComponent {
    /**
     * SortableJS instance for the container, when reordering is enabled.
     * @type {{ destroy: () => void }|undefined}
     */
    #sortable;

    /**
     * Registers SortableJS so lists with drag handles can be reordered, and enables it on lists already in the page.
     * SortableJS is passed in rather than imported, so it is only needed by apps that use reordering.
     * @param {SortableLike} sortable SortableJS default export.
     */
    static useSortable(sortable) {
        sortableLibrary = sortable;
        document.querySelectorAll('nilla-list').forEach((list) => {
            if (list instanceof List) {
                list.enableSorting();
            }
        });
    }

    /**
     * Placeholder for substituting a unique index for the item.
     * @type {string}
     */
    #indexPlaceholder = '';

    /**
     * Initialize a new instance of the List component.
     */
    constructor() {
        super('list');

        this.#indexPlaceholder = this.dataset.indexPlaceholder;

        // register listener for the add button
        const btn = this.getElement(Elements.AddButton);
        if (btn) {
            btn.addEventListener('click', this);
        }

        // render the empty message initially
        this.#renderEmptyMessage();

        // add event listener to handle clicks on remove buttons within the container
        const container = this.getElement(Elements.Container);
        if (container) {
            container.addEventListener('click', (event) => {
                if (event.target.closest('button')?.matches(`[data-list-${Elements.RemoveButton}]`)) {
                    event.preventDefault();
                    event.stopPropagation();

                    /** @type {HTMLElement} */
                    const item = event.target.closest(`[data-list-${Elements.Item}]`);
                    if (item) {
                        this.#moveFocusFrom(item);
                        item.remove();
                        this.#renderEmptyMessage();
                        notifyChange(this);
                    }
                }
            });
            container.addEventListener('keydown', event => this.#onHandleKey(event));
        }
    }

    /**
     * Moves focus out of an item that's about to be removed, so keyboard users don't lose their place: to the remove button
     * of the next item, or the one before, or else to the add button.
     * @param {HTMLElement} item Item that will be removed.
     */
    #moveFocusFrom(item) {
        if (item.contains(document.activeElement)) {
            const neighbor = item.nextElementSibling ?? item.previousElementSibling;
            const target = this.getElements(Elements.RemoveButton).find(x => neighbor?.contains(x)) ?? this.getElement(Elements.AddButton);
            target?.focus();
        }
    }

    /**
     * Moves an item up or down when an arrow key is pressed on its drag handle.
     * @param {KeyboardEvent} event Key down event.
     */
    #onHandleKey(event) {
        // a handle can be a whole row, with fields that use the arrow keys themselves
        const handle = /** @type {HTMLElement} */ (event.target);
        const item = handle.matches(`[data-list-${Elements.DragHandle}]`) ? handle.closest(`[data-list-${Elements.Item}]`) : null;
        if (item?.parentElement !== event.currentTarget || !['ArrowUp', 'ArrowDown'].includes(event.key)) {
            return;
        }

        event.preventDefault();
        const up = event.key === 'ArrowUp';
        const neighbor = up ? item.previousElementSibling : item.nextElementSibling;
        if (neighbor) {
            neighbor[up ? 'before' : 'after'](item);
            // moving an element takes focus off it
            handle.focus();
            this.#reordered();
            const items = [...item.parentElement.children];
            announce(renderTemplate(getText('list.moved', this), { position: items.indexOf(item) + 1, count: items.length }));
        }
    }

    /**
     * Tells the page that the items are in a new order.
     */
    #reordered() {
        this.dispatchEvent(new ListReorderEvent());
        notifyChange(this);
    }

    /**
     * Enables reordering each time the list is added to the page, since removing it destroys the SortableJS instance.
     */
    connectedCallback() {
        this.enableSorting();
    }

    /**
     * Enables drag-and-drop reordering when SortableJS is registered and the template or items have a drag handle.
     * Does nothing if reordering is already enabled.
     */
    enableSorting() {
        const container = this.getElement(Elements.Container);
        if (!sortableLibrary || this.#sortable || !container) {
            return;
        }

        const handleSelector = `[data-list-${Elements.DragHandle}]`;
        const template = /** @type {HTMLTemplateElement|undefined} */ (this.getElement(Elements.Template));
        if (!(container.querySelector(handleSelector) || template?.content?.querySelector(handleSelector))) {
            return;
        }

        this.#sortable = sortableLibrary.create(container, {
            handle: handleSelector,
            animation: 150,
            ghostClass: 'is-dragging',
            draggable: `[data-list-${Elements.Item}]`,
            onEnd: () => {
                this.#renderEmptyMessage();
                this.#reordered();
            },
        });
    }

    /**
     * Clean up when removing component.
     */
    disconnectedCallback() {
        this.#sortable?.destroy();
        this.#sortable = undefined;
        super.disconnectedCallback();
    }

    /**
     * Copy the node when the button is clicked and append it to the DOM.
     */
    async handleEvent() {
        const template = this.getElement(Elements.Template);
        const container = this.getElement(Elements.Container);

        if (template && container) {
            let html = template.innerHTML;
            if (this.#indexPlaceholder) {
                // create a guid to use as a unique index for the copy
                const index = randomId();
                html = html.replaceAll(this.#indexPlaceholder, index);
            }
            container.insertAdjacentHTML('beforeend', html);
            this.#renderEmptyMessage();
            notifyChange(this);
        }
    }

    /**
     * Display a message if the list is empty, or hide it if there are items in the list.
     */
    #renderEmptyMessage() {
        const container = this.getElement(Elements.Container);
        const emptyMessage = this.getElement(Elements.EmptyMessage);

        if (container && emptyMessage) {
            // Show the empty message if the list is empty
            if (container.children.length === 0) {
                emptyMessage.hidden = false;
            } else {
                emptyMessage.hidden = true;
            }
        }
    }
}

defineElement('nilla-list', List);

export default List;
