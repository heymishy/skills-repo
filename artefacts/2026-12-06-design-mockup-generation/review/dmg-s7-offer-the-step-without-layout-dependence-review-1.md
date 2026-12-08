# Review Report: Offer the design step when a feature adds or changes a screen, independent of this repository's layout — Run 1

**Story reference:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s7-offer-the-step-without-layout-dependence.md`
**Date:** 2026-12-07
**Categories run:** A (Traceability), B (Scope discipline), C (AC quality), D (Completeness), E (Architecture compliance), F, G and H (N/A, no journey, skills or journeys route test file in scope)
**Outcome:** PASS

---

## HIGH findings — must resolve before /test-plan

None.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** E (Architecture compliance), C (AC quality) — The story adds an optional list of user-interface paths or conventions to `.github/context.yml` (Architecture Constraints: "the optional list ... goes there and nowhere else"), but no AC defines the field. ADR-003 (schema first: fields defined before use) and ADR-004 (`context.yml` as the single source) both apply and only ADR-004 is referenced. The NFR "paths read from `.github/context.yml` are validated as inside the repository" also has no AC.
  Risk if proceeding: the field is read by the offer logic with no schema entry, no documented name and no check, and a bad path is read as-is.
  Fix: add an AC naming the field and its shape, saying it is documented where `context.yml` is documented, and that a path outside the repository is rejected with a message. Reference ADR-003.
  To acknowledge: run /decisions, category RISK-ACCEPT.

- **[1-M2]** C (AC quality) — AC4: "the decline is recorded so it is not re-offered in the same feature", and the NFR "declines and offers are recorded so Metric 2's denominator can be counted". The story does not say where the record is kept or what it contains. dmg-s4 AC6 depends on this record for the Metric 2 count (see dmg-s4 1-M1), so an unspecified record leaves that metric without a denominator.
  Risk if proceeding: the offer is shown, nothing durable is written, and Metric 2 cannot be counted.
  Fix: say where (for example a small file in the feature folder) and what it holds (feature slug, date, offered or declined or accepted, and which source triggered the offer), and add an AC that a second run in the same feature reads it.

---

## LOW findings — note for retrospective

- **[1-L1]** C (AC quality) — AC1: the first source is "a feature whose discovery or stories describe a screen". Whether text describes a screen is a judgement. AC2 catches the case where nothing is available, but a project whose discovery mentions a screen in passing will be offered the step by one reader and not by another. State how it is decided (for example the discovery's own scope list names a screen, page or view) or accept it is a judgement and let the offer say why it was made.
- **[1-L2]** D (Completeness) — Scope stability is declared Unstable because of the unverified command-line check in AC6. That is honest and AC6 is testable (works, or the gap is recorded). When the check is done, set the stability to Stable.

---

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 5 | PASS |
| AC quality | 3 | PASS |
| Completeness | 4 | PASS |
| Architecture compliance (E) | 3 | PASS |
| F, G, H fixture hygiene | 5 | N/A |

## Summary

0 HIGH, 2 MEDIUM, 2 LOW across 1 story.
**Outcome:** PASS — no HIGH finding. Resolve 1-M2 together with dmg-s4 1-M1, since one record serves both.
