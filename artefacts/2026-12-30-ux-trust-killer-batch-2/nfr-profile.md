# Non-functional requirements: r-utk-batch-2

- Accessibility: dialog button contrast at least 4.5:1 in both themes; keyboard focus starts on the safe choice for destructive actions.
- Security: user text in dialogs is inserted as text, never as HTML; values in page script are escaped with `jsonForScript`.
- Performance and audit: none identified.
