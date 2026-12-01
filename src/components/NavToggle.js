import BaseComponent from './BaseComponent.js';
import defineElement from '../utils/defineElement.js';
import { readStorage, writeStorage } from '../utils/storage.js';

/**
 * Attribute of a nav that's collapsed to icons.
 * @type {string}
 */
const Minimized = 'data-minimized';

/**
 * Start of the storage key for a nav's collapsed state, which is saved so it stays collapsed across pages.
 * @type {string}
 */
const KeyPrefix = 'navToggle_minimized_';

/**
 * Matches wide screens, where the nav is part of the page. Same as in nav-toggle.css.
 * @type {string}
 */
const WideQuery = '(width > 1024px)';

/**
 * Side nav that collapses to icons on wide screens, and is a drawer on narrow ones.
 * The drawer is a `<nav popover>` that buttons open and close with `popovertarget`, without this component. It closes the
 * drawer when a link in it is followed, or the screen becomes wide. Each `[data-nav-toggle-target]` button collapses the nav
 * whose ID it names, which gets `data-minimized`, and the button's `aria-expanded` says whether it's showing in full.
 */
class NavToggle extends BaseComponent {
    /**
     * Whether the screen is wide.
     * @type {MediaQueryList}
     */
    #wide = window.matchMedia(WideQuery);

    /**
     * Closes the drawer when the screen becomes wide, where the nav is part of the page.
     */
    #wideListener = () => {
        this.querySelectorAll('nav:popover-open').forEach(x => /** @type {HTMLElement} */ (x).hidePopover());
    };

    /**
     * Restore the collapsed state.
     */
    constructor() {
        super('nav-toggle');

        this.addEventListener('click', this);
        for (const toggle of this.getElements('target')) {
            const nav = NavToggle.#navFor(toggle);
            if (nav) {
                this.#setMinimized(nav, readStorage('localStorage', KeyPrefix + nav.id) === 'true');
            }
        }
    }

    /**
     * Watch the screen's width while the element is in the page.
     */
    connectedCallback() {
        this.#wide.addEventListener('change', this.#wideListener);
    }

    /**
     * Stop watching the screen's width.
     */
    disconnectedCallback() {
        this.#wide.removeEventListener('change', this.#wideListener);
        super.disconnectedCallback();
    }

    /**
     * Collapses or expands a nav when its button is clicked, and closes the drawer when a link in it is followed.
     * @param {Event} event Click event.
     */
    handleEvent(event) {
        const target = /** @type {Element} */ (event.target);
        const toggle = this.getElements('target').find(x => x.contains(target));
        if (!toggle) {
            if (target.closest('a:not([href="#"])')) {
                /** @type {HTMLElement|null} */ (target.closest('nav:popover-open'))?.hidePopover();
            }
            return;
        }

        const nav = NavToggle.#navFor(toggle);
        if (nav) {
            const minimized = !nav.hasAttribute(Minimized);
            writeStorage('localStorage', KeyPrefix + nav.id, minimized ? 'true' : null);
            this.#setMinimized(nav, minimized);
        }
    }

    /**
     * Collapses or expands a nav, and tells its buttons.
     * @param {HTMLElement} nav Nav.
     * @param {boolean} minimized Whether to collapse it.
     */
    #setMinimized(nav, minimized) {
        nav.toggleAttribute(Minimized, minimized);
        this.getElements('target').filter(x => NavToggle.#navFor(x) === nav)
            .forEach(x => x.setAttribute('aria-expanded', `${!minimized}`));
    }

    /**
     * Gets the nav a button collapses.
     * @param {HTMLElement} toggle Button.
     * @returns {HTMLElement|null} Nav, or null if the ID doesn't match an element.
     */
    static #navFor(toggle) {
        const id = toggle.dataset.navToggleTarget;
        return id ? document.getElementById(id) : null;
    }
}

defineElement('nilla-nav-toggle', NavToggle);

export default NavToggle;
