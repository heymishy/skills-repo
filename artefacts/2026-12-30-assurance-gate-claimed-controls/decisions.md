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

**2026-12-30 | SCOPE | The floor check covers software engineering, security engineering and quality assurance**
**Context:** there are 16 floor files, and sign-offs rarely name which apply.
**Decision:** the first version checks the nine floors in `standards/software-engineering/POLICY.md`, `standards/security-engineering/POLICY.md` and `standards/quality-assurance/POLICY.md`, on every pull request that changes code or governed files. A floor a machine cannot decide is listed as "not machine-checked".
**Rationale:** the operator confirmed the recommendation. Declaring disciplines per story needs a new sign-off field and much more checking logic.

**2026-12-30 | ARCH | A file list that proves wrong is amended on master first**
**Context:** a build often needs a file that was not listed at sign-off.
**Decision:** the list allows folder patterns. Going outside it needs a change to the contract merged to master, then the check re-run. The pull request cannot widen its own list.
**Rationale:** the operator confirmed the recommendation. An in-pull-request amendment would be written by the agent under the operator's identity.
**Known limit:** master requires a pull request but no approving review, so an agent able to merge could amend the list in a separate pull request. The control makes widening visible; it does not prevent it without a second identity (`gic-s1`).
