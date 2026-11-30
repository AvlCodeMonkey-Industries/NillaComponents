/**
 * Browser storage that never throws. Storage can be blocked, in which case even reading `window.localStorage` fails, or
 * full. Saved settings are a convenience, so components carry on without them.
 */

/**
 * @typedef {'localStorage'|'sessionStorage'} StorageType
 */

/**
 * Reads a saved value.
 * @param {StorageType} type Which storage to use.
 * @param {string} key Key the value was saved under.
 * @returns {string|null} Saved value, or null if there isn't one or storage can't be used.
 */
export function readStorage(type, key) {
    try {
        return window[type].getItem(key);
    } catch {
        return null;
    }
}

/**
 * Saves a value, or removes it.
 * @param {StorageType} type Which storage to use.
 * @param {string} key Key to save the value under.
 * @param {string|null} value Value to save, or null to remove it.
 */
export function writeStorage(type, key, value) {
    try {
        if (value === null) {
            window[type].removeItem(key);
        } else {
            window[type].setItem(key, value);
        }
    } catch {
        // the setting just isn't remembered
    }
}
