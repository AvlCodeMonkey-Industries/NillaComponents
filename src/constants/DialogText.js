/**
 * Default text for dialogs, used when their attributes are missing.
 * @readonly
 */
const DialogText = Object.freeze({
    /** Buttons of confirm and info dialogs. */
    Buttons: Object.freeze({ ok: 'OK', cancel: 'Cancel' }),
    /** Confirming that a table in the HTML editor should be deleted. */
    DeleteTable: Object.freeze({ content: 'Delete this table?', ok: 'Delete', cancel: 'Cancel' }),
    /** Asking before leaving a form with unsaved changes. */
    UnsavedChanges: Object.freeze({ content: 'You have unsaved changes. Leave anyway?', ok: 'Leave', cancel: 'Stay' }),
});

export default DialogText;
