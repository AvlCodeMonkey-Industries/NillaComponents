# CLAUDE.md

Vanilla JS web components published to npm as `@avlcodemonkey/nilla-components`, used by the owner's own ASP.NET apps
and by anyone else. Plain ES modules with JSDoc types, no build step for consumers. README and CONTRIBUTING cover usage and layout.

## Commands

- `npm test`: node:test + jsdom, with coverage. `npm run lint`: ESLint + stylelint. Both must pass before you finish.
- `npm run test:browser`: uses the docs site in Chrome and scans it with axe. Run it after changing CSS, focus, popovers, or markup.
- `npm run docs`: serves the docs at http://localhost:8080/, with `src/` and `css/` beside them as on the published site.
- `gh actions-lock`: run after any change to `.github/workflows/*.yml`, then `gh actions-lock --verify`.

## Line endings

Text files are CRLF, and ESLint fails on LF. The exceptions are LF, because Dependabot updates them: `package.json`,
`package-lock.json`, `.github/**/*.yml`, and `actions.lock`. Git Bash `sed` strips the CR from lines it edits, and newly written files
come out LF. After editing with either, normalize the file to CRLF (read bytes, replace `\r\n` with `\n`, then `\n` with
`\r\n`). Edit-in-place tools that keep existing line endings are fine.

## Components

- Name `data-*` attributes by where they go. Settings on a component's own element are unprefixed (`data-version`);
  parts inside it are prefixed with the component (`data-table-pager`). Dialog text (`data-dialog-*`) is shared by the
  dialog components and the links and buttons in them.
- Extend `BaseComponent` and find your own `data-*` parts with `getElement`/`getElements`, which skip nested components of
  the same kind. Plain `querySelector` is for tags, such as a wrapped link or textarea.
- Read configuration and build one-time state in the constructor. Add `window`/`document` listeners and anything else
  that `disconnectedCallback` undoes in `connectedCallback`, because apps move elements (remove, then re-insert). Keep
  the bound listener functions in fields, and don't clear them on disconnect.
- Never move focus or scroll on load unless the page opts in with a data attribute (see `data-search-autofocus`).
- Fetch only same-origin URLs. Load JSON lists with `utils/fetchJsonArray.js`; for anything else, check with
  `utils/isSameOrigin.js` and send `utils/ajaxHeaders.js`.
- Show and hide with the `hidden` attribute, and signal state with ARIA (`aria-busy`) rather than classes. Don't put
  utility classes from any CSS framework in generated markup.
- Get text people read through `utils/locale.js`, with a key in every `src/locales/*.json`, after the element's own attribute.
- Use browser storage through `utils/storage.js`, since it can be blocked.
- Register with `utils/defineElement.js`. Event names use `nilla:<component>-<action>` and live in `src/events/` as
  `Event` subclasses with a static `Name`.
- Form helpers must work for plain HTML and for ASP.NET's checkbox + hidden `false` pairs (Rails puts the hidden first).
  Don't add framework-specific options when standard HTML semantics cover it.

## CSS

- Package CSS styles only the components. Never set page-wide things: no `color-scheme`, no bare element selectors.
- Colors and spacing come from `--nilla-*` tokens in `css/tokens.css`, written with `light-dark()`; dark values apply
  only when the consuming page sets `color-scheme`.
- Components must still look right under a page's own button and input styles (min-height, margins, full-width
  buttons), so reset what matters inside the component, as `html-editor.css` does for the toolbar.

## Third-party code

`src/vendor/` and `css/vendor/` hold modified MIT code. Keep their license headers, don't reformat them, and list
anything new in `THIRD_PARTY_NOTICES.md` with its license file in `src/vendor/licenses/`. Don't add runtime
dependencies; DOMPurify is the only one, and SortableJS is an optional peer passed in through `List.useSortable`.

## Adding or changing a component

Update together: `package.json` `exports`, `src/index.js`, `css/<name>.css` + `css/nilla.css`, the component's section
in `docs/index.html` (live demo in a `<template>`, attribute table), its example in `docs/llms.txt`, and the README table. Release notes go in
`CHANGELOG.md` when you release (see the README).

This repository is public and the owner's apps are private. Never name those apps, or describe them, in tracked files,
commit messages, or PRs. Notes on moving the apps onto the package go in `MIGRATING.md`, which is excluded through
`.git/info/exclude`; keep it untracked.

## Tests

- Call `setupDom()` before importing a component. Name tests `should <behavior> when <condition>`.
- Wait with `isRendered(() => condition)` or `tick()`, never fixed `setTimeout` sleeps.
- jsdom has no `showModal`/`close` on dialogs: stub them, with `close` dispatching a `close` event.
- PJax ignores links to the page that's showing, so reset the URL with `history.replaceState(null, '', '/')` in `beforeEach`.
- Bug fixes get a regression test that fails without the fix.

## Docs site

`docs/` is static and deploys to GitHub Pages as the site root, so the page refers to `css/` and `src/` without `../`. `docs/demo-server.js` fakes the server by wrapping `fetch`.
`docs/docs.css` is the docs' own classless stylesheet (base styles in `@layer docs-base` so component CSS wins); don't
bring in a CSS framework. Refresh `docs/vendor/` with `npm run docs:vendor`.

## Git

Commit only when asked, and never push without being asked. Releases are made by publishing a GitHub release tagged
`vX.Y.Z`; the workflow sets the version from the tag, so don't bump `package.json` by hand.
