/**
 * Reads a number from a component's attribute, so an app can override a default.
 * @param {string|undefined} value Attribute value.
 * @param {number} fallback Default, used when the value is missing, empty, not a number, or too small.
 * @param {object} [options] What counts as usable.
 * @param {boolean} [options.allowZero] Whether zero is usable. Negative numbers never are.
 * @param {boolean} [options.integer] Whether only whole numbers are usable.
 * @returns {number} The value, or the fallback.
 */
export default function numberSetting(value, fallback, { allowZero = false, integer = false } = {}) {
    const number = value?.trim() ? Number(value) : Number.NaN;
    const bigEnough = number > 0 || (allowZero && number === 0);
    return Number.isFinite(number) && bigEnough && (!integer || Number.isInteger(number)) ? number : fallback;
}
