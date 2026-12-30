# Contract: ihsi-s1

**What will be built:**
- `src/web-ui/utils/html-shell.js`: export `jsonForScript(value)`, which is `JSON.stringify` with `<` written as `\u003c`.
- `src/web-ui/routes/products.js`: the Rename and Assign pods `onclick` values are built from `JSON.stringify` then HTML-escaped.
- `src/web-ui/routes/features.js`: values placed in the delete script use `jsonForScript`.
- `src/web-ui/routes/journeys.js`: stage data, field suggestions and feature metric keys use `jsonForScript`.

**What will NOT be built:** the items in the story's Out of Scope section. No visual change.

**How each AC (acceptance criterion) is verified:** `tests/check-ihsi-s1-escape-names-in-page-script.js`, plus the full suite for AC5.

**Assumptions:** existing tests that match the old `onclick` text, if any, are updated to the new form without weakening what they assert.

**schemaDepends:** none.

**Estimated touch points:**
Files: src/web-ui/utils/html-shell.js, src/web-ui/routes/products.js, src/web-ui/routes/features.js, src/web-ui/routes/journeys.js, tests/check-ihsi-s1-escape-names-in-page-script.js
Services: none. APIs: none.

**Contract review:** no mismatch with the acceptance criteria.
