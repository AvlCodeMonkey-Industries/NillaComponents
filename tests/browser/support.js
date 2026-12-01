/**
 * Serves the docs site and opens it in Chrome, for the tests that need a real browser.
 * Uses the Chrome that's installed, or the one CHROME_PATH names.
 */

import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/**
 * Screen sizes to test: the smallest that content should fit, a phone, and a desktop.
 */
export const Screens = Object.freeze({
    Small: { width: 320, height: 640, isMobile: true, hasTouch: true },
    Phone: { width: 375, height: 812, isMobile: true, hasTouch: true },
    Desktop: { width: 1920, height: 1080 },
});

/**
 * Waits.
 * @param {number} ms Milliseconds.
 * @returns {Promise<void>} Resolves afterward.
 */
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Finds a port that's free.
 * @returns {Promise<number>} Port.
 */
async function freePort() {
    const server = createServer().listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { port } = server.address();
    server.close();
    return port;
}

/**
 * Starts the docs server and Chrome.
 * @returns {Promise<{ open: (screen: object, options?: object) => Promise<DocsPage>, close: () => Promise<void> }>} Opens the docs, and
 *   stops everything.
 */
export async function start() {
    const port = await freePort();
    const server = spawn(process.execPath, [join(root, 'scripts', 'serve-docs.mjs')], { env: { ...process.env, PORT: `${port}` } });
    await once(server.stdout, 'data');
    const browser = await puppeteer.launch({
        ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
        // CI containers don't allow the sandbox, and only this repository's own pages are opened
        args: process.env.CI ? ['--no-sandbox'] : [],
    });

    return {
        async open(screen, { theme = 'light' } = {}) {
            const context = await browser.createBrowserContext();
            await context.overridePermissions(`http://localhost:${port}`, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
            const page = await context.newPage();
            const docs = new DocsPage(page, !!screen.hasTouch);
            await page.setViewport(screen);
            await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }]);
            await page.goto(`http://localhost:${port}/`, { waitUntil: 'networkidle0' });
            await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; }' });
            return docs;
        },
        async close() {
            await browser.close();
            server.kill();
        },
    };
}

/**
 * Docs site in a browser tab, used the way a person would.
 */
export class DocsPage {
    /** @type {string[]} Errors that weren't caught. */
    errors = [];

    /**
     * Wraps a tab.
     * @param {import('puppeteer-core').Page} page Tab.
     * @param {boolean} touch Whether to tap rather than click.
     */
    constructor(page, touch) {
        this.page = page;
        this.touch = touch;
        page.on('pageerror', error => this.errors.push(error.message));
    }

    /**
     * Runs a function in the page.
     * @param {(...args: unknown[]) => unknown} fn Function.
     * @param {...unknown} args Arguments.
     * @returns {Promise<unknown>} Its result.
     */
    run(fn, ...args) {
        return this.page.evaluate(fn, ...args);
    }

    /**
     * Waits until a function in the page returns something truthy.
     * @param {(...args: unknown[]) => unknown} fn Function.
     * @param {...unknown} args Arguments.
     * @returns {Promise<unknown>} Resolves once it does.
     */
    until(fn, ...args) {
        return this.page.waitForFunction(fn, { timeout: 5000 }, ...args);
    }

    /**
     * Clicks or taps the middle of an element, failing if something covers it.
     * @param {string} selector Element.
     * @param {boolean} [scroll] Whether to scroll to it first.
     */
    async press(selector, scroll = true) {
        if (scroll) {
            await this.run(x => document.querySelector(x).scrollIntoView({ block: 'center' }), selector);
            // content above can still be moving
            await wait(300);
        }
        const { x, y, covered } = await this.run((s) => {
            const element = document.querySelector(s);
            const rect = element.getBoundingClientRect();
            const point = { x: rect.left + (rect.width / 2), y: rect.top + (rect.height / 2) };
            const top = document.elementFromPoint(point.x, point.y);
            return { ...point, covered: !(top && (element.contains(top) || top.contains(element))) };
        }, selector);
        if (covered) {
            throw new Error(`${selector} is covered or off screen`);
        }
        await this.pressAt(x, y);
    }

    /**
     * Clicks or taps a point.
     * @param {number} x Horizontal position.
     * @param {number} y Vertical position.
     */
    async pressAt(x, y) {
        await (this.touch ? this.page.touchscreen.tap(x, y) : this.page.mouse.click(x, y));
        await wait(300);
    }

    /**
     * Types over a field's text.
     * @param {string} selector Field.
     * @param {string} text Text to type.
     */
    async replaceText(selector, text) {
        // waits out PJax's view transition, when the browser ignores clicks
        await this.press(selector);
        await this.run(x => document.querySelector(x).select(), selector);
        await this.page.keyboard.type(text);
    }

    /**
     * Presses keys.
     * @param {...string} keys Keys, in order.
     */
    async keys(...keys) {
        for (const key of keys) {
            await this.page.keyboard.press(key);
        }
        await wait(100);
    }

    /**
     * Closes the tab.
     */
    async close() {
        await this.page.browserContext().close();
    }
}
