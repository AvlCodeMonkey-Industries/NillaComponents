import FetchError from '../errors/FetchError.js';
import announce from '../utils/announce.js';
import TableSettings from '../constants/TableSettings.js';
import SortDirection from '../constants/SortDirection.js';
import { formDataToUrl, formToObject, objectToForm } from '../utils/formData.js';
import HttpMethods from '../constants/HttpMethods.js';
import renderTemplate from '../utils/renderTemplate.js';
import BaseComponent from './BaseComponent.js';
import indexedCompare from '../utils/indexedCompare.js';
import sortedCompare from '../utils/sortedCompare.js';
import filterArray from '../utils/filterArray.js';
import TableElements from '../constants/TableElements.js';
import TableSort from '../models/TableSort.js';
import defineElement from '../utils/defineElement.js';
import { readStorage, writeStorage } from '../utils/storage.js';
import fetchJsonArray from '../utils/fetchJsonArray.js';
import formActionUrl from '../utils/formActionUrl.js';
import notifyChange from '../utils/notifyChange.js';
import numberSetting from '../utils/numberSetting.js';
import requestTimeout from '../utils/requestTimeout.js';

/**
 * @typedef IndexedRow
 * @type {object}
 * @property {number} _index Unique identifier for the row.
 */

/**
 * Web component for rendering table data.
 */
class Table extends BaseComponent {
    /**
     * Unique identifier for this table.
     * @type {string}
     */
    #key = '';

    /**
     * Url to request data from the server.
     * @type {string}
     */
    #srcUrl = '';

    /**
     * ID for form to include with request.
     * @type {string}
     */
    #srcForm = '';

    /**
     * Max number of results to display, or 0 for all of them.
     * @type {number}
     */
    #maxResults = 0;

    /**
     * Values the filter form's hidden fields were rendered with, by name, as JSON. Unchanged ones aren't saved, so a
     * value such as an antiforgery token always comes from the server.
     * @type {Map<string, string>}
     */
    #renderedHiddenValues = new Map();

    /**
     * Data fetched from the server.
     * @type {Array<IndexedRow>}
     */
    #rows = [];

    /**
     * Data from the server filtered based on current display settings.
     * @type {Array<IndexedRow>}
     */
    #filteredRows = [];

    /**
     * Sort settings for the table.
     * @type {Array<TableSort>}
     */
    #tableSorts = [];

    /**
     * Total number of rows based on current table filters.
     * @type {number}
     */
    #filteredRowTotal = 0;

    /**
     * Current page number.
     * @type {number}
     */
    #currentPage = 0;

    /**
     * Number of rows to display per page.
     * @type {number}
     */
    #perPage = 10;

    /**
     * Total number of pages.
     * @type {number}
     */
    #maxPage = 0;

    /**
     * String to filter data for.
     * @type {string}
     */
    #search = '';

    /**
     * Tracks the timeout for re-filtering data.
     * @type {number}
     */
    #debounceTimer = 0;

    /**
     * Indicates data is currently being fetched from the server if true.
     * @type {boolean}
     */
    #loading = false;

    /**
     * Indicates an error occurred fetching data from the server if true.
     * @type {boolean}
     */
    #error = false;

    /**
     * What screen reader users were last told, or undefined until they use the table.
     * @type {string|undefined}
     */
    #announced;

    /**
     * Form to include with requests.
     * @type {HTMLFormElement|null}
     */
    #formElement = null;

    /**
     * Loads the data again instead of submitting the form.
     * @param {SubmitEvent} event Submit event.
     */
    #submitListener = (event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.#announced ??= '';

        if (!this.#loading) {
            this.#fetchData();
        }
    };

    /**
     * Initialize table by loading settings from sessionStorage, processing HTML to add event handlers, and fetching data from the server.
     */
    constructor() {
        super('table');

        this.#key = this.dataset.key;
        this.#srcUrl = this.dataset.srcUrl;
        this.#srcForm = this.dataset.srcForm;

        this.#maxResults = numberSetting(this.dataset.maxResults, 0, { integer: true });

        // check sessionStorage for saved settings
        const pageSize = numberSetting(this.dataset.pageSize, 10, { integer: true });
        this.#perPage = Number(this.#loadSetting(TableSettings.PerPage) ?? pageSize);
        this.#currentPage = Number(this.#loadSetting(TableSettings.CurrentPage) ?? '0');
        this.#search = this.#loadSetting(TableSettings.Search) ?? '';
        // saved sort wins over the default, even if it's empty because the user removed all sorting
        this.#tableSorts = this.#savedSorts() ?? this.#defaultSorts();

        this.#setupHeader();
        this.#setupFooter();
        this.#setupStatus();
        this.#setupSorting();
        this.#setupForm();
    }

    /**
     * Fetches data to populate the table once the component is connected to the DOM, and listens to the form, which may be
     * outside the table.
     */
    connectedCallback() {
        this.#formElement?.addEventListener('submit', this.#submitListener);
        // fetchData is async but we can fire & forget here
        this.#fetchData();
    }

    /**
     * Clean up when removing component.
     */
    disconnectedCallback() {
        this.#formElement?.removeEventListener('submit', this.#submitListener);
        super.disconnectedCallback();
    }

    /**
     * Loads the sort settings from sessionStorage.
     * @returns {Array<TableSort>|undefined} Saved sort, or undefined if nothing usable is saved.
     */
    #savedSorts() {
        try {
            const sorts = JSON.parse(this.#loadSetting(TableSettings.Sort) ?? 'null');
            return Array.isArray(sorts) && sorts.every(x => typeof x?.property === 'string') ? sorts : undefined;
        } catch {
            return undefined;
        }
    }

    /**
     * Builds the initial sort settings from the `data-sort-property` and `data-sort-direction` attributes.
     * @returns {Array<TableSort>} Default sort, or an empty array if the table doesn't specify one that matches a column header.
     */
    #defaultSorts() {
        const { sortProperty, sortDirection } = this.dataset;
        // without a matching header, the user would have no way to remove the sort
        const headers = [...this.querySelectorAll('th[data-property]')];
        if (!headers.some(x => /** @type {HTMLElement} */ (x).dataset.property === sortProperty)) {
            return [];
        }

        const direction = sortDirection === SortDirection.Desc ? SortDirection.Desc : SortDirection.Asc;
        return [{ property: sortProperty, direction }];
    }

    /**
     * Sets the default value and adds event handler for the search input.
     */
    #setupHeader() {
        const searchInput = /** @type {HTMLInputElement} */ (this.getElement(TableElements.Search));
        if (searchInput) {
            searchInput.value = this.#search;
            searchInput.addEventListener('input', (/** @type {InputEvent} */ e) => this.#onSearchInput(e));

            // focusing scrolls the search box into view, so only do it when the page asks
            if (this.dataset.searchAutofocus === 'true') {
                searchInput.focus();
            }
        }
    }

    /**
     * Add event handlers for the buttons for moving between pages.
     */
    #setupFooter() {
        this.getElement(TableElements.FirstPage)?.addEventListener('click', () => this.#setPage(0));
        this.getElement(TableElements.PreviousPage)?.addEventListener('click', () => this.#setPage(Math.max(this.#currentPage - 1, 0)));
        this.getElement(TableElements.NextPage)?.addEventListener('click', () => this.#setPage(Math.min(this.#currentPage + 1, this.#maxPage)));
        this.getElement(TableElements.LastPage)?.addEventListener('click', () => this.#setPage(this.#maxPage));

        const tablePerPageSelect = /** @type {HTMLSelectElement} */ (this.getElement(TableElements.PerPage));
        if (tablePerPageSelect) {
            tablePerPageSelect.value = `${this.#perPage}`;
            tablePerPageSelect.addEventListener('change', (/** @type {InputEvent} */ e) => this.#onPerPageChange(e));
        }
    }

    /**
     * Add event handlers for table status functionality.
     */
    #setupStatus() {
        this.getElement(TableElements.Retry)?.addEventListener('click', () => this.#onRetryClick());
    }

    /**
     * Add event handlers for table sorting functionality. Each sortable header's content goes in a button, so it can be
     * reached and pressed with the keyboard. A header that already has a button keeps it, and one with another control is
     * left alone, since a button can't contain controls.
     */
    #setupSorting() {
        const headers = /** @type {HTMLElement[]} */ ([...this.querySelectorAll('th[data-property]')]);
        for (const th of headers) {
            if (!th.querySelector('a[href], button, input, select, textarea, label, details, [tabindex]')) {
                const button = document.createElement('button');
                button.type = 'button';
                button.setAttribute(`data-table-${TableElements.SortButton}`, '');
                button.append(...th.childNodes);
                th.append(button);
            }
            // clicks on the button, including from the keyboard, bubble to the header
            th.addEventListener('click', () => this.#onSortClick(th));
        }
    }

    /**
     * Gets the values of the names that only hidden inputs use. A checkbox's hidden companion isn't one.
     * @param {HTMLFormElement} formElement Form to read.
     * @returns {Array<[string, string]>} Names and their values as JSON.
     */
    static #hiddenValues(formElement) {
        const fields = /** @type {HTMLInputElement[]} */ ([...formElement.elements]);
        return Object.entries(formToObject(formElement))
            .filter(([name]) => fields.every(x => x.name !== name || x.type === 'hidden'))
            .map(([name, value]) => [name, JSON.stringify(value)]);
    }

    /**
     * Gets the filter form's values worth saving.
     * @param {HTMLFormElement} formElement Filter form.
     * @returns {object} Values, without hidden fields that still hold what they were rendered with.
     */
    #formSettings(formElement) {
        const data = formToObject(formElement);
        for (const [name, rendered] of this.#renderedHiddenValues) {
            if (JSON.stringify(data[name]) === rendered) {
                delete data[name];
            }
        }
        return data;
    }

    /**
     * Tells components in the form, such as display toggles, that its values changed.
     * @param {HTMLFormElement} formElement Form that was restored.
     */
    static #notifyFields(formElement) {
        const fields = /** @type {HTMLInputElement[]} */ ([...formElement.elements]);
        // an autocomplete takes a change to its display input as the user typing something it doesn't know
        fields.filter(x => x.name && !x.hasAttribute('data-autocomplete-display')).forEach(notifyChange);
    }

    /**
     * Finds the form and restores its saved values.
     */
    #setupForm() {
        if (!this.#srcForm) {
            return;
        }

        const formElement = /** @type {HTMLFormElement} */ (document.getElementById(this.#srcForm));
        if (!formElement) {
            return;
        }
        this.#formElement = formElement;

        // read before restoring, while the fields hold what the server sent
        this.#renderedHiddenValues = new Map(Table.#hiddenValues(formElement));

        const json = this.#loadSetting(TableSettings.FormData);
        if (json) {
            try {
                const data = JSON.parse(json);
                if (data) {
                    objectToForm(data, formElement);
                    // wait until the data is loading, so a page that submits the form on change doesn't load it twice
                    queueMicrotask(() => Table.#notifyFields(formElement));
                }
            } catch {
                /* empty */
            }
        }
    }

    /**
     * Fetch data from the server at the URL specified in the `src` property.
     */
    async #fetchData() {
        if (!(this.#srcUrl || this.#srcForm)) {
            return;
        }

        this.#loading = true;
        this.#error = false;

        // save the current page for later so we can try to navigate to it after reloading data
        const originalPage = this.#currentPage;

        // first clear out the existing data and update the table
        this.#rows = [];
        this.#filterData();

        // now request new data
        try {
            let url = this.#srcUrl;

            /** @type {{ method?: string, body?: FormData, timeout: number }} */
            const options = { timeout: requestTimeout(this.dataset.timeout) };

            if (this.#srcForm) {
                const formElement = /** @type {HTMLFormElement} */ (document.getElementById(this.#srcForm));
                if (formElement) {
                    const formData = new FormData(formElement);
                    // read attributes, since a field named "action" or "method" hides the form's property of that name
                    const action = formActionUrl(formElement.getAttribute('action'));
                    if (!action) {
                        throw new FetchError('The filter form\'s action is not a URL.');
                    }
                    if (formElement.getAttribute('method')?.toUpperCase() === HttpMethods.POST) {
                        url = action.href;
                        options.body = formData;
                        options.method = HttpMethods.POST;
                    } else {
                        // GET can't have a body, so the fields go in the query string like a normal form submit
                        url = formDataToUrl(action, formData).href;
                    }

                    this.#saveSetting(TableSettings.FormData, JSON.stringify(this.#formSettings(formElement)));
                }
            }

            const json = await fetchJsonArray(url, options);

            this.#rows = json.map((x, index) => ({ ...x, _index: index }));
        } catch (ex) {
            console.error(ex);
            this.#rows = [];
            this.#error = true;
        } finally {
            this.#loading = false;
        }

        // try to navigate to the original page after reloading data
        if (originalPage) {
            this.#currentPage = originalPage;
            this.#saveSetting(TableSettings.CurrentPage, this.#currentPage);
        }

        this.#filterData();
    }

    /**
     * Updates the DOM based on the table properties.
     */
    #update() {
        this.#updateSearch();
        this.#updateRowNumbers();
        this.#updatePageButtons();
        this.#updateStatus();
        this.#updateSortHeaders();
        this.#updateRows();
        this.#announce();
    }

    /**
     * Enable/disable search input.
     */
    #updateSearch() {
        const searchInput = /** @type {HTMLInputElement} */ (this.getElement(TableElements.Search));
        if (searchInput) {
            searchInput.disabled = this.#loading || this.#error;
        }
    }
    /**
     * Updates the start, end, and total numbers.
     */
    #updateRowNumbers() {
        const startRowSpan = this.getElement(TableElements.StartRow);
        if (startRowSpan) {
            const startRowNum = this.#filteredRowTotal ? (this.#currentPage * this.#perPage) + 1 : 0;
            startRowSpan.textContent = `${this.#loading || this.#error ? 0 : startRowNum}`;
        }

        const endRowSpan = this.getElement(TableElements.EndRow);
        if (endRowSpan) {
            const endRowNum = this.#filteredRowTotal ? Math.min((this.#currentPage + 1) * this.#perPage, this.#filteredRowTotal) : 0;
            endRowSpan.textContent = `${this.#loading || this.#error ? 0 : endRowNum}`;
        }

        const filteredRowsSpan = this.getElement(TableElements.FilteredRows);
        if (filteredRowsSpan) {
            filteredRowsSpan.textContent = `${this.#loading || this.#error ? 0 : this.#filteredRowTotal}`;
        }

        const maxResultsSpan = this.getElement(TableElements.MaxResults);
        if (maxResultsSpan) {
            maxResultsSpan.hidden = !this.#maxResults || this.#rows.length <= this.#maxResults;
        }
    }

    /**
     * Enable/disable paging buttons.
     */
    #updatePageButtons() {
        const shouldDisable = this.#loading || this.#error;

        const firstPageButton = /** @type {HTMLButtonElement} */ (this.getElement(TableElements.FirstPage));
        if (firstPageButton) {
            firstPageButton.disabled = shouldDisable || this.#currentPage === 0;
        }

        const previousPageButton = /** @type {HTMLButtonElement} */ (this.getElement(TableElements.PreviousPage));
        if (previousPageButton) {
            previousPageButton.disabled = shouldDisable || this.#currentPage === 0;
        }

        const nextPageButton = /** @type {HTMLButtonElement} */ (this.getElement(TableElements.NextPage));
        if (nextPageButton) {
            nextPageButton.disabled = shouldDisable || this.#currentPage === this.#maxPage;
        }

        const lastPageButton = /** @type {HTMLButtonElement} */ (this.getElement(TableElements.LastPage));
        if (lastPageButton) {
            lastPageButton.disabled = shouldDisable || this.#currentPage === this.#maxPage;
        }

        const tablePerPageSelect = /** @type {HTMLSelectElement} */ (this.getElement(TableElements.PerPage));
        if (tablePerPageSelect) {
            tablePerPageSelect.disabled = shouldDisable;
        }
    }

    /**
     * Shows/hides the table loading and error indicators.
     */
    #updateStatus() {
        const status = [
            [TableElements.Loading, !this.#loading],
            [TableElements.Error, !this.#error],
            [TableElements.Empty, this.#loading || this.#error || this.#filteredRowTotal !== 0],
        ];
        for (const [key, hidden] of status) {
            const el = this.getElement(key);
            if (el) {
                el.hidden = hidden;
            }
        }

        // hide a row around the parts when it has nothing to show, so it doesn't leave an empty row above the data. a row
        // that is itself one of the parts was already shown or hidden above
        for (const row of this.getElements(TableElements.Status)) {
            if (!status.some(([key]) => row.matches(`[data-table-${key}]`))) {
                row.hidden = status.every(([, hidden]) => hidden);
            }
        }
    }

    /**
     * Marks each sorted header with `aria-sort`, which says the direction to screen readers and draws the arrow in CSS.
     */
    #updateSortHeaders() {
        const headers = /** @type {HTMLElement[]} */ ([...this.querySelectorAll('th[data-property]')]);
        for (const th of headers) {
            const sortOrder = this.#sortOrder(th.dataset.property);
            if (sortOrder === SortDirection.Asc) {
                th.setAttribute('aria-sort', 'ascending');
            } else if (sortOrder === SortDirection.Desc) {
                th.setAttribute('aria-sort', 'descending');
            } else {
                th.removeAttribute('aria-sort');
            }
        }
    }

    /**
     * Tells screen reader users what the table shows now, in the page's own words: an error, that it's empty, or the row counts.
     */
    #announce() {
        // not while loading, nor as the page loads, when the table isn't what the user is doing
        if (this.#announced === undefined || this.#loading) {
            return;
        }

        const message = [TableElements.Error, TableElements.Empty].map(x => this.getElement(x)).find(x => x && !x.hidden);
        const counts = this.getElement(TableElements.StartRow)?.parentElement;
        const text = (message ?? (counts?.querySelector('button, input, select') ? undefined : counts))?.textContent ?? '';
        if (text !== this.#announced) {
            this.#announced = text;
            announce(text);
        }
    }

    /**
     * Determines which type of sorting to use to display sort icon.
     * @param {string} property Property to find sort icon for.
     * @returns {SortDirection|undefined} Order of sorting for this property.
     */
    #sortOrder(property) {
        const index = property ? this.#tableSorts.findIndex(x => x.property === property) : -1;
        return index === -1 ? undefined : this.#tableSorts[index].direction;
    }

    /**
     * Removes existing table rows and renders new rows using the filtered data.
     */
    #updateRows() {
        const rows = this.querySelectorAll(`tbody tr:not([data-table-${TableElements.Status}])`);
        for (const x of rows) {
            x.remove();
        }

        const tbody = this.querySelector('tbody');
        if (!tbody) {
            throw new DOMException('Table body missing.');
        }
        const template = tbody.querySelector('template');
        if (!template) {
            throw new DOMException('Table row template missing.');
        }

        // reading innerHTML serializes the template, so do it once rather than for every row
        const rowTemplate = template.innerHTML;
        const html = this.#filteredRows.map(row => renderTemplate(rowTemplate, row)).join('\n');
        tbody.insertAdjacentHTML('beforeend', html);
    }

    /**
     * Load a value from session storage.
     * @param {string} name Key to store the value as.
     * @returns {string} Value from session storage if found, else null.
     */
    #loadSetting(name) {
        // without data-key there's nothing to tell this table's settings from another table's, so nothing is saved
        return this.#key ? readStorage('sessionStorage', `${this.#key}_${name}`) : null;
    }

    /**
     * Saves a value to session storage.
     * @param {string} name Key to save the value to.
     * @param {string|number} value Value to save to storage.
     */
    #saveSetting(name, value) {
        if (this.#key) {
            writeStorage('sessionStorage', `${this.#key}_${name}`, value.toString());
        }
    }

    /**
     * Create a new array of results, filter by the search query, and sort.
     */
    #filterData() {
        // only search the properties the table shows, so a row doesn't match on a value the user can't see, like its id
        const properties = [...this.querySelectorAll('th[data-property]')].map(x => /** @type {HTMLElement} */ (x).dataset.property ?? '');
        let filteredData = this.#search
            ? (this.#rows?.filter(filterArray.bind(null, this.#search, properties)) ?? [])
            : [...(this.#rows ?? [])];

        if (this.#maxResults) {
            filteredData = filteredData.slice(0, this.#maxResults);
        }

        // sort the new array
        if (filteredData.length) {
            filteredData.sort(this.#tableSorts?.length ? sortedCompare.bind(null, this.#tableSorts) : indexedCompare);
        }

        // cache the total number of filtered records and max number of pages for paging
        this.#filteredRowTotal = filteredData.length;
        this.#maxPage = Math.max(Math.ceil(this.#filteredRowTotal / this.#perPage) - 1, 0);
        if (this.#currentPage > this.#maxPage) {
            this.#currentPage = 0;
            this.#saveSetting(TableSettings.CurrentPage, 0);
        }

        // determine the correct slice of data for the current page, and reassign our array to trigger the update
        this.#filteredRows = filteredData.slice(this.#perPage * this.#currentPage, (this.#perPage * this.#currentPage) + this.#perPage);

        this.#update();
    }

    /**
     * Handle input in search box and filter data.
     * @param {InputEvent} event Input event to get search value from.
     */
    #onSearchInput(event) {
        if (this.#loading || this.#error) {
            return;
        }

        const target = /** @type {HTMLInputElement} */ (event?.target);
        const newValue = target?.value;
        if (this.#debounceTimer) {
            clearTimeout(this.#debounceTimer);
        }
        this.#debounceTimer = window.setTimeout(() => {
            if (this.#search !== newValue) {
                this.#currentPage = 0;
                this.#saveSetting(TableSettings.CurrentPage, 0);
            }

            this.#announced ??= '';
            this.#search = newValue;
            this.#saveSetting(TableSettings.Search, newValue);

            this.#filterData();
        }, 250);
    }

    /**
     * Handle input for per page select box and update data to display.
     * @param {InputEvent} event Input event to get per page value from.
     */
    #onPerPageChange(event) {
        if (this.#loading || this.#error) {
            return;
        }

        const target = /** @type {HTMLSelectElement} */ (event?.target);
        const newVal = Number(target?.value ?? '10');
        if (this.#perPage !== newVal) {
            this.#currentPage = 0;
            this.#saveSetting(TableSettings.CurrentPage, 0);
        }

        this.#announced ??= '';
        this.#perPage = newVal;
        this.#saveSetting(TableSettings.PerPage, newVal);

        this.#filterData();
    }

    /**
     * Move to specific page of table.
     * @param {number} page Page to move to, zero based.
     */
    #setPage(page) {
        if (this.#loading || this.#error) {
            return;
        }

        this.#announced ??= '';
        this.#currentPage = page < 0 || page > this.#maxPage ? 0 : page;
        this.#saveSetting(TableSettings.CurrentPage, this.#currentPage);
        this.#filterData();
    }

    /**
     * Handle click in table header to sort by a column.
     * @param {HTMLElement} elem TH that was clicked on.
     */
    #onSortClick(elem) {
        if (this.#loading || this.#error) {
            return;
        }

        const { property } = elem.dataset;
        if (!property) {
            return;
        }

        const index = this.#tableSorts.findIndex(x => x.property === property);
        if (index === -1) {
            this.#tableSorts.push({ property, direction: SortDirection.Asc });
        } else if (this.#tableSorts[index].direction === SortDirection.Asc) {
            this.#tableSorts[index].direction = SortDirection.Desc;
        } else {
            this.#tableSorts = this.#tableSorts.filter(x => x.property !== property);
        }

        this.#saveSetting(TableSettings.Sort, JSON.stringify(this.#tableSorts));

        this.#filterData();
    }

    /**
     * Lets user try to reload data in case of a failure.
     */
    async #onRetryClick() {
        if (!this.#loading) {
            this.#announced ??= '';
            await this.#fetchData();
        }
    }
}

defineElement('nilla-table', Table);

export default Table;
