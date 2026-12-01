import BaseComponent from './BaseComponent.js';
import defineElement from '../utils/defineElement.js';
import { readStorage, writeStorage } from '../utils/storage.js';

/**
 * Enum for the attributes that hold a nav's state.
 * @readonly
 * @enum {string}
 */
const State = Object.freeze({
    /** Drawer is open, on narrow screens. */
    Open: 'data-open',
    /** Nav is collapsed to icons, on wide screens. */
    Minimized: 'data-minimized',
});

/**
 * Start of the storage key for a nav's collapsed state, which is saved so it stays collapsed across pages.
 * @type {string}
 */
const KeyPrefix = 'navToggle_minimized_';

/**
 * Matches narrow screens, where the nav is a drawer. Same as in nav-toggle.css.
 * @type {string}
 */
const NarrowQuery = '(width <= 1024px)';

/**
 * Collapses a side nav to icons on wide screens, and slides it in and out as a drawer on narrow screens.
 * Each `[data-nav-toggle-target]` button toggles the nav whose ID it names. The nav gets `data-minimized` (wide) or
 * `data-open` (narrow), and the button's `aria-expanded` says whether the nav is showing in full.
 */
class NavToggle extends BaseComponent {
    /**
     * Whether the screen is narrow.
     * @type {MediaQueryList}
     */
    #narrow = window.matchMedia(NarrowQuery);

    /**
     * Updates the buttons when the screen becomes narrow or wide, since they show the nav differently.
     */
    #narrowListener = () => {
        this.#updateExpanded();
    };

    /**
     * Restore the collapsed state.
     */
    constructor() {
        super('nav-toggle');

        for (const nav of this.#navs()) {
            const minimized = readStorage('localStorage', KeyPrefix + nav.id) === 'true';
            nav.toggleAttribute(State.Minimized, minimized && !this.#narrow.matches);
        }
    }

    /**
     * Listen while the element is in the page. The nav may be outside the element, so clicks are watched on the document.
     */
    connectedCallback() {
        document.addEventListener('click', this);
        this.#narrow.addEventListener('change', this.#narrowListener);
        this.#updateExpanded();
    }

    /**
     * Stop listening.
     */
    disconnectedCallback() {
        document.removeEventListener('click', this);
        this.#narrow.removeEventListener('change', this.#narrowListener);
        super.disconnectedCallback();
    }

    /**
     * Toggles the nav when its button is clicked, and closes the drawer when a link in it is followed.
     * @param {Event} event Click event.
     */
    handleEvent(event) {
        const target = /** @type {Element} */ (event.target);
        const toggle = this.#toggles().find(x => x.contains(target));
        if (toggle) {
            this.#toggle(this.#navFor(toggle));
        } else if (this.#narrow.matches && target.closest?.('a:not([href="#"])')) {
            this.#navs().find(x => x.contains(target))?.removeAttribute(State.Open);
        } else {
            return;
        }
        this.#updateExpanded();
    }

    /**
     * Opens or closes the drawer on a narrow screen, and collapses or expands the nav on a wide one.
     * @param {HTMLElement|null} nav Nav to toggle.
     */
    #toggle(nav) {
        if (!nav) {
            return;
        }

        if (this.#narrow.matches) {
            // collapsing doesn't apply to the drawer, so forget it
            writeStorage('localStorage', KeyPrefix + nav.id, null);
            nav.removeAttribute(State.Minimized);
            nav.toggleAttribute(State.Open);
        } else {
            const minimized = !nav.hasAttribute(State.Minimized);
            writeStorage('localStorage', KeyPrefix + nav.id, minimized ? 'true' : null);
            nav.removeAttribute(State.Open);
            nav.toggleAttribute(State.Minimized, minimized);
        }
    }

    /**
     * Sets each button's `aria-expanded` to whether its nav is showing in full.
     */
    #updateExpanded() {
        for (const toggle of this.#toggles()) {
            const nav = this.#navFor(toggle);
            if (nav) {
                const expanded = this.#narrow.matches ? nav.hasAttribute(State.Open) : !nav.hasAttribute(State.Minimized);
                toggle.setAttribute('aria-expanded', `${expanded}`);
            }
        }
    }

    /**
     * Gets the toggle buttons in this component.
     * @returns {HTMLElement[]} Buttons.
     */
    #toggles() {
        return this.getElements('target');
    }

    /**
     * Gets the nav a toggle button controls.
     * @param {HTMLElement} toggle Toggle button.
     * @returns {HTMLElement|null} Nav, or null if the ID doesn't match an element.
     */
    #navFor(toggle) {
        const id = toggle.dataset.navToggleTarget;
        return id ? document.getElementById(id) : null;
    }

    /**
     * Gets the navs the buttons control.
     * @returns {HTMLElement[]} Navs.
     */
    #navs() {
        return this.#toggles().map(x => this.#navFor(x)).filter(x => x !== null);
    }
}

defineElement('nilla-nav-toggle', NavToggle);

export default NavToggle;
