/**
 * Checks that the instructions for AI tools match the package.
 */

import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';

const root = new URL('../', import.meta.url);
const read = file => readFile(new URL(file, root), 'utf8');
const text = await read('docs/llms.txt');
const pkg = JSON.parse(await read('package.json'));

describe('llms.txt', () => {
    it('should have a section for every component entry, and no others', () => {
        const helpers = ['./base-component', './base-dialog', './utils', './css', './package.json'];
        const entries = Object.keys(pkg.exports).filter(x => x !== '.' && !x.includes('*') && !helpers.includes(x)).map(x => x.slice(2));
        const headings = [...text.matchAll(/^### .*\((.*)\)$/gm)].flatMap(([, x]) => [...x.matchAll(/`([\w-]+)`/g)].map(m => m[1]));

        assert.deepEqual(headings.sort(), entries.sort());
    });

    it('should have an example of every element', async () => {
        const tags = new Set();
        for (const file of await readdir(new URL('src/components/', root))) {
            const tag = /defineElement\('([\w-]+)'/.exec(await read(`src/components/${file}`));
            if (tag) {
                tags.add(tag[1]);
            }
        }

        assert.ok(tags.size > 15);
        assert.deepEqual([...tags].filter(x => !text.includes(`<${x}`)), []);
    });

    it('should list every stylesheet', async () => {
        const files = (await readdir(new URL('css/', root))).filter(x => x.endsWith('.css') && x !== 'nilla.css');

        assert.deepEqual(files.filter(x => !text.includes(x)), []);
        assert.deepEqual([...text.matchAll(/`([\w-]+\.css)`/g)].map(x => x[1]).filter(x => !files.includes(x)), []);
    });

    it('should use only attributes the docs have', async () => {
        const docs = await read('docs/index.html');
        const known = name => new RegExp(`${name}(?![\\w-])`).test(docs);
        // the docs' tables shorten names that share a start, such as "-empty"
        const shortened = name => docs.includes(`<code>-${name.split('-').slice(3).join('-')}</code>`);
        const attributes = new Set(text.match(/data-[a-z]+(?:-[a-z]+)*(?![\w{-])/g));

        assert.ok(attributes.size > 40);
        assert.deepEqual([...attributes].filter(x => !known(x) && !shortened(x)), []);
    });

    it('should name only events the package has', async () => {
        const names = [];
        for (const file of await readdir(new URL('src/events/', root))) {
            names.push(/Name = '([\w:-]+)'/.exec(await read(`src/events/${file}`))[1]);
        }

        assert.deepEqual([...new Set(text.match(/nilla:[\w-]+/g))].sort(), names.sort());
    });

    it('should name only headers the package has', async () => {
        const headers = await read('src/constants/HttpHeaders.js');

        assert.deepEqual(text.match(/x-pjax[\w-]*/g).filter(x => !headers.includes(`'${x}'`)), []);
    });

    it('should be in the package', () => {
        assert.ok(pkg.files.includes('docs/llms.txt'));
    });
});
