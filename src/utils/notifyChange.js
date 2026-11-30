/**
 * Fires the `input` and `change` events that typing would, after a component changes a form's content from code, so
 * form listeners such as unsaved-changes warnings notice.
 * @param {Element} element Field whose value changed, or the element whose fields were added, removed, or reordered.
 */
export default function notifyChange(element) {
    for (const type of ['input', 'change']) {
        element.dispatchEvent(new Event(type, { bubbles: true }));
    }
}
