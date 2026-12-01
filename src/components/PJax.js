import HttpHeaders from '../constants/HttpHeaders.js';
import HttpMethods from '../constants/HttpMethods.js';
import FetchError from '../errors/FetchError.js';
import PJaxNavigatingEvent from '../events/PJaxNavigatingEvent.js';
import ajaxHeaders from '../utils/ajaxHeaders.js';
import formActionUrl from '../utils/formActionUrl.js';
import { formDataToUrl } from '../utils/formData.js';
import isSameOrigin from '../utils/isSameOrigin.js';
import { getContentType, isJson } from '../utils/response.js';
import BaseComponent from './BaseComponent.js';
import NillaInfo from './InfoDialog.js';
import defineElement from '../utils/defineElement.js';
import requestTimeout from '../utils/requestTimeout.js';

/**
 * Enum for identifiers to query DOM elements.
 * @readonly
 * @enum {string}
 */
const Elements = Object.freeze({
    Target: 'target',
    LoadingIndicator: 'loading-indicator',
    InfoDialog: 'info-dialog',
});

/**
 * Matches the start of a whole HTML document, after any white space and comments.
 * @type {RegExp}
 */
const FullDocumentRegex = /^(?:\s|<!--(?:(?!-->)[\s\S])*-->)*<(?:!doctype|html)\b/i;

/**
 * How to scroll after new content loads.
 * @readonly
 * @enum {string}
 */
const ScrollModes = Object.freeze({
    /** Scroll to the top of the page. The default, for a PJax element that wraps the whole page. */
    Top: 'top',
    /**
     * Scroll to the target, only if its top is above the viewport, or under a sticky header the target's
     * `scroll-margin-top` allows for. For a PJax element that wraps part of a page.
     */
    Target: 'target',
    /** Leave the scroll position alone. */
    None: 'none',
});

/**
 * Web component for pushState + ajax support.
 * Set `data-scroll` to `top` (default), `target`, or `none` to choose how the page scrolls after new content loads.
 * Back and forward restore the scroll position the page had when it was left.
 */
class PJax extends BaseComponent {
    /**
     * Version number to include with requests.
     * @type {string}
     */
    #version = '';

    /**
     * List of file types to ignore when intercepting links.
     * @type {string[]}
     */
    #ignoreFileTypes = ['pdf', 'doc', 'docx', 'zip', 'rar', '7z', 'gif', 'jpeg', 'jpg', 'png'];

    /**
     * Request timeout in milliseconds, from `data-timeout`.
     * @type {number}
     */
    #timeout;

    /**
     * Name of attribute that indicates an element should be ignored.
     * @type {string}
     */
    #excludeAttribute = 'data-pjax-no-follow';

    /**
     * Bound popState event listener.
     * @type {(event: PopStateEvent) => Promise<void>|undefined}
     */
    #popStateListener;

    /**
     * Bound click event listener.
     * @type {(event: MouseEvent) => Promise<void>|undefined}
     */
    #clickListener;

    /**
     * Bound submit event listener.
     * @type {(event: SubmitEvent) => Promise<void>|undefined}
     */
    #submitListener;

    /**
     * Path of the current page to use when creating history.
     * @type {string}
     */
    #currentUrlForHistory;

    /**
     * Url origin.
     * @type {string}
     */
    #origin;

    /**
     * How to scroll after new content loads.
     * @type {string}
     */
    #scrollMode = ScrollModes.Top;

    /**
     * Key of the history entry that's showing, used to remember its scroll position.
     * @type {string}
     */
    #currentKey = '';

    /**
     * Scroll positions of the history entries visited, by key.
     * @type {Map<string, { x: number, y: number }>}
     */
    #scrollPositions = new Map();

    /**
     * Scroll restoration setting to put back when the component is removed.
     * @type {'auto'|'manual'|undefined}
     */
    #previousScrollRestoration;

    /**
     * History entry that back or forward is loading. It becomes the current entry only once its content loads.
     * @type {{ urlForHistory: string, key: string }|undefined}
     */
    #pendingEntry;

    /**
     * Aborts the latest request.
     * @type {AbortController|undefined}
     */
    #request;

    /**
     * Number of history keys created, to keep keys unique.
     * @type {number}
     */
    static #keyCount = 0;

    /**
     * Initialize pjax and record the current page in history.
     */
    constructor() {
        super('pjax');

        this.#timeout = requestTimeout(this.dataset.timeout);
        if (this.dataset.version) {
            this.#version = this.dataset.version;
        }
        if (Object.values(ScrollModes).includes(this.dataset.scroll)) {
            this.#scrollMode = this.dataset.scroll;
        }

        this.#popStateListener = event => this.#onPopState(event);
        this.#clickListener = event => this.#onClickListener(event);
        this.#submitListener = event => this.#onSubmitListener(event);

        // create a state object for the current page, with a key to remember its scroll position by
        this.#currentKey = PJax.#newKey();
        window.history.replaceState({ url: window.location.href, title: document.title, key: this.#currentKey }, '');

        const currentUrl = new URL(window.location.href);
        this.#currentUrlForHistory = this.#getUrlForHistory(currentUrl);
        this.#origin = currentUrl.origin;
    }

    /**
     * Start listening each time the component is added to the page, so moving it keeps it working.
     */
    connectedCallback() {
        window.addEventListener('popstate', this.#popStateListener);
        this.addEventListener('click', this.#clickListener);
        this.addEventListener('submit', this.#submitListener);

        // PJax replaces the content itself, so the browser can't restore scroll positions for these entries
        if ('scrollRestoration' in window.history && this.#previousScrollRestoration === undefined) {
            this.#previousScrollRestoration = window.history.scrollRestoration;
            window.history.scrollRestoration = 'manual';
        }
    }

    /**
     * Clean up when removing component. Listeners are kept, so they can be added again if the component returns.
     */
    disconnectedCallback() {
        window.removeEventListener('popstate', this.#popStateListener);
        this.removeEventListener('click', this.#clickListener);
        this.removeEventListener('submit', this.#submitListener);
        if (this.#previousScrollRestoration) {
            window.history.scrollRestoration = this.#previousScrollRestoration;
            this.#previousScrollRestoration = undefined;
        }

        super.disconnectedCallback();
    }

    /**
     * Listens for back/forward navigation events and updates page accordingly.
     * @param {PopStateEvent} event PopState event
     */
    async #onPopState(event) {
        // entries without state, such as those from following a hash link, aren't PJax's to load
        if (event.state) {
            // stop if url is missing from state
            if (!(event.state.url && URL.canParse(event.state.url, this.#origin))) {
                return;
            }

            // If there is a state object, handle it as a page load.
            // history is only designed to work with GET requests.  don't want to try to store/rebuild request body for other methods like POST/PUT
            const url = new URL(event.state.url, this.#origin);
            const previousUrlForHistory = this.#currentUrlForHistory;
            const previousKey = this.#currentKey;
            this.#saveScrollPosition();
            await this.#navigate(url, async () => {
                // if the request fails, the page that's still showing stays the current entry
                this.#pendingEntry = { urlForHistory: this.#getUrlForHistory(url), key: event.state.key ?? PJax.#newKey() };
                await this.#requestPage(url, HttpMethods.GET, false);
            }, () => {
                // browser already changed the url, so put back the url of the page that's still showing
                window.history.pushState({ url: previousUrlForHistory, title: document.title, key: previousKey }, '', previousUrlForHistory);
            });
        }
    }

    /**
     * Navigates unless a listener cancels it, giving the page a chance to stop it.
     * @param {URL} url Url that will be loaded.
     * @param {() => Promise<void>} navigate Performs the navigation.
     * @param {() => void} [onCancel] Runs if a listener cancels the navigation and then decides to stay.
     */
    async #navigate(url, navigate, onCancel = () => {
    }) {
        const event = new PJaxNavigatingEvent(url, navigate, onCancel);
        if (document.dispatchEvent(event)) {
            await navigate();
        }
    }

    /**
     * Link click listener.
     * @param {Event} event Click event
     */
    async #onClickListener(event) {
        // the page, or a component such as share, has already handled it
        if (event.defaultPrevented) {
            return;
        }

        let target = /** @type {HTMLAnchorElement} */ (event.target);
        if (target.nodeName !== 'A') {
            target = target.closest('a');
        }

        // Ignore clicks unless its a link
        if (target?.nodeName !== 'A') {
            return;
        }

        // Ignore non-primary or modified clicks so browser handles new tabs/windows
        if (
            event.button !== 0
            || event.metaKey
            || event.ctrlKey
            || event.shiftKey
            || event.altKey
        ) {
            return;
        }

        // Ignore links being edited, so clicking one places the cursor
        if (target.closest('[contenteditable]:not([contenteditable="false"])')) {
            return;
        }

        // Ignore links intended for new context or download
        if ((target.target && target.target !== '_self') || target.hasAttribute('download')) {
            return;
        }

        // Ignore clicks if link has the exclude class
        if (this.#excludeAttribute && target.hasAttribute(this.#excludeAttribute)) {
            return;
        }

        if (!URL.canParse(target.href)) {
            return;
        }

        // Ignore external links
        const url = new URL(target.href);
        if (url.origin !== this.#origin) {
            return;
        }

        // Ignore anchors on the same page
        if (url.pathname === window.location.pathname && url.hash.length > 0) {
            return;
        }

        // Skip link if file type is within ignored types array
        if (this.#ignoreFileTypes.includes(url.pathname.split('.').pop().toLowerCase())) {
            return;
        }

        // Don't fire normal event
        event.preventDefault();

        // Take no action if we are already on requested page
        if (window.location.href === target.href) {
            return;
        }

        // links only ever GET: state changes belong in forms, which carry antiforgery tokens and aren't replayed by back
        await this.#navigate(url, () => this.#requestPage(url, HttpMethods.GET, true));
    }

    /**
     * Form submit listener.
     * @param {Event} event Submit event.
     */
    async #onSubmitListener(event) {
        // the page has already handled it
        if (event.defaultPrevented) {
            return;
        }

        let target = /** @type {HTMLFormElement} */ (event.target);
        if (target.nodeName !== 'FORM') {
            target = target.closest('form');
        }

        // Ignore submit unless its a form
        if (target?.nodeName !== 'FORM') {
            return;
        }

        // Ignore submit if the form has the exclude attribute
        if (this.#excludeAttribute && target.hasAttribute(this.#excludeAttribute)) {
            return;
        }

        // the button that submitted can override the form, as it does without PJax
        const { submitter } = /** @type {SubmitEvent} */ (event);
        // read attributes, since a field named "action" or "method" hides the form's property of that name
        const attribute = name => submitter?.getAttribute(`form${name}`) ?? target.getAttribute(name);

        const browsingContext = attribute('target');
        if ((browsingContext && browsingContext !== '_self') || attribute('method')?.toLowerCase() === 'dialog') {
            return;
        }

        // Ignore submit if the origin doesn't match
        const url = formActionUrl(attribute('action'));
        if (url?.origin !== this.#origin) {
            return;
        }

        // Don't fire normal event
        event.preventDefault();

        const methods = [submitter?.getAttribute('formmethod'), target.dataset.pjaxMethod, target.getAttribute('method')];
        const method = methods.map(x => x?.toUpperCase()).find(x => x && x in HttpMethods) ?? HttpMethods.GET;

        const formData = new FormData(target, submitter);
        const timeout = requestTimeout(target.dataset.pjaxTimeout, this.#timeout);
        if (method === HttpMethods.GET) {
            // GET can't have a body, so the fields go in the query string; GET forms load a new page like a link,
            // so listeners such as unsaved changes can stop them
            const getUrl = formDataToUrl(url, formData);
            await this.#navigate(getUrl, () => this.#requestPage(getUrl, HttpMethods.GET, true, timeout));
            return;
        }

        await this.#submitForm(url, method, formData, timeout);
    }

    /**
     * Performs request to load content from server and handles the result.
     * @param {URL} url Url to request.
     * @param {string} method Http method to use for request.
     * @param {boolean} updateHistory Update browser history if true.
     * @param {number} [timeout] Request timeout in milliseconds.
     */
    async #requestPage(url, method, updateHistory, timeout = this.#timeout) {
        // keep browser from caching requests by tacking milliseconds to end of url
        url.searchParams.set('_t', `${Date.now()}`);

        await this.#send(url, method, updateHistory, undefined, timeout);
    }

    /**
     * Performs form submission to server and handles the result.
     * @param {URL} url Url to request.
     * @param {string} method Http method to use for request.
     * @param {FormData} formData Form element to submit.
     * @param {number} [timeout] Request timeout in milliseconds.
     */
    async #submitForm(url, method, formData, timeout = this.#timeout) {
        await this.#send(url, method, true, formData, timeout);
    }

    /**
     * Sends a request to the server, shows the loading indicator while it runs, and handles the result. Like a browser
     * navigation, it stops the one before.
     * @param {URL} url Url to request.
     * @param {string} method Http method to use for request.
     * @param {boolean} updateHistory Update browser history if true.
     * @param {FormData} [body] Form data to send, if any.
     * @param {number} [timeout] Request timeout in milliseconds.
     */
    async #send(url, method, updateHistory, body = undefined, timeout = this.#timeout) {
        this.#request?.abort();
        const request = new AbortController();
        this.#request = request;
        this.#showLoadingIndicator();

        try {
            const response = await fetch(url, {
                method,
                signal: AbortSignal.any([request.signal, AbortSignal.timeout(timeout)]),
                headers: this.#buildRequestHeaders(),
                body,
            });
            // an app's own wrapper around fetch may not stop when told to
            request.signal.throwIfAborted();

            // a redirect is followed by fetch, so show what it led to, unless that needs a full load, such as a sign-in page
            if (response.status === 302 || (response.redirected && !(await PJax.#isFragment(response)))) {
                window.location.assign(response.url);
                return;
            }

            if (!response.ok) {
                throw new FetchError(`HTTP ${response.status}: ${response.statusText}`);
            }

            const pageUrl = response.redirected ? new URL(response.url) : url;
            await this.#processResponse(pageUrl, updateHistory, response, method);
        } catch (error) {
            if (!request.signal.aborted) {
                await this.#handleResponseError(error);
            }
        } finally {
            // a newer request still needs these
            if (this.#request === request) {
                this.#pendingEntry = undefined;
                this.#hideLoadingIndicator();
            }
        }
    }

    /**
     * Checks whether a response can be shown inside the target: HTML from this site that isn't a whole document, and that
     * the server hasn't asked to be loaded afresh.
     * @param {Response} response Fetch response.
     * @returns {Promise<boolean>} True for a successful HTML fragment.
     */
    static async #isFragment(response) {
        const usable = response.ok && !response.headers.has(HttpHeaders.PJaxRefresh) && isSameOrigin(response.url);
        if (!(usable && getContentType(response).includes('text/html'))) {
            return false;
        }
        // read a copy, so the body can still be read to show it
        return !FullDocumentRegex.test(await response.clone().text());
    }

    /**
     * Creates headers to use with requests to server.
     * @returns {object} Headers for fetch request
     */
    #buildRequestHeaders() {
        return ajaxHeaders({ [HttpHeaders.PJax]: true, [HttpHeaders.PJaxVersion]: this.#version });
    }

    /**
     * Process a response from the server.
     * @param {URL} requestUrl Requested url, or the one the request was redirected to.
     * @param {boolean} updateHistory Update browser history if true.
     * @param {Response} response Fetch response.
     * @param {string} method Http method the request used.
     */
    async #processResponse(requestUrl, updateHistory, response, method) {
        if (response.headers.has(HttpHeaders.PJaxRefresh)) {
            PJax.#loadAfresh(requestUrl, method);
            return;
        }

        // the server has nothing to show, so stay on the page, as the browser does
        if (response.status === 204) {
            return;
        }

        // only HTML belongs in the page. the browser can show or download other content, but only by asking again with a GET
        if (!getContentType(response).includes('text/html')) {
            if (method === HttpMethods.GET && !isJson(response)) {
                PJax.#loadAfresh(requestUrl, method);
            } else {
                this.#showErrorDialog();
            }
            return;
        }

        const body = await response.text();

        if (!updateHistory && this.#pendingEntry) {
            this.#currentUrlForHistory = this.#pendingEntry.urlForHistory;
            this.#currentKey = this.#pendingEntry.key;
        }
        this.#updateHistory(requestUrl, updateHistory, response);
        const targetElement = await this.#updateTarget(body);
        this.#updateTitle(response);
        this.#updateDescription(response);
        this.#updateCanonical(response);
        this.#updateOgType(response);

        // new pages follow the scroll mode, and back or forward returns to where the reader was
        const savedPosition = updateHistory ? undefined : this.#scrollPositions.get(this.#currentKey);
        if (savedPosition) {
            window.scrollTo(savedPosition.x, savedPosition.y);
        } else {
            this.#scrollAfterLoad(targetElement);
        }

        this.#focusNewContent(targetElement, !!savedPosition || this.#scrollMode === ScrollModes.None);
    }

    /**
     * Does a full page load, as the server asked. Only a GET's address can be visited. After another method, such as a
     * form post the server has already handled, the page that's showing is reloaded.
     * @param {URL} requestUrl Requested url.
     * @param {string} method Http method the request used.
     */
    static #loadAfresh(requestUrl, method) {
        if (method !== HttpMethods.GET) {
            window.location.reload();
            return;
        }
        const url = new URL(requestUrl);
        url.searchParams.delete('_t');
        window.location.assign(url);
    }

    /**
     * Scrolls the page after new content loads, as `data-scroll` says.
     * @param {HTMLElement|undefined} targetElement Element the content was loaded into.
     */
    #scrollAfterLoad(targetElement) {
        if (this.#scrollMode === ScrollModes.None) {
            return;
        }
        if (this.#scrollMode === ScrollModes.Target) {
            // scroll-margin-top leaves room for a sticky header, both here and in scrollIntoView
            const margin = targetElement ? Number.parseFloat(window.getComputedStyle(targetElement).scrollMarginTop) || 0 : 0;
            if (targetElement && targetElement.getBoundingClientRect().top < margin) {
                targetElement.scrollIntoView({ block: 'start' });
            }
            return;
        }
        window.scrollTo(0, 0);
    }

    /**
     * Moves focus into the new content, so keyboard and screen reader users start there.
     * Focuses the first `[autofocus]` element, or else the target itself.
     * @param {HTMLElement|undefined} targetElement Element the content was loaded into.
     * @param {boolean} keepScroll Focus without scrolling the focused element into view.
     */
    #focusNewContent(targetElement, keepScroll) {
        if (!targetElement) {
            return;
        }

        const autofocus = /** @type {HTMLElement|null} */ (targetElement.querySelector('[autofocus]'));
        if (autofocus) {
            autofocus.focus({ preventScroll: keepScroll });
            return;
        }

        if (!targetElement.hasAttribute('tabindex')) {
            targetElement.setAttribute('tabindex', '-1');
        }
        // scroll mode already placed the page, so focusing shouldn't move it again
        targetElement.focus({ preventScroll: true });
    }

    /**
     * Remembers the scroll position of the history entry that's showing.
     */
    #saveScrollPosition() {
        if (this.#currentKey) {
            this.#scrollPositions.set(this.#currentKey, { x: window.scrollX, y: window.scrollY });
        }
    }

    /**
     * Creates a key for a history entry.
     * @returns {string} Unique key.
     */
    static #newKey() {
        PJax.#keyCount += 1;
        return `${Date.now().toString(36)}-${PJax.#keyCount}`;
    }

    /**
     * Updates browser history for a successful response.
     * @param {URL} requestUrl Requested url, or the one the request was redirected to.
     * @param {boolean} updateHistory Update browser history if true.
     * @param {Response} response Fetch response.
     */
    #updateHistory(requestUrl, updateHistory, response) {
        if (!updateHistory) {
            // going back or forward to an address that now redirects: keep the entry, with the address that's showing
            if (response.redirected) {
                this.#currentUrlForHistory = this.#getUrlForHistory(requestUrl);
                const state = { url: this.#currentUrlForHistory, title: document.title, key: this.#currentKey };
                window.history.replaceState(state, '', this.#currentUrlForHistory);
            }
            return;
        }

        const newUrl = response.headers.has(HttpHeaders.PJaxPushUrl)
            ? response.headers.get(HttpHeaders.PJaxPushUrl)
            : this.#getUrlForHistory(requestUrl);

        if (this.#currentUrlForHistory !== newUrl) {
            this.#saveScrollPosition();
            this.#currentUrlForHistory = newUrl;
            this.#currentKey = PJax.#newKey();
            window.history.pushState({ url: this.#currentUrlForHistory, title: document.title, key: this.#currentKey }, '', this.#currentUrlForHistory);
        }
    }

    /**
     * Updates the page content.
     * @param {string} body HTML content.
     * @returns {Promise<HTMLElement|undefined>} Content target element, once the new content is in place.
     */
    async #updateTarget(body) {
        const targetElement = /** @type {HTMLElement|undefined} */ (this.getElement(Elements.Target));
        if (targetElement) {
            if (document.startViewTransition) {
                // wait for the swap, so scrolling and focus happen with the new content in place
                await document.startViewTransition(() => {
                    targetElement.innerHTML = body;
                }).updateCallbackDone;
            } else {
                targetElement.innerHTML = body;
            }
        }
        return targetElement;
    }

    /**
     * Updates the document title from the response header.
     * @param {Response} response Fetch response.
     */
    #updateTitle(response) {
        if (!response.headers.has(HttpHeaders.PJaxTitle)) {
            return;
        }

        const title = response.headers.get(HttpHeaders.PJaxTitle);
        if (title) {
            document.title = title;

            PJax.#setMeta('property', 'og:title', title);
        }
    }

    /**
     * Updates the description and `og:description` from the response header.
     * @param {Response} response Fetch response.
     */
    #updateDescription(response) {
        const description = response.headers.get(HttpHeaders.PJaxDescription);
        if (description) {
            PJax.#setMeta('name', 'description', description);
            PJax.#setMeta('property', 'og:description', description);
        }
    }

    /**
     * Updates the canonical link and `og:url` from the response header. Without the header, those the page already has are
     * pointed at the page now showing, so they don't go stale, and none are added.
     * @param {Response} response Fetch response.
     */
    #updateCanonical(response) {
        let linkCanonical = /** @type {HTMLLinkElement|null} */ (document.querySelector('link[rel="canonical"]'));

        if (!response.headers.has(HttpHeaders.PJaxCanonical)) {
            const metaOgUrl = /** @type {HTMLMetaElement|null} */ (document.querySelector('meta[property="og:url"]'));
            if (linkCanonical) {
                linkCanonical.href = PJax.#currentUrlOn(linkCanonical.getAttribute('href'));
            }
            if (metaOgUrl) {
                metaOgUrl.content = PJax.#currentUrlOn(metaOgUrl.content);
            }
            return;
        }

        const canonical = response.headers.get(HttpHeaders.PJaxCanonical);
        if (!canonical) {
            return;
        }

        const canonicalUrl = new URL(canonical, PJax.#originOf(linkCanonical?.getAttribute('href')));
        if (!linkCanonical) {
            linkCanonical = document.createElement('link');
            linkCanonical.rel = 'canonical';
            document.head.appendChild(linkCanonical);
        }
        linkCanonical.href = canonicalUrl.href;
        PJax.#setMeta('property', 'og:url', canonicalUrl.href);
    }

    /**
     * Updates the Open Graph type from the response header.
     * @param {Response} response Fetch response.
     */
    #updateOgType(response) {
        const ogType = response.headers.get(HttpHeaders.PJaxOgType);
        if (ogType) {
            PJax.#setMeta('property', 'og:type', ogType);
        }
    }

    /**
     * Sets a meta tag's content, adding the tag if the page doesn't have it.
     * @param {'name'|'property'} attribute Attribute that identifies the tag.
     * @param {string} key Value of that attribute.
     * @param {string} content New content.
     */
    static #setMeta(attribute, key, content) {
        let meta = /** @type {HTMLMetaElement|null} */ (document.querySelector(`meta[${attribute}="${key}"]`));
        if (!meta) {
            meta = document.createElement('meta');
            meta.setAttribute(attribute, key);
            document.head.appendChild(meta);
        }
        meta.content = content;
    }

    /**
     * Gets a URL's origin, so a site's public origin is kept even when it differs from the one being browsed.
     * @param {string|null|undefined} url URL from an existing tag.
     * @returns {string} Its origin, or the current page's if there's no usable URL.
     */
    static #originOf(url) {
        return url && URL.canParse(url, window.location.href) ? new URL(url, window.location.href).origin : window.location.origin;
    }

    /**
     * Gets the address of the page now showing, on the same origin as an existing tag's URL.
     * @param {string|null} url URL the tag has now.
     * @returns {string} Absolute URL with the current path and query string.
     */
    static #currentUrlOn(url) {
        const current = new URL(PJax.#originOf(url));
        current.pathname = window.location.pathname;
        current.search = window.location.search;
        return current.href;
    }

    /**
     * Builds a URL string for history, excluding the cache-busting _t parameter.
     * @param {URL} url URL to build from.
     * @returns {string} URL string with pathname and search params (excluding _t).
     */
    #getUrlForHistory(url) {
        const params = new URLSearchParams(url.searchParams);
        params.delete('_t');
        const search = params.toString();
        return search ? `${url.pathname}?${search}` : url.pathname;
    }

    /**
     * Shows the loading indicator.
     */
    #showLoadingIndicator() {
        const indicator = this.getElement(Elements.LoadingIndicator);
        indicator?.setAttribute('aria-busy', 'true');
        this.getElement(Elements.Target)?.setAttribute('aria-busy', 'true');
    }

    /**
     * Hides the loading indicator.
     */
    #hideLoadingIndicator() {
        const indicator = this.getElement(Elements.LoadingIndicator);
        indicator?.removeAttribute('aria-busy');
        this.getElement(Elements.Target)?.removeAttribute('aria-busy');
    }

    /**
     * Handle response errors.
     * @param {FetchError} error Error from fetch.
     */
    async #handleResponseError(error) {
        console.error(error.message);
        this.#showErrorDialog();
    }

    /**
     * Shows the error dialog.
     */
    #showErrorDialog() {
        const element = /** @type {NillaInfo} */ (this.getElement(Elements.InfoDialog));
        element?.show();
    }
}

defineElement('nilla-pjax', PJax);

export default PJax;
