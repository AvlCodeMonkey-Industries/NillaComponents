# Nilla Components

[![Main](https://github.com/AvlCodeMonkey-Industries/NillaComponents/actions/workflows/main.yml/badge.svg)](https://github.com/AvlCodeMonkey-Industries/NillaComponents/actions/workflows/main.yml)
[![npm](https://img.shields.io/npm/v/@avlcodemonkey/nilla-components)](https://www.npmjs.com/package/@avlcodemonkey/nilla-components)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Vanilla JavaScript web components that enhance plain, server-rendered HTML. No framework, and no build step required.

Each component is a custom element that wraps ordinary markup: forms, links, tables, and buttons. The page still works before the
JavaScript loads. Components find their parts through `data-*` attributes rather than class names, and the CSS styles native
elements and those same attributes, so it fits with whatever CSS framework you already use.

**[Docs and live demos](https://avlcodemonkey-industries.github.io/NillaComponents/)**

## Components

| Component | Tag | Import |
| --- | --- | --- |
| Alert | `<nilla-alert>` | `alert` |
| Autocomplete | `<nilla-autocomplete>` | `autocomplete` |
| Confirm dialog | `<nilla-confirm>` | `confirm-dialog` |
| Copy to clipboard | `<nilla-copy-to-clipboard>` | `copy-to-clipboard` |
| Date formatter | `<nilla-date>` | `date-formatter` |
| Date time input | `<nilla-datetime-input>` | `datetime-input` |
| Display toggle | `<nilla-display-toggle>` | `display-toggle` |
| File to textarea | `<nilla-file-to-textarea>` | `file-to-textarea` |
| HTML editor | `<nilla-html-editor>` | `html-editor` |
| Info dialog | `<nilla-info>` | `info-dialog` |
| JSON formatter | `<nilla-json>` | `json-formatter` |
| List | `<nilla-list>` | `list`, or `list-sortable` for drag-and-drop |
| Nav toggle | `<nilla-nav-toggle>` | `nav-toggle` |
| PJax | `<nilla-pjax>` | `pjax` |
| Share | `<nilla-share>` | `share` |
| Slider input | `<nilla-slider-input>` | `slider-input` |
| Table | `<nilla-table>` | `table` |
| Time offset select | `<nilla-time-offset>` | `time-offset-select` |
| Unsaved changes | `<nilla-unsaved-changes>` | `unsaved-changes` |

`BaseComponent` and `BaseDialog` are exported too, for building your own components.

## Install

```sh
npm install @avlcodemonkey/nilla-components
```

Works in current Chrome, Edge, Firefox, and Safari. It relies on ES modules, custom elements, `<dialog>`, `URL.canParse`,
`AbortSignal.timeout`, `AbortSignal.any`, popovers, JSON modules, and, in the CSS, nesting, `:has()`,
`light-dark()`, and container queries.

Some browser features work only on pages served over HTTPS or from `localhost`: copy to clipboard, the HTML editor's paste
button, and the share sheet.

### What's included

- **Inside the package:** a modified [Wysi](https://github.com/mdbassit/Wysi), and parts of autocomplete, fecha, and
  pretty-print-json. There's nothing to install. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- **Installed with it:** DOMPurify. Only the HTML editor uses it.
- **Installed by you, if you want it:** SortableJS, for dragging list items: `npm install sortablejs`.

Without a bundler, the page needs an import map for DOMPurify and SortableJS.
[The docs](https://avlcodemonkey-industries.github.io/NillaComponents/#installation) have an example.

## Use with AI

Point your AI tool at [llms.txt](https://avlcodemonkey-industries.github.io/NillaComponents/llms.txt), which is also in the package
as `docs/llms.txt`. [The docs](https://avlcodemonkey-industries.github.io/NillaComponents/#ai) have a prompt to copy.

## Languages

The components' own text is in English. For Spanish, import `@avlcodemonkey/nilla-components/locales/es`, and it's used wherever
the page's `lang` is Spanish. [The docs](https://avlcodemonkey-industries.github.io/NillaComponents/#languages) show how to add
other languages.

## Usage

### JavaScript

Importing a component registers its custom element. Import only what you use, and bundle with esbuild, Vite, or any tool that
understands ES modules.

```js
import '@avlcodemonkey/nilla-components/table';
import '@avlcodemonkey/nilla-components/confirm-dialog';
import '@avlcodemonkey/nilla-components/list-sortable'; // list with drag-and-drop, needs sortablejs

// or register everything
import '@avlcodemonkey/nilla-components';

// helpers the components use
import { formToObject, renderTemplate } from '@avlcodemonkey/nilla-components/utils';
```

An esbuild setup like the one these components came from:

```js
// build.mjs
import esbuild from 'esbuild';

await esbuild.build({
    entryPoints: ['./Assets/js/index.js', './Assets/css/index.css'],
    outdir: 'wwwroot',
    bundle: true,
    minify: true,
    sourcemap: true,
    target: 'esnext',
});
```

### HTML

```html
<form action="/items/3/delete" method="post">
    <nilla-confirm>
        <button type="submit" data-dialog-content="Delete this item?" data-dialog-ok="Delete" data-dialog-cancel="Keep it">Delete</button>
    </nilla-confirm>
</form>

<nilla-table data-key="items" data-src-url="/items/list" data-sort-property="name">
    <input type="search" data-table-search aria-label="Search">
    <table>
        <thead><tr><th data-property="name">Name</th></tr></thead>
        <tbody>
            <template><tr><td>{{name}}</td></tr></template>
            <tr data-table-status><td><span data-table-loading>Loading…</span><span data-table-empty hidden>No items.</span></td></tr>
        </tbody>
    </table>
</nilla-table>
```

See the [docs](https://avlcodemonkey-industries.github.io/NillaComponents/) for every component's markup and attributes, and the
[server contract](https://avlcodemonkey-industries.github.io/NillaComponents/#server) for what PJax, Table, and Autocomplete
expect from the server.

### CSS

```css
/* every component */
@import url("@avlcodemonkey/nilla-components/css");

/* or only what you use: tokens.css plus component files */
@import url("@avlcodemonkey/nilla-components/css/tokens.css");
@import url("@avlcodemonkey/nilla-components/css/table.css");
```

The CSS styles the components only, not the rest of the page, so pair it with your own base styles or framework. Colors and
spacing come from `--nilla-*` custom properties, which have light and dark values. Override them to theme the components, or
point them at your framework's variables:

```css
:root {
    --nilla-primary: #7c3aed;
    --nilla-radius: .5rem;
}

/* or match chota */
:root {
    --nilla-primary: var(--color-primary);
    --nilla-background: var(--bg-color);
    --nilla-color: var(--font-color);
}
```

The light values are used unless your page opts into dark mode with `color-scheme: light dark` (follow the reader's setting) or
`color-scheme: dark` on `:root`. The package CSS never sets `color-scheme`, so it won't change the rest of your page.

Sizes are in `rem` and assume a 16px root font size. chota and some other frameworks set `html { font-size: 62.5% }`, so
scale the size tokens back up:

```css
:root {
    --nilla-spacing: 1.6rem;
    --nilla-radius: .6rem;
    --nilla-dialog-width: 51.2rem;
    --nilla-nav-width: 25.6rem;
    --nilla-nav-minimized-width: 6.4rem;
}
```

## Development

Requires Node 22 or newer.

```sh
npm install     # install dev dependencies
npm test        # run unit tests with coverage (node:test + jsdom)
npm run lint    # ESLint and stylelint
npm run test:browser  # use the docs site in Chrome, and scan it for accessibility problems
npm run js:fix  # fix lint issues that can be fixed automatically
npm run docs    # serve the docs at http://localhost:8080/
```

### Project layout

```text
src/
  components/   custom elements, one per file
  utils/        helper functions, exported from ./utils
  constants/    enums shared by components
  locales/      text, by language
  events/       custom events
  errors/       error types
  models/       data shapes
  vendor/       modified third-party code, with licenses in vendor/licenses
css/            one stylesheet per component, nilla.css imports them all
docs/           docs site, served as static files on GitHub Pages
tests/          unit tests, mirroring src/
scripts/        docs server, and the script that copies docs/vendor from node_modules
```

- Components are plain ES modules with JSDoc types, which editors check through `jsconfig.json`, with no compile step.
- Files use CRLF line endings, except the ones Dependabot updates (`package.json`, `package-lock.json`, and GitHub YAML),
  which use LF. `.gitattributes`, `.editorconfig`, and ESLint enforce this.
- `npm run docs:vendor` refreshes `docs/vendor` (DOMPurify and SortableJS) after updating those packages.
- The docs page has its own small stylesheet, `docs/docs.css`, that isn't part of the package.

### Releasing

1. Add the release's notes to `CHANGELOG.md`, and merge to `main`.
2. Publish a GitHub release with a tag like `v1.2.0`. Mark it as a prerelease to publish under the `next` dist-tag.
3. The [release workflow](.github/workflows/release.yml) tests the code, sets the version from the tag, and publishes to npm with
   provenance, using npm trusted publishing.

The docs site deploys to GitHub Pages on every push to `main` that changes `docs/`, `src/`, or `css/`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Report security issues as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). Third-party code included in this package is listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
