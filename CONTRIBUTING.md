# Contributing

Thanks for helping improve Nilla Components. Bug reports, fixes, and new components are all welcome.

## Before you start

- For anything bigger than a small fix, open an issue first so we can agree on the approach.
- By contributing, you agree that your work is licensed under the [MIT License](LICENSE).
- Everyone taking part is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Setup

Requires Node 22 or newer.

```sh
git clone https://github.com/AvlCodeMonkey-Industries/NillaComponents.git
cd NillaComponents
npm install
npm test
npm run docs   # http://localhost:8080/docs/
```

## Guidelines

- **Plain JavaScript.** ES modules with JSDoc types and `@ts-check`. No TypeScript, framework, or consumer build step.
- **Progressive enhancement.** Components wrap working HTML and find their parts with `data-*` attributes.
- **Semantic HTML and CSS.** Prefer native elements and attributes (`<dialog>`, `hidden`, `aria-busy`) over classes. Style
  with the `--nilla-*` tokens in `css/tokens.css`.
- **Register with `defineElement`**, so loading a component twice doesn't throw.
- **No new runtime dependencies.** If third-party code is needed, put it in `src/vendor` with its license file, and add it to
  [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The license must be compatible with MIT.
- **Style.** `.editorconfig` and ESLint set it: 4-space indent, CRLF line endings, semicolons, 160 character lines. Run
  `npm run js:fix` and `npm run css:fix` before committing.

## Adding a component

1. Add `src/components/MyThing.js`, extending `HTMLElement` or `BaseComponent`.
2. Add `css/my-thing.css` if it needs styles, and import it in `css/nilla.css`.
3. Add an `exports` entry in `package.json`, and export it from `src/index.js`.
4. Add `tests/components/MyThing.test.js`.
5. Add a section with a live demo to `docs/index.html`, and a row to the README table.
6. Add a line to `CHANGELOG.md` under "Unreleased".

## Pull requests

- Keep each pull request to one change, with tests.
- `npm run lint` and `npm test` must pass. CI runs both, plus workflow security checks.
- Describe what changed and why, and fill in the checklist in the template.
