# Contract Proposal: The design colour check fails only on colours a change adds

**What will be built:** a `--base <ref>` option and a comment-line rule for all-digit matches in `scripts/check-design-tokens.js`; new tests; two sentences in the design token block of `skills/definition-of-ready/SKILL.md`.

**What will NOT be built:** no colour changes, no `DESIGN.md` change, no CI workflow.

**How each AC will be verified:** as the test plan's table.

**Assumptions:** the base ref is available locally when the check runs.

**schemaDepends:** []

**Estimated touch points:** Files: scripts/check-design-tokens.js, tests/check-dtc-s1-design-token-base.js, skills/definition-of-ready/SKILL.md. Services: none. APIs: none.
