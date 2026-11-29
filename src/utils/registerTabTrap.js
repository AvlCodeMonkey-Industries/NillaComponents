/**
 * Elements that can receive focus from the keyboard.
 * @type {string}
 */
const TabbableSelector = 'a[href], button, input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Registers a focus trap for the given dialog. Returns a cleanup function that removes all registered listeners.
 * @param {HTMLDialogElement} dialog Dialog element to trap focus within.
 * @returns {() => void} Cleanup function.
 */
export default function registerTabTrap(dialog) {
    const tabbableElements = /** @type {HTMLElement[]} */ (Array.from(dialog.querySelectorAll(TabbableSelector))
        .filter((tabbableElement) => {
            if (tabbableElement.matches(':disabled')) {
                return false;
            }

            const computedStyle = window.getComputedStyle(tabbableElement);
            return !(computedStyle.display === 'none' || computedStyle.visibility === 'hidden');
        }));

    if (tabbableElements.length === 0) {
        return () => {
        };
    }

    const firstTabbableElement = tabbableElements.at(0);
    const lastTabbableElement = tabbableElements.at(-1);

    const focusInHandler = (event) => {
        if (!dialog.contains(event.target)) {
            event.preventDefault();
            firstTabbableElement.focus();
        }
    };
    document.addEventListener('focusin', focusInHandler);

    const firstKeydownHandler = (event) => {
        if (event.key === 'Tab' && event.shiftKey) {
            event.preventDefault();
            lastTabbableElement.focus();
        }
    };
    firstTabbableElement.addEventListener('keydown', firstKeydownHandler);

    const lastKeydownHandler = (event) => {
        if (event.key === 'Tab' && !event.shiftKey) {
            event.preventDefault();
            firstTabbableElement.focus();
        }
    };
    lastTabbableElement.addEventListener('keydown', lastKeydownHandler);

    return () => {
        document.removeEventListener('focusin', focusInHandler);
        firstTabbableElement.removeEventListener('keydown', firstKeydownHandler);
        lastTabbableElement.removeEventListener('keydown', lastKeydownHandler);
    };
}
