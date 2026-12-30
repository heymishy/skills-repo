## Story: The gate reports policy floors a pull request does not meet

**Story ID:** acg-s4
**Epic reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/epics/acg-e1.md`
**Discovery reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **see which of the nine floors a pull request fails, and which no machine judged**,
So that **a missed floor does not reach master unnoticed and nothing unchecked looks passed**.

## Benefit Linkage

**Metric moved:** M1: claimed controls that act on a seeded violation; M3: honest pull requests wrongly failed
**How:** Acts on a seeded floor violation and collects report-only results.

## Architecture Constraints

- Product constraint 2: floors cannot be weakened; the list of floors is read from the three `POLICY.md` files and no setting removes one.
- ADR-013: the checks live in `src/enforcement/`.
- ADR-004: the mode setting lives in `.github/context.yml`.
- The check's code, settings and inputs that decide a verdict are read from the base branch, as `gic-s1` did, so a pull request cannot change the check that judges it.

## Dependencies

- **Upstream:** acg-s2
- **Downstream:** acg-s6

## Acceptance Criteria

**AC1:** Given the floors in the software engineering, security engineering and quality assurance `POLICY.md` files, When the gate runs on a code-changing pull request, Then every floor appears in the result as met, not met or "not machine-checked".

**AC2:** Given an added line matching a known secret format, When the gate runs, Then the no-secrets floor is not met, naming file and line without printing the value.

**AC3:** Given a dependency declared in `package.json` with no exact version resolved in the committed lockfile, When the gate runs, Then the pinned-dependencies floor is not met.

**AC4:** Given an identified story with no test plan on the base branch, When the gate runs, Then the test-plan floor is not met.

**AC5:** Given a pull request that deletes a test file and whose feature's decision log has no entry naming that file, When the gate runs, Then the regression-suite floor is not met.

**AC6:** Given a floor line in a `POLICY.md` file that has no check mapped to it, When the gate runs, Then it is listed as "not machine-checked".

## Out of Scope

- The other 13 floor files.
- Judging OWASP findings, input validation, architectural decisions or test evidence — listed as not machine-checked.
- Treating the separate unit test job as a floor verdict; making it a required check is a repository setting.
- Blocking a merge (acg-s6).

## NFRs

- **Performance:** Adds under 20 seconds to the gate job.
- **Security:** A matched secret is never written to logs, comments or traces.
- **Accessibility:** None identified — no user interface.
- **Audit:** Each floor verdict is written to the trace.

## Complexity Rating

**Rating:** 2
**Scope stability:** Unstable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
