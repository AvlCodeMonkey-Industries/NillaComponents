/**
 * Formats a date. Subset of functionality from
 * fecha ~~ https://github.com/taylorhakes/fecha ~~ MIT License
 * Names come from the browser, in any language.
 */
import pageLanguage from '../utils/pageLanguage.js';

/**
 * Regex for matching date format tokens.
 * @type {RegExp}
 */
const token = /d{1,4}|M{1,4}|YY(?:YY)?|S{1,3}|Do|ZZ|Z|([HhMsDm])\1?|[aA]|"[^"]*"|'[^']*'/g;

/**
 * Regex for matching literal text in format strings.
 * @type {RegExp}
 */
const literal = /\[([^]*?)\]/gm;

/**
 * Formatters, which are slow to create, by language and options.
 * @type {Map<string, Intl.DateTimeFormat>}
 */
const formatters = new Map();

/**
 * Gets a formatter. Its calendar is the one the numbers use, which isn't the usual one in every language.
 * @param {string} lang - Language tag.
 * @param {Intl.DateTimeFormatOptions} options - What to format.
 * @returns {Intl.DateTimeFormat} Formatter.
 */
const formatter = function(lang, options) {
    const key = lang + JSON.stringify(options);
    if (!formatters.has(key)) {
        formatters.set(key, new Intl.DateTimeFormat(lang, { ...options, calendar: 'gregory' }));
    }
    return formatters.get(key);
};

/**
 * Gets am or pm.
 * @param {Date} dateObj - Date.
 * @param {string} lang - Language tag.
 * @returns {string} Text for the half of the day.
 */
const dayPeriod = function(dateObj, lang) {
    const parts = formatter(lang, { hour: 'numeric', hour12: true }).formatToParts(dateObj);
    return parts.find(x => x.type === 'dayPeriod')?.value ?? '';
};

/**
 * Endings for English days of the month.
 * @type {Record<string, string>}
 */
const ordinals = { one: 'st', two: 'nd', few: 'rd', other: 'th' };

/**
 * Checks for English, which writes days of the month with an ending, and AM and PM in capitals.
 * @param {string} lang - Language tag.
 * @returns {boolean} True for English.
 */
const isEnglish = lang => /^en\b/i.test(lang);

/**
 * Pads a value with leading zeros.
 * @param {string|number} val - Value to pad.
 * @param {number} len - Desired length.
 * @returns {string} Padded value as a string.
 */
const pad = function(val, len) {
    if (len === void 0) {
        len = 2;
    }
    val = String(val);
    while (val.length < len) {
        val = '0' + val;
    }
    return val;
};

/**
 * Formatting flags for date tokens.
 * Each property is a function that returns a formatted string for a given date.
 * @type {{ [key: string]: function(Date, string): string }}
 */
const formatFlags = {
    D: function(dateObj) {
        return String(dateObj.getDate());
    },
    DD: function(dateObj) {
        return pad(dateObj.getDate());
    },
    Do: function(dateObj, lang) {
        const day = dateObj.getDate();
        return isEnglish(lang) ? day + ordinals[new Intl.PluralRules('en', { type: 'ordinal' }).select(day)] : String(day);
    },
    d: function(dateObj) {
        return String(dateObj.getDay());
    },
    dd: function(dateObj) {
        return pad(dateObj.getDay());
    },
    ddd: function(dateObj, lang) {
        return formatter(lang, { weekday: 'short' }).format(dateObj);
    },
    dddd: function(dateObj, lang) {
        return formatter(lang, { weekday: 'long' }).format(dateObj);
    },
    M: function(dateObj) {
        return String(dateObj.getMonth() + 1);
    },
    MM: function(dateObj) {
        return pad(dateObj.getMonth() + 1);
    },
    MMM: function(dateObj, lang) {
        return formatter(lang, { month: 'short' }).format(dateObj);
    },
    MMMM: function(dateObj, lang) {
        return formatter(lang, { month: 'long' }).format(dateObj);
    },
    YY: function(dateObj) {
        return pad(String(dateObj.getFullYear()), 4).slice(2);
    },
    YYYY: function(dateObj) {
        return pad(dateObj.getFullYear(), 4);
    },
    h: function(dateObj) {
        return String(dateObj.getHours() % 12 || 12);
    },
    hh: function(dateObj) {
        return pad(dateObj.getHours() % 12 || 12);
    },
    H: function(dateObj) {
        return String(dateObj.getHours());
    },
    HH: function(dateObj) {
        return pad(dateObj.getHours());
    },
    m: function(dateObj) {
        return String(dateObj.getMinutes());
    },
    mm: function(dateObj) {
        return pad(dateObj.getMinutes());
    },
    s: function(dateObj) {
        return String(dateObj.getSeconds());
    },
    ss: function(dateObj) {
        return pad(dateObj.getSeconds());
    },
    S: function(dateObj) {
        return String(Math.floor(dateObj.getMilliseconds() / 100));
    },
    SS: function(dateObj) {
        return pad(Math.floor(dateObj.getMilliseconds() / 10), 2);
    },
    SSS: function(dateObj) {
        return pad(dateObj.getMilliseconds(), 3);
    },
    a: function(dateObj, lang) {
        return dayPeriod(dateObj, lang).toLowerCase();
    },
    A: function(dateObj, lang) {
        const text = dayPeriod(dateObj, lang);
        return isEnglish(lang) ? text.toUpperCase() : text;
    },
    ZZ: function(dateObj) {
        const offset = dateObj.getTimezoneOffset();
        return ((offset > 0 ? '-' : '+')
          + pad(Math.floor(Math.abs(offset) / 60) * 100 + (Math.abs(offset) % 60), 4));
    },
    Z: function(dateObj) {
        const offset = dateObj.getTimezoneOffset();
        return ((offset > 0 ? '-' : '+')
          + pad(Math.floor(Math.abs(offset) / 60), 2)
          + ':'
          + pad(Math.abs(offset) % 60, 2));
    },
};

/**
 * Common date and time format masks.
 * @type {{ [key: string]: string }}
 */
const globalMasks = {
    default: 'ddd MMM DD YYYY HH:mm:ss',
    shortDate: 'M/D/YY',
    mediumDate: 'MMM D, YYYY',
    longDate: 'MMMM D, YYYY',
    fullDate: 'dddd, MMMM D, YYYY',
    isoDate: 'YYYY-MM-DD',
    isoDateTime: 'YYYY-MM-DDTHH:mm:ssZ',
    shortTime: 'HH:mm',
    mediumTime: 'HH:mm:ss',
    longTime: 'HH:mm:ss.SSS',
};

/***
 * Format a date.
 * @param {Date|number} dateObj - Date object or timestamp to format
 * @param {string} mask - Format of the date, i.e. 'mm-dd-yy' or 'shortDate'
 * @param {string} [lang] - Language tag for names. The default is the page's language, or English without one
 * @returns {string} Formatted date string
 */
const formatDate = function(dateObj, mask, lang = pageLanguage() ?? 'en') {
    if (mask === void 0) {
        mask = globalMasks['default'];
    }
    if (typeof dateObj === 'number') {
        dateObj = new Date(dateObj);
    }
    if (Object.prototype.toString.call(dateObj) !== '[object Date]' || Number.isNaN(dateObj.getTime())) {
        throw new Error('Invalid Date pass to format');
    }
    mask = globalMasks[mask] || mask;

    const literals = [];
    // Make literals inactive by replacing them with @@@
    mask = mask.replaceAll(literal, function($0, $1) {
        literals.push($1);
        return '@@@';
    });

    // Apply formatting rules
    mask = mask.replaceAll(token, function($0) {
        // the only matches without a formatter are quoted text, which is printed without its quotes
        return Object.hasOwn(formatFlags, $0) ? formatFlags[$0](dateObj, lang) : $0.slice(1, -1);
    });

    // Inline literal values back into the formatted value
    return mask.replaceAll('@@@', function() {
        return literals.shift();
    });
};

export { formatDate };
