/**
 * Unit tests for how nilla-pjax handles redirected responses.
 */

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import isRendered from '../testUtils/isRendered.js';
import setupDom from '../testUtils/setupDom.js';
import tick from '../testUtils/tick.js';

const dom = await setupDom('<!DOCTYPE html><html><head><title>Redirect Test</title></head><body></body></html>', 'https://localhost/');

await import('../../src/components/PJax.js');

/** @type {number} Full page loads asked for. jsdom can't perform them, and reports each as an error instead. */
let fullLoads = 0;
dom.virtualConsole.on('jsdomError', (error) => {
    if (error.message.includes('navigation')) {
        fullLoads++;
    }
});

const pjaxHtml = `
    <nilla-pjax>
        <a href="https://localhost/start-link" id="link">Link</a>
        <form action="https://localhost/save" method="post" id="form"><input name="title" value="fig"></form>
        <div data-pjax-target>Initial Content</div>
    </nilla-pjax>
`;

/**
 * Gets the target element.
 * @returns {HTMLElement|null|undefined} Target element.
 */
const getTarget = () => document.querySelector('nilla-pjax [data-pjax-target]');

/**
 * Answers every request with a response that arrived through a redirect.
 * @param {object} [options] Response details.
 * @param {string} [options.url] Final URL.
 * @param {string} [options.body] Response body.
 * @param {number} [options.status] Status code.
 * @param {Record<string, string>} [options.headers] Headers besides the content type.
 */
function redirectTo({ url = 'https://localhost/final?tab=2', body = '<p>Final</p>', status = 200, headers = {} } = {}) {
    global.fetch = async () => {
        const response = new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', ...headers } });
        Object.defineProperties(response, { redirected: { value: true }, url: { value: url } });
        return response;
    };
}

/**
 * Submits the form and lets the response be handled.
 */
async function submit() {
    document.getElementById('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await tick();
    await tick();
}

describe('nilla-pjax redirects', () => {
    beforeEach(async () => {
        window.history.replaceState(null, '', '/');
        document.body.innerHTML = pjaxHtml;
        await isRendered(getTarget);
        fullLoads = 0;
    });

    it('should show a redirected fragment and put its address in history when a form is submitted', async () => {
        redirectTo();

        await submit();

        assert.equal(getTarget().innerHTML, '<p>Final</p>');
        assert.equal(window.location.pathname + window.location.search, '/final?tab=2');
        assert.equal(fullLoads, 0);
    });

    it('should show a redirected fragment when a link is followed', async () => {
        redirectTo({ url: 'https://localhost/linked' });

        document.getElementById('link').click();
        await tick();
        await tick();

        assert.equal(getTarget().innerHTML, '<p>Final</p>');
        assert.equal(window.location.pathname, '/linked');
        assert.equal(fullLoads, 0);
    });

    it('should use the push URL header when a redirected response has one', async () => {
        redirectTo({ headers: { 'x-pjax-push-url': '/pushed' } });

        await submit();

        assert.equal(window.location.pathname, '/pushed');
    });

    it('should replace the history entry when going back to an address that redirects', async () => {
        redirectTo({ url: 'https://localhost/moved' });
        window.history.pushState({ url: '/old', key: 'old' }, '', '/old');
        const { length } = window.history;

        window.dispatchEvent(new window.PopStateEvent('popstate', { state: { url: '/old', key: 'old' } }));
        await isRendered(() => getTarget()?.textContent === 'Final');

        assert.equal(window.location.pathname, '/moved');
        assert.equal(window.history.state.url, '/moved');
        assert.equal(window.history.state.key, 'old');
        assert.equal(window.history.length, length);
    });

    const fullLoadCases = [
        ['a whole document', { body: '<!DOCTYPE html><html><body>Sign in</body></html>' }],
        ['a document after comments and white space', { body: '\r\n <!-- one --> <!-- two -->\n<HTML lang="en"><body>Sign in</body></HTML>' }],
        ['on another origin', { url: 'https://elsewhere.example/page' }],
        ['not HTML', { body: '{}', headers: { 'Content-Type': 'application/json' } }],
        ['an error', { status: 404 }],
        ['marked to refresh', { headers: { 'x-pjax-refresh': 'true' } }],
    ];

    for (const [description, options] of fullLoadCases) {
        it(`should load the whole page when the redirected response is ${description}`, async () => {
            redirectTo(options);

            await submit();

            assert.equal(fullLoads, 1);
            assert.equal(getTarget().textContent, 'Initial Content');
            assert.equal(window.location.pathname, '/');
        });
    }

    it('should swap in a redirected fragment when it starts with comments', async () => {
        redirectTo({ body: `${'<!-- note --> '.repeat(40)}<div>Final</div>` });

        await submit();

        assert.equal(getTarget().textContent.trim(), 'Final');
        assert.equal(fullLoads, 0);
    });
});

describe('nilla-pjax refresh responses', () => {
    beforeEach(async () => {
        window.history.replaceState(null, '', '/');
        document.body.innerHTML = pjaxHtml.replace('https://localhost/save', 'https://localhost/#posted');
        await isRendered(getTarget);
        fullLoads = 0;
        global.fetch = async () => new Response('<p>New</p>', { headers: { 'Content-Type': 'text/html', 'x-pjax-refresh': 'true' } });
    });

    it('should reload the current page when a posted form is told to refresh', async () => {
        await submit();

        assert.equal(window.location.hash, '', 'the posted address must not be loaded');
        assert.equal(fullLoads, 1);
        assert.equal(getTarget().textContent, 'Initial Content');
    });

    it('should load the requested address when a link is told to refresh', async () => {
        document.getElementById('link').click();
        await tick();
        await tick();

        assert.equal(fullLoads, 1);
        assert.equal(getTarget().textContent, 'Initial Content');
    });

    it('should load the whole page when going back to a hash is told to refresh', async () => {
        window.history.pushState(null, '', '/requested#part');
        window.dispatchEvent(new window.PopStateEvent('popstate', { state: null }));
        await tick();
        await tick();

        assert.equal(fullLoads, 1);
    });
});
