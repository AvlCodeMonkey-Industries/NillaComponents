/**
 * Unit tests for nilla-nav-toggle.
 */

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import setupDom from '../testUtils/setupDom.js';
import isRendered from '../testUtils/isRendered.js';
import tick from '../testUtils/tick.js';

// Setup jsdom first
await setupDom();

// Import the custom element after jsdom is set up
await import('../../src/components/NavToggle.js');

/**
 * Gets the nav toggle element.
 * @returns {HTMLElement | null | undefined} Toggle element
 */
function getNavToggle() {
    return document.body.querySelector('nilla-nav-toggle');
}

/**
 * Gets the toggle button element.
 * @returns {HTMLElement | null | undefined} Component element
 */
function getToggleButton() {
    return getNavToggle()?.querySelector('[data-nav-toggle-target]');
}

/**
 * Gets the target div element.
 * @returns {HTMLElement | null | undefined} Target element
 */
function getTargetDiv() {
    return document.getElementById('targetDiv');
}

const navToggleHtml = `
    <nilla-nav-toggle>
        <button data-nav-toggle-target="targetDiv">Toggle</button>
        <nav id="targetDiv"></nav>
    </nilla-nav-toggle>
`;

describe('NavToggle', () => {
    beforeEach(async () => {
        document.body.innerHTML = navToggleHtml;
        await isRendered(getNavToggle);
    });

    it('toggles .active and removes .minimized on mobile', async () => {
        window.innerWidth = 500;
        const button = getToggleButton();
        const targetDiv = getTargetDiv();
        button.click();
        await tick();
        assert.ok(targetDiv.classList.contains('active'), 'target should have .active on mobile');
        assert.ok(!targetDiv.classList.contains('minimized'), 'target should not have .minimized on mobile');
    });

    it('toggles .minimized and removes .active on desktop', async () => {
        window.innerWidth = 1200;
        const button = getToggleButton();
        const targetDiv = getTargetDiv();
        targetDiv.classList.add('active');
        button.click();
        await tick();
        // menu starts out maximized, so first click should minimize
        assert.ok(targetDiv.classList.contains('minimized'), 'target should have .minimized on desktop');
        assert.ok(!targetDiv.classList.contains('active'), 'target should not have .active on desktop');
    });

    it('does nothing if target is not found', async () => {
        window.innerWidth = 500;
        const button = getToggleButton();
        getTargetDiv().remove();
        assert.doesNotThrow(() => button.click(), 'should not throw if target is missing');
    });
});

describe('NavToggle nav link click behavior', () => {
    const navHtml = `
        <nilla-nav-toggle>
            <button data-nav-toggle-target="side-nav">Toggle</button>
            <nav id="side-nav">
                <a id="real-link" href="#test" class="nav-link">Real Link</a>
                <a id="hash-link" href="#" class="nav-link">Hash Link</a>
                <span id="not-a-link">Not a link</span>
            </nav>
        </nilla-nav-toggle>
    `;

    beforeEach(async () => {
        document.body.innerHTML = navHtml;
        await isRendered(getNavToggle);
    });

    it('removes .active from nav on real link click (mobile)', async () => {
        window.innerWidth = 500;
        const navToggle = getNavToggle();
        const nav = navToggle.querySelector('nav');
        const sideNav = navToggle.querySelector('#side-nav');
        // Ensure .active is present
        sideNav.classList.add('active');
        // Simulate click on real link
        const realLink = nav.querySelector('#real-link');
        realLink.click();
        await tick();
        assert.ok(!sideNav.classList.contains('active'), 'side-nav should not have .active after real link click on mobile');
    });

    it('does not remove .active from nav on hash link click (mobile)', async () => {
        window.innerWidth = 500;
        const navToggle = getNavToggle();
        const nav = navToggle.querySelector('nav');
        const sideNav = navToggle.querySelector('#side-nav');
        sideNav.classList.add('active');
        // Simulate click on hash link
        const hashLink = nav.querySelector('#hash-link');
        hashLink.click();
        await tick();
        assert.ok(sideNav.classList.contains('active'), 'side-nav should still have .active after hash link click');
    });

    it('does not remove .active from nav on non-link click (mobile)', async () => {
        window.innerWidth = 500;
        const navToggle = getNavToggle();
        const nav = navToggle.querySelector('nav');
        const sideNav = navToggle.querySelector('#side-nav');
        sideNav.classList.add('active');
        // Simulate click on non-link
        const notALink = nav.querySelector('#not-a-link');
        notALink.click();
        await tick();
        assert.ok(sideNav.classList.contains('active'), 'side-nav should still have .active after non-link click');
    });

    it('does not remove .active from nav on real link click (desktop)', async () => {
        window.innerWidth = 1200;
        const navToggle = getNavToggle();
        const nav = navToggle.querySelector('nav');
        const sideNav = navToggle.querySelector('#side-nav');
        sideNav.classList.add('active');
        // Simulate click on real link
        const realLink = nav.querySelector('#real-link');
        realLink.click();
        await tick();
        assert.ok(sideNav.classList.contains('active'), 'side-nav should still have .active after real link click on desktop');
    });
});

describe('NavToggle minimized logic and localStorage', () => {
    const navToggleHtml = `
        <nilla-nav-toggle>
            <button data-nav-toggle-target="targetDiv">Toggle</button>
            <nav id="targetDiv"></nav>
        </nilla-nav-toggle>
    `;

    beforeEach(async () => {
        // Clear localStorage before each test
        localStorage.removeItem('navToggle_minimized');
        document.body.innerHTML = navToggleHtml;
        await isRendered(getNavToggle);
    });

    it('reads minimized state from localStorage on load (desktop)', async () => {
        window.innerWidth = 1200;
        localStorage.setItem('navToggle_minimized', 'true');
        document.body.innerHTML = navToggleHtml;
        await isRendered(getNavToggle);
        const navToggle = getNavToggle();
        const nav = navToggle.querySelector('nav');
        // If minimized, nav should have .minimized on desktop
        assert.ok(nav, 'nav element should be present');
        assert.ok(nav.classList.contains('minimized'), 'nav should have .minimized if localStorage is true');
    });

    it('sets minimized state in localStorage when toggled on desktop', async () => {
        window.innerWidth = 1200;
        const button = getToggleButton();
        button.click();
        await tick();
        assert.strictEqual(localStorage.getItem('navToggle_minimized'), 'true', 'localStorage should be set to true after minimizing');
    });

    it('removes minimized state from localStorage when toggled again on desktop', async () => {
        window.innerWidth = 1200;
        const button = getToggleButton();
        button.click(); // First click should set minimized
        await tick();
        button.click(); // Second click should clear minimized
        await tick();
        assert.strictEqual(localStorage.getItem('navToggle_minimized'), null, 'localStorage should be removed after restoring');
    });

    it('removes minimized state from localStorage when toggled on mobile', async () => {
        window.innerWidth = 500;
        localStorage.setItem('navToggle_minimized', 'true');
        const button = getToggleButton();
        button.click();
        await tick();
        assert.strictEqual(localStorage.getItem('navToggle_minimized'), null, 'localStorage should be removed on mobile toggle');
    });

    it('does not set minimized state in localStorage when toggling on mobile', async () => {
        window.innerWidth = 500;
        const button = getToggleButton();
        button.click();
        await tick();
        assert.strictEqual(localStorage.getItem('navToggle_minimized'), null, 'localStorage should not be set on mobile');
    });
});
