import DefaultTimeout from '../constants/Fetch.js';
import numberSetting from './numberSetting.js';

/**
 * Gets a request timeout from an attribute given in seconds.
 * @param {string|undefined} seconds Attribute value, such as `data-timeout`.
 * @param {number} [fallback] Timeout in milliseconds when the attribute isn't a positive number.
 * @returns {number} Timeout in milliseconds.
 */
export default function requestTimeout(seconds, fallback = DefaultTimeout) {
    return numberSetting(seconds, fallback / 1000) * 1000;
}
