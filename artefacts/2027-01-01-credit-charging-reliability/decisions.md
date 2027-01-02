# Decisions: credit charging reliability

## A server crash during a turn keeps the reserved credit

- **Date:** 2027-01-02
- **Context:** The credit is taken before the model call and refunded if no response results. If the process dies in between, nothing runs the refund.
- **Decision (accepted with sign-off, 2027-01-02):** Accept it. An administrator can add the credit back.
- **Rationale:** Closing the gap needs a reservation table and a sweep job, which is a lot of machinery for a rare loss of one credit.

## The operator and the staging test bypass are no longer charged

- **Date:** 2027-01-02
- **Context:** Before this change they skipped the balance check but the handler still deducted a credit afterwards, so their balances could go below zero.
- **Decision:** No reservation for them, so no charge. The signed-off test plan states this (T12).
- **Rationale:** "Keep the existing bypasses" means these turns are free.

## Tests that expected a deduction after the model call

- **Date:** 2027-01-02
- **Context:** `check-lab-s3.3` asserted that `routes/skills.js` deducts after a turn.
- **Decision:** Those assertions now expect one reservation of the turn's cost and no later deduction. Fake stores in arl-s2, bri-s3.4, d4 and pas-s1 now return no row when the balance is too low.
- **Rationale:** The story replaces the later deduction with a reservation.

## Production check skipped

- **Date:** 2027-01-02
- **Context:** The verification script asks for one charged turn and one refused turn on production.
- **Decision (owner, RISK-ACCEPT):** Skip it.
- **Risk:** The charge has not been observed against the production database. It was checked with fake stores, and once with the real statements on a local Postgres.
