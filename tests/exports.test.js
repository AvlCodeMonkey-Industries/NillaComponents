/**
 * Checks that every package entry point loads and registers its element.
 */

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import setupDom from './testUtils/setupDom.js';

await setupDom();

const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const scriptEntries = Object.entries(pkg.exports).filter(([key, value]) => !key.includes('*') && value.endsWith('.js'));

describe('package exports', () => {
    for (const [key, value] of scriptEntries) {
        it(`should load the ${key} entry`, async () => {
            await assert.doesNotReject(import(new URL(`../${value}`, import.meta.url).href));
        });
    }

    it('should register every component when the main entry loads', async () => {
        const all = await import('../src/index.js');
        const tags = ('nilla-alert nilla-autocomplete nilla-confirm nilla-copy-to-clipboard nilla-date nilla-datetime-input '
          + 'nilla-display-toggle nilla-file-to-textarea nilla-html-editor nilla-info nilla-json nilla-list '
          + 'nilla-nav-toggle nilla-pjax nilla-share nilla-slider-input nilla-table nilla-time-offset nilla-unsaved-changes').split(' ');
        for (const tag of tags) {
            assert.ok(customElements.get(tag), `${tag} should be defined`);
        }
        assert.equal(customElements.get('nilla-table'), all.Table);
    });

    it('should export a function for every util', async () => {
        const utils = await import('../src/utils/index.js');
        for (const [name, value] of Object.entries(utils)) {
            // prettyPrintJson is an object with a toHtml method, like the library it comes from
            const fn = name === 'prettyPrintJson' ? value.toHtml : value;
            assert.equal(typeof fn, 'function', `${name} should be callable`);
        }
    });

    it('should list only files that exist', async () => {
        for (const value of Object.values(pkg.exports).filter(x => !x.includes('*'))) {
            await assert.doesNotReject(readFile(new URL(`../${value}`, import.meta.url)), value);
        }
    });

    for (const file of ['README.md', 'docs/index.html', 'docs/llms.txt']) {
        it(`should resolve every import shown in ${file}`, async () => {
            const text = await readFile(new URL(`../${file}`, import.meta.url), 'utf8');
            const specifiers = new Set(text.match(/(?<=['"])@avlcodemonkey\/nilla-components[\w./-]*(?=['"])/g));
            assert.ok(specifiers.size > 0);
            for (const specifier of specifiers) {
                await assert.doesNotReject(readFile(new URL(import.meta.resolve(specifier))), specifier);
            }
        });
    }
});
