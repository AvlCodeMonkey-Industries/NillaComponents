import '../vendor/wyzi.js';
import DOMPurify from 'dompurify';
import renderTemplate from '../utils/renderTemplate.js';
import BaseComponent from './BaseComponent.js';
import './ConfirmDialog.js';
import defineElement from '../utils/defineElement.js';
import { getText } from '../utils/locale.js';
import notifyChange from '../utils/notifyChange.js';
import numberSetting from '../utils/numberSetting.js';
import pageLanguage from '../utils/pageLanguage.js';

/**
 * Enum for identifiers to query DOM elements.
 * @readonly
 * @enum {string}
 */
const Elements = Object.freeze({
    Input: 'input',
    Counter: 'counter',
    Count: 'count',
    Max: 'max',
    Over: 'over',
    Paste: 'paste',
    DeleteTable: 'delete-table',
});

/**
 * Share of the maximum length at which the counter starts to warn.
 * @type {number}
 */
const WarningThreshold = 0.9;

/**
 * Toolbar buttons for the editor. Text alignment is left out because it relies on inline styles, which the content security policy blocks.
 * @type {string[]}
 */
const Tools = [
    'format',
    '|',
    'bold',
    'italic',
    'strike',
    'code',
    'codeBlock',
    '|',
    'quote',
    'hr',
    'table',
    '|',
    'ul',
    'ol',
    'indent',
    'outdent',
    '|',
    'link',
    'image',
];

/**
 * Tags the editor keeps that don't have their own toolbar button.
 * @type {object[]}
 */
const CustomTags = [
    // empty cells are kept, otherwise the cells after them would move into the wrong columns
    { tags: ['th', 'td'], attributes: ['align', 'colspan', 'rowspan'], isEmpty: true },
    // task list checkboxes
    { tags: ['input'], attributes: ['type', 'checked', 'disabled'], isEmpty: true },
];

/**
 * Sanitizer used only by the editor, so its rules don't affect anything else.
 */
const Purifier = DOMPurify(window);

// links that open in a new tab shouldn't be able to reach back into this page
Purifier.addHook('afterSanitizeAttributes', (node) => {
    if (node.nodeName === 'A' && node.getAttribute('target') === '_blank') {
        node.setAttribute('rel', 'noopener noreferrer');
    }
});

/**
 * Remove anything unsafe from HTML.
 * @param {string} html HTML to clean.
 * @returns {string} Safe HTML.
 */
function sanitize(html) {
    return Purifier.sanitize(html, { ADD_ATTR: ['target'] });
}

/**
 * Turn plain text into a paragraph for each line that has something on it.
 * @param {string} text Text to convert.
 * @returns {string} HTML for the text.
 */
function textToHtml(text) {
    return text.split(/\r\n?|\n/).filter(line => line.trim()).map((line) => {
        const paragraph = document.createElement('p');
        paragraph.textContent = line;
        return paragraph.outerHTML;
    }).join('');
}

/**
 * Read HTML from the clipboard, falling back to plain text escaped as HTML.
 * @returns {Promise<string|undefined>} HTML to paste, or undefined if nothing could be read.
 */
async function readClipboardHtml() {
    try {
        for (const item of (await navigator.clipboard?.read?.()) ?? []) {
            if (item.types.includes('text/html')) {
                return await (await item.getType('text/html')).text();
            }
        }
    } catch {
        // reading rich content isn't allowed everywhere, so fall back to plain text
    }

    try {
        const text = await navigator.clipboard?.readText();
        return text === undefined ? undefined : textToHtml(text);
    } catch {
        return undefined;
    }
}

/**
 * Web component that renders an HTML editor.
 * Uses DOMPurify to sanitize the input and prevent XSS attacks with a debounce for performance.
 */
class HtmlEditor extends BaseComponent {
    /** @type {HTMLTextAreaElement|null} */
    #textarea;

    /** @type {number|undefined} */
    #debounceTimer;

    /** @type {HTMLFormElement|null} */
    #form;

    /** @type {HTMLElement|null|undefined} */
    #pasteConfirmation;

    /**
     * Sanitize before the form submits, so the latest changes are sent even if a debounce is pending.
     */
    #submitListener = () => {
        clearTimeout(this.#debounceTimer);
        this.#sanitize();
    };

    /**
     * Replace the content once pasting is confirmed.
     */
    #pasteListener = () => {
        this.#paste();
    };

    /**
     * Whether the editor marked its fields invalid for being too long, so it only removes marks it added.
     */
    #markedTooLong = false;

    /**
     * Initialize the component.
     */
    constructor() {
        super('html');
    }

    /**
     * Build the editor. It's built each time the element is added to the page, including when it's moved.
     */
    connectedCallback() {
        this.#textarea = /** @type {HTMLTextAreaElement|null} */ (this.getElement(Elements.Input));
        if (!this.#textarea) {
            return;
        }
        this.#sanitize();

        this.#form = this.closest('form');
        this.#form?.addEventListener('submit', this.#submitListener);

        const labels = JSON.parse(this.dataset.labels || '{}');
        window.Wysi({
            el: this.#textarea,
            tools: Tools,
            customTags: CustomTags,
            translate: key => labels[key] ?? getText(key, this),
            height: numberSetting(this.dataset.height, 400),
            autoGrow: true,
            autoHide: false,
            onChange: () => {
                // update right away so typing feels live. sanitizing can change the length, so it updates again after the debounce
                this.#updateCounter();
                clearTimeout(this.#debounceTimer);
                this.#debounceTimer = setTimeout(() => this.#sanitize(), 250);
            },
        });

        // again now that there's an editable area to mark
        this.#updateCounter();
        this.#addDeleteTableText();

        this.#pasteConfirmation = this.getElement(Elements.Paste)?.closest('nilla-confirm');
        this.#pasteConfirmation?.addEventListener('click', this.#pasteListener);
    }

    /**
     * Remove the editor and listeners, keeping the content in the textarea.
     */
    disconnectedCallback() {
        clearTimeout(this.#debounceTimer);
        this.#form?.removeEventListener('submit', this.#submitListener);
        this.#pasteConfirmation?.removeEventListener('click', this.#pasteListener);
        if (this.#textarea) {
            // don't lose changes still waiting for the debounce
            this.#sanitize();
            window.Wysi.destroy(this.#textarea);
        }

        super.disconnectedCallback();
    }

    /**
     * Sanitize the textarea's value and update the counter.
     */
    #sanitize() {
        this.#textarea.value = sanitize(this.#textarea.value);
        this.#updateCounter();
    }

    /**
     * Show how much of the textarea's maximum length is used. Counts the HTML, since that's what gets validated.
     */
    #updateCounter() {
        const max = this.#textarea.maxLength;
        if (max < 0) {
            return;
        }

        const count = this.#textarea.value.length;
        const over = Math.max(count - max, 0);
        this.#markTooLong(over > 0);

        const counter = this.getElement(Elements.Counter);
        if (!counter) {
            return;
        }
        const lang = pageLanguage(this);
        this.getElement(Elements.Count).textContent = count.toLocaleString(lang);
        this.getElement(Elements.Max).textContent = max.toLocaleString(lang);
        this.getElement(Elements.Over).textContent = over ? renderTemplate(counter.dataset.overText, { count: over.toLocaleString(lang) }) : '';
        counter.toggleAttribute('data-over', over > 0);
        counter.toggleAttribute('data-warning', !over && count >= max * WarningThreshold);
    }

    /**
     * Tell assistive technology whether the content is too long, on the textarea and on the editable area people type in.
     * @param {boolean} tooLong True when over the maximum length.
     */
    #markTooLong(tooLong) {
        if (!(tooLong || this.#markedTooLong)) {
            return;
        }

        const editor = this.#textarea.previousElementSibling?.querySelector('.wysi-editor');
        for (const field of [this.#textarea, editor]) {
            if (tooLong) {
                field?.setAttribute('aria-invalid', 'true');
            } else {
                field?.removeAttribute('aria-invalid');
            }
        }
        this.#markedTooLong = tooLong;
    }

    /**
     * Add the translated confirmation text to the delete table button, which the editor builds.
     */
    #addDeleteTableText() {
        const button = this.getElement(Elements.DeleteTable);
        if (button) {
            const { deleteTableContent, deleteTableOk, deleteTableCancel } = this.dataset;
            Object.assign(button.dataset, {
                dialogContent: deleteTableContent || getText('editor.deleteTableConfirm', this),
                dialogOk: deleteTableOk || getText('delete', this),
                dialogCancel: deleteTableCancel || getText('cancel', this),
            });
        }
    }

    /**
     * Replace the content with what's on the clipboard.
     */
    async #paste() {
        const content = await readClipboardHtml();
        if (content && this.#textarea && this.isConnected) {
            window.Wysi.setContent(this.#textarea, sanitize(content));
            this.#sanitize();
            // tell the form, after sanitizing, so listeners see the final content
            notifyChange(this.#textarea);
        }
    }
}

defineElement('nilla-html-editor', HtmlEditor);

export default HtmlEditor;
