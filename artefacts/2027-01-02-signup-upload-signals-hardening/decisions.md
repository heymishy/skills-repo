# Decisions: shot-s1

## An email address is required, not verified

- **Date:** 2027-01-02
- **Decision:** Require the shape of an address. Do not add verification here.
- **Rationale:** It stops a password account taking a GitHub or organisation tenant name. Proving ownership of the mailbox is separate work.

## The signals page is gated with the API

- **Date:** 2027-01-02
- **Decision:** `/signals` and its dismiss routes are operator-only, like `/api/signals`.
- **Rationale:** They show the same recorded decisions. The navigation link stays for now, so other users who click it are refused.
