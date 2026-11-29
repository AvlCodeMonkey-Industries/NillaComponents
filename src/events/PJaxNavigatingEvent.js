/**
 * Event raised on the document before PJax navigates to another page.
 * A listener can cancel it to stop the navigation, for example to ask the user about unsaved changes.
 * A listener that cancels must later call either `proceed` or `cancel`.
 */
class PJaxNavigatingEvent extends Event {
    /**
     * Name of the event.
     * @type {string}
     */
    static Name = 'nilla:pjax-navigating';

    /**
     * Url that will be loaded.
     * @type {URL}
     */
    url;

    /**
     * Continue with the navigation that was canceled.
     * @type {() => Promise<void>}
     */
    proceed;

    /**
     * Stay on the current page after canceling the navigation.
     * @type {() => void}
     */
    cancel;

    /**
     * Create the event.
     * @param {URL} url Url that will be loaded.
     * @param {() => Promise<void>} proceed Continues with the navigation.
     * @param {() => void} cancel Stays on the current page.
     */
    constructor(url, proceed, cancel) {
        super(PJaxNavigatingEvent.Name, { cancelable: true });

        this.url = url;
        this.proceed = proceed;
        this.cancel = cancel;
    }
}

export default PJaxNavigatingEvent;
