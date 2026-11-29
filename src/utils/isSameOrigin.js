/**
 * Checks whether a URL points at the page's own origin. Components only fetch from their own site, so a
 * `data-src-url` pointing elsewhere can't send requests, with the ajax headers, to a third party.
 * @param {string|URL} url Absolute or relative URL.
 * @returns {boolean} True when the URL has the same origin as the page.
 */
export default function isSameOrigin(url) {
    if (!URL.canParse(url, window.location.href)) {
        return false;
    }
    return new URL(url, window.location.href).origin === window.location.origin;
}
