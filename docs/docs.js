/**
 * Docs page behavior: renders each demo from its <template>, shows the demo's markup, switches the theme, and
 * highlights the section in view. Demo-only code, not part of the package.
 */

/**
 * Removes the indentation shared by every line, and blank lines at the start and end.
 * @param {string} html Markup to tidy.
 * @returns {string} Markup without common indentation.
 */
function dedent(html) {
    const lines = html.replace(/\r\n?/g, '\n').split('\n');
    while (lines.length && !lines[0].trim()) {
        lines.shift();
    }
    while (lines.length && !lines.at(-1).trim()) {
        lines.pop();
    }
    const indent = Math.min(...lines.filter(x => x.trim()).map(x => x.match(/^ */)[0].length));
    return lines.map(x => x.slice(indent)).join('\n');
}

/**
 * Renders every `figure[data-demo]`: the template's content goes live, and its source goes in a code block.
 */
function renderDemos() {
    for (const figure of document.querySelectorAll('figure[data-demo]')) {
        const template = figure.querySelector('template');
        if (!template) {
            continue;
        }

        const output = document.createElement('div');
        output.dataset.demoOutput = '';
        output.append(template.content.cloneNode(true));

        const details = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = 'HTML';
        const pre = document.createElement('pre');
        const code = document.createElement('code');
        code.textContent = dedent(template.innerHTML);
        pre.append(code);
        details.append(summary, pre);

        template.replaceWith(output, details);
    }
}

/**
 * Switches between light, dark, and the system theme, and remembers the choice.
 */
function setupThemeSwitch() {
    const key = 'nilla-docs-theme';
    const button = document.querySelector('[data-theme-switch]');
    const apply = (theme) => {
        if (theme) {
            document.documentElement.dataset.theme = theme;
        } else {
            delete document.documentElement.dataset.theme;
        }
        const dark = theme ? theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
        if (button) {
            button.textContent = dark ? '☀' : '☾';
            button.setAttribute('aria-label', dark ? 'Use light theme' : 'Use dark theme');
        }
    };

    apply(localStorage.getItem(key));
    button?.addEventListener('click', () => {
        const dark = document.documentElement.dataset.theme
            ? document.documentElement.dataset.theme === 'dark'
            : window.matchMedia('(prefers-color-scheme: dark)').matches;
        const next = dark ? 'light' : 'dark';
        localStorage.setItem(key, next);
        apply(next);
    });
}

/**
 * Marks the sidebar link for the section currently in view.
 */
function setupScrollSpy() {
    const links = new Map([...document.querySelectorAll('aside a[href^="#"]')].map(x => [x.getAttribute('href').slice(1), x]));
    const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
            if (entry.isIntersecting) {
                links.forEach(x => x.removeAttribute('aria-current'));
                links.get(entry.target.id)?.setAttribute('aria-current', 'true');
            }
        }
    }, { rootMargin: '-20% 0px -70% 0px' });
    document.querySelectorAll('[role="document"] > section[id]').forEach(x => observer.observe(x));
}

/**
 * Shows the values a form would submit, so demos that fill hidden inputs can be seen working.
 */
function setupFormOutput() {
    for (const form of document.querySelectorAll('form[data-demo-form]')) {
        const output = form.querySelector('output');
        const update = (submitter = null) => {
            if (output) {
                output.textContent = JSON.stringify(Object.fromEntries(new FormData(form, submitter)));
            }
        };
        form.addEventListener('input', () => update());
        form.addEventListener('change', () => update());
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            update(event.submitter);
        });
        update();
    }
}

/**
 * Lets keyboard users scroll code and tables that are wider than the page.
 */
function setupScrolling() {
    const update = () => {
        for (const element of document.querySelectorAll('[role="document"] :is(pre, table, figure, [data-docs-scroll])')) {
            element.toggleAttribute('tabindex', element.scrollWidth > element.clientWidth && getComputedStyle(element).overflowX !== 'visible');
            if (element.hasAttribute('tabindex')) {
                element.tabIndex = 0;
            }
        }
    };
    window.addEventListener('resize', update);
    // code in a closed demo has no size until it's opened
    document.addEventListener('toggle', update, { capture: true });
    update();
}

renderDemos();
setupScrolling();
setupThemeSwitch();
setupScrollSpy();
setupFormOutput();
