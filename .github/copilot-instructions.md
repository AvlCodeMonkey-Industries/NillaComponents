# Copilot Instructions

- Write plain JavaScript ES modules. No TypeScript, no framework, and no build step for consumers.
- Use JSDoc on every function, class, and field, so editors can type check through `jsconfig.json`.
- Follow `.editorconfig` and `eslint.config.mjs`: 4-space indent, CRLF line endings (LF in `package.json` and `.github` YAML), semicolons, 160 character lines.
- Keep comments concise and relevant. Don't start with an article like "a", "an", or "the".
- Favor simple, expressive, maintainable code. Prioritize readability over micro-optimizations.
- Components extend `HTMLElement` or `BaseComponent`, find their parts with `data-*` attributes, and register with `defineElement`.
- Prefer native elements and attributes (`hidden`, `aria-busy`, `<dialog>`) over classes. CSS uses `--nilla-*` tokens.
- Add an `exports` entry in `package.json` and a section in `docs/index.html` for each new component.
- Don't add runtime dependencies. Third-party code goes in `src/vendor` with its license, and in `THIRD_PARTY_NOTICES.md`.
- Do not upgrade NPM packages.
- Write unit tests with `node:test` and jsdom for all new features. `npm test` and `npm run lint` must pass on Node 22.
- Use bullets, not paragraphs, unless more detail is requested.
