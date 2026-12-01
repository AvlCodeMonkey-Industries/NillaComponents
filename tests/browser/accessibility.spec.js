/**
 * Scans the docs site, which shows every component, for accessibility problems with axe. It fails on WCAG A and AA problems, and
 * only prints best practices. A scan finds some kinds of problems, not all of them.
 */

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, describe, it } from 'node:test';
import { Screens, start } from './support.js';

const axe = await readFile(new URL(import.meta.resolve('axe-core/axe.min.js')), 'utf8');

/**
 * States to scan besides the page as it loads: what to do, and the part of the page it changes.
 * @type {[string, string, (docs: import('./support.js').DocsPage) => Promise<void>][]}
 */
const states = [
    ['info dialog', 'dialog[open]', docs => docs.press('#info-dialog nilla-info button')],
    ['confirm dialog', 'dialog[open]', async (docs) => {
        await docs.keys('Escape');
        await docs.press('#confirm-dialog nilla-confirm button');
    }],
    ['autocomplete menu', 'body > .autocomplete', async (docs) => {
        await docs.keys('Escape');
        await docs.press('[data-autocomplete-display]');
        await docs.page.keyboard.type('an');
        await docs.until(() => document.querySelector('body > .autocomplete [role="option"]'));
    }],
    ['autocomplete input', '#autocomplete', async () => {
    }],
    ['autocomplete without matches', 'body > .autocomplete', async (docs) => {
        await docs.page.keyboard.type('zz');
        await docs.until(() => document.querySelector('body > .autocomplete .empty'));
    }],
    ['list items', '#list', async (docs) => {
        await docs.keys('Escape');
        await docs.press('[data-list-add-button]');
    }],
    ['editor format menu', '#html-editor', docs => docs.press('#html-editor .wysi-format > button')],
    ['editor link popover', '#html-editor', async (docs) => {
        await docs.keys('Escape');
        await docs.press('#html-editor .wysi-popover > button[data-action="link"]');
    }],
    ['editor image popover', '#html-editor', async (docs) => {
        await docs.keys('Escape');
        await docs.press('#html-editor .wysi-popover > button[data-action="image"]');
    }],
    ['editor table menu', '#html-editor', async (docs) => {
        await docs.keys('Escape');
        await docs.press('#html-editor .wysi-table-toggle');
    }],
    ['PJax page', '#pjax', async (docs) => {
        await docs.keys('Escape');
        await docs.press('nilla-pjax a[href*="pjax-demo=1"]');
        await docs.until(() => document.querySelector('[data-pjax-target] h3'));
    }],
    ['nav drawer or collapsed nav', '#nav-toggle', docs => docs.press(docs.touch
        ? '[popovertarget="demo-side-nav"]:not([popovertargetaction])'
        : '[data-nav-toggle-target="demo-side-nav"]')],
];

describe('accessibility', () => {
    /** @type {Awaited<ReturnType<typeof start>>} */
    let site;

    before(async () => {
        site = await start();
    });

    after(() => site?.close());

    /**
     * Scans part of the page.
     * @param {import('./support.js').DocsPage} docs Page.
     * @param {string} label What's being scanned, for messages.
     * @param {string} [selector] Part to scan, or the whole page.
     * @returns {Promise<string[]>} WCAG problems.
     */
    async function scan(docs, label, selector) {
        const violations = await docs.run(async (context) => {
            const result = await window.axe.run(context ?? document, {
                runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
            });
            return result.violations.map(x => ({ ...x, nodes: x.nodes.map(node => `${node.target.join(' ')} ${node.html.slice(0, 120)}`) }));
        }, selector);
        const describeAll = list => list.map(x => `${label}: ${x.id}, ${x.help}\n    ${x.nodes.join('\n    ')}`);
        describeAll(violations.filter(x => x.tags.includes('best-practice'))).forEach(x => console.log(`best practice - ${x}`));
        return describeAll(violations.filter(x => !x.tags.includes('best-practice')));
    }

    for (const [screen, size] of [['phone', Screens.Phone], ['desktop', Screens.Desktop]]) {
        for (const theme of ['light', 'dark']) {
            it(`should have no WCAG problems on a ${screen} in the ${theme} theme`, async () => {
                const docs = await site.open(size, { theme });
                await docs.run(axe);

                const problems = await scan(docs, 'page');
                for (const [label, selector, act] of states) {
                    await act(docs);
                    problems.push(...await scan(docs, label, selector));
                }
                await docs.close();

                assert.deepEqual(problems, []);
            });
        }
    }
});
