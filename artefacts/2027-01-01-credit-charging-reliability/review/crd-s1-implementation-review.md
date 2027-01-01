# Implementation review: crd-s1, reserve credits before each model call

**Reviewer:** the coding agent that wrote the change (self-review, not independent). **Date:** 2027-01-02.

## Against the story

- AC1 to AC7 are covered by `tests/check-crd-s1-credit-reservation.js` (13 checks, all passing). They failed on the old code except the rate-limit, disconnect and two-tenant checks.
- The refund is in the route, around each turn handler, so every early return, refusal and thrown error goes through it. The handlers only say when a response was kept.
- A successful turn costs one database statement. A refused turn reads the balance once more, for the log.

## Checks

- Real SQL, on a throwaway local Postgres: five simultaneous reservations on one credit gave one success and a balance of 0; a refund restored 1; a tenant with no row was refused.
- Full local suite (992 files): 15 failures. Eight were there before any recent change, and `pcr-s1-test-runner` is a timing test. The other six were old fake credit stores; they were updated and pass when run alone. The full suite was not run again after that.
- Browser specs (`bri-s3.3`, `bri-s3.5`, `dsa-s4`, `fjcv-s1`, `csd-s1`): the 13 that need no browser passed; the 14 that need one could not start here (a system library is missing). They run on the pull request.

## Not covered

- A server crash mid-turn keeps the credit (accepted, see decisions.md).
- Model calls outside the two turn endpoints are not charged (out of scope).
