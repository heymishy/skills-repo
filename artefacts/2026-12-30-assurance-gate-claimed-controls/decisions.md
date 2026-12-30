# Decisions: assurance gate claimed controls

**2026-12-30 | SCOPE | All three claimed controls are in scope**
**Context:** the spike found that the required gate enforces none of the three controls the README claims; the operator was offered a smaller first change.
**Decision:** scope check, instruction hash check and `POLICY.md` floor check are all in scope, run as a full feature from discovery.
**Rationale:** operator's choice.

**2026-12-30 | ARCH | Scope and floor checks block; the hash check only reports**
**Context:** each check could end as blocking or report-only.
**Decision:** the scope check and the floor check end up blocking merges, after a report-only period. The hash check reports and never blocks.
**Rationale:** the operator confirmed the recommendation. Product constraint 5 describes a hash mismatch as an audit signal, not tamper prevention.
