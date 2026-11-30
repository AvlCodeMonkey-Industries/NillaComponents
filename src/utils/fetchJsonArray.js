import DefaultTimeout from '../constants/Fetch.js';
import FetchError from '../errors/FetchError.js';
import ajaxHeaders from './ajaxHeaders.js';
import isSameOrigin from './isSameOrigin.js';

/**
 * Requests a JSON list from this site, with the ajax headers and the default timeout.
 * @param {string|URL} url Absolute or relative URL on this site.
 * @param {{ method?: string, body?: FormData }} [options] Method and body, for requests other than a plain GET.
 * @returns {Promise<object[]>} Items from the response.
 * @throws {FetchError} If the URL is on another site, the response isn't successful, or it isn't a list.
 */
export default async function fetchJsonArray(url, options = {}) {
    if (!isSameOrigin(url)) {
        throw new FetchError(`Request to '${url}' was not sent, since it isn't on this site.`);
    }

    const response = await fetch(url, { ...options, headers: ajaxHeaders(), signal: AbortSignal.timeout(DefaultTimeout) });
    if (!response.ok) {
        throw new FetchError(`HTTP ${response.status}: ${response.statusText}`);
    }

    const json = await response.json();
    if (!Array.isArray(json)) {
        throw new FetchError(`Request to '${url}' returned invalid response.`);
    }
    return json;
}
