import defineElement from '../utils/defineElement.js';

/**
 * Extend the HTMLElement class to provide common functionality for custom components.
 */
class BaseComponent extends HTMLElement {
    /**
     * Stores commonly queried DOM elements as kvp to improve performance.
     * @type {object}
     */
    #elementCache = {};

    /**
     * Prefix for finding elements via data attributes, and caching elements in memory.
     * @type {string}
     */
    #elementPrefix = '';

    /**
     * Initialize the component.
     * @param {string} key Key for the component, used to identify it.
     */
    constructor(key) {
        super();

        this.#elementPrefix = key ?? '';
        this.#elementCache = {};
    }

    /**
     * Clean up when the component is removed from the document.
     * Don't want to keep references to any elements that have been removed.
     */
    disconnectedCallback() {
        this.#elementCache = {};
    }

    /**
     * Gets the specified DOM element from cache, or finds the first match and adds it to the cache.
     * Will match element with attribute `data-{elementPrefix}-{elementKey}`, or `data-{elementKey}` if prefix is empty.
     * @param {string} elementKey Key for the element to find.
     * @returns {HTMLElement|null|undefined} Element to find, or nothing if not found.
     */
    getElement(elementKey) {
        const cached = this.#elementCache[elementKey];
        // an element that has been removed or replaced is looked up again
        if (cached && this.contains(cached)) {
            return cached;
        }

        const [match] = this.getElements(elementKey);
        this.#elementCache[elementKey] = match;
        return match;
    }

    /**
     * Finds every element in this component with attribute `data-{elementPrefix}-{elementKey}`, or `data-{elementKey}` if
     * prefix is empty. Elements that belong to a nested component of the same kind are skipped.
     * @param {string} elementKey Key for the elements to find.
     * @returns {HTMLElement[]} Matching elements, in document order.
     */
    getElements(elementKey) {
        const key = this.#elementPrefix ? `${this.#elementPrefix}-${elementKey}` : elementKey;
        return /** @type {HTMLElement[]} */ ([...this.querySelectorAll(`[data-${key}]`)])
            .filter(x => x.closest(this.localName) === this);
    }

    /**
     * Sets the prefix for finding elements via data attributes, and caching elements in memory.
     * This is used for testing purposes only. Key should be set via the constructor.
     * @param {string} key Key to set as the prefix for element queries.
     */
    _setKey(key) {
        if (key) {
            this.#elementPrefix = key;
        }
    }
}

// registered so BaseComponent can be tested directly; apps extend it rather than using the tag
defineElement('nilla-base', BaseComponent);

export default BaseComponent;
