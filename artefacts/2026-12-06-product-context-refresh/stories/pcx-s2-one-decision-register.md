# Story pcx-s2: there is one architecture decision register, with no clashing numbers

**Track:** Short-track (documentation)
**Complexity:** 2
**Scope stability:** Unstable (depends on decision D2 in `decisions.md`)

As anyone reading "see ADR-013" in an artefact,
I want one register and one meaning for each number,
So that a reference cannot point at the wrong decision.

## Problem

Two registers use the same numbers for different decisions. `product/decisions.md` ADR-004 is "CI-triggered execution, not persistent agent runtime"; `.github/architecture-guardrails.md` ADR-004 is "`context.yml` is the single config source". ADR-009 and ADR-013 also differ between them. The guardrails register is at ADR-031; `product/decisions.md` stops at ADR-021 (2026-06-12). The roadmap and tech-stack mean the guardrails numbers.

## Acceptance criteria

- **AC1 (Acceptance Criterion 1):** Given D2, then either `product/decisions.md` is frozen with a header naming `.github/architecture-guardrails.md` as the live register and stating that its numbers are historic and clash, or it is reconciled and renumbered. Whichever is chosen, no ADR number means two different decisions in current use.
- **AC2:** Given the list of numbers that clash, then the story records it (at least 004, 009 and 013) and every reference to those numbers in `product/` is checked and corrected.
- **AC3:** Given the decisions in `product/decisions.md` that still bind (for example ADR-004 "no persistent agent runtime" and ADR-014 "checkpoint, not compaction"), then each is either carried into the live register under a new number or referenced from it by its old title.
- **AC4:** Given a check script, then it fails if a number appears as a heading in both registers with different titles.

## Out of scope

Reviewing whether the older decisions are still right. Editing the content of any decision.

## Benefit linkage

Traceability of decisions (the platform's own "trust the governance output" outcome).

## Architecture constraints

Documentation plus a check script. `.github/architecture-guardrails.md` is a governed path, so any change to it goes through a pull request with this chain.

## Non-functional requirements

Do not hard-wrap prose.
