# Discovery: The assurance gate enforces the controls the platform says it does

**Status:** Draft — awaiting approval
**Created:** 2026-12-30
**Approved by:** Pending
**Author:** Claude Code (agent), from a spike finding and the operator's choice of scope

---

## Problem Statement

The platform says three controls are structural, meaning continuous integration (CI) blocks a merge when they fail: instruction sets are hash-verified, a pull request cannot go beyond the file scope signed off at definition of ready (DoR), and every pull request meets the `POLICY.md` floors (`README.md`, "Current state vs structural controls" and "How standards injection works"). The required check on master, "Run assurance gate", does none of the three. It confirms that two state files parse, that a directory and a file exist, and checks four trace fields for regulated stories. It also runs the DoR readiness checks (H1 to H9) per story, in a step that cannot fail the job. The operator, and any team that relies on the README or on the gate's green tick, believes changes are being checked when they are not. A coding agent that widens scope or misses a floor is stopped only if a person notices.

Related: the README says traces are committed to master; they are stored on the `traces` branch.

## Who It Affects

- **The platform owner (solo maintainer):** merges pull requests written largely by coding agents, with zero required approving reviews, and relies on required checks as the backstop.
- **An adopting tech lead or risk reviewer, especially in a regulated firm:** reads the README to decide whether the platform's assurance claims can be relied on, and later reads trace records as audit evidence.
- **The sceptical lead engineer** (named in the gates audit feature, `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`): finding one claimed control that does not exist would discredit the rest.

## Why Now

A comparison spike on 2026-12-30 (`artefacts/2026-12-30-xirp-comparison-spike/`) found the gap. The gates audit feature is putting the platform's checks in front of sceptics, which raises the cost of a claim that does not hold.

## MVP Scope

1. **Say what is true first.** Correct the README so each control is described as it works today. Update it as each control below lands.
2. **Scope check.** A DoR contract carries a machine-readable list of files the story may change. CI compares the pull request's changed files with that list, reading the signed-off contract from the base branch.
3. **Instruction hash check.** CI records in the trace a hash of each instruction set (skill, standards and `POLICY.md` files) that applies to the story, and reports any that differ from the hash recorded at DoR sign-off. Per product constraint 5, a mismatch is an audit signal, not tamper prevention.
4. **Floor check.** For each `POLICY.md` floor that a machine can decide, CI checks it. Each floor a machine cannot decide is listed by name as "not machine-checked", never shown as passed.
5. **Report first, then block.** Each new check starts in report-only mode. The operator switches each one to blocking separately, by changing a setting read from the base branch.

## Out of Scope

- **A model judge comparing the diff with the story.** A promising later addition; this work is deterministic checks only.
- **Making the existing H1 to H9 readiness step blocking.** A separate, small decision the operator did not choose here.
- **A second GitHub identity, required reviews or `CODEOWNERS`.** Recorded as operator decisions in the gate integrity feature (`gic-s1`).
- **Adding file lists to existing DoR contracts.** Around 550 contracts exist; only new sign-offs carry the list.
- **Showing the new checks in the web gates view or making them tenant-configurable.** Belongs to the gates audit feature.
- **Ideas from the Xirp and Backstage review** (parallel work view, catalog import, cheaper bulk reads). To be discussed separately.

## Assumptions and Risks

[ASSUMPTION] The operator wants all three checks to end up blocking, not stay report-only — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] A story's changed files can be predicted well enough at DoR for a file list not to fail honest work; directory patterns and a logged amendment may be needed — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] CI can tell which story a pull request belongs to reliably enough to block on it; today it falls back to guessing the feature — unconfirmed, requires /clarify before scope is locked.
[ASSUMPTION] Only floors in the disciplines a story declares need checking, not all 16 `POLICY.md` files — unconfirmed, requires /clarify before scope is locked.

Risks:

- The pull request author and the operator share one GitHub identity, so an agent that can edit a check can weaken it. Reading rules and scripts from the base branch reduces this, as `gic-s1` did.
- A floor such as "a passing automated test suite" depends on a test job that is not a required check today. Making it required is a repository setting only the operator can change.
- A check that fails honest work often would get switched off.

## Directional Success Indicators

- **Claimed controls that a seeded violation triggers in CI:** baseline 0 of 3; target 3 of 3 reported, then 3 of 3 blocked. Measured by one deliberate violating case per control, run through the gate's own entry point.
- **README assurance statements known to be untrue:** baseline 4 (the three controls and the trace location); target 0. Measured by checking each statement against the workflow that implements it.
- **Honest pull requests wrongly flagged by the scope check while report-only:** baseline [UNKNOWN BASELINE]; target near zero before it is switched to blocking. Measured from the gate's reports on real pull requests.

## Constraints

- Product constraint 2: no configuration may weaken a `POLICY.md` floor.
- Product constraint 4: changes to `SKILL.md`, `POLICY.md` and standards files need human review.
- Product constraint 5: instruction sets are hash-verified and the hash is recorded in the trace.
- Artefact-first rule (ADR-011): new enforcement modules and check scripts need stories. Shared governance logic stays in `src/enforcement/` (ADR-013), and solutions stay portable across source control platforms (ADR-012).
- Platform change policy: templates, skills, standards and scripts change by pull request only.
- Forks of the template keep opt-in behaviour: a setting absent on the base branch is off.

## Contributors

- Hamish King — Platform Owner

## Reviewers

- Pending

## Approved By

Pending

---

## /clarify recommendation

This discovery contains 4 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- The operator wants all three checks to end up blocking, not stay report-only.
- A story's changed files can be predicted well enough at DoR for a file list not to fail honest work.
- CI can tell which story a pull request belongs to reliably enough to block on it.
- Only floors in the disciplines a story declares need checking.

---

**Next step:** Human review and approval → /benefit-metric
