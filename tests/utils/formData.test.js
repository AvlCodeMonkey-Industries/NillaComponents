/**
 * Unit tests for formData util functions.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formDataToUrl, formToObject, objectToForm } from '../../src/utils/formData.js';
import isRendered from '../testUtils/isRendered.js';
import setupDom from '../testUtils/setupDom.js';
import tick from '../testUtils/tick.js';

// Setup jsdom first
await setupDom();

const dataObj = {
    field1: 'value1',
    field2: '2',
    field3: ['option1', 'option2'],
};

const populatedFormHtml = `
    <form>
        <input type="text" name="field1" value="value1" />
        <input type="number" name="field2" value="2" />
        <select name="field3" multiple>
            <option value="option1" selected>option1</option>
            <option value="option2" selected>option2</option>
            <option value="option3">option3</option>
        </select>
    </form>
`;

const unpopulatedFormHtml = `
    <form>
        <input type="text" name="field1" />
        <input type="number" name="field2" />
        <select name="field3" multiple>
            <option value="option1">option1</option>
            <option value="option2">option2</option>
            <option value="option3">option3</option>
        </select>
    </form>
`;

const emptyFormHtml = `
    <form>
    </form>
`;

/**
 * Gets the form element.
 * @returns {HTMLFormElement|null} Form element
 */
function getForm() {
    return document.querySelector('form');
}

describe('formToObject', () => {
    it('should return populated object when form has data', async () => {
        document.body.innerHTML = populatedFormHtml;
        await isRendered(getForm);

        const result = formToObject(getForm());

        assert.ok(result);
        assert.deepStrictEqual(result, dataObj);
    });

    it('should return empty object when form has no data', async () => {
        document.body.innerHTML = emptyFormHtml;
        await isRendered(getForm);

        const result = formToObject(getForm());

        assert.ok(result);
        assert.deepStrictEqual(result, {});
    });

    it('should ignore unchecked checkboxes and radios', async () => {
        document.body.innerHTML = `
            <form>
                <input type="checkbox" name="cb1" value="yes" />
                <input type="checkbox" name="cb2" value="on" checked />
                <input type="radio" name="r1" value="A" />
                <input type="radio" name="r1" value="B" checked />
            </form>
        `;
        await isRendered(getForm);

        const result = formToObject(getForm());
        assert.deepStrictEqual(result, { cb2: 'on', r1: 'B' });
    });

    it('should ignore fields without a name attribute', async () => {
        document.body.innerHTML = `
            <form>
                <input type="text" value="foo" />
                <input type="text" name="named" value="bar" />
            </form>
        `;
        await isRendered(getForm);

        const result = formToObject(getForm());
        assert.deepStrictEqual(result, { named: 'bar' });
    });

    it('should ignore disabled fields', async () => {
        document.body.innerHTML = `
            <form>
                <input type="text" name="enabled" value="yes" />
                <input type="text" name="disabled" value="no" disabled />
            </form>
        `;
        await isRendered(getForm);

        const result = formToObject(getForm());
        assert.deepStrictEqual(result, { enabled: 'yes' });
    });

    it('should handle malformed HTML gracefully', async () => {
        document.body.innerHTML = `
            <form>
                <input type="text" name="field1" value="abc"
                <input type="number" name="field2" value="123" />
            </form>
        `;
        await isRendered(getForm);

        const result = formToObject(getForm());
        // Only field1 should be present due to malformed field1
        assert.deepStrictEqual(result, { field1: 'abc' });
    });
});

describe('objectToForm', () => {
    it('should populate form when object has data', async () => {
        document.body.innerHTML = unpopulatedFormHtml;
        await isRendered(getForm);
        const form = getForm();

        objectToForm(dataObj, form);
        await tick();
        const { field1, field2, field3 } = form.elements;
        const selectedValues = Array.from(field3.options).filter(option => option.selected).map(option => option.value);

        assert.ok(field1);
        assert.strictEqual(field1.value, dataObj.field1);

        assert.ok(field2);
        assert.strictEqual(field2.value, dataObj.field2);

        assert.ok(field3);
        assert.deepStrictEqual(selectedValues, dataObj.field3);
    });

    it('should do nothing if form or data are missing', async () => {
        document.body.innerHTML = unpopulatedFormHtml;
        await isRendered(getForm);
        const form = getForm();

        objectToForm(null, form);
        await tick();
        const { field1, field2, field3 } = form.elements;
        const selectedValues = Array.from(field3.options).filter(option => option.selected).map(option => option.value);

        assert.ok(field1);
        assert.strictEqual(field1.value, '');

        assert.ok(field2);
        assert.strictEqual(field2.value, '');

        assert.ok(field3);
        assert.deepStrictEqual(selectedValues, []);
    });

    it('should not populate fields without a name attribute', async () => {
        document.body.innerHTML = `
            <form>
                <input type="text" value="" />
                <input type="text" name="named" value="" />
            </form>
        `;
        await isRendered(getForm);
        const form = getForm();

        objectToForm({ named: 'bar', unnamed: 'foo' }, form);
        await tick();

        const { named } = form.elements;
        assert.strictEqual(named.value, 'bar');
        // unnamed field should remain empty
        assert.strictEqual(form.querySelector('input:not([name])').value, '');
    });

    it('should not update disabled fields', async () => {
        document.body.innerHTML = `
            <form>
                <input type="text" name="enabled" value="" />
                <input type="text" name="disabled" value="" disabled />
            </form>
        `;
        await isRendered(getForm);
        const form = getForm();

        objectToForm({ enabled: 'yes', disabled: 'no' }, form);
        await tick();

        assert.strictEqual(form.elements.enabled.value, 'yes');
        assert.strictEqual(form.elements.disabled.value, '');
    });

    it('should ignore extra keys in data object not present in form', async () => {
        document.body.innerHTML = `
            <form>
                <input type="text" name="field1" value="" />
            </form>
        `;
        await isRendered(getForm);
        const form = getForm();

        objectToForm({ field1: 'foo', extra: 'bar' }, form);
        await tick();

        assert.strictEqual(form.elements.field1.value, 'foo');
        // No error should occur for 'extra'
    });

    it('should keep populating fields after a key that is not in the form', async () => {
        document.body.innerHTML = `
            <form>
                <input type="text" name="field1" value="" />
            </form>
        `;
        await isRendered(getForm);
        const form = getForm();

        objectToForm({ missing: 'bar', field1: 'foo' }, form);
        await tick();

        assert.strictEqual(form.elements.field1.value, 'foo');
    });

    it('should keep populating fields after a field that cannot be restored', async () => {
        document.body.innerHTML = `
            <form>
                <input type="checkbox" name="pair" value="true" />
                <input type="hidden" name="pair" value="false" />
                <input type="text" name="field1" value="" />
            </form>
        `;
        await isRendered(getForm);
        const form = getForm();

        objectToForm({ pair: ['true', 'false'], field1: 'foo' }, form);
        await tick();

        assert.strictEqual(form.elements.field1.value, 'foo');
    });

    it('should leave a checkbox checked when it was checked by default and saved as checked', async () => {
        document.body.innerHTML = '<form><input type="checkbox" name="active" value="true" checked /></form>';
        await isRendered(getForm);
        const form = getForm();

        objectToForm({ active: 'true' }, form);

        assert.strictEqual(form.elements.active.checked, true);
    });

    it('should uncheck a checkbox when its name is not in the data', async () => {
        document.body.innerHTML = '<form><input type="checkbox" name="active" value="true" checked /><input name="q" value="" /></form>';
        await isRendered(getForm);
        const form = getForm();

        objectToForm({ q: 'fig' }, form);

        assert.strictEqual(form.elements.active.checked, false);
        assert.strictEqual(form.elements.q.value, 'fig');
    });

    it('should restore a checkbox that has a hidden companion when checked and unchecked', async () => {
        document.body.innerHTML = `
            <form>
                <input type="checkbox" name="pair" value="true" />
                <input type="hidden" name="pair" value="false" />
            </form>
        `;
        await isRendered(getForm);
        const form = getForm();
        const [checkbox, hidden] = form.elements.namedItem('pair');

        objectToForm({ pair: ['true', 'false'] }, form);
        assert.strictEqual(checkbox.checked, true);
        assert.strictEqual(hidden.value, 'false', 'the hidden companion keeps its value');

        objectToForm({ pair: 'false' }, form);
        assert.strictEqual(checkbox.checked, false);
    });

    it('should restore a checkbox whose hidden companion comes first, as Rails renders it', async () => {
        document.body.innerHTML = `
            <form>
                <input type="hidden" name="agree" value="0" />
                <input type="checkbox" name="agree" value="1" />
            </form>
        `;
        await isRendered(getForm);
        const form = getForm();
        const [hidden, checkbox] = form.elements.namedItem('agree');

        objectToForm({ agree: ['0', '1'] }, form);

        assert.strictEqual(checkbox.checked, true);
        assert.strictEqual(hidden.value, '0');
    });

    it('should round-trip a plain checkbox with the default on value through formToObject', async () => {
        document.body.innerHTML = '<form><input type="checkbox" name="notify" /><input type="checkbox" name="digest" checked /></form>';
        await isRendered(getForm);
        const form = getForm();
        form.elements.notify.checked = true;
        form.elements.digest.checked = false;
        const saved = formToObject(form);

        form.reset();
        objectToForm(saved, form);

        assert.strictEqual(form.elements.notify.checked, true);
        assert.strictEqual(form.elements.digest.checked, false);
    });

    it('should check the saved radio button', async () => {
        document.body.innerHTML = `
            <form>
                <input type="radio" name="size" value="s" checked />
                <input type="radio" name="size" value="m" />
            </form>
        `;
        await isRendered(getForm);
        const form = getForm();

        objectToForm({ size: 'm' }, form);

        assert.strictEqual(form.querySelector('[value="s"]').checked, false);
        assert.strictEqual(form.querySelector('[value="m"]').checked, true);
    });

    it('should not fire click events while restoring checkboxes', async () => {
        document.body.innerHTML = '<form><input type="checkbox" name="active" value="true" /></form>';
        await isRendered(getForm);
        const form = getForm();
        let clicked = false;
        form.elements.active.addEventListener('click', () => {
            clicked = true;
        });

        objectToForm({ active: 'true' }, form);

        assert.strictEqual(form.elements.active.checked, true);
        assert.strictEqual(clicked, false);
    });
});

describe('formDataToUrl', () => {
    it('should replace the action query string with the form fields', () => {
        const formData = new FormData();
        formData.append('q', 'a b');
        formData.append('tag', 'x');
        formData.append('tag', 'y');

        const url = formDataToUrl('/search?page=2', formData);

        assert.strictEqual(url.pathname, '/search');
        assert.strictEqual(url.searchParams.get('q'), 'a b');
        assert.deepStrictEqual(url.searchParams.getAll('tag'), ['x', 'y']);
        assert.strictEqual(url.searchParams.get('page'), null);
    });

    it('should leave out file fields when building the url', () => {
        const formData = new FormData();
        formData.append('name', 'n');
        formData.append('upload', new window.Blob(['data']), 'file.txt');

        const url = formDataToUrl('http://localhost/send', formData);

        assert.deepStrictEqual([...url.searchParams.keys()], ['name']);
    });
});
