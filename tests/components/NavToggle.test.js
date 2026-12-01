/**
 * Unit tests for nilla-nav-toggle.
 * jsdom doesn't have popovers, so how the browser opens and closes the drawer isn't tested.
 */

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import setupDom from '../testUtils/setupDom.js';

// Setup jsdom first
await setupDom();

// jsdom doesn't have matchMedia, so make one that follows the window's width
window.matchMedia = (query) => {
    const min = Number(/^\(width > (\d+)px\)$/.exec(query)[1]);
    const list = new window.EventTarget();
    Object.defineProperty(list, 'matches', { get: () => window.innerWidth > min });
    let previous = list.matches;
    window.addEventListener('resize', () => {
        if (list.matches !== previous) {
            previous = list.matches;
            list.dispatchEvent(new window.Event('change'));
        }
    });
    return list;
};

// nor popovers. stands in for the selector, which jsdom can't parse, with an attribute
for (const name of ['closest', 'querySelectorAll']) {
    const original = window.Element.prototype[name];
    window.Element.prototype[name] = function(selector) {
        return original.call(this, selector.replace(':popover-open', '[data-test-open]'));
    };
}
window.HTMLElement.prototype.hidePopover = function() {
    this.removeAttribute('data-test-open');
};

// Import the custom element after jsdom is set up
await import('../../src/components/NavToggle.js');

const html = `<nilla-nav-toggle>
    <button id="menu" popovertarget="left" data-nav-toggle-drawer>Menu</button>
    <button id="toggle" data-nav-toggle-target="left"><span>Collapse</span></button>
    <button id="toggle-too" data-nav-toggle-target="left">Collapse too</button>
    <button id="toggle-right" data-nav-toggle-target="right">Collapse right</button>
    <nav id="left" popover><a id="link" href="#x"><b>X</b></a><a id="hash" href="#">Top</a><p>Text</p></nav>
    <nav id="right" popover><a href="#y">Y</a></nav>
</nilla-nav-toggle>`;

const byId = id => document.getElementById(id);
const minimized = () => ['left', 'right'].map(x => byId(x).hasAttribute('data-minimized'));
const open = () => ['left', 'right'].map(x => byId(x).hasAttribute('data-test-open'));
const expanded = id => byId(id).getAttribute('aria-expanded');

/**
 * Resizes the window.
 * @param {number} width New width.
 */
function resize(width) {
    window.innerWidth = width;
    window.dispatchEvent(new window.Event('resize'));
}

beforeEach(() => {
    localStorage.clear();
    window.innerWidth = 1200;
    document.body.innerHTML = html;
});

describe('NavToggle collapsing', () => {
    it('should collapse and expand the nav when its button is clicked', () => {
        byId('toggle').click();
        assert.deepEqual(minimized(), [true, false]);

        byId('toggle').click();
        assert.deepEqual(minimized(), [false, false]);
    });

    it('should collapse the nav when something in the button is clicked', () => {
        document.querySelector('#toggle span').click();

        assert.deepEqual(minimized(), [true, false]);
    });

    it('should set aria-expanded on each of the nav\'s buttons', () => {
        assert.deepEqual(['toggle', 'toggle-too', 'toggle-right'].map(expanded), ['true', 'true', 'true']);

        byId('toggle-too').click();

        assert.deepEqual(['toggle', 'toggle-too', 'toggle-right'].map(expanded), ['false', 'false', 'true']);
        assert.equal(byId('menu').hasAttribute('aria-expanded'), false, 'the browser handles the drawer\'s buttons');
    });

    it('should not use classes for the nav state', () => {
        byId('toggle').click();

        assert.equal(byId('left').className, '');
    });

    it('should do nothing when the nav does not exist', () => {
        byId('left').remove();
        const errors = [];
        const onError = (event) => {
            event.preventDefault();
            errors.push(event.message);
        };
        window.addEventListener('error', onError);

        byId('toggle').click();
        window.removeEventListener('error', onError);

        assert.deepEqual(errors, []);
    });

    it('should collapse the nav when its button is added later', () => {
        document.querySelector('nilla-nav-toggle').insertAdjacentHTML('beforeend', '<button id="late" data-nav-toggle-target="right">Late</button>');

        byId('late').click();

        assert.deepEqual(minimized(), [false, true]);
    });

    it('should collapse once when a nested component\'s button is clicked', () => {
        document.body.innerHTML = `<nilla-nav-toggle>
            <nilla-nav-toggle><button id="inner" data-nav-toggle-target="left">Collapse</button><nav id="left" popover></nav></nilla-nav-toggle>
            <nav id="right" popover></nav>
        </nilla-nav-toggle>`;

        byId('inner').click();

        assert.deepEqual(minimized(), [true, false]);
    });
});

describe('NavToggle saved state', () => {
    it('should remember each nav on its own', () => {
        byId('toggle').click();
        assert.equal(localStorage.getItem('navToggle_minimized_left'), 'true');
        assert.equal(localStorage.getItem('navToggle_minimized_right'), null);

        document.body.innerHTML = html;

        assert.deepEqual(minimized(), [true, false]);
        assert.deepEqual([expanded('toggle'), expanded('toggle-right')], ['false', 'true']);
    });

    it('should forget the nav when it is expanded again', () => {
        byId('toggle').click();
        byId('toggle').click();

        assert.equal(localStorage.getItem('navToggle_minimized_left'), null);
    });

    it('should collapse and expand the nav when storage is blocked', () => {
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
            document.body.innerHTML = html;

            byId('toggle').click();
            assert.deepEqual(minimized(), [true, false]);
            byId('toggle').click();
            assert.deepEqual(minimized(), [false, false]);
        } finally {
            targets.forEach((x, i) => Object.defineProperty(x, 'localStorage', originals[i]));
        }
    });
});

describe('NavToggle drawer', () => {
    beforeEach(() => {
        resize(500);
        byId('left').setAttribute('data-test-open', '');
    });

    it('should close when a link in it is followed', () => {
        document.querySelector('#link b').click();

        assert.deepEqual(open(), [false, false]);
    });

    it('should close only the drawer with the link', () => {
        byId('right').setAttribute('data-test-open', '');

        byId('link').click();

        assert.deepEqual(open(), [false, true]);
    });

    it('should stay open when something other than a link is clicked', () => {
        document.querySelector('#left p').click();

        assert.deepEqual(open(), [true, false]);
    });

    it('should stay open when a link to the top of the page is clicked', () => {
        byId('hash').click();

        assert.deepEqual(open(), [true, false]);
    });

    it('should close when the screen becomes wide', () => {
        resize(1200);

        assert.deepEqual(open(), [false, false]);
    });

    it('should leave the drawer alone when the component was removed', () => {
        const component = document.querySelector('nilla-nav-toggle');
        const left = byId('left');
        component.remove();

        resize(1200);

        assert.ok(left.hasAttribute('data-test-open'));
    });

    it('should close when the screen becomes wide after the component was moved', () => {
        const component = document.querySelector('nilla-nav-toggle');
        component.remove();
        document.body.append(component);

        resize(1200);

        assert.deepEqual(open(), [false, false]);
    });
});
