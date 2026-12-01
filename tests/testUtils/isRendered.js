/**
 * Longest time to wait, in milliseconds, so a condition that's never met fails the test rather than hanging it.
 * @type {number}
 */
const TimeLimit = 5000;

/**
 * Creates a promise that resolves when the getElementFn returns true.
 * @param {() => HTMLElement | null | undefined} getElementFn Function to get the element that we are waiting to be rendered.
 * @returns {Promise} Promise to wait for. It's rejected if the wait is too long.
 */
function isRendered(getElementFn) {
    const start = performance.now();
    // made here, so its stack shows which test was waiting
    const error = new Error(`Waited ${TimeLimit}ms for: ${getElementFn}`);
    return new Promise((resolve, reject) => {
        const interval = setInterval(() => {
            const done = getElementFn();
            if (done || performance.now() - start > TimeLimit) {
                clearInterval(interval);
                if (done) {
                    resolve();
                } else {
                    reject(error);
                }
            }
        });
    });
}

export default isRendered;
