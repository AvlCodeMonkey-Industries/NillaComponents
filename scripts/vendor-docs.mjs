/**
 * Copies the third-party files the docs site uses from node_modules into docs/vendor, along with their licenses.
 * Run with `npm run docs:vendor` after updating DOMPurify or SortableJS. The copies are committed so the docs
 * can be served as static files.
 */
import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const vendor = join(root, 'docs', 'vendor');

/** @type {[string, string][]} source in node_modules, destination in docs/vendor */
const files = [
    ['dompurify/dist/purify.es.mjs', 'dompurify/purify.es.mjs'],
    ['dompurify/LICENSE', 'dompurify/LICENSE'],
    ['sortablejs/modular/sortable.esm.js', 'sortablejs/sortable.esm.js'],
    ['sortablejs/LICENSE', 'sortablejs/LICENSE'],
];

await rm(vendor, { recursive: true, force: true });
for (const [source, destination] of files) {
    const target = join(vendor, destination);
    await mkdir(dirname(target), { recursive: true });
    await cp(join(root, 'node_modules', source), target);
    console.log(`copied ${source} -> docs/vendor/${destination}`);
}
