/**
 * Gets the language of an element, from the nearest `lang` attribute, or of the page.
 * @param {Element} [element] Element, or nothing for the page.
 * @returns {string|undefined} Language tag, or undefined if there isn't a usable one.
 */
export default function pageLanguage(element) {
    const lang = element?.closest('[lang]')?.getAttribute('lang') || (typeof document !== 'undefined' && document.documentElement.lang);
    try {
        return lang ? Intl.getCanonicalLocales(lang)[0] : undefined;
    } catch {
        return undefined;
    }
}
