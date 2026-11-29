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
 * Use object properties to populate a form.
 * @param {object} data Data to populate into form.
 * @param {HTMLFormElement} formElement Form element to populate
 */
function objectToForm(data, formElement) {
    if (!(data && formElement)) {
        return;
    }

    Object.entries(data).forEach(([key, value]) => {
        const input = formElement.elements.namedItem(key);
        if (!input || input.disabled) {
            return;
        }

        // set each field on its own so one field that can't be restored doesn't stop the rest
        try {
            if (Array.isArray(value)) {
                // @ts-ignore input will be a HTMLSelectElement
                Array.from(input.options).forEach((opt) => {
                    opt.selected = value.includes(opt.value);
                });
            } else if (input.tagName === 'INPUT' && input.type === 'checkbox' && input.value === 'true') {
                input.click();
            } else {
                // @ts-ignore input will be a HTMLInputElement
                input.value = value;
            }
        } catch {
            /* empty */
        }
    });
}

export { formToObject, objectToForm };
