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
     * Clean up when the component is removed from the document.
     */
    disconnectedCallback() {
        // cleanup should have been called when the dialog closed, but better safe
        this.#tabTrapCleanup?.();
        this.#tabTrapCleanup = undefined;

        super.disconnectedCallback();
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

        // manually close the dialog when clicking a button instead of using `form method="dialog"` so this is testable
        const buttons = this.#dialog.querySelector('[data-dialog-footer]').querySelectorAll('button');
        for (const x of buttons) {
            x.addEventListener('click', () => {
                this.#dialog.close(x.value);
            });
        }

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
                <footer data-dialog-footer>${this.#makeDialogButtons(ok, cancel)}</footer>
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
            return `<button type="button" value="cancel" autofocus>${escape(cancel)}</button>
                <button type="button" value="ok">${escape(ok)}</button>`;
        }
        return `<button type="button" value="ok" autofocus>${escape(ok)}</button>`;
    }
}

export default BaseDialog;
