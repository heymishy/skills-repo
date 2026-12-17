# Implementation review: the loop diagram of the gates (gac-s2)

**Date:** 2026-12-17
**Reviewer:** a separate AI agent from the builder, read only; this record is the orchestrating session's summary of its reports for story gac-s2.

## First review: FAIL

The screen claimed more than the code enforced: a solid "verify to branch complete" line that a hand-written file passes; labels that did not say a line holds only on the command line; a caveat that named only `skills advance` and not the fact that `gate-advance` writes any field it is given; a Trace entry that read as failing CI when no CI job makes that judgement; the CI notes were not shown; and "every gate" in the heading was untrue. Also: a security test that could not fail, no impersonation banner or admin navigation, an analytics event without the company group.

## Second review: PASS

All must-fix findings closed. Open: some sentences began in lower case; the "not complete" paragraph did not mention the CI jobs left out; "a CI job checks part of it" was inferred from the mere presence of a note; the narrow view put labels on dashed arrows.

## Third review (after the two other stories merged): PASS

The screen's statements about `gate-advance`, `skills advance`, the web confirm and the branch complete record match the merged code, and no limit was lost when the top text was shortened. Two minor points: one sentence reads as if a recorded skip were a third artefact; the Definition of ready entry shows two notes that both say checks H2 to H9 are skipped when the readiness file has no story reference.

## Left open

- Screenshot tests skip on Linux CI because only Windows baselines are committed.
- The screen was checked in a browser by the orchestrating session in light theme only, with no screen reader and no accessibility scanner.
- Light and dark themes of the loops were not compared against `chosen-v1.html` by the owner.
- Merging deploys it to staging: the five-question baseline (Metric 3) has to be taken first.
