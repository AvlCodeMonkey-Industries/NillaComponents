/**
 * Unit tests for nilla-confirm.
 * Testing keyboard events is iffy, so focus/tab trap logic isn't tested.
 */

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import isRendered from '../testUtils/isRendered.js';
import setupDom from '../testUtils/setupDom.js';
import tick from '../testUtils/tick.js';

// Setup jsdom first
await setupDom();

// Import the custom element after jsdom is set up
await import('../../src/components/ConfirmDialog.js');

const textContent = 'Dialog test';
const textOkay = 'okay';
const textCancel = 'cancel';
const valueOkay = 'ok';
const valueCancel = 'cancel';

const confirmDialogHtml = `
    <nilla-confirm>
        <button data-dialog-content="${textContent}" data-dialog-ok="${textOkay}" data-dialog-cancel="${textCancel}">open</button>
        <button data-missing-content data-dialog-ok="just an ok">do nothing</button>
        <button data-do-nothing>do nothing</button>
    </nilla-confirm>
`;

/**
 * Gets the confirm dialog custom element.
 * @returns {HTMLElement | null | undefined} Confirm dialog element
 */
function getConfirmDialog() {
    return document.body.querySelector('nilla-confirm');
}

/**
 * Gets the button to open the dialog.
 * @returns {HTMLElement | null | undefined} Open button
 */
function getOpenButton() {
    return getConfirmDialog()?.querySelector('[data-dialog-cancel]');
}

/**
 * Gets the button without the content attribute.
 * @returns {HTMLElement | null | undefined} Button
 */
function getBadButton() {
    return getConfirmDialog()?.querySelector('[data-missing-content]');
}

/**
 * Gets the button that should do nothing.
 * @returns {HTMLElement | null | undefined} Dismiss button
 */
function getDoNothingButton() {
    return getConfirmDialog()?.querySelector('[data-do-nothing]');
}

/**
 * Gets the dialog element after its created.
 * @returns {HTMLDialogElement | null} Dialog element
 */
function getNativeDialog() {
    return document.body.querySelector('dialog');
}

/**
 * Gets the okay button from the dialog.
 * @returns {HTMLButtonElement | null | undefined} Okay button
 */
function getOkayButton() {
    return getNativeDialog()?.querySelector(`button[value="${valueOkay}"]`);
}

/**
 * Gets the cancel button from the dialog.
 * @returns {HTMLButtonElement | null | undefined} Cancel button
 */
function getCancelButton() {
    return getNativeDialog()?.querySelector(`button[value="${valueCancel}"]`);
}

// Mocks for dialog methods
let dialogResponse;

/**
 * Sets up mock implementations for dialog methods and tracks calls.
 * Sets showModalCalled and closeCalled flags for test assertions.
 */
function setupDialogMocks() {
    HTMLDialogElement.prototype.show = () => {
    };
    HTMLDialogElement.prototype.showModal = () => {
        setupDialogMocks.showModalCalled = true;
    };
    HTMLDialogElement.prototype.close = function(returnValue) {
        setupDialogMocks.closeCalled = true;
        dialogResponse = returnValue;
    };
    setupDialogMocks.showModalCalled = false;
    setupDialogMocks.closeCalled = false;
}

/**
 * Restores dialog method mocks and resets call tracking flags.
 */
function restoreDialogMocks() {
    delete HTMLDialogElement.prototype.show;
    delete HTMLDialogElement.prototype.showModal;
    delete HTMLDialogElement.prototype.close;
    setupDialogMocks.showModalCalled = false;
    setupDialogMocks.closeCalled = false;
}

describe('nilla-confirm', () => {
    beforeEach(async () => {
        dialogResponse = undefined;
        document.body.innerHTML = confirmDialogHtml;
        setupDialogMocks();
        await isRendered(getConfirmDialog);
    });

    it('should open on open button click', async () => {
        const confirmDialog = getConfirmDialog();
        const openButton = getOpenButton();

        openButton?.click();
        await tick();
        const nativeDialog = getNativeDialog();

        assert.ok(confirmDialog, 'Confirm dialog should exist');
        assert.ok(openButton, 'Open button should exist');
        assert.ok(nativeDialog, 'Native dialog should exist');
        assert.ok(nativeDialog.innerHTML.includes(textContent), 'Dialog should contain content');
        assert.ok(setupDialogMocks.showModalCalled, 'showModal should be called');
        restoreDialogMocks();
    });

    it('should not open on bad button click', async () => {
        const confirmDialog = getConfirmDialog();
        const badButton = getBadButton();

        badButton?.click();
        await tick();
        const nativeDialog = getNativeDialog();

        assert.ok(confirmDialog, 'Confirm dialog should exist');
        assert.ok(badButton, 'Bad button should exist');
        assert.strictEqual(nativeDialog, null, 'Native dialog should not exist');
        assert.ok(!setupDialogMocks.showModalCalled, 'showModal should not be called');
        restoreDialogMocks();
    });

    it('should not open on do nothing button click', async () => {
        const confirmDialog = getConfirmDialog();
        const doNothingButton = getDoNothingButton();

        doNothingButton?.click();
        await tick();
        const nativeDialog = getNativeDialog();

        assert.ok(confirmDialog, 'Confirm dialog should exist');
        assert.ok(doNothingButton, 'Do nothing button should exist');
        assert.strictEqual(nativeDialog, null, 'Native dialog should not exist');
        assert.ok(!setupDialogMocks.showModalCalled, 'showModal should not be called');
        restoreDialogMocks();
    });

    it('should have content, okay button, and cancel button when open', async () => {
        const confirmDialog = getConfirmDialog();
        const openButton = getOpenButton();

        openButton?.click();
        await tick();
        const nativeDialog = getNativeDialog();
        const okayButton = getOkayButton();
        const cancelButton = getCancelButton();
        const p = nativeDialog.querySelector('p');

        assert.ok(confirmDialog, 'Confirm dialog should exist');
        assert.ok(openButton, 'Open button should exist');
        assert.ok(nativeDialog, 'Native dialog should exist');
        assert.ok(p, 'Dialog content should exist');
        assert.strictEqual(p.textContent, textContent, 'Dialog content should match');
        assert.ok(okayButton, 'Okay button should exist');
        assert.strictEqual(okayButton.textContent, textOkay, 'Okay button text should match');
        assert.ok(cancelButton, 'Cancel button should exist');
        assert.strictEqual(cancelButton.textContent, textCancel, 'Cancel button text should match');
        assert.ok(setupDialogMocks.showModalCalled, 'showModal should be called');
        assert.ok(!setupDialogMocks.closeCalled, 'close should not be called');
        restoreDialogMocks();
    });

    it('should close dialog when clicking okay', async () => {
        const confirmDialog = getConfirmDialog();
        const openButton = getOpenButton();

        openButton?.click();
        await tick();
        const nativeDialog = getNativeDialog();
        const okayButton = getOkayButton();
        okayButton?.click();
        await tick();

        assert.ok(confirmDialog, 'Confirm dialog should exist');
        assert.ok(openButton, 'Open button should exist');
        assert.ok(nativeDialog, 'Native dialog should exist');
        assert.ok(okayButton, 'Okay button should exist');
        assert.strictEqual(dialogResponse, valueOkay, 'Dialog response should be okay');
        assert.ok(setupDialogMocks.showModalCalled, 'showModal should be called');
        assert.ok(setupDialogMocks.closeCalled, 'close should be called');
        restoreDialogMocks();
    });

    it('should close dialog when clicking cancel', async () => {
        const confirmDialog = getConfirmDialog();
        const openButton = getOpenButton();

        openButton?.click();
        await tick();
        const nativeDialog = getNativeDialog();
        const cancelButton = getCancelButton();
        cancelButton?.click();
        await tick();

        assert.ok(confirmDialog, 'Confirm dialog should exist');
        assert.ok(openButton, 'Open button should exist');
        assert.ok(nativeDialog, 'Native dialog should exist');
        assert.ok(cancelButton, 'Cancel button should exist');
        assert.strictEqual(dialogResponse, valueCancel, 'Dialog response should be cancel');
        assert.ok(setupDialogMocks.showModalCalled, 'showModal should be called');
        assert.ok(setupDialogMocks.closeCalled, 'close should be called');
        restoreDialogMocks();
    });

    it('should not open a second dialog if already open', async () => {
        const openButton = getOpenButton();
        openButton?.click();
        await tick();

        // Try to open again while dialog is open
        openButton?.click();
        await tick();

        const dialogs = document.body.querySelectorAll('dialog');
        assert.strictEqual(dialogs.length, 1, 'Only one dialog should exist');
        restoreDialogMocks();
    });

    it('should not close dialog when clicking outside dialog', async () => {
        const openButton = getOpenButton();
        openButton?.click();
        await tick();
        const nativeDialog = getNativeDialog();

        // Simulate click outside dialog
        const event = new MouseEvent('click', { bubbles: true });
        document.body.dispatchEvent(event);
        await tick();

        assert.ok(nativeDialog, 'Dialog should still exist after outside click');
        assert.ok(!setupDialogMocks.closeCalled, 'Dialog should not close on outside click');
        restoreDialogMocks();
    });
});

describe('nilla-confirm dialog form', () => {
    beforeEach(async () => {
        setupDialogMocks();
        document.body.innerHTML = `<nilla-confirm>
            <button type="button" data-dialog-content="Sure?" data-dialog-ok="Yes" data-dialog-cancel="No">Delete</button>
        </nilla-confirm>`;
        await isRendered(() => document.querySelector('nilla-confirm'));
        document.querySelector('nilla-confirm button').click();
        await tick();
    });

    afterEach(() => {
        document.querySelectorAll('dialog').forEach(x => x.remove());
        restoreDialogMocks();
    });

    it('should use a native dialog form when the dialog opens', () => {
        const form = document.querySelector('dialog form');

        assert.equal(form?.getAttribute('method'), 'dialog');
        assert.deepEqual([...form.querySelectorAll('button')].map(x => `${x.type}:${x.value}`), ['submit:cancel', 'submit:ok']);
    });
});

describe('nilla-confirm default actions', () => {
    const attributes = 'data-dialog-content="Sure?" data-dialog-ok="Yes" data-dialog-cancel="No"';
    let submits;

    beforeEach(async () => {
        HTMLDialogElement.prototype.showModal = () => {
        };
        HTMLDialogElement.prototype.close = function(returnValue) {
            this.returnValue = returnValue;
            this.dispatchEvent(new window.Event('close'));
        };
        window.history.replaceState(null, '', '/');
        document.body.innerHTML = `<nilla-confirm>
            <form id="form"><button id="submit" name="action" value="delete" ${attributes}><span>Delete</span></button></form>
            <a id="link" href="#followed" ${attributes}>Follow</a>
        </nilla-confirm>`;
        await isRendered(() => document.querySelector('nilla-confirm'));
        submits = [];
        document.getElementById('form').addEventListener('submit', (event) => {
            event.preventDefault();
            submits.push(event.submitter?.id);
        });
    });

    afterEach(() => {
        document.querySelectorAll('dialog').forEach(x => x.remove());
        restoreDialogMocks();
    });

    /**
     * Clicks an element, then answers the confirm dialog.
     * @param {string} selector Element to click.
     * @param {string} answer Value of the dialog button to press.
     */
    async function clickAndAnswer(selector, answer) {
        document.querySelector(selector).click();
        await tick();
        document.querySelector(`dialog button[value="${answer}"]`).click();
        await tick();
    }

    it('should submit the form with the button when confirmed', async () => {
        await clickAndAnswer('#submit', 'ok');

        assert.deepEqual(submits, ['submit']);
    });

    it('should submit when the click was on content inside the button', async () => {
        await clickAndAnswer('#submit span', 'ok');

        assert.deepEqual(submits, ['submit']);
    });

    it('should follow a link when confirmed', async () => {
        await clickAndAnswer('#link', 'ok');

        assert.equal(window.location.hash, '#followed');
    });

    it('should do neither when canceled', async () => {
        await clickAndAnswer('#submit', 'cancel');
        await clickAndAnswer('#link', 'cancel');

        assert.deepEqual(submits, []);
        assert.equal(window.location.hash, '');
    });

    it('should ask again when clicked after a confirmation', async () => {
        await clickAndAnswer('#submit', 'ok');

        document.getElementById('submit').click();
        await tick();

        assert.ok(document.querySelector('dialog'));
        assert.deepEqual(submits, ['submit']);
    });

    it('should give other listeners an uncanceled click when confirmed', async () => {
        const clicks = [];
        document.querySelector('nilla-confirm').addEventListener('click', event => clicks.push(event.defaultPrevented));

        await clickAndAnswer('#submit', 'ok');

        assert.deepEqual(clicks.filter((_, index) => index === clicks.length - 1), [false]);
    });
});

describe('nilla-confirm nested components', () => {
    const attributes = 'data-dialog-content="Sure?" data-dialog-ok="Yes" data-dialog-cancel="No"';
    let actions;

    beforeEach(() => {
        HTMLDialogElement.prototype.showModal = () => {
        };
        HTMLDialogElement.prototype.close = function(returnValue) {
            this.returnValue = returnValue;
            this.dispatchEvent(new window.Event('close'));
        };
    });

    afterEach(() => {
        document.querySelectorAll('dialog').forEach(x => x.remove());
        restoreDialogMocks();
    });

    /**
     * Renders markup, clicks the target, and presses OK on the dialog.
     * @param {string} html Markup with a `#target`.
     */
    async function confirm(html) {
        await import('../../src/components/InfoDialog.js');
        document.body.innerHTML = html;
        await tick();
        actions = 0;
        const target = document.getElementById('target');
        target.addEventListener('click', (event) => {
            actions += event.defaultPrevented ? 0 : 1;
        });
        target.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
        await tick();
        document.querySelector('dialog button[value="ok"]').click();
        await tick();
    }

    const button = `<button id="target" type="button" ${attributes}>Go</button>`;
    const nestings = [
        ['another confirm', `<nilla-confirm><nilla-confirm>${button}</nilla-confirm></nilla-confirm>`],
        ['an info dialog', `<nilla-confirm><nilla-info>${button}</nilla-info></nilla-confirm>`],
    ];

    for (const [description, html] of nestings) {
        it(`should act after one answer when a confirm surrounds ${description}`, async () => {
            await confirm(html);

            assert.equal(document.querySelector('dialog'), null, 'no second dialog');
            assert.equal(actions, 1);
        });
    }

    it('should let an SVG link through when confirmed', async () => {
        await confirm(`<nilla-confirm><svg><a id="target" href="#svg" ${attributes}><text>Go</text></a></svg></nilla-confirm>`);

        assert.equal(actions, 1);
    });
});

describe('nilla-confirm links and buttons', () => {
    beforeEach(setupDialogMocks);

    afterEach(() => {
        document.querySelectorAll('dialog').forEach(x => x.remove());
        restoreDialogMocks();
    });

    it('should ask before other listeners run when the button is added later', async () => {
        document.body.innerHTML = '<nilla-confirm><div id="rows"></div></nilla-confirm>';
        document.getElementById('rows').innerHTML = `<button type="button" data-dialog-content="${textContent}"><i>Delete</i></button>`;
        let clicks = 0;
        document.querySelector('button').addEventListener('click', () => {
            clicks += 1;
        });

        document.querySelector('i').click();
        await tick();

        assert.ok(getNativeDialog());
        assert.equal(clicks, 0);
    });

    it('should ask with default buttons when only the content is given', async () => {
        document.body.innerHTML = `<nilla-confirm><button type="button" data-dialog-content="${textContent}">Delete</button></nilla-confirm>`;

        document.querySelector('button').click();
        await tick();

        assert.equal(getOkayButton()?.textContent, 'OK');
        assert.equal(getCancelButton()?.textContent, 'Cancel');
    });
});

describe('nilla-confirm accessible name', () => {
    it('should name the dialog by its message', () => {
        setupDialogMocks();
        document.body.innerHTML = `<nilla-confirm><button type="button" data-dialog-content="${textContent}">Delete</button></nilla-confirm>`;

        document.querySelector('button').click();

        const dialog = getNativeDialog();
        assert.equal(document.getElementById(dialog.getAttribute('aria-labelledby')).textContent, textContent);
        dialog.remove();
        restoreDialogMocks();
    });
});

describe('nilla-confirm language', () => {
    it('should use the language of the page for default button text', async () => {
        await import('../../src/locales/es.js');
        const original = HTMLDialogElement.prototype.showModal;
        HTMLDialogElement.prototype.showModal = () => {
        };
        document.body.innerHTML = '<div lang="es"><nilla-confirm><button type="button" data-dialog-content="x">x</button></nilla-confirm></div>';

        document.querySelector('button').click();

        const dialog = document.querySelector('dialog');
        assert.equal(dialog.querySelector('[value="ok"]').textContent, 'Aceptar');
        assert.equal(dialog.querySelector('[value="cancel"]').textContent, 'Cancelar');
        dialog.remove();
        HTMLDialogElement.prototype.showModal = original;
    });
});
