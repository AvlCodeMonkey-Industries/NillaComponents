import DialogText from '../constants/DialogText.js';
import PJaxErrorEvent from '../events/PJaxErrorEvent.js';
import PJaxNavigatingEvent from '../events/PJaxNavigatingEvent.js';
import BaseDialog from './BaseDialog.js';
import defineElement from '../utils/defineElement.js';

/**
 * Web component that warns the user before they leave a form that has unsaved changes.
 * Navigation within the site is handled with a dialog, since PJax changes pages without unloading the document.
 * Anything else that unloads the page, like reloading or following an external link, uses the browser's own prompt.
 * Changes are found by comparing the form's values to what they were when the page loaded.
 * Setting `data-unsaved="true"` marks the values the page loaded with as unsaved too, such as after saving fails.
 */
class UnsavedChanges extends BaseDialog {
    /** @type {HTMLFormElement} */
    #form;

    /** @type {HTMLElement|null} */
    #indicator;

    /**
     * Serialized form values from when the page loaded, or empty until that has been captured.
     * @type {string}
     */
    #initialState = '';

    /** @type {((event: BeforeUnloadEvent) => void)|undefined} */
    #beforeUnloadListener;

    /** @type {((event: PJaxNavigatingEvent) => void)|undefined} */
    #navigatingListener;

    /**
     * Latest navigation waiting for the user's answer.
     * @type {PJaxNavigatingEvent|undefined}
     */
    #pendingNavigation;

    /**
     * Whether the form was submitted since its last change. Submitting saves the changes, so leaving shouldn't warn, unless
     * PJax reports that it failed.
     * @type {boolean}
     */
    #submitted = false;

    /**
     * Start watching the form.
     */
    constructor() {
        super();

        this.#form = this.querySelector('form');
        if (!this.#form) {
            return;
        }

        this.#indicator = this.getElement('unsaved-indicator');

        this.#beforeUnloadListener = event => this.#onBeforeUnload(event);
        this.#navigatingListener = event => this.#onNavigating(event);

        this.#form.addEventListener('input', () => this.#onChange());
        this.#form.addEventListener('change', () => this.#onChange());
        this.#form.addEventListener('submit', () => {
            this.#submitted = true;
        });
        // the changes weren't saved after all
        this.#form.addEventListener(PJaxErrorEvent.Name, () => {
            this.#submitted = false;
        });

        // let other components finish setting up their fields, since that can change values, before capturing them
        setTimeout(() => {
            this.#initialState = this.#serialize();
            this.#update();
        }, 0);
    }

    /**
     * Start watching for navigation each time the component is added to the page, so moving it keeps it working.
     */
    connectedCallback() {
        if (this.#beforeUnloadListener) {
            window.addEventListener('beforeunload', this.#beforeUnloadListener);
        }
        if (this.#navigatingListener) {
            document.addEventListener(PJaxNavigatingEvent.Name, this.#navigatingListener);
        }
    }

    /**
     * Clean up when removing component. Listeners are kept, so they can be added again if the component returns.
     */
    disconnectedCallback() {
        if (this.#beforeUnloadListener) {
            window.removeEventListener('beforeunload', this.#beforeUnloadListener);
        }
        if (this.#navigatingListener) {
            document.removeEventListener(PJaxNavigatingEvent.Name, this.#navigatingListener);
        }

        super.disconnectedCallback();
    }

    /**
     * Gets whether the form's values differ from when the page loaded.
     * @returns {boolean} True if there are unsaved changes.
     */
    get #isDirty() {
        return this.dataset.unsaved === 'true' || (this.#initialState !== '' && this.#serialize() !== this.#initialState);
    }

    /**
     * Gets whether leaving should warn: there are unsaved changes, and the form hasn't been submitted since they were made.
     * @returns {boolean} True if leaving should ask first.
     */
    get #shouldWarn() {
        return !this.#submitted && this.#isDirty;
    }

    /**
     * Handles a change to the form: new changes need saving again, so leaving warns again.
     */
    #onChange() {
        this.#submitted = false;
        this.#update();
    }

    /**
     * Turn the form's values into a string that can be compared.
     * @returns {string} The serialized values.
     */
    #serialize() {
        // files can't be compared by value, so use their metadata
        // editor popovers have their own inputs, which aren't part of the content
        const entries = [...new FormData(this.#form)]
            .filter(([name]) => !name.startsWith('wysi-'))
            // editor drops white space between tags, which doesn't count as a change
            .map(([name, value]) => (typeof value === 'string' ? [name, value.replace(/>\s+(?=<|$)/g, '>')] : [name, value.name, value.size]));
        return JSON.stringify(entries);
    }

    /**
     * Show the indicator only when there are unsaved changes.
     */
    #update() {
        if (this.#indicator) {
            this.#indicator.hidden = !this.#isDirty;
        }
    }

    /**
     * Ask the browser to show its own prompt when the page unloads with unsaved changes.
     * @param {BeforeUnloadEvent} event Event for the page unloading.
     */
    #onBeforeUnload(event) {
        if (this.#shouldWarn) {
            event.preventDefault();
        }
    }

    /**
     * Ask the user to confirm before PJax navigates to another page, whether from a link or the back and forward buttons.
     * @param {PJaxNavigatingEvent} event Event raised before PJax navigates.
     */
    #onNavigating(event) {
        if (!this.#shouldWarn) {
            return;
        }

        event.preventDefault();
        // pressing back again while the dialog is open changes which navigation is being asked about
        this.#pendingNavigation = event;

        const { message, ok, cancel } = this.dataset;
        const text = DialogText.UnsavedChanges;
        this.showDialog(message || text.content, ok || text.ok, cancel || text.cancel, (returnValue) => {
            if (returnValue === 'ok') {
                this.#pendingNavigation.proceed();
            } else {
                this.#pendingNavigation.cancel();
            }
        });
    }
}

defineElement('nilla-unsaved-changes', UnsavedChanges);

export default UnsavedChanges;
