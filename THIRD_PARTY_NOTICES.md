# Third-Party Notices

Nilla Components is MIT licensed. It includes or uses the third-party software below, each under its own license.

## Included in the package

Modified copies of these are in `src/vendor` and `css/vendor`. Their license texts are in `src/vendor/licenses`.

| Software | Used for | License | Copyright |
| --- | --- | --- | --- |
| [Wysi](https://github.com/mdbassit/Wysi) | HTML editor (`src/vendor/wyzi.js`, `css/vendor/wysi.css`), modified with code, quote, and table tools, and its bold, italic, and delete icons redrawn | MIT | Copyright (c) 2023 Momo Bassit |
| [autocomplete](https://github.com/denis-taran/autocomplete) | Autocomplete menu (`src/vendor/autocomplete.js`) | MIT | Copyright (c) 2016 Denis Taran |
| [fecha](https://github.com/taylorhakes/fecha) | Date formatting (`src/vendor/formatDate.js`), a subset | MIT | Copyright (c) 2015 Taylor Hakes |
| [pretty-print-json](https://pretty-print-json.js.org) | JSON formatting (`src/vendor/prettyPrintJson.js`, `css/json.css`), a subset | MIT | Copyright (c) 2018-2025 Individual contributors to pretty-print-json |

## Dependencies

| Package | Used for | License |
| --- | --- | --- |
| [DOMPurify](https://github.com/cure53/DOMPurify) | Sanitizing HTML editor content. Installed with this package. | Apache-2.0 or MPL-2.0 |
| [SortableJS](https://github.com/SortableJS/Sortable) | Dragging list items. Optional peer dependency, installed by you. | MIT |

## Docs site only

These are in `docs/vendor` with their licenses, and are not part of the npm package.

| Software | Used for | License |
| --- | --- | --- |
| [DOMPurify](https://github.com/cure53/DOMPurify) | HTML editor demo | Apache-2.0 or MPL-2.0 |
| [SortableJS](https://github.com/SortableJS/Sortable) | List demo | MIT |

## MIT License text

The MIT-licensed components above are distributed under these terms, with the copyright notices listed above:

```text
Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation
files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy,
modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software
is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES
OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```
