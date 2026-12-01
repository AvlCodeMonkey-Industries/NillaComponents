/**
 * Matches a date string that ends with a time zone: `Z`, `GMT`, `UTC`, an offset like `+05:30` or `-0500`, or a zone name
 * in brackets, as `Date.toString` writes it.
 * @type {RegExp}
 */
const TimeZonePattern = /(?:z|gmt|utc|[+-]\d{2}:?\d{2}|\))$/i;

/**
 * Matches a date without a time, which is already read as UTC.
 * @type {RegExp}
 */
export const DateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses a date from the server. One without a time zone is UTC, where `new Date` would read it as local time.
 * @param {string} value Date string.
 * @returns {Date} Parsed date, which is invalid if the string isn't a date.
 */
export default function parseUtcDate(value) {
    const text = value.trim();
    return new Date(TimeZonePattern.test(text) || DateOnlyPattern.test(text) ? text : `${text}Z`);
}
