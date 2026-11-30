/**
 * Unit tests for fetchJsonArray.
 */

import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import setupDom from '../testUtils/setupDom.js';

await setupDom(undefined, 'https://localhost/');

const { default: fetchJsonArray } = await import('../../src/utils/fetchJsonArray.js');
const { default: FetchError } = await import('../../src/errors/FetchError.js');

const { default: HttpHeaders } = await import('../../src/constants/HttpHeaders.js');

const originalFetch = global.fetch;

/**
 * Answers the next requests with a body, and records them.
 * @param {string} body Response body.
 * @param {number} [status] Status code.
 * @returns {Array<{ url: string, options: object }>} Requests made.
 */
function respond(body, status = 200) {
    const requests = [];
    global.fetch = async (url, options) => {
        requests.push({ url: `${url}`, options });
        return new Response(body, { status });
    };
    return requests;
}

describe('fetchJsonArray', () => {
    afterEach(() => {
        global.fetch = originalFetch;
    });

    it('should send the ajax headers and a timeout when requesting a list', async () => {
        const requests = respond('[{"a":1}]');

        assert.deepStrictEqual(await fetchJsonArray('/api/items'), [{ a: 1 }]);
        assert.equal(requests[0].options.headers[HttpHeaders.RequestedWith], 'XMLHttpRequest');
        assert.ok(requests[0].options.signal instanceof AbortSignal);
    });

    it('should pass on the method and body when given them', async () => {
        const requests = respond('[]');
        const body = new window.FormData();

        await fetchJsonArray('/api/items', { method: 'POST', body });

        assert.equal(requests[0].options.method, 'POST');
        assert.equal(requests[0].options.body, body);
    });

    it('should not send a request when the URL is on another site', async () => {
        const requests = respond('[]');

        await assert.rejects(fetchJsonArray('https://elsewhere.example/api'), FetchError);
        assert.equal(requests.length, 0);
    });

    const badResponses = [
        ['an error status', '[]', 500],
        ['an object', '{"a":1}', 200],
        ['null', 'null', 200],
    ];

    for (const [description, body, status] of badResponses) {
        it(`should throw when the response is ${description}`, async () => {
            respond(body, status);

            await assert.rejects(fetchJsonArray('/api/items'), FetchError);
        });
    }

    it('should throw when the response is not JSON', async () => {
        respond('<p>Sign in</p>');

        await assert.rejects(fetchJsonArray('/api/items'), SyntaxError);
    });
});
