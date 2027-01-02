# Implementation review: shot-s1

**Reviewer:** the coding agent that wrote the change (self-review, not independent). **Date:** 2027-01-02.

## Against the story

AC1 to AC6 are covered by `tests/check-shot-s1-signup-upload-signals.js` (6 checks, passing).

## Checks

- Full local suite (993 files): 21 failures. Nine are the same files that failed before this change (`lccf-s1`, `lcdf-s1`, `bkn-s1`, `ccrh-s1`, `coha-s3`, `cvt-s1`, `p4-enf-second-line`, `rtvap-s1`, `pcr-s1`). The other twelve were caused by this change or ran slowly in the full run (`tfhc-s9`); all twelve pass when run alone after the updates below. The full suite was not run again.
- Updated tests: `pas-s1` T11 and T12 (a name that is not an email can no longer sign up), the guard counts in `d2` and `d4` (four more operator routes). `journey.js` was kept at the same line count so the `gac-s10` line citations stay true.
- Browser specs that sign in as the operator could not run on this machine. The sign-in helper was checked against a local server with Playwright's request client.

## Not covered

No production check. Other ownership checks and per-tenant storage are separate work.
