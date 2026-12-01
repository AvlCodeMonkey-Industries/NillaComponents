/**
 * Event dispatched when a PJax request fails, before the error dialog opens. It comes from the form that was sent, or else
 * from the PJax element, and bubbles.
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
     * Create the event.
     * @param {URL} url Url that was requested.
     */
    constructor(url) {
        super(PJaxErrorEvent.Name, { bubbles: true });

        this.url = url;
    }
}

export default PJaxErrorEvent;
