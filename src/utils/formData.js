/**
 * Convert form object to an object that can be JSON serialized.
 * @param {HTMLFormElement} formElement Form element to convert
 * @returns {object} New object with form data.
 */
function formToObject(formElement) {
    const result = {};

    if (!formElement) {
        return result;
    }

    new FormData(formElement)?.forEach((value, key) => {
        if (!Object.hasOwn(result, key)) {
            result[key] = value;
            return;
        }

        if (!Array.isArray(result[key])) {
            result[key] = [result[key]];
        }
        result[key].push(value);
    });

    return result;
}

/**
 * Checks whether a form field is a checkbox or radio button.
 * @param {Element} field Form field.
 * @returns {boolean} True for checkboxes and radio buttons.
 */
function isCheckable(field) {
    return field.tagName === 'INPUT' && ['checkbox', 'radio'].includes(/** @type {HTMLInputElement} */ (field).type);
}

/**
 * Sets the fields that share one name to the saved values.
 * @param {Element[]} fields Fields with the name, in form order.
 * @param {string[]} values Saved values for the name.
 */
function setFields(fields, values) {
    // checkboxes with a hidden companion, as ASP.NET and Rails render them, are restored through the checkbox alone
    const hasCheckable = fields.some(isCheckable);
    let next = 0;
    for (const field of /** @type {(HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement)[]} */ (fields)) {
        if (field.disabled || (hasCheckable && field.type === 'hidden')) {
            continue;
        }
        if (isCheckable(field)) {
            /** @type {HTMLInputElement} */ (field).checked = values.includes(field.value);
        } else if (field instanceof window.HTMLSelectElement && field.multiple) {
            Array.from(field.options).forEach((option) => {
                option.selected = values.includes(option.value);
            });
        } else {
            field.value = values[next] ?? '';
            next += 1;
        }
    }
}

/**
 * Use object properties to populate a form, such as one read earlier with `formToObject`.
 * Checkboxes and radio buttons whose name isn't in the data are cleared, since unchecked fields aren't saved.
 * @param {object} data Data to populate into form.
 * @param {HTMLFormElement} formElement Form element to populate
 */
function objectToForm(data, formElement) {
    if (!(data && formElement)) {
        return;
    }

    const fieldsByName = new Map();
    for (const field of Array.from(formElement.elements)) {
        const { name } = /** @type {HTMLInputElement} */ (field);
        if (name) {
            fieldsByName.set(name, [...(fieldsByName.get(name) ?? []), field]);
        }
    }

    for (const [name, fields] of fieldsByName) {
        if (Object.hasOwn(data, name)) {
            const value = data[name];
            const values = (Array.isArray(value) ? value : [value]).map(x => `${x ?? ''}`);
            // set each name on its own so one field that can't be restored doesn't stop the rest
            try {
                setFields(fields, values);
            } catch {
                /* empty */
            }
        } else {
            fields.filter(x => isCheckable(x) && !x.disabled).forEach((x) => {
                x.checked = false;
            });
        }
    }
}

/**
 * Builds the URL a GET form submits to: the form's fields replace the action's query string, as the browser does.
 * File fields are left out, since a URL can't carry them.
 * @param {string|URL} action Form action URL.
 * @param {FormData} formData Form fields.
 * @returns {URL} URL with the fields as its query string.
 */
function formDataToUrl(action, formData) {
    const url = new URL(action, window.location.href);
    url.search = '';
    for (const [key, value] of formData) {
        if (typeof value === 'string') {
            url.searchParams.append(key, value);
        }
    }
    return url;
}

export { formDataToUrl, formToObject, objectToForm };
