import DefaultTimeout from '../constants/Fetch.js';
import FetchError from '../errors/FetchError.js';
import ajaxHeaders from './ajaxHeaders.js';
import isSameOrigin from './isSameOrigin.js';

/**
 * Requests a JSON list from this site, with the ajax headers and a timeout.
 * @param {string|URL} url Absolute or relative URL on this site.
 * @param {{ method?: string, body?: FormData, timeout?: number }} [options] Method and body, for requests other than a plain
 *   GET, and a timeout in milliseconds instead of the default.
 * @returns {Promise<object[]>} Items from the response.
 * @throws {FetchError} If the URL is on another site, the response isn't successful, or it isn't a list.
 */
export default async function fetchJsonArray(url, { timeout = DefaultTimeout, ...options } = {}) {
    if (!isSameOrigin(url)) {
        throw new FetchError(`Request to '${url}' was not sent, since it isn't on this site.`);
    }

    const response = await fetch(url, { ...options, headers: ajaxHeaders(), signal: AbortSignal.timeout(timeout) });
    if (!response.ok) {
        throw new FetchError(`HTTP ${response.status}: ${response.statusText}`);
    }

    const json = await response.json();
    if (!Array.isArray(json)) {
        throw new FetchError(`Request to '${url}' returned invalid response.`);
    }
    return json;
}
