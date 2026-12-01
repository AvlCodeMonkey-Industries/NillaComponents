/**
 * Unit tests for nilla-pjax scrolling, back and forward scroll restoration, focus after loading, and re-attaching.
 */

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import isRendered from '../testUtils/isRendered.js';
import setupDom from '../testUtils/setupDom.js';
import tick from '../testUtils/tick.js';

await setupDom('<!DOCTYPE html><html><head><title>Scroll Test</title></head><body></body></html>', 'https://localhost/');

await import('../../src/components/PJax.js');
const { default: PJaxNavigatingEvent } = await import('../../src/events/PJaxNavigatingEvent.js');

/**
 * Builds the pjax markup.
 * @param {string} [attributes] Attributes for the nilla-pjax element.
 * @returns {string} HTML.
 */
const pjaxHtml = (attributes = '') => `
    <nilla-pjax ${attributes}>
        <a href="https://localhost/page-2" id="link">Page 2</a>
        <form action="https://localhost/search" method="get" id="search"><input name="q" value="fig"></form>
        <div data-pjax-target>Initial Content</div>
        <nilla-info data-pjax-info-dialog data-dialog-content="Failed" data-dialog-ok="OK"></nilla-info>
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
 * Waits until the target shows the given text.
 * @param {string} text Text to wait for.
 * @returns {Promise<void>}
 */
const waitForContent = text => isRendered(() => getTarget()?.textContent === text);

/**
 * Waits until the error dialog opens, then closes it. jsdom doesn't implement modal dialogs, so they're stubbed meanwhile.
 * @returns {Promise<void>}
 */
async function waitForErrorAndClose() {
    HTMLDialogElement.prototype.showModal = () => {
    };
    HTMLDialogElement.prototype.close = function(returnValue) {
        this.returnValue = returnValue;
        this.dispatchEvent(new window.Event('close'));
    };
    try {
        await isRendered(() => document.querySelector('dialog[data-nilla-dialog]'));
        document.querySelector('dialog[data-nilla-dialog] button').click();
        await tick();
    } finally {
        delete HTMLDialogElement.prototype.showModal;
        delete HTMLDialogElement.prototype.close;
    }
}

/**
 * Simulates going back or forward. The browser changes the address before it fires popstate.
 * @param {{ url: string }} state State of the history entry.
 */
function traverse(state) {
    window.history.replaceState(state, '', state.url);
    window.dispatchEvent(new window.PopStateEvent('popstate', { state }));
}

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
    const originalGetComputedStyle = window.getComputedStyle;
    /** @type {[number, number][]} */
    let scrollCalls;
    /** @type {{ body: string, status: number }} */
    let nextResponse;

    beforeEach(() => {
        scrollCalls = [];
        nextResponse = { body: '<p>Page 2</p>', status: 200 };
        window.scrollTo = (x, y) => scrollCalls.push([x, y]);
        global.fetch = async () => new Response(nextResponse.body, {
            status: nextResponse.status,
            statusText: nextResponse.status === 200 ? 'OK' : 'Error',
            headers: { 'Content-Type': 'text/html' },
        });
        setScrollY(0);
        window.history.scrollRestoration = 'auto';
        // PJax ignores links to the page that's showing, so start each test on the home page
        window.history.replaceState(null, '', '/');
    });

    afterEach(() => {
        document.body.innerHTML = '';
        global.fetch = originalFetch;
        window.scrollTo = originalScrollTo;
        window.getComputedStyle = originalGetComputedStyle;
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
        await waitForContent('Page 2');
    }

    it('should scroll to the top after loading when no scroll mode is set', async () => {
        await clickLink();

        assert.deepEqual(scrollCalls, [[0, 0]]);
    });

    it('should not scroll when data-scroll is none', async () => {
        await clickLink('data-scroll="none"');

        assert.deepEqual(scrollCalls, []);
    });

    it('should scroll to the top when data-scroll is unknown', async () => {
        await clickLink('data-scroll="sideways"');

        assert.deepEqual(scrollCalls, [[0, 0]]);
    });

    it('should scroll the target into view when it is above the viewport and the mode is target', async () => {
        document.body.innerHTML = pjaxHtml('data-scroll="target"');
        await isRendered(getPjax);
        let scrolledIntoView = false;
        getTarget().getBoundingClientRect = () => ({ top: -200 });
        getTarget().scrollIntoView = () => {
            scrolledIntoView = true;
        };

        document.getElementById('link').click();
        await waitForContent('Page 2');

        assert.ok(scrolledIntoView, 'target should scroll into view');
        assert.deepEqual(scrollCalls, [], 'the window should not jump to the top');
    });

    it('should leave the page alone when the target is in view and the mode is target', async () => {
        document.body.innerHTML = pjaxHtml('data-scroll="target"');
        await isRendered(getPjax);
        let scrolledIntoView = false;
        getTarget().getBoundingClientRect = () => ({ top: 120 });
        getTarget().scrollIntoView = () => {
            scrolledIntoView = true;
        };

        document.getElementById('link').click();
        await waitForContent('Page 2');

        assert.ok(!scrolledIntoView);
        assert.deepEqual(scrollCalls, []);
    });

    it('should scroll the target into view when it is under a sticky header set by scroll-margin-top', async () => {
        document.body.innerHTML = pjaxHtml('data-scroll="target"');
        await isRendered(getPjax);
        let scrolledIntoView = false;
        const target = getTarget();
        target.getBoundingClientRect = () => ({ top: 30 });
        target.scrollIntoView = () => {
            scrolledIntoView = true;
        };
        window.getComputedStyle = el => (el === target ? { scrollMarginTop: '64px' } : originalGetComputedStyle(el));

        document.getElementById('link').click();
        await waitForContent('Page 2');

        assert.ok(scrolledIntoView, 'a target hidden under a 64px header should scroll into view');
    });

    it('should restore the scroll position when going back', async () => {
        document.body.innerHTML = pjaxHtml();
        await isRendered(getPjax);
        const firstState = window.history.state;
        assert.ok(firstState.key, 'the first history entry should have a key');

        // reader scrolled down the first page, then followed the link
        setScrollY(640);
        document.getElementById('link').click();
        await waitForContent('Page 2');
        assert.notEqual(window.history.state.key, firstState.key, 'the new entry should have its own key');

        scrollCalls = [];
        nextResponse = { body: '<p>Page 1</p>', status: 200 };
        traverse(firstState);
        await waitForContent('Page 1');

        assert.deepEqual(scrollCalls, [[0, 640]], 'back should return to where the reader was');
    });

    it('should keep the showing page as the current entry when going back fails', async () => {
        document.body.innerHTML = pjaxHtml();
        await isRendered(getPjax);
        const firstState = window.history.state;

        setScrollY(300);
        document.getElementById('link').click();
        await waitForContent('Page 2');

        // going back fails, so page 2 is still showing
        nextResponse = { body: 'Server error', status: 500 };
        traverse(firstState);
        await waitForErrorAndClose();
        assert.equal(getTarget().textContent, 'Page 2');

        // reader scrolls page 2 and tries again; page 2's position must not overwrite page 1's
        setScrollY(500);
        scrollCalls = [];
        nextResponse = { body: '<p>Page 1</p>', status: 200 };
        traverse(firstState);
        await waitForContent('Page 1');

        assert.deepEqual(scrollCalls, [[0, 300]]);
    });

    it('should follow the scroll mode when going back to an entry with no saved position', async () => {
        document.body.innerHTML = pjaxHtml();
        await isRendered(getPjax);

        nextResponse = { body: '<p>Old</p>', status: 200 };
        traverse({ url: 'https://localhost/old', title: 'Old', key: 'unknown' });
        await waitForContent('Old');

        assert.deepEqual(scrollCalls, [[0, 0]]);
    });

    it('should take over scroll restoration while connected, and give it back when removed', async () => {
        document.body.innerHTML = pjaxHtml();
        await isRendered(getPjax);
        assert.equal(window.history.scrollRestoration, 'manual');

        getPjax().remove();
        assert.equal(window.history.scrollRestoration, 'auto');
    });

    it('should keep working when moved to another place in the page', async () => {
        document.body.innerHTML = `<section id="first"></section><section id="second"></section>`;
        const holder = document.createElement('div');
        holder.innerHTML = pjaxHtml();
        document.getElementById('first').append(holder.firstElementChild);
        await isRendered(getPjax);

        document.getElementById('second').append(getPjax());
        assert.equal(window.history.scrollRestoration, 'manual', 'scroll restoration should be taken over again');

        document.getElementById('link').click();
        await waitForContent('Page 2');
    });

    it('should let a navigating listener stop a GET form', async () => {
        document.body.innerHTML = pjaxHtml();
        await isRendered(getPjax);
        let requested = false;
        global.fetch = async () => {
            requested = true;
            return new Response('<p>Results</p>', { status: 200, headers: { 'Content-Type': 'text/html' } });
        };
        let navigatingUrl;
        const stop = (event) => {
            navigatingUrl = event.url;
            event.preventDefault();
        };
        document.addEventListener(PJaxNavigatingEvent.Name, stop);

        document.getElementById('search').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
        await isRendered(() => navigatingUrl);
        await tick();
        document.removeEventListener(PJaxNavigatingEvent.Name, stop);

        assert.equal(new URL(navigatingUrl).searchParams.get('q'), 'fig');
        assert.ok(!requested, 'the search should not be requested once a listener stops it');
        assert.equal(getTarget().textContent, 'Initial Content');
    });

    it('should focus the target after loading so the new content is announced', async () => {
        await clickLink();

        assert.equal(document.activeElement, getTarget());
        assert.equal(getTarget().getAttribute('tabindex'), '-1');
    });

    it('should keep an existing tabindex on the target when focusing it', async () => {
        document.body.innerHTML = pjaxHtml().replace('data-pjax-target', 'data-pjax-target tabindex="0"');
        await isRendered(getPjax);

        document.getElementById('link').click();
        await waitForContent('Page 2');

        assert.equal(getTarget().getAttribute('tabindex'), '0');
        assert.equal(document.activeElement, getTarget());
    });

    it('should focus an autofocus element in the new content instead of the target', async () => {
        nextResponse = { body: '<p>Page 2</p><input id="first" autofocus>', status: 200 };
        document.body.innerHTML = pjaxHtml();
        await isRendered(getPjax);

        document.getElementById('link').click();
        await isRendered(() => document.getElementById('first'));
        await tick();

        assert.equal(document.activeElement, document.getElementById('first'));
    });
});
