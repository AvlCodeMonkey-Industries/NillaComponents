import defineElement from '../utils/defineElement.js';

/**
 * Conditionally show/hide content.
 */
class DisplayToggle extends HTMLElement {
    constructor() {
        super();

        this.querySelectorAll('[data-display-toggle-trigger]').forEach((toggle) => {
            // skip triggers that belong to a nested toggle
            if (toggle.closest(this.localName) === this) {
                toggle.addEventListener('change', this);
                this.#toggleContent(toggle);
            }
        });
    }

    /**
     * Conditionally show/hide content based on the state of the trigger.
     * @param {Event} event Change event.
     */
    handleEvent(event) {
        /** @type {HTMLSelectElement} */
        const selectEl = event.target;
        if (!selectEl) {
            return;
        }

        this.#toggleContent(selectEl);
    }

    /**
     * Show/hide content based on the selected target.
     * @param {HTMLSelectElement} selectEl Select element that triggered the change.
     * @private
     */
    #toggleContent(selectEl) {
        /** @type {string} */
        const target = selectEl.options[selectEl.selectedIndex]?.dataset.displayToggleTarget;

        this.querySelectorAll('[data-display-toggle]').forEach((/** @type {HTMLElement} */ el) => {
            // skip content that belongs to a nested toggle
            if (el.closest(this.localName) === this) {
                const toggles = (el.dataset.displayToggle || '').split(',').map(x => x.trim());
                if (target && toggles.includes(target)) {
                    el.hidden = false;
                } else {
                    el.hidden = true;
                }
            }
        });
    }
}

defineElement('nilla-display-toggle', DisplayToggle);

export default DisplayToggle;
