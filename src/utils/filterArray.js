/**
 * Searches for a string in the properties of an object.
 * @param {string} search Search string. Each word must be found in at least one of the properties, ignoring case; words can
 * match different properties, so "ada platform" matches a row with name "Ada" and team "Platform".
 * @param {string[]|null} properties Names of the properties to search, such as the columns a table shows, so values the user can't
 * see don't match. Null searches every property.
 * @param {object} obj Object to search in. Properties whose name starts with an underscore are internal, such as the row index the
 * table adds, so they are not searched.
 * @returns {boolean} True if every word of the search is found, else false.
 */
export default function filterArray(search, properties, obj) {
    const words = (search || '').toLowerCase().split(/\s+/).filter(x => x);
    // null and undefined are blank to the user, so they shouldn't match a search for "null"
    const values = Object.entries(obj)
        .filter(([key]) => !key.startsWith('_') && (!properties || properties.includes(key)))
        .map(([, value]) => (value === null || value === undefined ? '' : `${value}`.toLowerCase()));
    return words.every(word => values.some(value => value.includes(word)));
}
