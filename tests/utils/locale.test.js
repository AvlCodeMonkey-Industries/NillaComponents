/**
 * Unit tests for the locale files, and for getting text from them.
 */

import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { beforeEach, describe, it } from 'node:test';
import setupDom from '../testUtils/setupDom.js';

await setupDom();

const { getText, setLocale } = await import('../../src/utils/locale.js');
const { default: es } = await import('../../src/locales/es.js');
const folder = new URL('../../src/locales/', import.meta.url);
const load = async file => JSON.parse(await readFile(new URL(file, folder), 'utf8'));
const en = await load('en.json');

/**
 * Adds an element in a language.
 * @param {string} lang Language.
 * @returns {Element} Element inside it.
 */
function inLanguage(lang) {
    document.body.innerHTML = `<div lang="${lang}"><p><i></i></p></div>`;
    return document.querySelector('i');
}

beforeEach(() => {
    document.documentElement.lang = '';
    document.body.innerHTML = '';
});

describe('locale files', async () => {
    for (const file of (await readdir(folder)).filter(x => x.endsWith('.json'))) {
        it(`should have the same keys and placeholders in ${file} as in English`, async () => {
            const texts = await load(file);
            const placeholders = text => (text.match(/{{\w+}}/g) ?? []).sort();

            assert.deepEqual(Object.keys(texts), Object.keys(en));
            for (const [key, text] of Object.entries(texts)) {
                assert.ok(text.trim(), key);
                assert.deepEqual(placeholders(text), placeholders(en[key]), key);
            }
        });
    }
});

describe('getText', () => {
    it('should use English without a language, or with one that is not loaded', () => {
        assert.equal(getText('cancel'), 'Cancel');
        assert.equal(getText('cancel', inLanguage('xx')), 'Cancel');
        assert.equal(getText('cancel', inLanguage('not a tag')), 'Cancel');
    });

    it('should use the page\'s language', () => {
        document.documentElement.lang = 'es';

        assert.equal(getText('cancel'), 'Cancelar');
        assert.equal(getText('cancel', document.body), es.cancel);
    });

    it('should use the nearest language', () => {
        document.documentElement.lang = 'es';

        assert.equal(getText('cancel', inLanguage('en-GB')), 'Cancel');
    });

    it('should use the language of a region that has no text of its own, in any case', () => {
        assert.equal(getText('cancel', inLanguage('es-MX')), 'Cancelar');
        assert.equal(getText('cancel', inLanguage('ES')), 'Cancelar');
        assert.equal(getText('cancel', inLanguage('es-Latn-MX')), 'Cancelar');
    });

    it('should return the key when there is no such text', () => {
        assert.equal(getText('100%', inLanguage('es')), '100%');
    });
});

describe('setLocale', () => {
    it('should add a language, with English for what it lacks', () => {
        setLocale('fr', { cancel: 'Annuler' });
        setLocale('fr', { save: 'Enregistrer' });

        assert.equal(getText('cancel', inLanguage('fr-CA')), 'Annuler');
        assert.equal(getText('save', inLanguage('fr')), 'Enregistrer');
        assert.equal(getText('stay', inLanguage('fr')), 'Stay');
    });

    it('should change single texts of a language', () => {
        setLocale('es-AR', { cancel: 'Volver' });

        assert.equal(getText('cancel', inLanguage('es-AR')), 'Volver');
        assert.equal(getText('ok', inLanguage('es-AR')), 'Aceptar');
        assert.equal(getText('cancel', inLanguage('es')), 'Cancelar');
    });

    it('should change English', () => {
        setLocale('en', { save: 'Keep' });

        assert.equal(getText('save'), 'Keep');
        assert.equal(getText('save', inLanguage('xx')), 'Keep');
        setLocale('en', { save: en.save });
    });
});
