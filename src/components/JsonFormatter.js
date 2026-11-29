import { prettyPrintJson } from '../vendor/prettyPrintJson.js';
import defineElement from '../utils/defineElement.js';

/**
 * Web component for displaying json in a pretty way.
 */
class JsonFormatter extends HTMLElement {
    constructor() {
        super();

        try {
            const json = JSON.parse(this.textContent.length ? this.textContent : '{}');
            const html = prettyPrintJson.toHtml(json);
            this.innerHTML = `<pre class="json-container">${html}</pre>`;
        } catch {
            /* empty */
        }
    }
}

defineElement('nilla-json', JsonFormatter);

export default JsonFormatter;
