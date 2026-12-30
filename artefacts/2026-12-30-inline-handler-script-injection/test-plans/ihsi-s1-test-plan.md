## Test Plan: Keep user-typed names from running as script

**Story reference:** artefacts/2026-12-30-inline-handler-script-injection/stories/ihsi-s1-escape-names-in-page-script.md
**Test plan author:** Claude (session)
**Date:** 2026-12-30
**Test file:** `tests/check-ihsi-s1-escape-names-in-page-script.js` (run by `npm test`)

## AC Coverage

| AC (acceptance criterion) | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Rename button passes the name unchanged | 5 | | | Scenario 1 | | 🟢 |
| AC2 | Assign pods button passes the name unchanged | 5 | | | Scenario 1 | | 🟢 |
| AC3 | Feature page delete prompt | | 1 | | Scenario 2 | | 🟢 |
| AC4 | Journey canvas script data | | 3 | | Scenario 3 | | 🟢 |
| AC5 | Ordinary names and no regressions | 1 | full suite | | Scenario 4 | | 🟢 |

## Coverage gaps

None. No acceptance criterion depends on page layout.

## Test Data Strategy

**Source:** Synthetic, built in the test. **Sensitive data:** No. **Availability:** Available now. **Owner:** Self-contained.

## Unit and integration tests

Unit tests render one product row and execute each button's `onclick` text with a stand-in handler, for five names: an apostrophe, double quotes, a string-breaking payload, a pre-encoded apostrophe, and HTML with a backslash. Integration tests render the feature page and the journey canvas through their real handlers with a fake database, parse the HTML, and assert that no injected script element exists and that the embedded data parses back to the original value.

## Baseline before the fix (2026-12-30, master at 500d52731)

15 tests: 10 fail, 5 pass. The five that pass are the double-quote and pre-encoded-apostrophe cases for both buttons, which the current escaping already handles, and the ordinary-name regression check.

## Out of Scope for This Test Plan

No real-browser end-to-end test: the behaviour is HTML parsing and string encoding, which jsdom (the simulated browser used by the tests) reproduces.
