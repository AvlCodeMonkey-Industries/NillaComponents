import BaseComponent from './BaseComponent.js';
import defineElement from '../utils/defineElement.js';
import { getText } from '../utils/locale.js';
import notifyChange from '../utils/notifyChange.js';
import numberSetting from '../utils/numberSetting.js';

/**
 * Reads a chosen text file into a textarea, so the file's content is submitted with the form as text.
 * Expects a `[data-file-input]` file input and a `textarea` inside. Optional attributes:
 * - `data-max-bytes`: largest file accepted, in bytes.
 * - `data-too-large`: message shown in `[data-file-error]` when the file is larger than that.
 */
class FileToTextarea extends BaseComponent {
    /**
     * File chosen last. Only it may fill the textarea.
     * @type {File|undefined}
     */
    #latestFile;

    constructor() {
        super('file');

        const input = this.getElement('input');
        if (input) {
            input.addEventListener('change', this);
        }
        // read out when it's shown
        this.getElement('error')?.setAttribute('role', 'alert');
    }

    /**
     * Load the selected file into the textarea.
     */
    async handleEvent() {
        const input = this.getElement('input');
        const textarea = this.querySelector('textarea');
        const file = input?.files?.[0];

        // reads for earlier selections must not finish after this one and overwrite it
        this.#latestFile = file;
        if (!file || !textarea) {
            return;
        }

        this.#setError('');
        if (file.size > numberSetting(this.dataset.maxBytes, Infinity)) {
            input.value = '';
            this.#setError(this.dataset.tooLarge || getText('fileTooLarge', this));
            return;
        }

        let text;
        try {
            text = await file.text();
        } catch (ex) {
            console.error(ex);
            return;
        }
        if (this.#latestFile !== file) {
            return;
        }
        textarea.value = text;
        notifyChange(textarea);
    }

    /**
     * Show or clear the error message.
     * @param {string} message - Message to show. Empty to hide.
     */
    #setError(message) {
        const error = this.getElement('error');
        if (error) {
            error.textContent = message;
            error.hidden = !message;
        }
    }
}

defineElement('nilla-file-to-textarea', FileToTextarea);

export default FileToTextarea;
