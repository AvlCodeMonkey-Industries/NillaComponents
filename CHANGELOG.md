# Changelog

All notable changes to this project are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- First release of the components shared by the FeatureFlags, Folly, and Indogpendent apps, in one package: Alert,
  Autocomplete, BaseComponent, BaseDialog, ConfirmDialog, CopyToClipboard, DateFormatter, DateTimeInput, DisplayToggle,
  FileToTextarea, HtmlEditor, InfoDialog, JsonFormatter, List, NavToggle, PJax, Share, SliderInput, Table, TimeOffsetSelect,
  and UnsavedChanges.
- Per-component `exports`, so apps import only what they use, plus a `utils` entry.
- Per-component CSS with `--nilla-*` theme tokens, with light and dark defaults that follow `color-scheme`.
- List reordering with SortableJS through the `list-sortable` entry, or `List.useSortable(Sortable)`. A `nilla-list:reorder`
  event fires after each move.
- PJax: GET forms send their fields in the query string, `data-pjax-timeout` sets a per-form timeout, and the loading
  indicator and target get `aria-busy="true"` while loading.
- PJax: `data-pjax-scroll` chooses `top` (the default), `target`, or `none` after a page loads. Back and forward restore
  each page's scroll position, and focus moves to the new content's `[autofocus]` element or the target.
- Table: `data-search-autofocus="true"` focuses the search box when the table loads.
- `defineElement`, `ajaxHeaders`, and `registerTabTrap` utils.
- Docs site with live demos.

### Changed

- Components show and hide content with the `hidden` attribute instead of the `is-hidden` class.
- Dialogs render as `<dialog data-nilla-dialog><article><p>…</p><footer>…</footer></article></dialog>` with no utility classes.
- Table hides its `[data-table-status]` row when there's no loading, error, or empty message to show.
- Table no longer focuses its search box on load unless `data-search-autofocus="true"` is set, since focusing scrolls the page.
- The dialog focus trap includes selects, textareas, and `[tabindex]` elements, and skips disabled elements correctly.

### Migrating from the app copies

- Replace `.is-hidden` styles and markup with the `hidden` attribute.
- Restyle dialogs using `dialog[data-nilla-dialog]` instead of chota's `.button.primary` and spacing classes.
- Import SortableJS through `list-sortable` instead of relying on List to import it.
- Add `data-search-autofocus="true"` to tables that should focus their search box on load.

[Unreleased]: https://github.com/AvlCodeMonkey-Industries/NillaComponents/commits/main
