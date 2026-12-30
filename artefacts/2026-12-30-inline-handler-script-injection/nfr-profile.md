# Non-functional requirements profile: script injection fix (ihsi-s1)

- **Security:** User-typed names, stage text, suggestions and metric keys are encoded before being placed in page script or in an inline event handler. Verified by `tests/check-ihsi-s1-escape-names-in-page-script.js`.
- **Performance:** None identified.
- **Accessibility:** No change to labels or focus behaviour.
- **Audit:** None identified.
- **Data classification:** Internal (user-typed product content). No payment or credential data.
- **Compliance clauses:** None.
