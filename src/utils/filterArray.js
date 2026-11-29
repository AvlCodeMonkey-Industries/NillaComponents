/**
 * Searches for a string in the properties of an object.
 * @param {string} search Search string. Each space separated word must be found, ignoring case.
 * @param {string[]|null} properties Names of the properties to search, such as the columns a table shows, so values the user can't
 * see don't match. Null searches every property.
 * @param {object} obj Object to search in. Properties whose name starts with an underscore are internal, such as the row index the
 * table adds, so they are not searched.
 * @returns {boolean} True if object contains search string, else false.
 */
export default function filterArray(search, properties, obj) {
    const tokens = (search || '').toLowerCase().split(' ').filter(x => x);
    return Object.entries(obj).some(([key, value]) => {
        if (key.startsWith('_') || (properties && !properties.includes(key))) {
            return false;
        }
        const objVal = `${value}`.toLowerCase();
        return tokens.every(y => objVal.includes(y));
    });
}
