/**
 * Uses the docs site's demos with mouse, touch and keyboard, for what jsdom can't show: layout, focus, popovers and history.
 */

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Screens, start } from './support.js';

const Menu = '[popovertarget="demo-side-nav"]:not([popovertargetaction])';
const Close = '[popovertarget="demo-side-nav"][popovertargetaction="hide"]';
const Collapse = '[data-nav-toggle-target="demo-side-nav"]';

/** @type {Awaited<ReturnType<typeof start>>} */
let site;

before(async () => {
    site = await start();
});

after(() => site?.close());

for (const [name, screen] of [['small phone', Screens.Small], ['phone', Screens.Phone], ['desktop', Screens.Desktop]]) {
    describe(`on a ${name}`, () => {
        /** @type {import('./support.js').DocsPage} */
        let docs;

        before(async () => {
            docs = await site.open(screen);
        });

        after(async () => {
            const { errors } = docs;
            await docs.close();
            assert.deepEqual(errors, []);
        });

        it('should fit the page in the screen', async () => {
            assert.ok(await docs.run(() => document.documentElement.scrollWidth <= window.screen.width || document.documentElement.scrollWidth <= innerWidth));
            assert.equal(await docs.run(() => innerWidth), screen.width);
        });

        for (const [label, button, menu] of [
            ['format', '.wysi-format > button', '.wysi-format > div'],
            ['link', '.wysi-popover > button[data-action="link"]', '.wysi-popover > button[data-action="link"] + div'],
            ['image', '.wysi-popover > button[data-action="image"]', '.wysi-popover > button[data-action="image"] + div'],
            ['table', '.wysi-table-toggle', '.wysi-table-menu'],
        ]) {
            it(`should fit the editor's ${label} menu in the screen, and close it on Escape`, async () => {
                const shown = () => docs.run(x => getComputedStyle(document.querySelector(`#html-editor ${x}`)).display !== 'none', menu);
                await docs.press('#html-editor .wysi-editor p');
                await docs.press(`#html-editor ${button}`);
                const { left, right } = await docs.run((x) => {
                    const rect = document.querySelector(`#html-editor ${x}`).getBoundingClientRect();
                    return { left: rect.left, right: rect.right };
                }, menu);
                assert.ok(await shown());
                assert.ok(left >= 0 && right <= screen.width, `${left} to ${right}`);

                await docs.keys('Escape');
                assert.equal(await shown(), false);
            });
        }

        it('should have an icon for every editor button that shows one', async () => {
            const icons = await docs.run(() => [...document.querySelectorAll('#html-editor use')].map((x) => {
                const path = document.querySelector(`symbol${x.getAttribute('href')} path`);
                return [x.getAttribute('href'), !!path?.getAttribute('d')];
            }));
            assert.ok(icons.length > 10);
            assert.deepEqual(icons.filter(([, found]) => !found), []);
        });

        it('should use Spanish where the page does', async () => {
            await docs.press('#languages nilla-confirm button');
            assert.deepEqual(await docs.run(() => [...document.querySelectorAll('dialog[open] button')].map(x => x.textContent)), ['Cancelar', 'Aceptar']);
            await docs.keys('Escape');
            assert.equal(await docs.run(() => document.querySelector('#languages nilla-date').textContent), 'miércoles 4 de marzo');
        });

        it('should name the dialog and return focus when it closes', async () => {
            await docs.press('#confirm-dialog nilla-confirm button');
            assert.equal(await docs.run(() => {
                const dialog = document.querySelector('dialog[open]');
                return document.getElementById(dialog.getAttribute('aria-labelledby')).textContent;
            }), 'Delete this file? This can\'t be undone.');
            assert.equal(await docs.run(() => document.activeElement.value), 'cancel');

            await docs.keys('Escape');
            assert.ok(await docs.run(() => document.activeElement.matches('#confirm-dialog nilla-confirm button')));
        });

        it('should pick a suggestion by pointer and by keyboard', async () => {
            const value = () => docs.run(() => document.querySelector('[data-autocomplete-value]').value);
            await docs.press('[data-autocomplete-display]');
            await docs.page.keyboard.type('ban');
            await docs.until(() => document.querySelector('body > .autocomplete [role="option"]'));
            await docs.press('body > .autocomplete [role="option"]', false);
            assert.equal(await value(), 'banana');

            await docs.replaceText('[data-autocomplete-display]', 'apri');
            await docs.until(() => document.querySelector('body > .autocomplete [role="option"]')?.textContent === 'Apricot');
            await docs.keys('Enter');
            assert.equal(await value(), 'apricot');
        });

        it('should sort the table by pointer and by keyboard', async () => {
            const sort = () => docs.run(() => document.querySelector('#table th[data-property="team"]').ariaSort);
            await docs.press('#table th[data-property="team"] button');
            assert.equal(await sort(), 'ascending');
            await docs.page.focus('#table th[data-property="team"] button');
            await docs.keys('Enter');
            assert.equal(await sort(), 'descending');
        });

        it('should reorder list items by keyboard, and keep focus when one is removed', async () => {
            for (let i = 0; i < 3; i++) {
                await docs.press('#list [data-list-add-button]');
            }
            await docs.run(() => document.querySelectorAll('#list [data-list-item] input').forEach((x, i) => {
                x.value = `${i}`;
            }));
            const order = () => docs.run(() => [...document.querySelectorAll('#list [data-list-item] input')].map(x => x.value).join(''));

            await docs.page.focus('#list [data-list-drag-handle]');
            await docs.keys('ArrowDown');
            assert.equal(await order(), '102');
            await docs.keys('ArrowDown');
            assert.equal(await order(), '120', 'focus stayed on the handle');

            await docs.press('#list [data-list-remove-button]');
            assert.ok(await docs.run(() => document.activeElement.matches('#list [data-list-remove-button]')));
        });

        it('should copy the prompt for AI tools', async () => {
            await docs.page.bringToFront();
            await docs.press('#ai [data-copy-button]');
            assert.ok(await docs.run(async () => (await navigator.clipboard.readText()).startsWith('Use @avlcodemonkey/nilla-components')));
        });

        it('should copy, and say so', async () => {
            await docs.page.bringToFront();
            await docs.press('#copy-to-clipboard [data-copy-button]');
            assert.equal(await docs.run(() => document.querySelector('#copy-to-clipboard [data-copy-status]').hidden), false);
            assert.ok(await docs.run(async () => (await navigator.clipboard.readText()).startsWith('https://example.com/')));
        });

        it('should load PJax pages, and go back and forward', async () => {
            const heading = text => docs.until(x => document.querySelector('[data-pjax-target] h3')?.textContent === x, text);
            await docs.press('nilla-pjax a[href*="pjax-demo=1"]');
            await heading('Page one');
            await docs.press('nilla-pjax a[href*="pjax-demo=2"]');
            await heading('Page two');
            assert.ok(await docs.run(() => document.activeElement.matches('[data-pjax-target]')));

            await docs.page.goBack();
            await heading('Page one');
            await docs.page.goForward();
            await heading('Page two');
        });

        it('should ask before PJax leaves unsaved changes', async () => {
            await docs.replaceText('#unsaved-changes input[name="name"]', 'Changed');
            await docs.press('nilla-pjax a[href*="pjax-demo=1"]');
            await docs.until(() => document.querySelector('dialog[open] p')?.textContent === 'You have unsaved changes. Leave anyway?');
            await docs.press('dialog[open] [value="cancel"]', false);
        });

        if (screen.hasTouch) {
            it('should open the nav drawer, and close it in every way', async () => {
                const open = () => docs.run(() => document.getElementById('demo-side-nav').matches(':popover-open'));
                const ways = {
                    'Escape': () => docs.keys('Escape'),
                    'a tap outside': () => docs.pressAt(screen.width - 5, 420),
                    'its close button': () => docs.press(Close, false),
                    'a link': () => docs.press('#demo-side-nav a', false),
                };
                for (const [way, close] of Object.entries(ways)) {
                    await docs.press(Menu);
                    assert.equal(await open(), true);
                    await close();
                    assert.equal(await open(), false, `closed by ${way}`);
                }
                assert.equal(await docs.run(() => {
                    const link = document.querySelector('#demo-side-nav a');
                    link.focus();
                    return document.activeElement === link;
                }), false, 'a closed drawer takes no focus');
            });

            it('should open the nav drawer on the screen when the page positions its nav and is scrolled', async () => {
                const style = await docs.page.addStyleTag({ content: 'nilla-nav-toggle > nav { position: sticky; top: 4rem; }' });
                await docs.press(Menu);
                const { left, top, height } = await docs.run(() => document.getElementById('demo-side-nav').getBoundingClientRect().toJSON());
                await docs.keys('Escape');
                await style.evaluate(x => x.remove());

                assert.ok(await docs.run(() => scrollY > 0));
                assert.deepEqual([left, top, height], [0, 0, screen.height]);
            });
        } else {
            it('should leave the nav its own size when the page positions it', async () => {
                const style = await docs.page.addStyleTag({ content: 'nilla-nav-toggle > nav { position: fixed; top: 4rem; }' });
                const { width, bottom } = await docs.run(() => document.getElementById('demo-side-nav').getBoundingClientRect().toJSON());
                await style.evaluate(x => x.remove());

                assert.ok(width < screen.width / 2 && bottom < screen.height / 2, `${width} ${bottom}`);
            });

            it('should collapse the nav, keeping its links\' names', async () => {
                await docs.press(Collapse);
                assert.equal(await docs.run(x => document.querySelector(x).ariaExpanded, Collapse), 'false');
                const nav = await docs.page.accessibility.snapshot({ root: await docs.page.$('#demo-side-nav') });
                const names = [];
                (function find(node) {
                    if (node.role === 'link') {
                        names.push(node.name);
                    }
                    (node.children ?? []).forEach(find);
                })(nav);
                assert.deepEqual(names, ['Home', 'Reports', 'Settings']);
                await docs.press(Collapse);
            });
        }
    });
}
