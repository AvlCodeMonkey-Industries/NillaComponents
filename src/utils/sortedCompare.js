import SortDirection from '../constants/SortDirection.js';
import TableSort from '../models/TableSort.js';

/**
 * Collator for the page's language, cached until the language changes.
 * @type {{ lang: string|undefined, collator: Intl.Collator }|undefined}
 */
let cachedCollator;

/**
 * Gets a collator that compares text the way readers of the page's language expect: ignoring case, with accents in
 * their natural place, and digit runs compared as numbers, so "9" comes before "10".
 * @returns {Intl.Collator} Collator for the page's `<html lang>`, or the browser's language without one.
 */
function getCollator() {
    const lang = (typeof document !== 'undefined' && document.documentElement.lang) || undefined;
    if (!cachedCollator || cachedCollator.lang !== lang) {
        cachedCollator = { lang, collator: new Intl.Collator(lang, { numeric: true, sensitivity: 'base' }) };
    }
    return cachedCollator.collator;
}

/**
 * Compares two values of one property, ascending.
 * @param {unknown} a First value.
 * @param {unknown} b Second value.
 * @returns {number} -1, 0, or 1.
 */
function compareValues(a, b) {
    // numbers and booleans keep their own order; everything else compares as text
    if ((typeof a === 'number' && typeof b === 'number') || (typeof a === 'boolean' && typeof b === 'boolean')) {
        return a < b ? -1 : Number(a > b);
    }
    return Math.sign(getCollator().compare(`${a}`, `${b}`));
}

/**
 * Sorts rows based on Sort property.
 * @param {Array<TableSort>} sorts Array of TableSort objects.
 * @param {object} a First element for comparison.
 * @param {object} b Second element for comparison.
 * @returns {number} Negative if a is less than b, positive if a is greater than b, and zero if they are equal
 */
export default function sortedCompare(sorts, a, b) {
    for (const sort of sorts) {
        const aa = a[sort.property];
        const bb = b[sort.property];
        const aMissing = aa === null || aa === undefined;
        const bMissing = bb === null || bb === undefined;

        // missing values sort last in both directions. two missing values are equal, so the next sort decides
        if (aMissing || bMissing) {
            if (aMissing && bMissing) {
                continue;
            }
            return aMissing ? 1 : -1;
        }

        const result = compareValues(aa, bb);
        if (result !== 0) {
            return sort.direction === SortDirection.Asc ? result : -result;
        }
    }

    return 0;
}
