/**
 * Knowledge about elements shared by the HTML editor tools.
 */

/**
 * Elements that hold their own line, whether in the editor or in pasted content.
 * @type {string}
 */
export const LineElements = 'p, h1, h2, h3, h4, h5, h6, li, pre, blockquote, tr';

/**
 * Check for a bold element that isn't bold, which some apps, such as Google Docs, wrap their content in.
 * @param {Element} element Element to check.
 * @returns {boolean} True if the element should not be treated as bold.
 */
export function isUnboldWrapper(element) {
    return element.nodeName === 'B' && /font-weight\s*:\s*(normal|400)/i.test(element.getAttribute('style') ?? '');
}
