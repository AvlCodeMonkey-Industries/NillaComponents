import escape from './escape.js';

/**
 * Matches a `{{key}}` placeholder. Keys can hold any characters but braces; `#` and `/` start the if-block syntax instead.
 * @type {RegExp}
 */
const placeholderRegex = /{{(?![#/])([^{}]+)}}/g;

// regex for handling ifs
const ifRegex = /{{#if\s*(!)?(\w+)}}([\s\S]+?){{\/if}}/m;

/**
 * Converts a template string with replacement values into usable HTML.
 * @param {string} template A template string containing replacement values and conditional blocks.
 * @param {object} data An object whose keys match the replacement strings in your template.
 * @param {boolean} shouldEscape If true escape HTML characters in the replacement values.
 * @returns {string} Updated template string with replacements made.
 * @description Supports simple replacements using `{{key}}` syntax, and conditional blocks using `{{#if condition}}...{{/if}}` syntax.
 *              No nested properties or conditionals. Placeholders without a matching key render as nothing. Every
 *              placeholder is filled in one pass, so a value that looks like `{{other}}` stays as that text.
 */
export default function renderTemplate(template, data, shouldEscape = true) {
    let result = template ?? '';
    let match;

    // if the template is empty, return an empty string
    if (result === '') {
        return '';
    }
    // if the data is not an object, return the template as is
    if (typeof data !== 'object' || data === null) {
        return result;
    }

    // eslint-disable-next-line no-cond-assign
    while (match = ifRegex.exec(result)) {
        // if the match is not null, negate the if
        const notIf = !!match[1];

        // get the condition from the match, removing whitespace, and check if true
        let isTrue = data[match[2].trim()];
        if (notIf) {
            // if the match is negated flip the value
            isTrue = !isTrue;
        }

        // if the conditions are met, remove the if statements.  if not remove the whole block
        result = result.replace(match[0], isTrue ? match[3] : '');
    }

    // loop through each property of the data
    // one pass, so values are never read again as template
    return result.replace(placeholderRegex, (placeholder, key) => {
        const raw = Object.hasOwn(data, key) ? data[key] : undefined;
        const value = raw === undefined || raw === null ? '' : `${raw}`;
        return shouldEscape ? escape(value) : value;
    });
}
