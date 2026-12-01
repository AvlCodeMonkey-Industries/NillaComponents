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

// jsdom doesn't have matchMedia, so make one that follows the window's width
window.matchMedia = (query) => {
    const max = Number(/^\(width <= (\d+)px\)$/.exec(query)[1]);
    const list = new window.EventTarget();
    let previous = window.innerWidth <= max;
    Object.defineProperty(list, 'matches', { get: () => window.innerWidth <= max });
    window.addEventListener('resize', () => {
        if (list.matches !== previous) {
            previous = list.matches;
            list.dispatchEvent(new window.Event('change'));
        }
    });
    return list;
};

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

    it('should open the nav and leave it expanded when toggled on a narrow screen', async () => {
        window.innerWidth = 500;
        const button = getToggleButton();
        const targetDiv = getTargetDiv();
        button.click();
        await tick();
        assert.ok(targetDiv.hasAttribute('data-open'), 'target should be open on a narrow screen');
        assert.ok(!targetDiv.hasAttribute('data-minimized'), 'target should not be minimized on a narrow screen');
        assert.equal(button.getAttribute('aria-expanded'), 'true');

        button.click();
        await tick();
        assert.ok(!targetDiv.hasAttribute('data-open'), 'second click closes it');
        assert.equal(button.getAttribute('aria-expanded'), 'false');
    });

    it('should minimize the nav and close it when toggled on a wide screen', async () => {
        window.innerWidth = 1200;
        const button = getToggleButton();
        const targetDiv = getTargetDiv();
        targetDiv.setAttribute('data-open', '');
        button.click();
        await tick();
        // menu starts out maximized, so first click should minimize
        assert.ok(targetDiv.hasAttribute('data-minimized'), 'target should be minimized on a wide screen');
        assert.ok(!targetDiv.hasAttribute('data-open'), 'target should not be open on a wide screen');
        assert.equal(button.getAttribute('aria-expanded'), 'false');
    });

    it('should not use classes for the nav state', async () => {
        window.innerWidth = 500;
        getToggleButton().click();
        await tick();
        assert.equal(getTargetDiv().className, '');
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
                <a id="real-link" href="#test" class="nav-link active">Real Link</a>
                <a id="hash-link" href="#" class="nav-link">Hash Link</a>
                <span id="not-a-link">Not a link</span>
            </nav>
        </nilla-nav-toggle>
    `;

    /**
     * Gets the side nav.
     * @returns {HTMLElement} Side nav.
     */
    const getSideNav = () => document.getElementById('side-nav');

    beforeEach(async () => {
        document.body.innerHTML = navHtml;
        await isRendered(getNavToggle);
    });

    it('should close the nav when a real link is clicked on a narrow screen', async () => {
        window.innerWidth = 500;
        getToggleButton().click();
        await tick();
        assert.ok(getSideNav().hasAttribute('data-open'));

        document.getElementById('real-link').click();
        await tick();

        assert.ok(!getSideNav().hasAttribute('data-open'), 'side nav should close after a real link click');
        assert.equal(getToggleButton().getAttribute('aria-expanded'), 'false');
    });

    it('should leave the current page link\'s active class alone when closing', async () => {
        window.innerWidth = 500;
        getToggleButton().click();
        await tick();

        document.getElementById('real-link').click();
        await tick();

        assert.ok(document.getElementById('real-link').classList.contains('active'), 'the app\'s own class must stay');
    });

    it('should keep the nav open when a hash link is clicked on a narrow screen', async () => {
        window.innerWidth = 500;
        getToggleButton().click();
        await tick();
        document.getElementById('hash-link').click();
        await tick();
        assert.ok(getSideNav().hasAttribute('data-open'), 'side nav should stay open after a hash link click');
    });

    it('should keep the nav open when something other than a link is clicked', async () => {
        window.innerWidth = 500;
        getToggleButton().click();
        await tick();
        document.getElementById('not-a-link').click();
        await tick();
        assert.ok(getSideNav().hasAttribute('data-open'), 'side nav should stay open after a non-link click');
    });

    it('should not change the nav when a link is clicked on a wide screen', async () => {
        window.innerWidth = 1200;
        getSideNav().setAttribute('data-open', '');
        document.getElementById('real-link').click();
        await tick();
        assert.ok(getSideNav().hasAttribute('data-open'), 'side nav should be unchanged on a wide screen');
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
        localStorage.removeItem('navToggle_minimized_targetDiv');
        document.body.innerHTML = navToggleHtml;
        await isRendered(getNavToggle);
    });

    it('reads minimized state from localStorage on load (desktop)', async () => {
        window.innerWidth = 1200;
        localStorage.setItem('navToggle_minimized_targetDiv', 'true');
        document.body.innerHTML = navToggleHtml;
        await isRendered(getNavToggle);
        const navToggle = getNavToggle();
        const nav = navToggle.querySelector('nav');
        // If minimized, nav should be minimized on desktop
        assert.ok(nav, 'nav element should be present');
        assert.ok(nav.hasAttribute('data-minimized'), 'nav should be minimized if localStorage is true');
        assert.equal(getToggleButton().getAttribute('aria-expanded'), 'false');
    });

    it('sets minimized state in localStorage when toggled on desktop', async () => {
        window.innerWidth = 1200;
        const button = getToggleButton();
        button.click();
        await tick();
        assert.strictEqual(localStorage.getItem('navToggle_minimized_targetDiv'), 'true', 'localStorage should be set to true after minimizing');
    });

    it('removes minimized state from localStorage when toggled again on desktop', async () => {
        window.innerWidth = 1200;
        const button = getToggleButton();
        button.click(); // First click should set minimized
        await tick();
        button.click(); // Second click should clear minimized
        await tick();
        assert.strictEqual(localStorage.getItem('navToggle_minimized_targetDiv'), null, 'localStorage should be removed after restoring');
    });

    it('removes minimized state from localStorage when toggled on mobile', async () => {
        window.innerWidth = 500;
        localStorage.setItem('navToggle_minimized_targetDiv', 'true');
        const button = getToggleButton();
        button.click();
        await tick();
        assert.strictEqual(localStorage.getItem('navToggle_minimized_targetDiv'), null, 'localStorage should be removed on mobile toggle');
    });

    it('does not set minimized state in localStorage when toggling on mobile', async () => {
        window.innerWidth = 500;
        const button = getToggleButton();
        button.click();
        await tick();
        assert.strictEqual(localStorage.getItem('navToggle_minimized_targetDiv'), null, 'localStorage should not be set on mobile');
    });
});

describe('NavToggle with several navs', () => {
    const html = `
        <nilla-nav-toggle>
            <button id="left" data-nav-toggle-target="left-nav">Left</button>
            <button id="left-too" data-nav-toggle-target="left-nav">Left too</button>
            <button id="right" data-nav-toggle-target="right-nav">Right</button>
            <nav id="left-nav"></nav>
            <nav id="right-nav"></nav>
        </nilla-nav-toggle>
    `;
    const minimized = () => ['left-nav', 'right-nav'].map(x => document.getElementById(x).hasAttribute('data-minimized'));

    beforeEach(async () => {
        localStorage.clear();
        window.innerWidth = 1200;
        document.body.innerHTML = html;
        await isRendered(getNavToggle);
    });

    it('should collapse and remember each nav on its own when there are several', async () => {
        document.getElementById('left').click();
        assert.deepStrictEqual(minimized(), [true, false]);
        assert.strictEqual(localStorage.getItem('navToggle_minimized_left-nav'), 'true');
        assert.strictEqual(localStorage.getItem('navToggle_minimized_right-nav'), null);

        document.body.innerHTML = html;
        await isRendered(getNavToggle);

        assert.deepStrictEqual(minimized(), [true, false]);
    });

    it('should expand a nav when a second button for it is clicked', () => {
        document.getElementById('left').click();
        document.getElementById('left-too').click();

        assert.deepStrictEqual(minimized(), [false, false]);
    });
});

describe('NavToggle with storage blocked', () => {
    it('should collapse and expand the nav when storage is blocked', async () => {
        // components could reach storage through the window or as a global, so block both
        const targets = [window, globalThis];
        const originals = targets.map(x => Object.getOwnPropertyDescriptor(x, 'localStorage'));
        for (const target of targets) {
            Object.defineProperty(target, 'localStorage', {
                configurable: true,
                get() {
                    throw new Error('SecurityError');
                },
            });
        }
        try {
            window.innerWidth = 1200;
            document.body.innerHTML = '<nilla-nav-toggle><button data-nav-toggle-target="n">Toggle</button><nav id="n"></nav></nilla-nav-toggle>';
            await isRendered(getNavToggle);

            getToggleButton().click();
            assert.ok(document.getElementById('n').hasAttribute('data-minimized'));
            getToggleButton().click();
            assert.ok(!document.getElementById('n').hasAttribute('data-minimized'));
        } finally {
            targets.forEach((x, i) => Object.defineProperty(x, 'localStorage', originals[i]));
        }
    });
});

describe('NavToggle when the screen size changes', () => {
    /**
     * Resizes the window.
     * @param {number} width New width.
     */
    function resize(width) {
        window.innerWidth = width;
        window.dispatchEvent(new window.Event('resize'));
    }

    beforeEach(async () => {
        localStorage.clear();
        window.innerWidth = 1200;
        document.body.innerHTML = '<nilla-nav-toggle><button data-nav-toggle-target="r">Toggle</button><nav id="r"></nav></nilla-nav-toggle>';
        await isRendered(getNavToggle);
    });

    it('should update aria-expanded when the window crosses the breakpoint', () => {
        assert.equal(getToggleButton().getAttribute('aria-expanded'), 'true');

        resize(500);
        assert.equal(getToggleButton().getAttribute('aria-expanded'), 'false', 'the drawer is closed');

        resize(1200);
        assert.equal(getToggleButton().getAttribute('aria-expanded'), 'true');
    });

    it('should stop listening when removed, and listen again when moved', () => {
        const component = getNavToggle();
        const button = getToggleButton();
        component.remove();
        resize(500);
        assert.equal(button.getAttribute('aria-expanded'), 'true', 'a removed component is left alone');

        document.body.append(component);
        assert.equal(button.getAttribute('aria-expanded'), 'false', 'it catches up when added back');
        resize(1200);
        assert.equal(button.getAttribute('aria-expanded'), 'true');
    });
});

describe('NavToggle listeners', () => {
    const html = `<nilla-nav-toggle>
        <button id="outer" data-nav-toggle-target="outside"><span>Toggle</span></button>
        <nilla-nav-toggle><button id="inner" data-nav-toggle-target="inside">Toggle</button><nav id="inside"></nav></nilla-nav-toggle>
    </nilla-nav-toggle>
    <nav id="outside"><a href="#page"><b>Page</b></a></nav>`;
    const open = () => ['outside', 'inside'].map(x => document.getElementById(x).hasAttribute('data-open'));

    beforeEach(async () => {
        localStorage.clear();
        window.innerWidth = 500;
        document.body.innerHTML = html;
        await isRendered(getNavToggle);
    });

    it('should toggle and close the nav when it is outside the component', () => {
        document.querySelector('#outer span').click();
        assert.deepStrictEqual(open(), [true, false]);

        document.querySelector('#outside b').click();
        assert.deepStrictEqual(open(), [false, false]);
        assert.equal(document.getElementById('outer').getAttribute('aria-expanded'), 'false');
    });

    it('should toggle once when a nested component\'s button is clicked', () => {
        document.getElementById('inner').click();

        assert.deepStrictEqual(open(), [false, true]);
    });

    it('should leave the nav alone when the component was removed', () => {
        document.getElementById('outer').click();
        getNavToggle().remove();

        document.querySelector('#outside b').click();

        assert.ok(document.getElementById('outside').hasAttribute('data-open'));
    });

    it('should leave the button alone when the component was removed and the screen changes', () => {
        const button = document.getElementById('outer');
        assert.equal(button.getAttribute('aria-expanded'), 'false');
        getNavToggle().remove();

        window.innerWidth = 1200;
        window.dispatchEvent(new window.Event('resize'));

        assert.equal(button.getAttribute('aria-expanded'), 'false');
    });

    it('should close only the nav with the link when there are several', () => {
        getNavToggle().insertAdjacentHTML('beforeend', '<button data-nav-toggle-target="second">Second</button>');
        document.body.insertAdjacentHTML('beforeend', '<nav id="second" data-open><a href="#x">X</a></nav>');
        document.getElementById('outer').click();

        document.querySelector('#second a').click();

        assert.deepStrictEqual(open(), [true, false]);
        assert.ok(!document.getElementById('second').hasAttribute('data-open'));
    });

    it('should not collapse the drawer when the nav was collapsed on a wide screen', async () => {
        localStorage.setItem('navToggle_minimized_outside', 'true');
        // the nav has to be in the page first
        document.body.innerHTML = '<nav id="outside"></nav><nilla-nav-toggle><button data-nav-toggle-target="outside">Toggle</button></nilla-nav-toggle>';
        await isRendered(getNavToggle);

        assert.ok(!document.getElementById('outside').hasAttribute('data-minimized'));
    });

    it('should ignore a click on the document itself', () => {
        document.getElementById('outer').click();

        const errors = [];
        const onError = (event) => {
            event.preventDefault();
            errors.push(event.message);
        };
        window.addEventListener('error', onError);

        document.dispatchEvent(new window.Event('click'));
        window.removeEventListener('error', onError);

        assert.deepStrictEqual(errors, []);
        assert.deepStrictEqual(open(), [true, false]);
    });

    it('should toggle the nav when its button is added later', () => {
        getNavToggle().insertAdjacentHTML('beforeend', '<button id="late" data-nav-toggle-target="outside">Late</button>');

        document.getElementById('late').click();

        assert.deepStrictEqual(open(), [true, false]);
    });
});
