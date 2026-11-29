/**
 * Defines a custom element unless it's already defined, such as when two bundles include the same component.
 * Does nothing outside a browser, so modules can be imported during server-side rendering or tests without a DOM.
 * @param {string} name Tag name for the element.
 * @param {typeof HTMLElement} constructor Class for the element.
 */
export default function defineElement(name, constructor) {
    if (typeof window === 'undefined' || !('customElements' in window) || customElements.get(name)) {
        return;
    }
    customElements.define(name, constructor);
}
