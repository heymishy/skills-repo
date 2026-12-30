# Decisions: assurance gate claimed controls

**2026-12-30 | SCOPE | All three claimed controls are in scope**
**Context:** the spike found that the required gate enforces none of the three controls the README claims; the operator was offered a smaller first change.
**Decision:** scope check, instruction hash check and `POLICY.md` floor check are all in scope, run as a full feature from discovery.
**Rationale:** operator's choice.

**2026-12-30 | ARCH | Scope and floor checks block; the hash check only reports**
**Context:** each check could end as blocking or report-only.
**Decision:** the scope check and the floor check end up blocking merges, after a report-only period. The hash check reports and never blocks.
**Rationale:** the operator confirmed the recommendation. Product constraint 5 describes a hash mismatch as an audit signal, not tamper prevention.

**2026-12-30 | ARCH | A pull request with no identifiable story fails only if it changes code or governed files**
**Context:** the scope check needs a story; today the gate guesses a feature when it cannot identify one.
**Decision:** such a pull request fails the scope check if it changes anything under `src/`, `scripts/`, `tests/`, `skills/`, `templates/`, `standards/` or `.github/`. Documentation and bookkeeping changes pass. `.github/pipeline-state.json` is bookkeeping (`CLAUDE.md`, "State and artefact updates") and counts as bookkeeping despite its folder.
**Rationale:** the operator confirmed the recommendation. Passing with a notice would let a branch name skip the check.
