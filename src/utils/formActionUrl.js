/**
 * Gets the address a form submits to. Pass the `action` or `formaction` attribute rather than the form's `action`
 * property, which a field named "action" hides.
 * @param {string|null|undefined} action Attribute value.
 * @returns {URL|null} Absolute URL, which is the current page without an action, or null if the value isn't a URL.
 */
export default function formActionUrl(action) {
    const value = action || window.location.href;
    return URL.canParse(value, document.baseURI) ? new URL(value, document.baseURI) : null;
}
