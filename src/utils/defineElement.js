/**
 * Defines a custom element unless it's already defined, such as when two bundles include the same component.
 * Also does nothing when custom elements aren't available. Component modules still need a DOM to load, since their
 * classes extend `HTMLElement`.
 * @param {string} name Tag name for the element.
 * @param {typeof HTMLElement} constructor Class for the element.
 */
export default function defineElement(name, constructor) {
    if (typeof window === 'undefined' || !('customElements' in window) || customElements.get(name)) {
        return;
    }
    customElements.define(name, constructor);
}
