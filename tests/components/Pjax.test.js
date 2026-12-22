/**
 * Unit tests for nilla-pjax.
 */

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import isRendered from '../testUtils/isRendered.js';
import setupDom from '../testUtils/setupDom.js';
import tick from '../testUtils/tick.js';

const defaultTitle = 'Pjax Test';
const defaultDesc = 'Pjax Description';
const defaultUrl = 'https://localhost/';
// Setup jsdom first
await setupDom(
    `<!DOCTYPE html><html><head><title>${defaultTitle}</title><meta name="description" content="${defaultDesc}"></head><body></body></html>`,
    defaultUrl,
);

// Import the custom element after jsdom is set up
await import('../../src/components/PJax.js');
const { default: PJaxErrorEvent } = await import('../../src/events/PJaxErrorEvent.js');
const { default: PJaxNavigatingEvent } = await import('../../src/events/PJaxNavigatingEvent.js');

const pjaxHtml = `
    <nilla-pjax data-version="1.2.3">
        <div data-pjax-target>Initial Content</div>
        <div data-pjax-loading-indicator></div>
        <nilla-info data-pjax-info-dialog></nilla-info>
        <a href="https://localhost/test-link" id="test-link">Test Link</a>
        <form action="/form" method="post" id="test-form">
            <input name="field" value="value" />
            <button type="submit">Submit</button>
        </form>
    </nilla-pjax>
`;

/**
 * Gets the pjax element.
 * @returns {HTMLElement | null | undefined} PJax element
 */
function getPjax() {
    return document.body.querySelector('nilla-pjax');
}

/**
 * Gets the target element for content replacement.
 * @returns {HTMLElement | null | undefined} Target element
 */
function getTarget() {
    return getPjax()?.querySelector('[data-pjax-target]');
}

/**
 * Gets the loading indicator element.
 * @returns {HTMLElement | null | undefined} Loading indicator element
 */
function getLoadingIndicator() {
    return getPjax()?.querySelector('[data-pjax-loading-indicator]');
}

/**
 * Gets the info dialog element.
 * @returns {HTMLElement | null | undefined} Info dialog element
 */
function getInfoDialog() {
    return getPjax()?.querySelector('[data-pjax-info-dialog]');
}

/**
 * Cancels an event once PJax has seen it, since jsdom can't navigate.
 * @param {Event} event Event about to be dispatched.
 */
function cancelAfterPjax(event) {
    window.addEventListener(event.type, x => x.preventDefault(), { once: true });
}

/**
 * Simulates going back or forward. The browser changes the address before it fires popstate.
 * @param {{ url: string }} state State of the history entry.
 */
function traverse(state) {
    window.history.replaceState(state, '', state.url);
    window.dispatchEvent(new window.PopStateEvent('popstate', { state }));
}

describe('nilla-pjax', () => {
    beforeEach(async () => {
        document.body.innerHTML = pjaxHtml;

        await isRendered(getPjax);
    });

    it('should add popstate listener on init', async () => {
        let popStateAdded = false;
        const originalAddEventListener = window.addEventListener;
        window.addEventListener = (type, fn) => {
            if (type === 'popstate') popStateAdded = true;
            // Call through to original to avoid breaking other logic
            return originalAddEventListener.call(window, type, fn);
        };

        // Re-render PJax to trigger initialization
        document.body.innerHTML = pjaxHtml;
        await isRendered(getPjax);

        assert.ok(popStateAdded, 'popstate listener should be added');
        window.addEventListener = originalAddEventListener;
    });

    it('should add click listener on component on init', async () => {
        let clickAdded = false;
        // Patch addEventListener on the prototype before element is created
        const originalAddEventListener = HTMLElement.prototype.addEventListener;
        HTMLElement.prototype.addEventListener = function(type, fn) {
            if (type === 'click' && this.tagName === 'NILLA-PJAX') {
                clickAdded = true;
            }
            return originalAddEventListener.call(this, type, fn);
        };

        // Re-render PJax to trigger initialization
        document.body.innerHTML = pjaxHtml;
        await isRendered(getPjax);

        assert.ok(clickAdded, 'click listener should be added on PJax component');
        HTMLElement.prototype.addEventListener = originalAddEventListener;
    });

    it('should add submit listener on component on init', async () => {
        let submitAdded = false;
        const originalAddEventListener = HTMLElement.prototype.addEventListener;
        HTMLElement.prototype.addEventListener = function(type, fn) {
            if (type === 'submit' && this.tagName === 'NILLA-PJAX') {
                submitAdded = true;
            }
            return originalAddEventListener.call(this, type, fn);
        };

        // Re-render PJax to trigger initialization
        document.body.innerHTML = pjaxHtml;
        await isRendered(getPjax);

        assert.ok(submitAdded, 'submit listener should be added on PJax component');
        HTMLElement.prototype.addEventListener = originalAddEventListener;
    });

    it('should replace state on init', async () => {
        let stateReplaced = false;
        const originalReplaceState = window.history.replaceState;
        let stateTitle = '';
        let stateUrl = '';
        window.history.replaceState = function(state, unused) {
            stateTitle = state.title;
            stateUrl = state.url;
            stateReplaced = true;
            return originalReplaceState.call(this, state, unused);
        };

        // Re-render PJax to trigger initialization
        document.body.innerHTML = pjaxHtml;
        await isRendered(getPjax);

        assert.ok(stateReplaced, 'history.replaceState should be called on init');
        assert.strictEqual(stateTitle, defaultTitle, 'history.replaceState should be called with current document title');
        assert.strictEqual(stateUrl, defaultUrl, 'history.replaceState should be called with current URL');
        window.history.replaceState = originalReplaceState;
    });

    it('should remove popstate listener on disconnect', async () => {
        const pjax = getPjax();
        let popStateRemoved = false;
        const originalRemoveEventListener = window.removeEventListener;
        window.removeEventListener = (type, fn) => {
            if (type === 'popstate') popStateRemoved = true;
            originalRemoveEventListener.call(window, type, fn);
        };
        // Remove PJax from DOM
        pjax.remove();

        // Wait for disconnectedCallback
        await tick();

        assert.ok(popStateRemoved, 'popstate listener should be removed');
        window.removeEventListener = originalRemoveEventListener;
    });

    it('should remove click listener on component on disconnect', async () => {
        const pjax = getPjax();
        let clickRemoved = false;
        const originalRemoveEventListener = HTMLElement.prototype.removeEventListener;
        HTMLElement.prototype.removeEventListener = function(type, fn) {
            if (type === 'click' && this === pjax) {
                clickRemoved = true;
            }
            return originalRemoveEventListener.call(this, type, fn);
        };

        // Remove PJax from DOM to trigger disconnectedCallback
        pjax.remove();
        // Wait for disconnectedCallback
        await tick();

        assert.ok(clickRemoved, 'click listener should be removed from PJax component');
        HTMLElement.prototype.removeEventListener = originalRemoveEventListener;
    });

    it('should remove submit listener on component on disconnect', async () => {
        const pjax = getPjax();
        let submitRemoved = false;
        const originalRemoveEventListener = HTMLElement.prototype.removeEventListener;
        HTMLElement.prototype.removeEventListener = function(type, fn) {
            if (type === 'submit' && this === pjax) {
                submitRemoved = true;
            }
            return originalRemoveEventListener.call(this, type, fn);
        };

        // Remove PJax from DOM to trigger disconnectedCallback
        pjax.remove();
        // Wait for disconnectedCallback
        await tick();

        assert.ok(submitRemoved, 'submit listener should be removed from PJax component');
        HTMLElement.prototype.removeEventListener = originalRemoveEventListener;
    });

    it('should request a page and update content after onPopState', async () => {
        // Arrange: set up initial state and spy on fetch
        const target = getTarget();
        target.innerHTML = 'Initial Content';

        // Patch PJax's fetch to simulate a navigation response
        const originalFetch = global.fetch;
        global.fetch = async () => {
            return new Response('<span>PopState Content</span>', {
                status: 200,
                headers: { 'Content-Type': 'text/html', 'x-pjax-title': 'New Title', 'x-pjax-description': 'New Description' },
            });
        };

        // Act: simulate popstate event
        traverse({ url: 'https://localhost/earlier' });

        // Wait for PJax to process the event and update the DOM
        await tick();

        // Assert: target content should be updated
        assert.ok(
            target.innerHTML.includes('PopState Content'),
            'Target content should be updated after popstate navigation',
        );
        assert.strictEqual(document.title, 'New Title', 'Document title should be updated after popstate navigation');
        const metaDescription = document.querySelector('meta[name="description"]');
        assert.ok(metaDescription, 'Meta description tag not found');
        assert.strictEqual(metaDescription.content, 'New Description', 'Document description should be updated after popstate navigation');

        // Cleanup
        global.fetch = originalFetch;
    });

    it('should not request a page if popstate event has no state', async () => {
        const target = getTarget();
        target.innerHTML = 'Initial Content';

        // Patch fetch to fail if called
        const originalFetch = global.fetch;
        let fetchCalled = false;
        global.fetch = async () => {
            fetchCalled = true;
            return new Response('<span>Should not be called</span>', { status: 200 });
        };

        // Act: simulate popstate event with no state
        window.dispatchEvent(new PopStateEvent('popstate', { state: null }));

        // Wait for PJax to process
        await tick();

        // Assert: fetch should not be called, content should not change
        assert.strictEqual(target.innerHTML, 'Initial Content', 'Content should not change');
        assert.ok(!fetchCalled, 'fetch should not be called');

        global.fetch = originalFetch;
    });

    it('should not request a page if popstate event state has no url', async () => {
        const target = getTarget();
        target.innerHTML = 'Initial Content';

        // Patch fetch to fail if called
        const originalFetch = global.fetch;
        let fetchCalled = false;
        global.fetch = async () => {
            fetchCalled = true;
            return new Response('<span>Should not be called</span>', { status: 200 });
        };

        // Act: simulate popstate event with state missing url
        window.dispatchEvent(new PopStateEvent('popstate', { state: { title: 'Missing URL' } }));

        // Wait for PJax to process
        await tick();

        // Assert: fetch should not be called, content should not change
        assert.strictEqual(target.innerHTML, 'Initial Content', 'Content should not change');
        assert.ok(!fetchCalled, 'fetch should not be called');

        global.fetch = originalFetch;
    });

    it('should show error dialog if fetch fails during onPopState', async () => {
        // Arrange: mock fetch to throw an error
        const originalFetch = global.fetch;
        global.fetch = async () => {
            throw new Error('Simulated fetch error');
        };

        // Spy on info dialog show method
        const pjax = getPjax();
        const infoDialog = pjax.querySelector('[data-pjax-info-dialog]');
        let showCalled = false;
        infoDialog.show = () => {
            showCalled = true;
        };

        // Act: simulate popstate event with new url
        traverse({ url: 'https://localhost/abc' });
        // Wait for PJax to process
        await tick();

        // Assert: info dialog should be shown
        assert.ok(showCalled, 'Info dialog show should be called on fetch error');

        // Cleanup
        global.fetch = originalFetch;
    });

    it('should request a page and update content after onClickListener', async () => {
        const target = getTarget();
        const indicator = getLoadingIndicator();
        target.innerHTML = 'Initial Content';

        // Patch fetch to simulate a navigation response
        const originalFetch = global.fetch;
        global.fetch = async () => {
            // Assert loading indicator is shown during fetch
            assert.equal(indicator.getAttribute('aria-busy'), 'true', 'Loading indicator should be visible during fetch');
            assert.equal(indicator.getAttribute('aria-busy'), 'true', 'Loading indicator should be marked busy during fetch');
            return new Response('<span>Clicked Content</span>', {
                status: 200,
                headers: { 'Content-Type': 'text/html', 'x-pjax-title': 'Clicked Title' },
            });
        };

        // Patch pushState to capture arguments
        let pushStateCalled = false;
        let pushStateArgs = null;
        const originalPushState = window.history.pushState;
        window.history.pushState = function(state, unused, url) {
            pushStateCalled = true;
            pushStateArgs = { state, url };
            return originalPushState.apply(this, arguments);
        };

        // Act: simulate click event on valid internal link
        const link = document.getElementById('test-link');
        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        cancelAfterPjax(event);
        link.dispatchEvent(event);

        await tick();

        assert.ok(
            target.innerHTML.includes('Clicked Content'),
            'Target content should be updated after link click',
        );
        assert.strictEqual(document.title, 'Clicked Title', 'Document title should be updated after link click');
        assert.equal(indicator.getAttribute('aria-busy'), null, 'Loading indicator should be hidden after fetch');
        assert.ok(!indicator.hasAttribute('aria-busy'), 'Loading indicator should not be busy after fetch');
        assert.ok(pushStateCalled, 'pushState should be called after navigation');
        assert.ok(pushStateArgs && typeof pushStateArgs.state === 'object', 'pushState should be called with a state object');
        assert.ok(pushStateArgs.url.includes('/test-link'), 'pushState should be called with the correct URL');

        // Cleanup
        global.fetch = originalFetch;
    });

    describe('when a listener can cancel navigation', () => {
        const originalFetch = global.fetch;
        const originalPushState = window.history.pushState;
        let fetchCount;
        let navigating;
        let pushStateArgs;

        const onNavigating = (event) => {
            event.preventDefault();
            navigating = event;
        };

        beforeEach(async () => {
            // earlier tests leave the location on the link, which PJax ignores. recreate it so it starts from the root
            window.history.replaceState({ url: '/', title: defaultTitle }, '', '/');
            document.body.innerHTML = pjaxHtml;
            await isRendered(getPjax);
            fetchCount = 0;
            navigating = undefined;
            pushStateArgs = undefined;
            global.fetch = async () => {
                fetchCount += 1;
                return new Response('<span>New Content</span>', { status: 200, headers: { 'Content-Type': 'text/html' } });
            };
            window.history.pushState = function(state, unused, url) {
                pushStateArgs = { state, url };
                return originalPushState.apply(this, arguments);
            };
            document.addEventListener(PJaxNavigatingEvent.Name, onNavigating);
        });

        afterEach(() => {
            document.removeEventListener(PJaxNavigatingEvent.Name, onNavigating);
            global.fetch = originalFetch;
            window.history.pushState = originalPushState;
        });

        /**
         * Clicks the test link.
         * @returns {Promise<void>} Resolves once PJax has handled the click.
         */
        async function clickLink() {
            const event = new MouseEvent('click', { bubbles: true, cancelable: true });
            cancelAfterPjax(event);
            document.getElementById('test-link').dispatchEvent(event);
            await tick();
        }

        /**
         * Simulates the back button.
         * @returns {Promise<void>} Resolves once PJax has handled the event.
         */
        async function goBack() {
            traverse({ url: 'https://localhost/previous' });
            await tick();
        }

        it('should wait to load the page for a link until the listener proceeds', async () => {
            await clickLink();

            assert.strictEqual(fetchCount, 0, 'Page should not load while the navigation is canceled');
            assert.ok(navigating.url.pathname.endsWith('/test-link'), 'Event should include the url');

            await navigating.proceed();

            assert.strictEqual(fetchCount, 1);
            assert.ok(getTarget().innerHTML.includes('New Content'));
            assert.ok(pushStateArgs.url.includes('/test-link'), 'History should be updated once the navigation continues');
        });

        it('should not load a link or change history if the listener cancels and the user stays', async () => {
            await clickLink();

            navigating.cancel();

            assert.strictEqual(fetchCount, 0);
            assert.strictEqual(pushStateArgs, undefined);
        });

        it('should wait to load the page for back navigation until the listener proceeds', async () => {
            await goBack();

            assert.strictEqual(fetchCount, 0, 'Page should not load while the navigation is canceled');
            assert.strictEqual(navigating.url.pathname, '/previous');

            await navigating.proceed();

            assert.strictEqual(fetchCount, 1);
            assert.ok(getTarget().innerHTML.includes('New Content'));
        });

        it('should put the url of the current page back if the user stays after going back', async () => {
            await goBack();

            navigating.cancel();

            assert.strictEqual(fetchCount, 0);
            assert.ok(pushStateArgs, 'The url of the page that is still showing should be pushed');
            assert.strictEqual(pushStateArgs.url, pushStateArgs.state.url);
            assert.ok(!pushStateArgs.url.includes('previous'));
        });

        it('should keep history in sync so a link to the page that was left pushes a new entry', async () => {
            await goBack();
            await navigating.proceed();
            pushStateArgs = undefined;

            document.removeEventListener(PJaxNavigatingEvent.Name, onNavigating);
            await clickLink();

            assert.ok(pushStateArgs, 'Navigating to a different url than the one shown should update history');
            assert.ok(pushStateArgs.url.includes('/test-link'));
        });
    });

    it('should load a link with GET even when it has data-pjax-method', async () => {
        // PJax ignores links to the page that's showing, so start on the home page
        window.history.replaceState(null, '', '/');
        const link = document.getElementById('test-link');
        link.dataset.pjaxMethod = 'delete';
        const originalFetch = global.fetch;
        let method;
        global.fetch = async (url, options) => {
            method = options.method;
            return new Response('<span>Linked</span>', { status: 200, headers: { 'Content-Type': 'text/html' } });
        };

        link.click();
        await isRendered(() => method);

        assert.equal(method, 'GET');
        global.fetch = originalFetch;
        delete link.dataset.pjaxMethod;
    });

    it('should not request a page if link is being edited', async () => {
        const originalFetch = global.fetch;
        let fetchCalled = false;
        global.fetch = async () => {
            fetchCalled = true;
            return new Response('<span>Should not be called</span>', { status: 200 });
        };
        const editor = document.createElement('div');
        editor.setAttribute('contenteditable', 'true');
        editor.innerHTML = '<a href="https://localhost/edited">Edited</a>';
        getPjax().appendChild(editor);

        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        editor.firstChild.dispatchEvent(event);
        await tick();

        assert.ok(!fetchCalled, 'fetch should not be called');
        assert.strictEqual(event.defaultPrevented, false);
        global.fetch = originalFetch;
    });

    it('should not request a page if link has exclude attribute', async () => {
        const target = getTarget();
        target.innerHTML = 'Initial Content';

        // Add exclude attribute to link
        const link = document.getElementById('test-link');
        link.dataset.pjaxNoFollow = '';

        // Patch fetch to fail if called
        const originalFetch = global.fetch;
        let fetchCalled = false;
        global.fetch = async () => {
            fetchCalled = true;
            return new Response('<span>Should not be called</span>', { status: 200 });
        };

        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        cancelAfterPjax(event);
        link.dispatchEvent(event);
        await tick();

        assert.strictEqual(target.innerHTML, 'Initial Content', 'Content should not change');
        assert.ok(!fetchCalled, 'fetch should not be called');

        global.fetch = originalFetch;
    });

    it('should not request a page for right click on link', async () => {
        const target = getTarget();
        target.innerHTML = 'Initial Content';
        const link = document.getElementById('test-link');

        const originalFetch = global.fetch;
        let fetchCalled = false;
        global.fetch = async () => {
            fetchCalled = true;
            return new Response('<span>Should not be called</span>', { status: 200 });
        };

        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 2 }));
        await tick();

        assert.strictEqual(target.innerHTML, 'Initial Content', 'Content should not change');
        assert.ok(!fetchCalled, 'fetch should not be called');

        global.fetch = originalFetch;
    });

    it('should not request a page for modified click on link', async () => {
        const target = getTarget();
        target.innerHTML = 'Initial Content';
        const link = document.getElementById('test-link');

        const originalFetch = global.fetch;
        let fetchCalled = false;
        global.fetch = async () => {
            fetchCalled = true;
            return new Response('<span>Should not be called</span>', { status: 200 });
        };

        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
        await tick();

        assert.strictEqual(target.innerHTML, 'Initial Content', 'Content should not change');
        assert.ok(!fetchCalled, 'fetch should not be called');

        global.fetch = originalFetch;
    });

    it('should not request a page if link is external', async () => {
        const target = getTarget();
        target.innerHTML = 'Initial Content';

        // Change link to external
        const link = document.getElementById('test-link');
        link.href = 'https://external.com/test';

        // Patch fetch to fail if called
        const originalFetch = global.fetch;
        let fetchCalled = false;
        global.fetch = async () => {
            fetchCalled = true;
            return new Response('<span>Should not be called</span>', { status: 200 });
        };

        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        cancelAfterPjax(event);
        link.dispatchEvent(event);
        await tick();

        assert.strictEqual(target.innerHTML, 'Initial Content', 'Content should not change');
        assert.ok(!fetchCalled, 'fetch should not be called');

        global.fetch = originalFetch;
    });

    it('should not request a page if link is to an ignored file type', async () => {
        const target = getTarget();
        target.innerHTML = 'Initial Content';

        // Change link to a PDF file
        const link = document.getElementById('test-link');
        link.href = 'https://localhost/file.pdf';

        // Patch fetch to fail if called
        const originalFetch = global.fetch;
        let fetchCalled = false;
        global.fetch = async () => {
            fetchCalled = true;
            return new Response('<span>Should not be called</span>', { status: 200 });
        };

        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        cancelAfterPjax(event);
        link.dispatchEvent(event);
        await tick();

        assert.strictEqual(target.innerHTML, 'Initial Content', 'Content should not change');
        assert.ok(!fetchCalled, 'fetch should not be called');

        global.fetch = originalFetch;
    });

    it('should not request a page if link has invalid URL', async () => {
        const target = getTarget();
        target.innerHTML = 'Initial Content';

        // Change link to an invalid URL
        const link = document.getElementById('test-link');
        link.href = 'https://[invalid-url]';

        // Patch fetch to fail if called
        const originalFetch = global.fetch;
        let fetchCalled = false;
        global.fetch = async () => {
            fetchCalled = true;
            return new Response('<span>Should not be called</span>', { status: 200 });
        };

        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        await tick();

        assert.strictEqual(target.innerHTML, 'Initial Content', 'Content should not change');
        assert.ok(!fetchCalled, 'fetch should not be called');

        global.fetch = originalFetch;
    });

    it('should not request a page if clicked element is not a link', async () => {
        const target = getTarget();
        target.innerHTML = 'Initial Content';

        // Patch fetch to fail if called
        const originalFetch = global.fetch;
        let fetchCalled = false;
        global.fetch = async () => {
            fetchCalled = true;
            return new Response('<span>Should not be called</span>', { status: 200 });
        };

        // Act: simulate click event on a div
        target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        await tick();

        assert.strictEqual(target.innerHTML, 'Initial Content', 'Content should not change');
        assert.ok(!fetchCalled, 'fetch should not be called');

        global.fetch = originalFetch;
    });

    it('should show error dialog if fetch fails during onClickListener', async () => {
        const indicator = getLoadingIndicator();
        // Arrange: mock fetch to throw an error
        const originalFetch = global.fetch;
        global.fetch = async () => {
            assert.equal(indicator.getAttribute('aria-busy'), 'true', 'Loading indicator should be visible during fetch');
            throw new Error('Simulated fetch error');
        };
        const link = document.getElementById('test-link');
        link.href = 'https://localhost/new-link';

        // Spy on info dialog show method
        const infoDialog = getInfoDialog();
        let showCalled = false;
        infoDialog.show = () => {
            showCalled = true;
        };

        // Act: simulate link click to trigger fetch
        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'target', { value: link, enumerable: true });
        link.dispatchEvent(event);

        // Wait for PJax to process
        await tick();

        // Assert: info dialog should be shown and loading indicator hidden
        assert.ok(showCalled, 'Info dialog show should be called on fetch error');
        assert.equal(indicator.getAttribute('aria-busy'), null, 'Loading indicator should be hidden after fetch error');

        global.fetch = originalFetch;
    });

    it('should request a page and update content after onSubmitListener', async () => {
        const target = getTarget();
        const indicator = getLoadingIndicator();
        target.innerHTML = 'Initial Content';

        // Patch fetch to simulate a form submission response
        const originalFetch = global.fetch;
        global.fetch = async () => {
            assert.equal(indicator.getAttribute('aria-busy'), 'true', 'Loading indicator should be visible during fetch');
            return new Response('<span>Form Submitted Content</span>', {
                status: 200,
                headers: { 'Content-Type': 'text/html', 'x-pjax-title': 'Form Title', 'x-pjax-description': 'Form Description' },
            });
        };

        // Patch pushState to capture arguments
        let pushStateCalled = false;
        let pushStateArgs = null;
        const originalPushState = window.history.pushState;
        window.history.pushState = function(state, unused, url) {
            pushStateCalled = true;
            pushStateArgs = { state, url };
            return originalPushState.apply(this, arguments);
        };

        // Act: simulate submit event on valid form
        const form = document.getElementById('test-form');
        const event = new window.Event('submit', { bubbles: true, cancelable: true });
        cancelAfterPjax(event);
        form.dispatchEvent(event);

        await tick();

        assert.ok(
            target.innerHTML.includes('Form Submitted Content'),
            'Target content should be updated after form submit',
        );
        assert.strictEqual(document.title, 'Form Title', 'Document title should be updated after form submit');
        assert.equal(indicator.getAttribute('aria-busy'), null, 'Loading indicator should be hidden after fetch');
        assert.ok(pushStateCalled, 'pushState should be called after form navigation');
        assert.ok(pushStateArgs && typeof pushStateArgs.state === 'object', 'pushState should be called with a state object');
        assert.ok(pushStateArgs.url.includes('/form'), 'pushState should be called with the correct URL');

        const metaDescription = document.querySelector('meta[name="description"]');
        assert.ok(metaDescription, 'Meta description tag not found');
        assert.strictEqual(metaDescription.content, 'Form Description', 'Document description should be updated after form state');

        // Cleanup
        global.fetch = originalFetch;
        window.history.pushState = originalPushState;
    });

    it('should send a GET form as a query string without a body', async () => {
        const target = getTarget();
        const form = document.getElementById('test-form');
        form.method = 'get';
        form.action = 'https://localhost/form?field=old&page=2';
        form.querySelector('input').value = 'a b';

        const originalFetch = global.fetch;
        let request = null;
        global.fetch = async (url, options) => {
            request = { url: new URL(url), options };
            return new Response('<span>Search Results</span>', { status: 200, headers: { 'Content-Type': 'text/html' } });
        };
        const originalPushState = window.history.pushState;
        let pushedUrl = '';
        window.history.pushState = function(state, unused, url) {
            pushedUrl = url;
            return originalPushState.apply(this, arguments);
        };

        const event = new window.Event('submit', { bubbles: true, cancelable: true });
        form.dispatchEvent(event);
        await isRendered(() => pushedUrl);

        assert.equal(request.options.method, 'GET');
        assert.equal(request.options.body, undefined, 'GET requests must not have a body');
        assert.deepEqual(request.url.searchParams.getAll('field'), ['a b'], 'the fields replace the action query');
        assert.equal(request.url.searchParams.get('page'), null);
        assert.ok(target.innerHTML.includes('Search Results'));
        assert.ok(pushedUrl.includes('field=a+b'), 'history should keep the query');

        global.fetch = originalFetch;
        window.history.pushState = originalPushState;
        form.method = 'post';
        form.action = 'https://localhost/form';
    });

    it('should use the form data-pjax-timeout for the request timeout', async () => {
        const form = document.getElementById('test-form');
        form.dataset.pjaxTimeout = '30';

        const originalFetch = global.fetch;
        global.fetch = async () => new Response('<span>Slow Result</span>', { status: 200, headers: { 'Content-Type': 'text/html' } });
        const originalTimeout = AbortSignal.timeout;
        const timeouts = [];
        AbortSignal.timeout = (ms) => {
            timeouts.push(ms);
            return originalTimeout.call(AbortSignal, ms);
        };

        form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
        await isRendered(() => getTarget().textContent.includes('Slow Result'));

        assert.deepEqual(timeouts, [30000]);

        global.fetch = originalFetch;
        AbortSignal.timeout = originalTimeout;
        delete form.dataset.pjaxTimeout;
    });

    it('should fall back to the default timeout when data-pjax-timeout is invalid', async () => {
        const form = document.getElementById('test-form');
        form.dataset.pjaxTimeout = 'abc';

        const originalFetch = global.fetch;
        global.fetch = async () => new Response('<span>Result</span>', { status: 200, headers: { 'Content-Type': 'text/html' } });
        const originalTimeout = AbortSignal.timeout;
        const timeouts = [];
        AbortSignal.timeout = (ms) => {
            timeouts.push(ms);
            return originalTimeout.call(AbortSignal, ms);
        };

        form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
        await isRendered(() => getTarget().textContent.includes('Result'));

        assert.deepEqual(timeouts, [5000]);

        global.fetch = originalFetch;
        AbortSignal.timeout = originalTimeout;
        delete form.dataset.pjaxTimeout;
    });

    it('should not request a page if form has exclude attribute', async () => {
        const target = getTarget();
        target.innerHTML = 'Initial Content';

        // Add exclude attribute to form
        const form = document.getElementById('test-form');
        form.dataset.pjaxNoFollow = '';

        // Patch fetch to fail if called
        const originalFetch = global.fetch;
        let fetchCalled = false;
        global.fetch = async () => {
            fetchCalled = true;
            return new Response('<span>Should not be called</span>', { status: 200 });
        };

        const event = new window.Event('submit', { bubbles: true, cancelable: true });
        cancelAfterPjax(event);
        form.dispatchEvent(event);
        await tick();

        assert.strictEqual(target.innerHTML, 'Initial Content', 'Content should not change');
        assert.ok(!fetchCalled, 'fetch should not be called');

        global.fetch = originalFetch;
    });

    it('should not request a page if form action is invalid', async () => {
        const target = getTarget();
        target.innerHTML = 'Initial Content';

        // Set form action to invalid URL
        const form = document.getElementById('test-form');
        form.action = 'https://[invalid-url]';

        // Patch fetch to fail if called
        const originalFetch = global.fetch;
        let fetchCalled = false;
        global.fetch = async () => {
            fetchCalled = true;
            return new Response('<span>Should not be called</span>', { status: 200 });
        };

        const event = new window.Event('submit', { bubbles: true, cancelable: true });
        cancelAfterPjax(event);
        form.dispatchEvent(event);
        await tick();

        assert.strictEqual(target.innerHTML, 'Initial Content', 'Content should not change');
        assert.ok(!fetchCalled, 'fetch should not be called');

        global.fetch = originalFetch;
    });

    it('should not request a page if form action is external', async () => {
        const target = getTarget();
        target.innerHTML = 'Initial Content';

        // Set form action to external origin
        const form = document.getElementById('test-form');
        form.action = 'https://external.com/form';

        // Patch fetch to fail if called
        const originalFetch = global.fetch;
        let fetchCalled = false;
        global.fetch = async () => {
            fetchCalled = true;
            return new Response('<span>Should not be called</span>', { status: 200 });
        };

        const event = new window.Event('submit', { bubbles: true, cancelable: true });
        cancelAfterPjax(event);
        form.dispatchEvent(event);
        await tick();

        assert.strictEqual(target.innerHTML, 'Initial Content', 'Content should not change');
        assert.ok(!fetchCalled, 'fetch should not be called');

        global.fetch = originalFetch;
    });

    it('should show error dialog if fetch fails during onSubmitListener', async () => {
        // Arrange: mock fetch to throw an error
        const originalFetch = global.fetch;
        global.fetch = async () => {
            throw new Error('Simulated fetch error');
        };

        // Spy on info dialog show method
        const infoDialog = getInfoDialog();
        let showCalled = false;
        infoDialog.show = () => {
            showCalled = true;
        };

        // Act: simulate submit event on valid form
        const form = document.getElementById('test-form');
        const event = new window.Event('submit', { bubbles: true, cancelable: true });
        cancelAfterPjax(event);
        form.dispatchEvent(event);

        // Wait for PJax to process
        await tick();

        // Assert: info dialog should be shown
        assert.ok(showCalled, 'Info dialog show should be called on fetch error');

        global.fetch = originalFetch;
    });

    it('should not request a page if submitted element is not a form', async () => {
        const target = getTarget();
        target.innerHTML = 'Initial Content';

        // Patch fetch to fail if called
        const originalFetch = global.fetch;
        let fetchCalled = false;
        global.fetch = async () => {
            fetchCalled = true;
            return new Response('<span>Should not be called</span>', { status: 200 });
        };

        // Act: simulate submit event on a div
        target.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
        await tick();

        assert.strictEqual(target.innerHTML, 'Initial Content', 'Content should not change');
        assert.ok(!fetchCalled, 'fetch should not be called');

        global.fetch = originalFetch;
    });

    it('should send custom headers on link navigation', async () => {
        // Arrange
        const expectedVersion = '1.2.3';
        let headersChecked = false;
        const originalFetch = global.fetch;
        global.fetch = async (url, opts) => {
            const headers = opts.headers;
            assert.strictEqual(headers['x-requested-with'], 'XMLHttpRequest', 'Should set X-Requested-With header');
            assert.strictEqual(headers['x-pjax'], true, 'Should set X-PJAX header');
            assert.strictEqual(headers['x-pjax-version'], expectedVersion, 'Should set X-PJAX-Version header');
            headersChecked = true;
            return new Response('<span>Header Test</span>', { status: 200, headers: { 'Content-Type': 'text/html' } });
        };

        // Act
        const link = document.getElementById('test-link');
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

        await tick();

        // Assert
        assert.ok(headersChecked, 'Custom headers should be checked in fetch');
        global.fetch = originalFetch;
    });

    it('should send custom headers on form submission', async () => {
        // Arrange
        const expectedVersion = '1.2.3';
        let headersChecked = false;
        const originalFetch = global.fetch;
        global.fetch = async (url, opts) => {
            const headers = opts.headers;
            assert.strictEqual(headers['x-requested-with'], 'XMLHttpRequest', 'Should set X-Requested-With header');
            assert.strictEqual(headers['x-pjax'], true, 'Should set X-PJAX header');
            assert.strictEqual(headers['x-pjax-version'], expectedVersion, 'Should set X-PJAX-Version header');
            headersChecked = true;
            return new Response('<span>Header Test</span>', { status: 200, headers: { 'Content-Type': 'text/html' } });
        };

        // Act
        const form = document.getElementById('test-form');
        const event = new window.Event('submit', { bubbles: true, cancelable: true });
        cancelAfterPjax(event);
        form.dispatchEvent(event);

        await tick();

        // Assert
        assert.ok(headersChecked, 'Custom headers should be checked in fetch');
        global.fetch = originalFetch;
    });

    it('should update document title if x-pjax-title header is present', async () => {
        // Arrange: patch fetch to return a response with x-pjax-title
        const originalFetch = global.fetch;
        global.fetch = async () => {
            return new Response('<span>Title Test</span>', {
                status: 200,
                headers: { 'Content-Type': 'text/html', 'x-pjax-title': 'New Custom Title' },
            });
        };

        // Act: simulate link click
        const link = document.getElementById('test-link');
        link.href = 'https://localhost/trigger-push-title'; // Ensure href is different from initial
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

        await tick();

        // Assert: document title should be updated
        assert.strictEqual(document.title, 'New Custom Title', 'Document title should be updated from x-pjax-title header');

        // Cleanup
        global.fetch = originalFetch;
    });

    it('should update document description if x-pjax-description header is present', async () => {
        // Arrange: patch fetch to return a response with x-pjax-description
        const originalFetch = global.fetch;
        global.fetch = async () => {
            return new Response('<span>Description Test</span>', {
                status: 200,
                headers: { 'Content-Type': 'text/html', 'x-pjax-description': 'New Custom Description' },
            });
        };

        // Act: simulate link click
        const link = document.getElementById('test-link');
        link.href = 'https://localhost/trigger-push-desc'; // Ensure href is different from initial
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

        await tick();

        // Assert: document description should be updated
        const metaDescription = document.querySelector('meta[name="description"]');
        assert.ok(metaDescription, 'Meta description tag not found');
        assert.strictEqual(metaDescription.content, 'New Custom Description', 'Document desc should be updated from x-pjax-description header');

        // Cleanup
        global.fetch = originalFetch;
    });

    it('should update the canonical link if x-pjax-canonical header is present', async () => {
        // Arrange: patch fetch to return a response with x-pjax-canonical
        const originalFetch = global.fetch;
        global.fetch = async () => {
            return new Response('<span>Canonical Test</span>', {
                status: 200,
                headers: { 'Content-Type': 'text/html', 'x-pjax-canonical': 'https://localhost/canonical-page' },
            });
        };

        // Act: simulate link click
        const link = document.getElementById('test-link');
        link.href = 'https://localhost/trigger-canonical';
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

        await tick();

        // Assert: canonical link should be updated
        const canonicalLink = document.querySelector('link[rel="canonical"]');
        assert.ok(canonicalLink, 'Canonical link tag not found');
        assert.strictEqual(canonicalLink.href, 'https://localhost/canonical-page', 'Canonical link should be updated from x-pjax-canonical header');

        // Cleanup
        global.fetch = originalFetch;
    });

    /**
     * Follows a link to a URL, answered with the given extra headers.
     * @param {string} url URL to load.
     * @param {object} [headers] Headers besides the content type.
     */
    async function follow(url, headers = {}) {
        global.fetch = async () => new Response('<span>Head Test</span>', { status: 200, headers: { 'Content-Type': 'text/html', ...headers } });
        const link = document.getElementById('test-link');
        link.href = url;
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        await tick();
    }

    /**
     * Removes the head tags these tests look at.
     */
    function removeHeadTags() {
        document.querySelectorAll('link[rel="canonical"], meta[property^="og:"]').forEach(x => x.remove());
    }

    it('should add no head tags when the server sends no headers for them', async () => {
        const originalFetch = global.fetch;
        removeHeadTags();

        await follow('https://localhost/no-head-headers');

        assert.strictEqual(document.querySelector('link[rel="canonical"], meta[property^="og:"]'), null);
        global.fetch = originalFetch;
    });

    it('should point existing canonical and og:url tags at the new address when there are no headers', async () => {
        const originalFetch = global.fetch;
        removeHeadTags();
        document.head.insertAdjacentHTML('beforeend', `<link rel="canonical" href="https://public.example/start">
            <meta property="og:url" content="https://share.example/start"><meta property="og:type" content="article">`);

        await follow('https://localhost/list?page=2#top');

        assert.strictEqual(document.querySelector('link[rel="canonical"]').href, 'https://public.example/list?page=2');
        assert.strictEqual(document.querySelector('meta[property="og:url"]').content, 'https://share.example/list?page=2');
        assert.strictEqual(document.querySelector('meta[property="og:type"]').content, 'article', 'og:type has no value to take without a header');
        global.fetch = originalFetch;
        removeHeadTags();
    });

    it('should update an existing og:description when a description header arrives', async () => {
        const originalFetch = global.fetch;
        removeHeadTags();
        document.head.insertAdjacentHTML('beforeend', '<meta property="og:description" content="Old">');

        await follow('https://localhost/described', { 'x-pjax-description': 'Fresh' });

        assert.strictEqual(document.querySelector('meta[property="og:description"]').content, 'Fresh');
        assert.strictEqual(document.querySelector('meta[name="description"]').content, 'Fresh');
        global.fetch = originalFetch;
        removeHeadTags();
    });

    it('should create separate description tags when the page has none', async () => {
        const originalFetch = global.fetch;
        removeHeadTags();
        const original = document.querySelector('meta[name="description"]');
        original.remove();

        await follow('https://localhost/newly-described', { 'x-pjax-description': 'Made' });

        const description = document.querySelector('meta[name="description"]');
        const ogDescription = document.querySelector('meta[property="og:description"]');
        assert.notStrictEqual(description, ogDescription);
        assert.strictEqual(description.content, 'Made');
        assert.strictEqual(ogDescription.content, 'Made');
        description.replaceWith(original);
        global.fetch = originalFetch;
        removeHeadTags();
    });

    it('should resolve canonical paths against the existing canonical origin', async () => {
        const originalFetch = global.fetch;
        const canonicalLink = document.querySelector('link[rel="canonical"]') ?? document.createElement('link');
        canonicalLink.rel = 'canonical';
        canonicalLink.href = 'https://public.example/original-page';
        if (!canonicalLink.isConnected) {
            document.head.appendChild(canonicalLink);
        }

        global.fetch = async () => new Response('<span>Relative Canonical Test</span>', {
            status: 200,
            headers: { 'Content-Type': 'text/html', 'x-pjax-canonical': '/canonical-page' },
        });

        const link = document.getElementById('test-link');
        link.href = 'https://localhost/trigger-relative-canonical';
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        await tick();

        assert.strictEqual(canonicalLink.href, 'https://public.example/canonical-page');
        assert.strictEqual(document.querySelector('meta[property="og:url"]').content, 'https://public.example/canonical-page');

        global.fetch = async () => new Response('<span>Missing Canonical Test</span>', {
            status: 200,
            headers: { 'Content-Type': 'text/html' },
        });

        link.href = 'https://localhost/trigger-missing-canonical';
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        await tick();

        assert.strictEqual(canonicalLink.href, 'https://public.example/trigger-missing-canonical');
        assert.strictEqual(document.querySelector('meta[property="og:url"]').content, 'https://public.example/trigger-missing-canonical');

        global.fetch = originalFetch;
    });

    it('should update the Open Graph type if x-pjax-og-type header is present', async () => {
        // Arrange: patch fetch to return a response with x-pjax-og-type
        const originalFetch = global.fetch;
        global.fetch = async () => {
            return new Response('<span>Open Graph Type Test</span>', {
                status: 200,
                headers: { 'Content-Type': 'text/html', 'x-pjax-og-type': 'article' },
            });
        };

        // Act: simulate link click
        const link = document.getElementById('test-link');
        link.href = 'https://localhost/trigger-og-type';
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

        await tick();

        // Assert: Open Graph type should be updated
        const metaOgType = document.querySelector('meta[property="og:type"]');
        assert.ok(metaOgType, 'Open Graph type meta tag not found');
        assert.strictEqual(metaOgType.content, 'article', 'Open Graph type should be updated from x-pjax-og-type header');

        // Cleanup
        global.fetch = originalFetch;
    });

    it('should update history with x-pjax-push-url header', async () => {
        // Arrange: patch fetch to return a response with x-pjax-push-url
        const originalFetch = global.fetch;
        let pushStateCalled = false;
        let pushedUrl = null;
        const originalPushState = window.history.pushState;
        window.history.pushState = function(state, unused, url) {
            pushStateCalled = true;
            pushedUrl = url;
            return originalPushState.apply(this, arguments);
        };

        global.fetch = async () => {
            return new Response('<span>PushUrl Test</span>', {
                status: 200,
                headers: { 'Content-Type': 'text/html', 'x-pjax-push-url': '/custom-url' },
            });
        };

        // Act: simulate link click
        const link = document.getElementById('test-link');
        link.href = 'https://localhost/trigger-push-url'; // Ensure href is different from initial
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

        await tick();

        // Assert: pushState should be called with custom URL
        assert.ok(pushStateCalled, 'pushState should be called when x-pjax-push-url header is present');
        assert.strictEqual(pushedUrl, '/custom-url', 'pushState should use URL from x-pjax-push-url header');

        // Cleanup
        global.fetch = originalFetch;
        window.history.pushState = originalPushState;
    });

    it('should preserve query string params in history URL', async () => {
        // Arrange: patch fetch to return a plain HTML response (no x-pjax-push-url header)
        const originalFetch = global.fetch;
        let pushStateCalled = false;
        let pushedUrl = null;
        const originalPushState = window.history.pushState;
        window.history.pushState = function(state, unused, url) {
            pushStateCalled = true;
            pushedUrl = url;
            return originalPushState.apply(this, arguments);
        };

        global.fetch = async () => {
            return new Response('<span>Query Param Content</span>', {
                status: 200,
                headers: { 'Content-Type': 'text/html' },
            });
        };

        // Act: simulate link click with query params
        const link = document.getElementById('test-link');
        link.href = 'https://localhost/blog?page=2';
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

        await tick();

        // Assert: pushState should preserve query params
        assert.ok(pushStateCalled, 'pushState should be called');
        assert.strictEqual(pushedUrl, '/blog?page=2', 'pushState should include query string params');

        // Cleanup
        global.fetch = originalFetch;
        window.history.pushState = originalPushState;
    });
});

describe('nilla-pjax form submitters', () => {
    const originalFetch = global.fetch;
    let requests;

    beforeEach(async () => {
        window.history.replaceState(null, '', '/');
        requests = [];
        global.fetch = async (url, options) => {
            requests.push({ url: new URL(url), method: options.method, body: options.body });
            return new Response('<p>Done</p>', { headers: { 'Content-Type': 'text/html' } });
        };
        document.body.innerHTML = `<nilla-pjax>
            <form id="f" action="https://localhost/save" method="post">
                <input name="action" value="field">
                <input name="method" value="field">
                <button id="plain" name="choice" value="keep">Keep</button>
                <button id="other" name="choice" value="drop" formaction="https://localhost/drop" formmethod="get">Drop</button>
                <button id="blank" formtarget="_blank">New tab</button>
                <button id="away" formaction="https://elsewhere.example/">Away</button>
            </form>
            <form id="targeted" action="https://localhost/save" method="post" target="_blank"><button id="intarget">Go</button></form>
            <form id="dialog" method="dialog"><button id="close">Close</button></form>
            <div data-pjax-target></div>
        </nilla-pjax>`;
        // in browsers a field hides the form's property of the same name, which jsdom doesn't do
        const form = document.getElementById('f');
        for (const name of ['action', 'method']) {
            Object.defineProperty(form, name, { value: form.querySelector(`[name="${name}"]`) });
        }
        await tick();
    });

    afterEach(() => {
        global.fetch = originalFetch;
    });

    /**
     * Submits a button's form with it.
     * @param {string} id Button ID.
     * @returns {Promise<boolean>} Whether PJax took over the submit.
     */
    async function submitWith(id) {
        const button = document.getElementById(id);
        const event = new window.SubmitEvent('submit', { bubbles: true, cancelable: true, submitter: button });
        // look between PJax and the document, where the test setup closes dialog forms as a browser would
        let handled;
        document.body.addEventListener('submit', () => {
            handled = event.defaultPrevented;
            event.preventDefault();
        }, { once: true });
        button.form.dispatchEvent(event);
        await tick();
        await tick();
        return handled;
    }

    it('should send the button\'s name and value to the form\'s address when fields are named action and method', async () => {
        assert.ok(await submitWith('plain'));

        assert.equal(requests[0].url.pathname, '/save');
        assert.equal(requests[0].method, 'POST');
        assert.equal(requests[0].body.get('choice'), 'keep');
    });

    it('should use formaction and formmethod when the button has them', async () => {
        assert.ok(await submitWith('other'));

        assert.equal(requests[0].url.pathname, '/drop');
        assert.equal(requests[0].method, 'GET');
        assert.equal(requests[0].url.searchParams.get('choice'), 'drop');
    });

    const leftToBrowser = [
        ['blank', 'the button targets a new tab'],
        ['intarget', 'the form targets a new tab'],
        ['away', 'the button submits to another site'],
        ['close', 'the form closes a dialog'],
    ];

    for (const [id, description] of leftToBrowser) {
        it(`should leave the submit to the browser when ${description}`, async () => {
            assert.equal(await submitWith(id), false);
            assert.equal(requests.length, 0);
        });
    }
});

describe('nilla-pjax events already handled', () => {
    const originalFetch = global.fetch;
    let requests;

    beforeEach(() => {
        window.history.replaceState(null, '', '/');
        requests = [];
        global.fetch = async (url) => {
            requests.push(new URL(url).pathname);
            return new Response('<p>Done</p>', { headers: { 'Content-Type': 'text/html' } });
        };
    });

    afterEach(() => {
        global.fetch = originalFetch;
    });

    it('should not request a page when the page canceled a click on a link', async () => {
        document.body.innerHTML = '<nilla-pjax><a href="/a">A</a><div data-pjax-target></div></nilla-pjax>';
        const link = document.querySelector('a');
        link.addEventListener('click', event => event.preventDefault());

        link.click();
        await tick();

        assert.deepEqual(requests, []);
    });

    it('should not send a form when the page canceled its submit', async () => {
        document.body.innerHTML = '<nilla-pjax><form action="/a" method="post"></form><div data-pjax-target></div></nilla-pjax>';
        const form = document.querySelector('form');
        form.addEventListener('submit', event => event.preventDefault());

        form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
        await tick();

        assert.deepEqual(requests, []);
    });

    it('should send one request when a link is inside nested PJax elements', async () => {
        document.body.innerHTML = `<nilla-pjax><div data-pjax-target>
            <nilla-pjax><a href="/inner">A</a><div data-pjax-target></div></nilla-pjax>
        </div></nilla-pjax>`;

        document.querySelector('a').click();
        await tick();

        assert.deepEqual(requests, ['/inner']);
    });

    it('should leave the link alone when the share component shares it', async () => {
        await import('../../src/components/Share.js');
        let shared = 0;
        Object.defineProperty(navigator, 'share', {
            configurable: true,
            value: async () => {
                shared += 1;
            },
        });
        document.body.innerHTML = '<nilla-pjax><nilla-share><a href="/post">Share</a></nilla-share><div data-pjax-target></div></nilla-pjax>';

        document.querySelector('a').click();
        await tick();
        delete navigator.share;

        assert.equal(shared, 1);
        assert.deepEqual(requests, []);
    });
});

describe('nilla-pjax response types', () => {
    const originalFetch = global.fetch;
    let response;

    beforeEach(async () => {
        window.history.replaceState(null, '', '/');
        global.fetch = async () => response;
        document.body.innerHTML = pjaxHtml;
        await isRendered(getPjax);
        getInfoDialog().show = () => {
            getInfoDialog().dataset.shown = '';
        };
    });

    afterEach(() => {
        global.fetch = originalFetch;
    });

    /**
     * Submits the test form.
     */
    async function submit() {
        document.getElementById('test-form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
        await tick();
        await tick();
    }

    for (const type of ['text/csv', 'text/plain', 'image/svg+xml']) {
        it(`should not insert the response when a link's content type is ${type}`, async () => {
            response = new Response('<img src="x" onerror="alert(1)">', { headers: { 'Content-Type': type } });

            document.getElementById('test-link').click();
            await tick();
            await tick();

            assert.equal(getTarget().innerHTML, 'Initial Content');
            assert.equal(window.location.pathname, '/');
            assert.equal('shown' in getInfoDialog().dataset, false);
        });
    }

    it('should show the error dialog when a posted form gets something other than HTML', async () => {
        response = new Response('<b>a</b>,b', { headers: { 'Content-Type': 'text/csv' } });

        await submit();

        assert.equal(getTarget().innerHTML, 'Initial Content');
        assert.ok('shown' in getInfoDialog().dataset);
    });

    it('should leave the page alone when the server has no content to show', async () => {
        response = new Response(null, { status: 204 });

        await submit();

        assert.equal(getTarget().innerHTML, 'Initial Content');
        assert.equal('shown' in getInfoDialog().dataset, false);
    });
});

describe('nilla-pjax overlapping requests', () => {
    const originalFetch = global.fetch;
    let pending;

    beforeEach(async () => {
        window.history.replaceState(null, '', '/');
        pending = {};
        global.fetch = (url, { signal }) => new Promise((resolve, reject) => {
            const { pathname } = new URL(url);
            signal.addEventListener('abort', () => reject(signal.reason));
            pending[pathname] = () => resolve(new Response(pathname, { headers: { 'Content-Type': 'text/html' } }));
        });
        document.body.innerHTML = `<nilla-pjax>
            <a id="slow" href="/slow">Slow</a><a id="fast" href="/fast">Fast</a>
            <div data-pjax-target></div><nilla-info data-pjax-info-dialog></nilla-info>
        </nilla-pjax>`;
        await isRendered(getPjax);
        getInfoDialog().show = () => {
            getInfoDialog().dataset.shown = '';
        };
        document.getElementById('slow').click();
        document.getElementById('fast').click();
        await tick();
    });

    afterEach(() => {
        global.fetch = originalFetch;
    });

    it('should show the last link when an earlier one answers after it', async () => {
        pending['/fast']();
        await tick();
        pending['/slow']();
        await tick();

        assert.equal(getTarget().textContent, '/fast');
        assert.equal(window.location.pathname, '/fast');
    });

    it('should show the last link when fetch is wrapped and ignores the abort', async () => {
        global.fetch = url => new Promise((resolve) => {
            const { pathname } = new URL(url);
            pending[pathname] = () => resolve(new Response(pathname, { headers: { 'Content-Type': 'text/html' } }));
        });
        document.getElementById('slow').click();
        document.getElementById('fast').click();
        pending['/fast']();
        await tick();
        pending['/slow']();
        await tick();

        assert.equal(getTarget().textContent, '/fast');
        assert.equal('shown' in getInfoDialog().dataset, false);
    });

    it('should stay busy without an error when a newer request replaces one', async () => {
        assert.equal(getTarget().getAttribute('aria-busy'), 'true');
        assert.equal('shown' in getInfoDialog().dataset, false);

        pending['/fast']();
        await tick();

        assert.equal(getTarget().hasAttribute('aria-busy'), false);
    });
});

describe('nilla-pjax history', () => {
    const originalFetch = global.fetch;
    const originalScrollTo = window.scrollTo;
    let requests;
    let options;
    let body;
    let scrolls;

    beforeEach(async () => {
        window.history.pushState(null, '', '/a');
        requests = [];
        scrolls = [];
        body = url => `From ${url.pathname}`;
        global.fetch = async (value, init) => {
            const url = new URL(value);
            requests.push(url.pathname + url.search);
            options = init;
            return new Response(body(url), { headers: { 'Content-Type': 'text/html' } });
        };
        window.scrollTo = (_x, y) => scrolls.push(y);
        window.Element.prototype.scrollIntoView = function() {
            scrolls.push(this.id);
        };
        document.body.innerHTML = `<nilla-pjax>
            <a id="hash" href="#part">Part</a><a id="top" href="#">Top</a><a id="b" href="/b">B</a>
            <div data-pjax-target>First <input id="typed"></div><p id="part"></p>
        </nilla-pjax>`;
        await isRendered(getPjax);
    });

    afterEach(() => {
        global.fetch = originalFetch;
        window.scrollTo = originalScrollTo;
        delete window.Element.prototype.scrollIntoView;
        Object.defineProperty(window, 'scrollY', { value: 0, configurable: true, writable: true });
    });

    /**
     * Clicks a link and lets it load.
     * @param {string} id Link ID.
     */
    async function follow(id) {
        document.getElementById(id).click();
        await tick();
        await tick();
    }

    /**
     * Goes back for real, and lets the page load.
     */
    async function back() {
        const popped = new Promise((resolve) => {
            window.addEventListener('popstate', resolve, { once: true });
        });
        window.history.back();
        await popped;
        await tick();
        await tick();
    }

    it('should show the page of the address when going back to a hash entry', async () => {
        await follow('hash');
        window.scrollY = 900;
        await follow('b');
        assert.equal(getTarget().textContent, 'From /b');

        await back();

        assert.equal(window.location.pathname + window.location.hash, '/a#part');
        assert.equal(getTarget().textContent, 'From /a');
        assert.equal(scrolls.at(-1), 900);
    });

    it('should keep the page\'s scroll position apart from its hash entries\'', async () => {
        window.scrollY = 320;
        await follow('hash');
        window.scrollY = 900;
        await follow('b');

        await back();
        window.scrollY = 900;
        await back();

        assert.equal(window.location.href.endsWith('/a'), true);
        assert.equal(scrolls.at(-1), 320);
    });

    it('should scroll to the hash when nothing remembers the position of its entry', async () => {
        await follow('b');
        scrolls = [];
        window.history.replaceState(null, '', '/a#part');
        window.dispatchEvent(new window.PopStateEvent('popstate', { state: null }));
        await tick();
        await tick();

        assert.equal(getTarget().textContent, 'From /a');
        assert.deepEqual(scrolls, ['part']);
    });

    it('should try again, without a new history entry, when a link goes to the page that back failed to load', async () => {
        await follow('b');
        const { fetch } = global;
        global.fetch = async () => new Response('No', { status: 500 });
        await back();
        assert.equal(window.location.pathname, '/a');
        assert.equal(getTarget().textContent, 'From /b');
        global.fetch = fetch;
        const { length } = window.history;

        document.getElementById('b').href = '/a';
        await follow('b');
        assert.equal(getTarget().textContent, 'From /a');
        assert.equal(window.history.length, length);

        requests = [];
        await follow('b');
        assert.deepEqual(requests, [], 'the page is showing now');
    });

    it('should load a link with a hash when back failed to load its page', async () => {
        await follow('b');
        const { fetch } = global;
        global.fetch = async () => new Response('No', { status: 500 });
        await back();
        global.fetch = fetch;

        document.getElementById('b').href = '/a#part';
        await follow('b');

        assert.equal(getTarget().textContent, 'From /a');
        assert.equal(window.location.hash, '#part');
    });

    it('should show the page of the address when going back to an empty hash entry', async () => {
        await follow('top');
        assert.deepEqual(requests, [], 'the browser handles a link to the top of the page');
        await follow('b');

        await back();

        assert.equal(getTarget().textContent, 'From /a');
    });

    it('should keep what was typed and return to the scroll position when only the hash changes', async () => {
        document.getElementById('typed').value = 'draft';
        window.scrollY = 320;
        await follow('hash');
        window.scrollY = 900;
        scrolls = [];

        await back();

        assert.deepEqual(requests, []);
        assert.equal(document.getElementById('typed').value, 'draft');
        assert.deepEqual(scrolls, [320]);
    });

    it('should leave entries the page added alone', async () => {
        window.history.pushState({ mine: true }, '', '/a?tab=2');
        window.history.pushState(null, '', '/a?tab=3');
        window.history.pushState(null, '', '/a?tab=4');

        await back();
        await back();

        assert.deepEqual(requests, []);
    });

    it('should stop loading the previous page when going forward again', async () => {
        await follow('b');
        let answer;
        global.fetch = (url, { signal }) => new Promise((resolve, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason));
            answer = () => resolve(new Response('Late', { headers: { 'Content-Type': 'text/html' } }));
        });
        const { state } = window.history;

        await back();
        traverse(state);
        answer();
        await tick();

        assert.equal(getTarget().textContent, 'From /b');
        assert.equal(getTarget().hasAttribute('aria-busy'), false);
    });

    it('should not load a page the user left again while being asked', async () => {
        await follow('b');
        const { state } = window.history;
        let asked;
        const ask = (event) => {
            event.preventDefault();
            asked = event;
        };
        document.addEventListener(PJaxNavigatingEvent.Name, ask);
        await back();
        traverse(state);
        requests = [];

        await asked.proceed();
        document.removeEventListener(PJaxNavigatingEvent.Name, ask);

        assert.deepEqual(requests, []);
    });

    it('should keep the hash and scroll to it when a link to another page has one', async () => {
        body = () => '<p id="caf\u00e9">There</p>';
        document.getElementById('b').href = '/b#caf%C3%A9';

        await follow('b');

        assert.equal(window.location.pathname + window.location.hash, '/b#caf%C3%A9');
        assert.deepEqual(scrolls, ['caf\u00e9']);
    });

    it('should scroll to the top when the hash matches nothing or cannot be decoded', async () => {
        document.getElementById('b').href = '/b#%E0%A4%A';

        await follow('b');

        assert.equal(getTarget().textContent, 'From /b');
        assert.deepEqual(scrolls, [0]);
    });

    it('should load a link with a hash when its query differs', async () => {
        document.getElementById('b').href = '/a?page=2#part';

        await follow('b');

        assert.deepEqual(requests, ['/a?page=2']);
    });

    it('should bypass the cache without changing the address', async () => {
        await follow('b');

        assert.deepEqual(requests, ['/b']);
        assert.equal(options.cache, 'no-store');
    });
});

describe('nilla-pjax errors', () => {
    const originalFetch = global.fetch;
    let events;
    const onError = event => events.push([event.target.id, event.url.pathname]);

    beforeEach(async () => {
        window.history.replaceState(null, '', '/');
        events = [];
        document.addEventListener(PJaxErrorEvent.Name, onError);
        document.body.innerHTML = pjaxHtml.replace('<nilla-pjax', '<nilla-pjax id="pjax"');
        await isRendered(getPjax);
    });

    afterEach(() => {
        document.removeEventListener(PJaxErrorEvent.Name, onError);
        global.fetch = originalFetch;
    });

    const failures = [
        ['an error status', async () => new Response('No', { status: 500, headers: { 'Content-Type': 'text/html' } })],
        ['JSON', async () => new Response('{}', { headers: { 'Content-Type': 'application/json' } })],
        ['no response', async () => {
            throw new Error('offline');
        }],
    ];
    for (const [description, fetch] of failures) {
        it(`should raise an error event from the form when it gets ${description}`, async () => {
            global.fetch = fetch;

            document.getElementById('test-form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
            await tick();
            await tick();

            assert.deepEqual(events, [['test-form', '/form']]);
        });
    }

    it('should raise an error event from the PJax element when a link fails', async () => {
        global.fetch = async () => new Response('No', { status: 500 });

        document.getElementById('test-link').click();
        await tick();
        await tick();

        assert.deepEqual(events, [['pjax', '/test-link']]);
    });

    it('should raise no error event when the request succeeds', async () => {
        global.fetch = async () => new Response('Yes', { headers: { 'Content-Type': 'text/html' } });

        document.getElementById('test-link').click();
        await tick();
        await tick();

        assert.deepEqual(events, []);
    });

    it('should tell a form that a link stopped it, but not when it is sent again', async () => {
        global.fetch = (_url, { signal }) => new Promise((_resolve, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason));
        });
        const aborted = [];
        const form = document.getElementById('test-form');
        form.addEventListener(PJaxErrorEvent.Name, event => aborted.push(event.aborted));
        let shown = 0;
        getInfoDialog().show = () => {
            shown += 1;
        };

        form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
        form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
        await tick();
        assert.deepEqual(aborted, []);

        document.getElementById('test-link').click();
        await tick();
        assert.deepEqual(aborted, [true]);
        assert.equal(shown, 0);
    });

    it('should warn about unsaved changes again when a failing link stops saving', async () => {
        await import('../../src/components/UnsavedChanges.js');
        document.body.innerHTML = `<nilla-pjax><a href="/bad">Bad</a><nilla-unsaved-changes>
            <form action="/save" method="post"><input name="title" value="old"></form>
        </nilla-unsaved-changes><div data-pjax-target></div></nilla-pjax>`;
        await tick();
        global.fetch = (url, { signal }) => new Promise((resolve, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason));
            if (new URL(url).pathname === '/bad') {
                resolve(new Response('No', { status: 500 }));
            }
        });
        document.querySelector('input').value = 'new';
        document.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
        document.querySelector('a').click();
        await tick();
        await tick();

        const event = new window.Event('beforeunload', { cancelable: true });
        window.dispatchEvent(event);
        assert.equal(event.defaultPrevented, true);
    });

    it('should warn about unsaved changes again when saving fails', async () => {
        await import('../../src/components/UnsavedChanges.js');
        document.body.innerHTML = `<nilla-pjax><nilla-unsaved-changes>
            <form action="/save" method="post"><input name="title" value="old"></form>
        </nilla-unsaved-changes><div data-pjax-target></div></nilla-pjax>`;
        await tick();
        const warns = () => {
            const event = new window.Event('beforeunload', { cancelable: true });
            window.dispatchEvent(event);
            return event.defaultPrevented;
        };
        let fail;
        global.fetch = () => new Promise((_resolve, reject) => {
            fail = () => reject(new Error('offline'));
        });
        document.querySelector('input').value = 'new';
        document.querySelector('input').dispatchEvent(new window.Event('input', { bubbles: true }));
        assert.equal(warns(), true);

        document.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
        assert.equal(warns(), false, 'while saving');
        fail();
        await tick();

        assert.equal(warns(), true);
    });
});

describe('nilla-pjax with a skipped view transition', () => {
    const originalFetch = global.fetch;

    beforeEach(async () => {
        window.history.replaceState(null, '', '/');
        global.fetch = async () => new Response('Swapped', { headers: { 'Content-Type': 'text/html' } });
        // as the browser does when the page is hidden or another transition starts: the swap happens, but `ready` rejects
        document.startViewTransition = (update) => {
            update();
            return {
                updateCallbackDone: Promise.resolve(),
                ready: Promise.reject(new DOMException('Transition was skipped', 'AbortError')),
            };
        };
        document.body.innerHTML = pjaxHtml;
        await isRendered(getPjax);
    });

    afterEach(() => {
        delete document.startViewTransition;
        global.fetch = originalFetch;
    });

    it('should swap the content without an unhandled error when the animation is skipped', async () => {
        document.getElementById('test-link').click();
        // an unhandled rejection fails this test
        await isRendered(() => getTarget().textContent === 'Swapped');
        await tick();

        assert.equal(getTarget().textContent, 'Swapped');
    });
});

describe('nilla-pjax title and description headers', () => {
    const originalFetch = global.fetch;
    const originalHead = document.head.innerHTML;
    const encode = text => `UTF-8''${encodeURIComponent(text)}`;
    const description = () => document.querySelector('meta[name="description"]')?.content;
    const ogDescription = () => document.querySelector('meta[property="og:description"]')?.content;

    /**
     * Follows a link to a page sent with these headers, and waits for its content.
     * @param {object} headers Response headers besides the content type.
     */
    async function load(headers) {
        global.fetch = async () => new Response('Loaded', { headers: { 'Content-Type': 'text/html', ...headers } });
        document.getElementById('test-link').click();
        await isRendered(() => getTarget().textContent === 'Loaded');
        await tick();
    }

    beforeEach(async () => {
        window.history.replaceState(null, '', '/');
        document.head.innerHTML = `<title>${defaultTitle}</title>
            <meta name="description" content="About A"><meta property="og:description" content="About A">`;
        document.body.innerHTML = pjaxHtml;
        await isRendered(getPjax);
    });

    afterEach(() => {
        global.fetch = originalFetch;
        document.head.innerHTML = originalHead;
    });

    it('should decode the title and description when they are marked as UTF-8', async () => {
        const text = 'Editar publicación — “x” 日本 100%';

        await load({ 'x-pjax-title': encode(text), 'x-pjax-description': encode(text) });

        assert.equal(document.title, text);
        assert.equal(description(), text);
        assert.equal(ogDescription(), text);
    });

    it('should keep a plain value as it is when it holds percent signs', async () => {
        await load({ 'x-pjax-title': '100% done %20' });

        assert.equal(document.title, '100% done %20');
    });

    it('should use the value as sent when its encoding is malformed', async () => {
        await load({ 'x-pjax-title': `${encode('')}50%` });

        assert.equal(document.title, `${encode('')}50%`);
    });

    for (const [name, value] of [['empty', ''], ['empty once decoded', encode('')]]) {
        it(`should remove the description when its header is ${name}`, async () => {
            await load({ 'x-pjax-description': value });

            assert.equal(description(), undefined);
            assert.equal(ogDescription(), undefined);
        });
    }

    it('should keep the description when there is no header for it', async () => {
        await load({});

        assert.equal(description(), 'About A');
        assert.equal(ogDescription(), 'About A');
    });

    it('should keep the title when its header is empty once decoded', async () => {
        await load({ 'x-pjax-title': encode('') });

        assert.equal(document.title, defaultTitle);
    });
});

describe('nilla-pjax meta header', () => {
    const originalFetch = global.fetch;
    const originalHead = document.head.innerHTML;
    const encode = text => `UTF-8''${encodeURIComponent(text)}`;
    const contents = key => [...document.querySelectorAll('meta')]
        .filter(x => x.getAttribute('property') === key || x.getAttribute('name') === key)
        .map(x => x.content);

    /**
     * Fakes a page sent with these headers.
     * @param {object|string|undefined} meta Tags to encode, or the header's value as is. No header if undefined.
     * @param {object} [headers] Other response headers.
     */
    function respond(meta, headers = {}) {
        const value = typeof meta === 'object' ? encode(JSON.stringify(meta)) : meta;
        global.fetch = async () => new Response('Loaded', {
            headers: { 'Content-Type': 'text/html', ...(value === undefined ? {} : { 'x-pjax-meta': value }), ...headers },
        });
    }

    /**
     * Follows a link to a page sent with these headers, and waits for its content.
     * @param {object|string|undefined} meta Tags to encode, or the header's value as is. No header if undefined.
     * @param {object} [headers] Other response headers.
     */
    async function load(meta, headers) {
        respond(meta, headers);
        document.getElementById('test-link').click();
        await isRendered(() => getTarget().textContent === 'Loaded');
        await tick();
    }

    beforeEach(async () => {
        window.history.replaceState(null, '', '/');
        document.head.innerHTML = `<title>${defaultTitle}</title>
            <meta http-equiv="refresh" content="9999"><meta name="description" content="About A">
            <meta property="og:image" content="a.jpg"><meta property="og:image:alt" content="Alt A">`;
        document.body.innerHTML = pjaxHtml;
        await isRendered(getPjax);
    });

    afterEach(() => {
        global.fetch = originalFetch;
        document.head.innerHTML = originalHead;
    });

    it('should update tags the page has when they are listed', async () => {
        await load({ 'og:image': 'b.jpg' });

        assert.deepEqual(contents('og:image'), ['b.jpg']);
        assert.deepEqual(contents('og:image:alt'), ['Alt A'], 'unlisted tags are left alone');
    });

    for (const [key, attribute] of [
        ['og:image:width', 'property'],
        ['article:author', 'property'],
        ['twitter:card', 'name'],
        ['robots', 'name'],
    ]) {
        it(`should add ${key} by ${attribute} when the page does not have it`, async () => {
            await load({ [key]: 640 });

            const added = document.head.querySelector(`meta[${attribute}="${key}"]`);
            assert.equal(added?.content, '640');
            assert.equal(added.attributes.length, 2);
        });
    }

    for (const [name, value] of [['null', null], ['an empty string', '']]) {
        it(`should remove a tag when its value is ${name}`, async () => {
            await load({ 'og:image:alt': value, 'og:missing': value });

            assert.deepEqual(contents('og:image:alt'), []);
            assert.deepEqual(contents('og:missing'), []);
            assert.deepEqual(contents('og:image'), ['a.jpg']);
        });
    }

    it('should leave one tag when the page has duplicates', async () => {
        document.head.insertAdjacentHTML('beforeend', '<meta property="og:image" content="a2.jpg"><meta name="og:image" content="a3.jpg">');

        await load({ 'og:image': 'b.jpg' });

        assert.deepEqual(contents('og:image'), ['b.jpg']);
    });

    for (const [action, value, expected] of [['set', 'Share', ['Share']], ['removed', null, []]]) {
        it(`should leave the description alone when og:description is ${action} and one tag is both`, async () => {
            document.querySelector('meta[name="description"]').setAttribute('property', 'og:description');

            await load({ 'og:description': value });

            assert.deepEqual(contents('description'), ['About A']);
            assert.deepEqual(contents('og:description'), expected);
        });
    }

    it('should give each its own value when one tag is both og:title and twitter:title', async () => {
        document.head.insertAdjacentHTML('beforeend', '<meta name="twitter:title" property="og:title" content="Old">');

        await load({ 'og:title': 'Long title', 'twitter:title': 'Short' });

        assert.deepEqual(contents('og:title'), ['Long title']);
        assert.deepEqual(contents('twitter:title'), ['Short']);
    });

    it('should skip a number when it is too big to be exact', async () => {
        await load('{"twitter:account_id":1234567890123456789,"og:image:alt":1e400,"og:image:width":640}');

        assert.deepEqual(contents('twitter:account_id'), []);
        assert.deepEqual(contents('og:image:alt'), ['Alt A']);
        assert.deepEqual(contents('og:image:width'), ['640']);
    });

    it('should apply to every color scheme when the page had a tag for each', async () => {
        document.head.insertAdjacentHTML('beforeend', `<meta name="theme-color" media="(prefers-color-scheme: light)" content="#fff">
            <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#000">`);

        await load({ 'theme-color': '#123456' });

        assert.deepEqual(contents('theme-color'), ['#123456']);
        assert.equal(document.querySelector('meta[name="theme-color"]').hasAttribute('media'), false);
    });

    it('should win over the other headers when they set the same tags', async () => {
        document.head.insertAdjacentHTML('beforeend', '<meta name="og:title" content="Old">');

        await load({
            'og:title': 'Share title',
            'og:description': 'Share description',
            'og:type': 'video',
            'og:url': 'https://share.example/',
        }, {
            'x-pjax-title': 'Page title',
            'x-pjax-description': 'Page description',
            'x-pjax-og-type': 'article',
            'x-pjax-canonical': '/canonical',
        });

        assert.equal(document.title, 'Page title');
        assert.deepEqual(contents('description'), ['Page description']);
        assert.deepEqual(contents('og:title'), ['Share title']);
        assert.deepEqual(contents('og:description'), ['Share description']);
        assert.deepEqual(contents('og:type'), ['video']);
        assert.deepEqual(contents('og:url'), ['https://share.example/']);
    });

    it('should decode text when it is not ASCII', async () => {
        const text = 'Publicación — “x” 日本 100%';

        await load({ 'og:image:alt': text });

        assert.deepEqual(contents('og:image:alt'), [text]);
    });

    it('should read JSON when it is sent without encoding', async () => {
        await load('{"og:image":"b.jpg"}');

        assert.deepEqual(contents('og:image'), ['b.jpg']);
    });

    for (const [name, value] of [
        ['missing', undefined],
        ['empty', ''],
        ['invalid JSON', '{"og:image":'],
        ['badly encoded', `${encode('')}{"og:image":"50%"}`],
        ['an array', '["og:image"]'],
        ['null', 'null'],
        ['text', '"og:image"'],
    ]) {
        it(`should show the page and keep its tags when the header is ${name}`, async () => {
            const before = document.head.innerHTML;

            await load(value);

            assert.equal(getTarget().textContent, 'Loaded');
            assert.equal(document.head.innerHTML, before);
        });
    }

    it('should skip values when they are not text, numbers, or null', async () => {
        await load({ 'og:image': { url: 'b.jpg' }, 'og:image:alt': ['x'], 'og:flag': true, '': 'x', 'og:type': 'article' });

        assert.deepEqual(contents('og:image'), ['a.jpg']);
        assert.deepEqual(contents('og:image:alt'), ['Alt A']);
        assert.deepEqual(contents('og:flag'), []);
        assert.deepEqual(contents(''), []);
        assert.deepEqual(contents('og:type'), ['article']);
    });

    it('should apply every tag when a name is not safe in a selector', async () => {
        const key = 'a"]\\:b';

        await load({ [key]: 'odd', 'og:image': 'b.jpg' });

        assert.deepEqual(contents(key), ['odd']);
        assert.deepEqual(contents('og:image'), ['b.jpg']);
    });

    it('should leave http-equiv and charset tags alone when a name matches them', async () => {
        document.head.insertAdjacentHTML('beforeend', '<meta charset="utf-8" name="x"><meta http-equiv="default-style" name="x" content="kept">');

        await load({ refresh: null, x: null });

        assert.equal(document.querySelector('meta[http-equiv="refresh"]').content, '9999');
        assert.equal(document.querySelector('meta[http-equiv="default-style"]').content, 'kept');
        assert.ok(document.querySelector('meta[charset]'));
    });

    it('should update tags when going back or forward', async () => {
        respond({ 'og:image': 'b.jpg' });

        traverse({ url: '/earlier' });
        await isRendered(() => getTarget().textContent === 'Loaded');
        await tick();

        assert.deepEqual(contents('og:image'), ['b.jpg']);
    });
});
