# Changelog

All notable changes to this project are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.4] - 2026-12-22

### Added

- PJax: the `x-pjax-meta` response header sets or removes any meta tag, such as `og:image` or `twitter:card`, from a
  JSON object. Its values win over the other headers, so share text can differ from the page's title and description.

### Deprecated

- PJax: `x-pjax-og-type`. It still works, but send `og:type` in `x-pjax-meta` instead.

## [0.1.3] - 2026-12-07

### Added

- PJax: `x-pjax-title` and `x-pjax-description` can carry any text, percent-encoded as UTF-8 after `UTF-8''`.

### Changed

- PJax: an empty `x-pjax-description` removes the description tags, instead of leaving the previous page's.

## [0.1.2] - 2026-12-03

### Fixed

- PJax: a skipped view transition animation, such as in a hidden tab, no longer logs an uncaught error.

## [0.1.1] - 2026-12-03

### Added

- `--nilla-dialog-width` token for the widest a dialog gets.
- Docs for pages with a smaller root font size, and the tags a server sanitizer needs for the HTML editor.

### Fixed

- Table: with a status row each for loading, error and empty, the loading row no longer shows beside the others, and the error
  text uses the error color.
- Table: a row around some of the parts is hidden even when another status row comes before it.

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
