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
 * Collapses a side nav to icons on wide screens, and slides it in and out as a drawer on narrow screens.
 * Each `[data-nav-toggle-target]` button toggles the nav whose ID it names. The nav gets `data-minimized` (wide) or
 * `data-open` (narrow), and the button's `aria-expanded` says whether the nav is showing in full.
 */
class NavToggle extends BaseComponent {
    /**
     * Start of the storage key for a nav's collapsed state, which is saved so it stays collapsed across pages.
     * @type {string}
     */
    #keyPrefix = 'navToggle_minimized_';

    /**
     * Widths at or below this are narrow screens, where the nav is a drawer. Matches the breakpoint in nav-toggle.css.
     * @type {number}
     */
    #mobileBreakpointWidth = 1024;

    /**
     * Updates the buttons when the window is resized, since narrow and wide screens show the nav differently.
     */
    #resizeListener = () => {
        this.#updateExpanded();
    };

    /**
     * Set up the toggle buttons and restore the collapsed state.
     */
    constructor() {
        super('nav-toggle');

        for (const toggle of this.#toggles()) {
            toggle.addEventListener('click', this);
            const nav = this.#navFor(toggle);
            if (nav) {
                const minimized = readStorage('localStorage', this.#keyPrefix + nav.id) === 'true';
                nav.toggleAttribute(State.Minimized, minimized && !this.#isNarrow());
                nav.addEventListener('click', event => this.#onNavClick(event, nav));
            }
        }
        this.#updateExpanded();
    }

    /**
     * Watch the window's size while the element is in the page.
     */
    connectedCallback() {
        window.addEventListener('resize', this.#resizeListener);
        this.#updateExpanded();
    }

    /**
     * Stop watching the window's size.
     */
    disconnectedCallback() {
        window.removeEventListener('resize', this.#resizeListener);
        super.disconnectedCallback();
    }

    /**
     * Toggles the nav named by the clicked button.
     * @param {Event} event Click event.
     */
    handleEvent(event) {
        const toggle = event.target instanceof Element ? event.target.closest('[data-nav-toggle-target]') : null;
        const nav = toggle ? this.#navFor(/** @type {HTMLElement} */ (toggle)) : null;
        if (!nav) {
            return;
        }

        if (this.#isNarrow()) {
            // collapsing doesn't apply to the drawer, so forget it
            writeStorage('localStorage', this.#keyPrefix + nav.id, null);
            nav.removeAttribute(State.Minimized);
            nav.toggleAttribute(State.Open);
        } else {
            const minimized = !nav.hasAttribute(State.Minimized);
            writeStorage('localStorage', this.#keyPrefix + nav.id, minimized ? 'true' : null);
            nav.removeAttribute(State.Open);
            nav.toggleAttribute(State.Minimized, minimized);
        }
        this.#updateExpanded();
    }

    /**
     * Closes the drawer when a link in it is followed on a narrow screen.
     * @param {Event} event Click event inside the nav.
     * @param {HTMLElement} nav Nav that was clicked.
     */
    #onNavClick(event, nav) {
        if (!this.#isNarrow() || !(event.target instanceof Element) || !event.target.closest('a:not([href="#"])')) {
            return;
        }
        nav.removeAttribute(State.Open);
        this.#updateExpanded();
    }

    /**
     * Sets each button's `aria-expanded` to whether its nav is showing in full.
     */
    #updateExpanded() {
        for (const toggle of this.#toggles()) {
            const nav = this.#navFor(toggle);
            if (nav) {
                const expanded = this.#isNarrow() ? nav.hasAttribute(State.Open) : !nav.hasAttribute(State.Minimized);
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
     * Checks whether the screen is narrow, where the nav is a drawer.
     * @returns {boolean} True on narrow screens.
     */
    #isNarrow() {
        return window.innerWidth <= this.#mobileBreakpointWidth;
    }
}

defineElement('nilla-nav-toggle', NavToggle);

export default NavToggle;
