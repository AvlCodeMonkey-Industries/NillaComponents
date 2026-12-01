# Security Policy

## Supported versions

Security fixes are released for the latest minor version. Update to the newest release to get them.

## Reporting a vulnerability

Please don't open a public issue. Report it privately through
[GitHub's private vulnerability reporting](https://github.com/AvlCodeMonkey-Industries/NillaComponents/security/advisories/new).

Include the affected component, the version, and the steps or markup that show the problem. Reproduce it yourself first:
reports from AI or scanning tools that a person hasn't confirmed are closed. You should get a reply within a
week. Once a fix is released, the advisory is published with credit to you, unless you'd rather stay anonymous.

## Things to know when using these components

- **Dialog messages are plain text.** `data-dialog-content` on `nilla-info` and `nilla-confirm`, and the messages of
  `nilla-unsaved-changes`, are shown as text and never parsed as HTML. That matters because browsers decode entities in
  attribute values, so escaping a value on the server wouldn't stop markup in it from running if it were parsed.
- **Table templates escape values.** `{{property}}` placeholders are HTML-escaped by `renderTemplate`. Escaping can't protect
  an attribute without quotes, and leaves `javascript:` addresses as they are, so quote attributes and check addresses before
  putting them in `href="{{url}}"`.
- **JSON must be encoded.** HTML-encode the text inside `nilla-json`, as you would any text.
- **The HTML editor sanitizes with DOMPurify**, and adds `rel="noopener noreferrer"` to links that open in a new tab. Always
  sanitize again on the server, since a client can send anything.
- **PJax only follows same-origin links and forms**, and inserts the server's response as HTML into the target, if it's
  `text/html`. Only return trusted markup from PJax responses.
- **Content Security Policy.** The components don't use inline scripts or `eval`. The HTML editor leaves out text alignment
  tools because they need inline styles. Its image size and position also use them, and have no effect where a policy blocks
  inline styles.
