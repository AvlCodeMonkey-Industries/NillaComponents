/**
 * Unit tests for nilla-pjax scrolling, back and forward scroll restoration, and focus after loading.
 */

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import isRendered from '../testUtils/isRendered.js';
import setupDom from '../testUtils/setupDom.js';

await setupDom('<!DOCTYPE html><html><head><title>Scroll Test</title></head><body></body></html>', 'https://localhost/');

await import('../../src/components/PJax.js');

/**
 * Builds the pjax markup.
 * @param {string} [attributes] Attributes for the nilla-pjax element.
 * @returns {string} HTML.
 */
const pjaxHtml = (attributes = '') => `
    <nilla-pjax ${attributes}>
        <a href="https://localhost/page-2" id="link">Page 2</a>
        <div data-pjax-target>Initial Content</div>
    </nilla-pjax>
`;

/**
 * Gets the pjax element.
 * @returns {HTMLElement|null} PJax element.
 */
const getPjax = () => document.body.querySelector('nilla-pjax');

/**
 * Gets the target element.
 * @returns {HTMLElement|null} Target element.
 */
const getTarget = () => getPjax()?.querySelector('[data-pjax-target]');

/**
 * Waits for a request to finish.
 * @returns {Promise<void>}
 */
const settle = () => new Promise(resolve => setTimeout(resolve, 30));

/**
 * Sets where the window reports it's scrolled to.
 * @param {number} y Vertical scroll position.
 */
function setScrollY(y) {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true, writable: true });
}

describe('nilla-pjax scrolling and focus', () => {
    const originalFetch = global.fetch;
    const originalScrollTo = window.scrollTo;
    /** @type {[number, number][]} */
    let scrollCalls;
    /** @type {string} */
    let responseBody;

    beforeEach(() => {
        scrollCalls = [];
        responseBody = '<p>Page 2</p>';
        window.scrollTo = (x, y) => scrollCalls.push([x, y]);
        global.fetch = async () => new Response(responseBody, { status: 200, headers: { 'Content-Type': 'text/html' } });
        setScrollY(0);
        window.history.scrollRestoration = 'auto';
        // PJax ignores links to the page that's showing, so start each test on the home page
        window.history.replaceState(null, '', '/');
    });

    afterEach(() => {
        document.body.innerHTML = '';
        global.fetch = originalFetch;
        window.scrollTo = originalScrollTo;
        setScrollY(0);
    });

    /**
     * Renders pjax and clicks its link.
     * @param {string} [attributes] Attributes for the nilla-pjax element.
     */
    async function clickLink(attributes) {
        document.body.innerHTML = pjaxHtml(attributes);
        await isRendered(getPjax);
        document.getElementById('link').click();
        await settle();
    }

    it('scrolls to the top after loading by default', async () => {
        await clickLink();

        assert.equal(getTarget().textContent, 'Page 2');
        assert.deepEqual(scrollCalls, [[0, 0]]);
    });

    it('does not scroll when data-pjax-scroll is none', async () => {
        await clickLink('data-pjax-scroll="none"');

        assert.equal(getTarget().textContent, 'Page 2');
        assert.deepEqual(scrollCalls, []);
    });

    it('falls back to the default for an unknown data-pjax-scroll value', async () => {
        await clickLink('data-pjax-scroll="sideways"');

        assert.deepEqual(scrollCalls, [[0, 0]]);
    });

    it('scrolls the target into view when it is above the viewport and the mode is target', async () => {
        document.body.innerHTML = pjaxHtml('data-pjax-scroll="target"');
        await isRendered(getPjax);
        let scrolledIntoView = false;
        getTarget().getBoundingClientRect = () => ({ top: -200 });
        getTarget().scrollIntoView = () => {
            scrolledIntoView = true;
        };

        document.getElementById('link').click();
        await settle();

        assert.ok(scrolledIntoView, 'target should scroll into view');
        assert.deepEqual(scrollCalls, [], 'the window should not jump to the top');
    });

    it('leaves the page alone when the target is already in view and the mode is target', async () => {
        document.body.innerHTML = pjaxHtml('data-pjax-scroll="target"');
        await isRendered(getPjax);
        let scrolledIntoView = false;
        getTarget().getBoundingClientRect = () => ({ top: 120 });
        getTarget().scrollIntoView = () => {
            scrolledIntoView = true;
        };

        document.getElementById('link').click();
        await settle();

        assert.ok(!scrolledIntoView);
        assert.deepEqual(scrollCalls, []);
    });

    it('restores the scroll position when going back', async () => {
        document.body.innerHTML = pjaxHtml();
        await isRendered(getPjax);
        const firstState = window.history.state;
        assert.ok(firstState.key, 'the first history entry should have a key');

        // the reader scrolled down the first page, then followed the link
        setScrollY(640);
        document.getElementById('link').click();
        await settle();
        assert.notEqual(window.history.state.key, firstState.key, 'the new entry should have its own key');

        scrollCalls = [];
        responseBody = '<p>Page 1</p>';
        window.dispatchEvent(new window.PopStateEvent('popstate', { state: firstState }));
        await settle();

        assert.equal(getTarget().textContent, 'Page 1');
        assert.deepEqual(scrollCalls, [[0, 640]], 'back should return to where the reader was');
    });

    it('follows the scroll mode when going back to an entry with no saved position', async () => {
        document.body.innerHTML = pjaxHtml();
        await isRendered(getPjax);

        window.dispatchEvent(new window.PopStateEvent('popstate', { state: { url: 'https://localhost/old', title: 'Old', key: 'unknown' } }));
        await settle();

        assert.deepEqual(scrollCalls, [[0, 0]]);
    });

    it('takes over scroll restoration while connected, and gives it back when removed', async () => {
        document.body.innerHTML = pjaxHtml();
        await isRendered(getPjax);
        assert.equal(window.history.scrollRestoration, 'manual');

        getPjax().remove();
        assert.equal(window.history.scrollRestoration, 'auto');
    });

    it('focuses the target after loading, so the new content is announced', async () => {
        await clickLink();

        assert.equal(document.activeElement, getTarget());
        assert.equal(getTarget().getAttribute('tabindex'), '-1');
    });

    it('keeps an existing tabindex on the target', async () => {
        document.body.innerHTML = pjaxHtml().replace('data-pjax-target', 'data-pjax-target tabindex="0"');
        await isRendered(getPjax);

        document.getElementById('link').click();
        await settle();

        assert.equal(getTarget().getAttribute('tabindex'), '0');
        assert.equal(document.activeElement, getTarget());
    });

    it('focuses an autofocus element in the new content instead of the target', async () => {
        responseBody = '<p>Page 2</p><input id="first" autofocus>';
        await clickLink();

        assert.equal(document.activeElement, document.getElementById('first'));
    });
});
