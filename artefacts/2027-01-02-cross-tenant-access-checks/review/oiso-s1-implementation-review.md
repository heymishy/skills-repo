# Implementation review: oiso-s1

**Reviewer:** the coding agent that wrote the change (self-review, not independent). The story's first draft had a separate review before sign-off. **Date:** 2027-01-02.

## Against the story

AC1 to AC8 are covered by `tests/check-oiso-s1-cross-tenant-access.js` (983 checks, passing).

## Checks

- Full local suite (994 files): 8 failures, none caused by this change. Six fail the same way on unchanged master; `ccrh-s1` and `lccf-s1` fail only because this checkout is on a different device from the temporary folder.
- Existing tests changed because their signed-in users had no tenant or did not match the record they opened, which the new rules refuse. Fixtures gain a tenant ID, an owner, or the operator tenant. No assertion is removed.
- One expectation changed on purpose: `jatg-s1` AC4 expected a journey with no owner to be open to another tenant; it is now refused.

## Not covered

No production check. Browser specs are verified by CI only.
