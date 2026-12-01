# Changelog

All notable changes to this project are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-01

First release.

### Components

- **Page behavior:** `<nilla-pjax>` (navigation and form submits over fetch, with redirects, title and head tags, scroll
  and history handling), `<nilla-unsaved-changes>`, `<nilla-nav-toggle>`, `<nilla-display-toggle>`, `<nilla-alert>`.
- **Data:** `<nilla-table>` (server-side paging, sorting, search, and filter forms), `<nilla-autocomplete>`, `<nilla-list>`,
  and `list-sortable` for drag-and-drop through an optional SortableJS.
- **Dialogs:** `<nilla-confirm>` and `<nilla-info>`, built on the native `<dialog>` element and a shared `BaseDialog`.
- **Inputs:** `<nilla-html-editor>` (a modified Wysi, sanitized with DOMPurify), `<nilla-datetime-input>`,
  `<nilla-slider-input>`, `<nilla-time-offset>`, `<nilla-file-to-textarea>`.
- **Display and helpers:** `<nilla-date>`, `<nilla-json>`, `<nilla-copy-to-clipboard>`, `<nilla-share>`.
- `BaseComponent` and `BaseDialog` are exported for building your own components.

### Package

- One stylesheet per component, plus `nilla.css` for all of them. Colors and spacing come from `--nilla-*` tokens with
  light and dark values, and the CSS never sets page-wide styles.
- Utilities under `./utils`, constants, custom events (`nilla:<component>-<action>`), and error types as separate exports.
- English text, with Spanish in `locales/es`, picked by the page's `lang`.
- Typed with JSDoc and checked with `@ts-check`, with no build step for consumers.
- `docs/llms.txt` for AI tools, and a documentation site with live demos.
- Published to npm from a GitHub release with provenance.
