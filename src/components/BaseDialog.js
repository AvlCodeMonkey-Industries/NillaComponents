import escape from '../utils/escape.js';
import BaseComponent from './BaseComponent.js';
import registerTabTrap from '../utils/registerTabTrap.js';

/**
 * Extend the base component to provide common functionality for custom dialogs.
 */
class BaseDialog extends BaseComponent {
    /** @type {HTMLDialogElement} */
    #dialog;

    /**
     * Cleanup function for the active tab trap.
     * @type {(() => void)|undefined}
     */
    #tabTrapCleanup;

    /**
     * Confirmed element being clicked again, whose click goes through untouched. It's shared by every dialog component,
     * since components can be nested around the same element.
     * @type {Element|undefined}
     */
    static #confirmedElement;

    /**
     * Clean up when the component is removed from the document.
     */
    disconnectedCallback() {
        // cleanup should have been called when the dialog closed, but better safe
        this.#tabTrapCleanup?.();
        this.#tabTrapCleanup = undefined;

        super.disconnectedCallback();
    }

    /**
     * Handles clicks on the links and buttons inside the component. A click on one with the required dialog attributes is
     * stopped and passed on, except a click made by `clickThrough`.
     * @param {string[]} required Dataset keys, such as `dialogContent`, that the clicked element needs.
     * @param {(element: HTMLElement, data: DOMStringMap) => void} onClick Function to run with the link or button that was
     *   clicked, and the dataset holding the dialog text.
     */
    interceptClicks(required, onClick) {
        const listener = (/** @type {Event} */ event) => {
            if (BaseDialog.#confirmedElement && event.target === BaseDialog.#confirmedElement) {
                return;
            }

            const target = /** @type {HTMLElement|null} */ (/** @type {Element} */ (event.target).closest('[data-dialog-content]'));
            if (!(target && required.every(x => target.dataset[x]))) {
                return;
            }

            event.preventDefault();
            event.stopImmediatePropagation();
            onClick(/** @type {HTMLElement} */ (event.currentTarget), target.dataset);
        };

        this.querySelectorAll('a, button').forEach(x => x.addEventListener('click', listener));
    }

    /**
     * Clicks a link or button for the user, without asking again. A canceled event stays canceled, so it takes a new click
     * for the link to be followed or the form submitted.
     * @param {HTMLElement|SVGElement} element Element to click.
     */
    clickThrough(element) {
        const previous = BaseDialog.#confirmedElement;
        BaseDialog.#confirmedElement = element;
        try {
            // SVG links have no click method, so they're sent the event instead
            if (typeof element.click === 'function') {
                element.click();
            } else {
                element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true }));
            }
        } finally {
            BaseDialog.#confirmedElement = previous;
        }
    }

    /**
     * Create a dialog and show it as a modal.
     * @param {string} content Text to display in the body of the dialog. It's shown as text, never parsed as HTML.
     *   Attribute values come here already entity-decoded, so parsing them would let encoded markup run.
     * @param {string} ok Label for the ok button.
     * @param {string|undefined} cancel Label for the cancel button.
     * @param {(returnValue: string) => void|undefined} onClose Function to run after dialog closes.
     */
    showDialog(content, ok, cancel = undefined, onClose = undefined) {
        if (this.#dialog) {
            return;
        }

        const div = document.createElement('div');
        div.innerHTML = this.#makeDialogHtml(content, ok, cancel);
        this.#dialog = /** @type {HTMLDialogElement} */ (div.firstChild);
        document.body.appendChild(this.#dialog);

        this.#tabTrapCleanup = registerTabTrap(this.#dialog);

        this.#dialog.addEventListener('close', () => {
            const { returnValue } = this.#dialog;

            this.#tabTrapCleanup?.();
            this.#tabTrapCleanup = undefined;
            this.#dialog.remove();
            this.#dialog = undefined;

            if (onClose) {
                onClose(returnValue);
            }
        });
        this.#dialog.showModal();
    }

    /**
     * Create the HTML for the dialog element.
     * @param {string} content Text to display in the body of the dialog.
     * @param {string} ok Text label for the ok button.
     * @param {string|undefined} cancel Text label for the cancel button
     * @returns {string} HTML for the dialog.
     */
    #makeDialogHtml(content, ok, cancel) {
        return `<dialog data-nilla-dialog>
            <article>
                <p>${escape(content ?? '')}</p>
                <form method="dialog">
                    <footer data-dialog-footer>${this.#makeDialogButtons(ok, cancel)}</footer>
                </form>
            </article>
        </dialog>`;
    }

    /**
     * Create the HTML for the dialog button elements.
     * @param {string} ok Label for the ok button.
     * @param {string|undefined} cancel Label for the cancel button
     * @returns {string} HTML for the buttons.
     */
    #makeDialogButtons(ok, cancel) {
        if (cancel) {
            return `<button type="submit" value="cancel" autofocus>${escape(cancel)}</button>
                <button type="submit" value="ok">${escape(ok)}</button>`;
        }
        return `<button type="submit" value="ok" autofocus>${escape(ok)}</button>`;
    }
}

export default BaseDialog;
