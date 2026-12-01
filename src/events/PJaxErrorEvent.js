/**
 * Event dispatched when a PJax request fails, before the error dialog opens. It comes from the form that was sent, or else
 * from the PJax element, and bubbles. A form also gets one, without a dialog, when something else stops its request.
 */
class PJaxErrorEvent extends Event {
    /**
     * Name of the event.
     * @type {string}
     */
    static Name = 'nilla:pjax-error';

    /**
     * Url that was requested.
     * @type {URL}
     */
    url;

    /**
     * Whether the request was stopped by another, rather than failing.
     * @type {boolean}
     */
    aborted;

    /**
     * Create the event.
     * @param {URL} url Url that was requested.
     * @param {object} [options] Options for the event.
     * @param {boolean} [options.aborted] Whether the request was stopped by another.
     */
    constructor(url, { aborted = false } = {}) {
        super(PJaxErrorEvent.Name, { bubbles: true });

        this.url = url;
        this.aborted = aborted;
    }
}

export default PJaxErrorEvent;
