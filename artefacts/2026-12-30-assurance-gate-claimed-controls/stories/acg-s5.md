## Story: The trace records instruction hashes and reports changes since sign-off

**Story ID:** acg-s5
**Epic reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/epics/acg-e1.md`
**Discovery reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/benefit-metric.md`

## User Story

As a **risk reviewer reading audit evidence**,
I want to **see which version of each instruction set applied and whether it changed after sign-off**,
So that **I can investigate a difference instead of taking the version on trust**.

## Benefit Linkage

**Metric moved:** M1: claimed controls that act on a seeded violation
**How:** Reports a seeded change to an instruction file made after sign-off.

## Architecture Constraints

- Product constraint 5: deterministic hashes recorded in the trace; a mismatch is an audit signal, not tamper prevention.
- ADR-013: hashing goes through the shared governance package, not a second implementation. This report never calls a path that aborts on mismatch, because the check only reports.
- The check's code, settings and inputs that decide a verdict are read from the base branch, as `gic-s1` did, so a pull request cannot change the check that judges it.

## Dependencies

- **Upstream:** acg-s2
- **Downstream:** acg-s6

## Acceptance Criteria

**AC1:** Given a DoR sign-off, When the contract is written, Then it records a hash for each instruction file in one named list: the inner loop skills, the three floor files and any injected standards.

**AC2:** Given an identified story with recorded hashes, When the gate runs, Then the trace records each file's current hash and the recorded one.

**AC3:** Given an instruction file differs from its recorded hash, When the gate runs, Then the gate output names the file and the job still passes.

**AC4:** Given a contract with no recorded hashes, When the gate runs, Then it reports "no recorded hashes — not compared" and still records current hashes.

**AC5:** Given the same file content on Windows and Linux line endings, When hashed, Then the hash is the same.

## Out of Scope

- Ever blocking a merge.
- Verifying that the coding agent actually loaded these files.
- Storing the text sent to a model (product constraint 5, gap G19).

## NFRs

- **Performance:** Adds under 5 seconds to the gate job.
- **Security:** Hashes only; no file content in the trace.
- **Accessibility:** None identified — no user interface.
- **Audit:** Hashes and differences are written to the trace.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
