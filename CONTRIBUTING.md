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
npm run docs   # http://localhost:8080/
```

## Guidelines

- **Plain JavaScript.** ES modules with JSDoc types, checked through `jsconfig.json`. No TypeScript, framework, or consumer build step.
- **Progressive enhancement.** Components wrap working HTML and find their parts with `data-*` attributes.
- **Semantic HTML and CSS.** Prefer native elements and attributes (`<dialog>`, `hidden`, `aria-busy`) over classes. Style
  with the `--nilla-*` tokens in `css/tokens.css`.
- **Register with `defineElement`**, so loading a component twice doesn't throw.
- **No new runtime dependencies.** If third-party code is needed, put it in `src/vendor` with its license file, and add it to
  [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The license must be compatible with MIT.
- **Style.** `.editorconfig` and ESLint set it: 4-space indent, CRLF line endings (LF for the files Dependabot updates), semicolons, 160 character lines. Run
  `npm run js:fix` and `npm run css:fix` before committing.

## Adding a component

1. Add `src/components/MyThing.js`, extending `HTMLElement` or `BaseComponent`.
2. Add `css/my-thing.css` if it needs styles, and import it in `css/nilla.css`.
3. Add an `exports` entry in `package.json`, and export it from `src/index.js`.
4. Add `tests/components/MyThing.test.js`.
5. Add a section with a live demo to `docs/index.html`, an example to `docs/llms.txt`, and a row to the README table.

## AI-assisted contributions

AI coding tools are welcome here, and this project uses them too. `CLAUDE.md` and `.github/copilot-instructions.md`
give them the project's rules. A person stays responsible for every change:

- **You own what you submit.** Read, understand, and test all of it before opening a pull request, and be ready to explain
  any line in review. "The AI wrote it" doesn't answer a review question.
- **Every change gets human review.** A maintainer reviews each pull request before it merges, whoever or whatever wrote
  it. Passing CI isn't enough on its own.
- **Say when AI did a substantial part of the work.** Mention it in the pull request description, so reviewers know
  where to look closely. Autocomplete-sized help doesn't need a mention.
- **Only submit code you have the right to license under MIT.** Don't include generated code that copies code under an
  incompatible license. If a tool produced something that looks lifted from another project, leave it out, or credit it in
  `THIRD_PARTY_NOTICES.md` as the guidelines above describe.
- **Check issues and security reports yourself first.** Reproduce the problem before reporting it. Unverified,
  machine-generated reports are closed.

## Pull requests

- Keep each pull request to one change, with tests.
- `npm run lint`, `npm test`, and `npm run test:browser` must pass. CI runs them, plus workflow security checks. The browser
  tests use the Chrome you have installed, or the one `CHROME_PATH` names.
- Describe what changed and why, and fill in the checklist in the template.
