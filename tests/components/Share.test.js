/**
 * Unit tests for nilla-share.
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import tick from '../testUtils/tick.js';
import setupDom from '../testUtils/setupDom.js';
import isRendered from '../testUtils/isRendered.js';

// Setup jsdom first
await setupDom();

// Import the custom element after jsdom is set up
await import('../../src/components/Share.js');

const shareUrl = 'http://localhost/blog/my-post';
const shareText = 'My Post Title';
const shareTitle = 'Share Title';

/**
 * Gets the nilla-share element.
 * @returns {HTMLElement | null} Share element
 */
function getShareElement() {
    return document.querySelector('nilla-share');
}

/**
 * Gets the link inside nilla-share.
 * @returns {HTMLAnchorElement | null} Link element
 */
function getShareLink() {
    return getShareElement()?.querySelector('a');
}

describe('Share', () => {
    beforeEach(async () => {
        document.body.innerHTML = `
            <nilla-share>
                <a href="${shareUrl}" title="${shareTitle}">${shareText}</a>
            </nilla-share>
        `;
        await isRendered(getShareElement);
    });

    it('should call navigator.share with url, text, and title from the link', async () => {
        let calledWith;
        global.navigator.share = async (data) => {
            calledWith = data;
        };

        const link = getShareLink();
        link.click();
        await tick();

        // Both title and text should be the link's title attribute
        assert.deepStrictEqual(
            calledWith,
            { title: shareTitle, text: shareTitle, url: shareUrl },
            'Should call navigator.share with correct data',
        );
    });

    it('should prevent default navigation when clicked', async () => {
        global.navigator.share = async () => {
        };

        const link = getShareLink();
        let defaultPrevented = false;
        link.addEventListener('click', (e) => {
            defaultPrevented = e.defaultPrevented;
        });

        link.click();
        await tick();

        assert.strictEqual(defaultPrevented, true, 'Should prevent default navigation');
    });

    it('should use alt attribute as title and text when title is not present', async () => {
        document.body.innerHTML = `
            <nilla-share>
                <a href="${shareUrl}" alt="${shareTitle}">${shareText}</a>
            </nilla-share>
        `;
        await isRendered(getShareElement);

        let calledWith;
        global.navigator.share = async (data) => {
            calledWith = data;
        };

        const link = getShareLink();
        link.click();
        await tick();

        // Both title and text should be the link's alt attribute
        assert.strictEqual(calledWith.title, shareTitle, 'Should use alt as title when title attribute is absent');
        assert.strictEqual(calledWith.text, shareTitle, 'Should use alt as text when title attribute is absent');
    });

    it('should use text content for title and text when neither title nor alt is present', async () => {
        document.body.innerHTML = `
            <nilla-share>
                <a href="${shareUrl}">${shareText}</a>
            </nilla-share>
        `;
        await isRendered(getShareElement);

        let calledWith;
        global.navigator.share = async (data) => {
            calledWith = data;
        };

        const link = getShareLink();
        link.click();
        await tick();

        // Both title and text should be the link's text content
        assert.strictEqual(calledWith.title, shareText, 'Should use text content for title when neither title nor alt is present');
        assert.strictEqual(calledWith.text, shareText, 'Should use text content for text when neither title nor alt is present');
    });

    it('should use empty string for title and text when neither title, alt, nor text content is present', async () => {
        document.body.innerHTML = `
            <nilla-share>
                <a href="${shareUrl}"></a>
            </nilla-share>
        `;
        await isRendered(getShareElement);

        let calledWith;
        global.navigator.share = async (data) => {
            calledWith = data;
        };

        const link = getShareLink();
        link.click();
        await tick();

        assert.strictEqual(calledWith.title, '', 'Should use empty string for title when nothing is present');
        assert.strictEqual(calledWith.text, '', 'Should use empty string for text when nothing is present');
    });

    it('should leave the link to work as usual when navigator.share is unavailable', async () => {
        const originalShare = global.navigator.share;
        global.navigator.share = undefined;

        const link = getShareLink();
        let defaultPrevented;
        link.addEventListener('click', (e) => {
            defaultPrevented = e.defaultPrevented;
            // jsdom can't navigate, so stop here once the component has had its say
            e.preventDefault();
        });
        link.click();
        await tick();

        assert.strictEqual(defaultPrevented, false, 'Should not block navigation');
        global.navigator.share = originalShare;
    });

    it('should not throw if share fails', async () => {
        global.navigator.share = async () => {
            throw new Error('Share failed');
        };

        const link = getShareLink();
        assert.doesNotThrow(() => link.click(), 'Should not throw when navigator.share rejects');
        await tick();
    });

    it('should do nothing if there is no link inside the component', async () => {
        document.body.innerHTML = `<nilla-share></nilla-share>`;
        await isRendered(getShareElement);

        let called = false;
        global.navigator.share = async () => {
            called = true;
        };

        // No link to click, just verify no error
        assert.strictEqual(called, false, 'Should not call navigator.share when no link is present');
    });
});
