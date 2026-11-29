import HttpHeaders from '../constants/HttpHeaders.js';

/**
 * Build request headers that mark a fetch as an ajax request, so the server returns json or partial content.
 * @param {Record<string, string|boolean>} [extraHeaders] Additional headers to include.
 * @returns {Record<string, string|boolean>} Headers for fetch.
 */
export default function ajaxHeaders(extraHeaders = {}) {
    return { [HttpHeaders.RequestedWith]: 'XMLHttpRequest', ...extraHeaders };
}
