import en from '../locales/en.json' with { type: 'json' };
import pageLanguage from './pageLanguage.js';

/**
 * Text by language and then by key. English is always there, for text another language doesn't have.
 * @type {Map<string, Record<string, string>>}
 */
const locales = new Map([['en', en]]);

/**
 * Adds a language, or changes some of one's text. Call it before the components are used, since text is read when it's shown.
 * @param {string} lang Language tag, such as `fr` or `es-MX`.
 * @param {Record<string, string>} texts Text by key, as in `locales/en.json`.
 */
export function setLocale(lang, texts) {
    const key = lang.toLowerCase();
    locales.set(key, { ...locales.get(key), ...texts });
}

/**
 * Gets text in the language of an element. A region's text, such as `es-MX`, comes before its language's, then English.
 * @param {string} key Key of the text.
 * @param {Element} [element] Element the text is for.
 * @returns {string} Text, or the key if there's none.
 */
export function getText(key, element) {
    let lang = pageLanguage(element)?.toLowerCase() ?? '';
    while (lang) {
        const text = locales.get(lang)?.[key];
        if (text) {
            return text;
        }
        lang = lang.slice(0, Math.max(lang.lastIndexOf('-'), 0));
    }
    return locales.get('en')[key] ?? key;
}
