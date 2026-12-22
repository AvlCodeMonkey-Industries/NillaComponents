import HttpHeaders from '../constants/HttpHeaders.js';
import HttpMethods from '../constants/HttpMethods.js';
import FetchError from '../errors/FetchError.js';
import PJaxErrorEvent from '../events/PJaxErrorEvent.js';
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
 * History entry PJax created.
 * @typedef {{ urlForHistory: string, key: string }} HistoryEntry
 */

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
     * Aborts the latest request.
     * @type {AbortController|undefined}
     */
    #request;

    /**
     * Address that back or forward changed to, until its content loads.
     * @type {string|undefined}
     */
    #unloadedUrl;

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
        // entries added by the page itself aren't PJax's to load, but those from following a hash link, which have no state, are
        if (event.state ? !event.state.url : !window.location.href.includes('#')) {
            return;
        }

        // the browser has already changed the address
        const url = new URL(window.location.href);
        if (this.#isShowing(url)) {
            this.#showEntry(url, event.state?.key);
            return;
        }

        // history only holds GET requests, since the body of other methods isn't kept
        const previousUrlForHistory = this.#currentUrlForHistory;
        const previousKey = this.#currentKey;
        this.#saveScrollPosition();
        await this.#navigate(url, async () => {
            // the user may have moved on before a listener let this proceed
            if (window.location.href === url.href) {
                // if the request fails, the page that's still showing stays the current entry
                await this.#loadEntry(url, event.state?.key);
            }
        }, () => {
            // browser already changed the url, so put back the url of the page that's still showing
            window.history.pushState({ url: previousUrlForHistory, title: document.title, key: previousKey }, '', previousUrlForHistory);
        });
    }

    /**
     * Loads the history entry the browser is on.
     * @param {URL} url URL of the entry.
     * @param {string|undefined} key Key of the entry, if it has one.
     */
    async #loadEntry(url, key) {
        this.#unloadedUrl = url.href;
        const entry = { urlForHistory: this.#getUrlForHistory(url), key: key ?? PJax.#newKey() };
        await this.#send(url, HttpMethods.GET, { entry });
    }

    /**
     * Checks whether a URL is for the page that's showing, whatever its hash.
     * @param {URL} url URL to check.
     * @returns {boolean} True if the URL's content is showing.
     */
    #isShowing(url) {
        const current = new URL(this.#currentUrlForHistory, this.#origin);
        return url.pathname === current.pathname && url.search === current.search;
    }

    /**
     * Goes to a history entry for the page that's showing, without loading it again.
     * @param {URL} url URL of the entry.
     * @param {string|undefined} key Key of the entry, if it has one.
     */
    #showEntry(url, key) {
        // stop loading another entry, as the browser does
        this.#request?.abort();
        this.#currentUrlForHistory = this.#getUrlForHistory(url);

        if (key) {
            this.#saveScrollPosition();
            this.#currentKey = key;
        } else {
            // the browser added the entry for a hash link, so it needs a key to remember its own position by
            this.#currentKey = PJax.#newKey();
            window.history.replaceState({ url: this.#currentUrlForHistory, title: document.title, key: this.#currentKey }, '');
        }

        const position = key ? this.#scrollPositions.get(key) : undefined;
        if (position) {
            window.scrollTo(position.x, position.y);
        } else {
            PJax.#findAnchor(url)?.scrollIntoView();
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

        // back or forward changed the address, but the content it's for didn't load
        const unloaded = window.location.href === this.#unloadedUrl;

        // Ignore anchors on the same page
        if (!unloaded && url.pathname === window.location.pathname && url.search === window.location.search && url.href.includes('#')) {
            // PJax restores the position on the way back, since it turns off the browser's own restoration
            this.#saveScrollPosition();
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
            if (unloaded) {
                await this.#navigate(url, () => this.#loadEntry(url, window.history.state?.key));
            }
            return;
        }

        // links only ever GET: state changes belong in forms, which carry antiforgery tokens and aren't replayed by back
        await this.#navigate(url, () => this.#send(url, HttpMethods.GET));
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
            await this.#navigate(getUrl, () => this.#send(getUrl, HttpMethods.GET, { timeout, form: target }));
            return;
        }

        await this.#send(url, method, { body: formData, timeout, form: target });
    }

    /**
     * Sends a request to the server, shows the loading indicator while it runs, and handles the result. Like a browser
     * navigation, it stops the one before.
     * @param {URL} url Url to request.
     * @param {string} method Http method to use for request.
     * @param {object} [options] Options for the request.
     * @param {HistoryEntry} [options.entry] History entry that back or forward is loading. It becomes the current entry only
     *   once its content loads. Without one, a new entry is added.
     * @param {FormData} [options.body] Form data to send, if any.
     * @param {number} [options.timeout] Request timeout in milliseconds.
     * @param {HTMLFormElement} [options.form] Form being sent, if any.
     */
    async #send(url, method, { entry, body, timeout = this.#timeout, form } = {}) {
        // the form is the reason, so the stopped request can tell whether the same form replaced it
        this.#request?.abort(form);
        const request = new AbortController();
        this.#request = request;
        this.#showLoadingIndicator();

        try {
            const response = await fetch(url, {
                method,
                // the same address can also be a whole page, so neither use nor fill the browser's cache
                cache: 'no-store',
                signal: AbortSignal.any([request.signal, AbortSignal.timeout(timeout)]),
                headers: this.#buildRequestHeaders(),
                body,
            });
            // an app's own wrapper around fetch may not stop when told to
            request.signal.throwIfAborted();

            // a redirect is followed by fetch, so show what it led to, unless that needs a full load, such as a sign-in page
            if (response.redirected && !(await PJax.#isFragment(response))) {
                window.location.assign(response.url);
                return;
            }

            if (!response.ok) {
                throw new FetchError(`HTTP ${response.status}: ${response.statusText}`);
            }

            const pageUrl = response.redirected ? new URL(response.url) : url;
            await this.#processResponse(pageUrl, response, method, entry);
        } catch (error) {
            if (!request.signal.aborted) {
                this.#handleError(error, url, form);
            } else if (request.signal.reason !== form) {
                form?.dispatchEvent(new PJaxErrorEvent(url, { aborted: true }));
            }
        } finally {
            // a newer request is still loading
            if (this.#request === request) {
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
     * @param {Response} response Fetch response.
     * @param {string} method Http method the request used.
     * @param {HistoryEntry} [entry] History entry that was loaded, if it was back or forward.
     */
    async #processResponse(requestUrl, response, method, entry) {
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
            if (method !== HttpMethods.GET || isJson(response)) {
                throw new FetchError(`Response from '${requestUrl}' isn't HTML.`);
            }
            PJax.#loadAfresh(requestUrl, method);
            return;
        }

        const body = await response.text();

        this.#unloadedUrl = undefined;
        if (entry) {
            this.#currentUrlForHistory = entry.urlForHistory;
            this.#currentKey = entry.key;
        }
        this.#updateHistory(requestUrl, !entry, response);
        const targetElement = await this.#updateTarget(body);
        this.#updateTitle(response);
        this.#updateDescription(response);
        this.#updateCanonical(response);
        this.#updateOgType(response);
        this.#updateMeta(response);

        // new pages follow the scroll mode, and back or forward returns to where the reader was
        const savedPosition = entry ? this.#scrollPositions.get(this.#currentKey) : undefined;
        const anchor = PJax.#findAnchor(requestUrl);
        if (savedPosition) {
            window.scrollTo(savedPosition.x, savedPosition.y);
        } else {
            this.#scrollAfterLoad(targetElement, anchor);
        }

        this.#focusNewContent(targetElement, !!savedPosition || !!anchor || this.#scrollMode === ScrollModes.None);
    }

    /**
     * Does a full page load, as the server asked. Only a GET's address can be visited. After another method, such as a
     * form post the server has already handled, the page that's showing is reloaded.
     * @param {URL} requestUrl Requested url.
     * @param {string} method Http method the request used.
     */
    static #loadAfresh(requestUrl, method) {
        // visiting the address that's showing only scrolls when it has a hash
        if (method !== HttpMethods.GET || requestUrl.href === window.location.href) {
            window.location.reload();
            return;
        }
        window.location.assign(requestUrl);
    }

    /**
     * Finds the element a URL's hash points to, as the browser does for a full page load.
     * @param {URL} url URL with or without a hash.
     * @returns {HTMLElement|null} Element, or null if there isn't one.
     */
    static #findAnchor(url) {
        const id = url.hash.slice(1);
        try {
            return document.getElementById(id) ?? document.getElementById(decodeURIComponent(id));
        } catch {
            // not a valid encoding
            return null;
        }
    }

    /**
     * Scrolls the page after new content loads, as `data-scroll` says.
     * @param {HTMLElement|undefined} targetElement Element the content was loaded into.
     * @param {HTMLElement|null} anchor Element the address's hash points to, which is scrolled to instead.
     */
    #scrollAfterLoad(targetElement, anchor) {
        if (this.#scrollMode === ScrollModes.None) {
            return;
        }
        if (anchor) {
            anchor.scrollIntoView();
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
                const transition = document.startViewTransition(() => {
                    targetElement.innerHTML = body;
                });
                // the browser skips the animation when the page is hidden or another transition starts. the content is
                // still swapped, so that rejection isn't an error
                transition.ready.catch(() => {
                });
                // wait for the swap, so scrolling and focus happen with the new content in place
                await transition.updateCallbackDone;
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
        const title = PJax.#headerText(response, HttpHeaders.PJaxTitle);
        if (title) {
            document.title = title;

            PJax.#setMeta('property', 'og:title', title);
        }
    }

    /**
     * Updates the description and `og:description` from the response header. An empty header removes them, for a page
     * that has no description. Without the header they're left alone.
     * @param {Response} response Fetch response.
     */
    #updateDescription(response) {
        const description = PJax.#headerText(response, HttpHeaders.PJaxDescription);
        if (description) {
            PJax.#setMeta('name', 'description', description);
            PJax.#setMeta('property', 'og:description', description);
        } else if (description === '') {
            for (const meta of document.querySelectorAll('meta[name="description"], meta[property="og:description"]')) {
                meta.remove();
            }
        }
    }

    /**
     * Gets text from a response header. Headers only carry Latin-1, so other text is sent percent-encoded as UTF-8,
     * marked with `UTF-8''` (RFC 8187). Unmarked values are used as they are.
     * @param {Response} response Fetch response.
     * @param {string} name Header name.
     * @returns {string|null} Text, or null without the header.
     */
    static #headerText(response, name) {
        const value = response.headers.get(name);
        const encoded = value?.match(/^utf-8''(.*)$/i);
        if (!encoded) {
            return value;
        }
        try {
            return decodeURIComponent(encoded[1]);
        } catch {
            return value;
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
     * Updates the Open Graph type from the response header, which is deprecated. `x-pjax-meta` can set it instead.
     * @param {Response} response Fetch response.
     */
    #updateOgType(response) {
        const ogType = response.headers.get(HttpHeaders.PJaxOgType);
        if (ogType) {
            PJax.#setMeta('property', 'og:type', ogType);
        }
    }

    /**
     * Updates any other meta tags from the response header, a JSON object of tag names and their content. Text and numbers
     * set a tag, and null or an empty string removes it. Tags that aren't listed are left alone. Numbers too big to be
     * exact are skipped, since parsing has already changed them.
     * @param {Response} response Fetch response.
     */
    #updateMeta(response) {
        let tags;
        try {
            tags = JSON.parse(PJax.#headerText(response, HttpHeaders.PJaxMeta) ?? '');
        } catch {
            // no header, or not valid JSON
            return;
        }
        if (!tags || typeof tags !== 'object' || Array.isArray(tags)) {
            return;
        }

        for (const [key, content] of Object.entries(tags)) {
            const usable = content === null || typeof content === 'string'
              || (typeof content === 'number' && Math.abs(content) <= Number.MAX_SAFE_INTEGER);
            if (key && usable) {
                PJax.#replaceMeta(key, String(content ?? ''));
            }
        }
    }

    /**
     * Sets the content of the one meta tag with this `name` or `property`, or removes it when there's no content. Any
     * duplicates are removed, so they don't keep the previous page's content. A tag that's also something else, such as
     * `<meta name="description" property="og:description">`, stays as the other one.
     * @param {string} key Name of the tag. Compared in code, since it may not be safe in a selector.
     * @param {string} content New content, or an empty string to remove the tag.
     */
    static #replaceMeta(key, content) {
        const matches = /** @type {HTMLMetaElement[]} */ ([...document.querySelectorAll('meta:not([http-equiv], [charset])')])
            .filter(x => x.getAttribute('property') === key || x.getAttribute('name') === key)
            .filter((x) => {
                const other = ['name', 'property'].find(attribute => x.hasAttribute(attribute) && x.getAttribute(attribute) !== key);
                if (other) {
                    x.removeAttribute(other === 'name' ? 'property' : 'name');
                }
                return !other;
            });
        const [first, ...duplicates] = matches;
        for (const meta of content ? duplicates : matches) {
            meta.remove();
        }
        if (!content) {
            return;
        }

        if (first) {
            first.content = content;
            // the one tag left applies everywhere, such as a theme-color that was only for light mode
            first.removeAttribute('media');
            return;
        }
        const meta = document.createElement('meta');
        // Open Graph tags use property, while Twitter's and standard ones use name
        meta.setAttribute(key.includes(':') && !key.startsWith('twitter:') ? 'property' : 'name', key);
        meta.content = content;
        document.head.appendChild(meta);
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
     * Builds a URL string for history.
     * @param {URL} url URL to build from.
     * @returns {string} The URL without its origin.
     */
    #getUrlForHistory(url) {
        return url.pathname + url.search + url.hash;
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
     * Handles a failed request, by raising an event and showing the error dialog.
     * @param {Error} error Error from fetch.
     * @param {URL} url Url that was requested.
     * @param {HTMLFormElement} [form] Form that was sent, if any.
     */
    #handleError(error, url, form) {
        console.error(error.message);
        (form ?? this).dispatchEvent(new PJaxErrorEvent(url));

        const element = /** @type {NillaInfo} */ (this.getElement(Elements.InfoDialog));
        element?.show();
    }
}

defineElement('nilla-pjax', PJax);

export default PJax;
