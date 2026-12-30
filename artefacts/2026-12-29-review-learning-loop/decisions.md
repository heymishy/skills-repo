# Decision Log: 2026-12-29-review-learning-loop

**Feature:** A learning loop for the review steps
**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Last updated:** 2026-12-29

---

## Decision categories

| Code | Meaning |
|------|---------|
| `SCOPE` | MVP scope added, removed, or deferred |
| `SLICE` | Decomposition and sequencing choices |
| `ARCH` | Architecture or significant technical design (full ADR if complex) |
| `DESIGN` | UX, product, or lightweight technical design choices |
| `ASSUMPTION` | Assumption validated, invalidated, or overridden |
| `RISK-ACCEPT` | Known gap or finding accepted rather than resolved |

---

## Log entries

---
**2026-12-29 | ASSUMPTION | discovery**
**Decision:** We assume a model judge's grades of review findings agree with a person's often enough to compare two versions of a reviewing skill, and we check this before using the grades.
**Alternatives considered:** Trust the judge with occasional spot checks; leave grading out of the first version.
**Rationale:** The judge is likely the same kind of model as the reviewers and may share their blind spots. A first grading of 46 findings found none wrong, which is a reason to check it.
**Made by:** Hamish King — Platform Owner
**Revisit trigger:** The person and the judge agree on fewer than 16 of 20 findings on whether each is worth raising.
---
**2026-12-29 | ASSUMPTION | discovery**
**Decision:** We assume recording every finding's outcome, with LOW findings closed together, costs little enough that it is actually done.
**Alternatives considered:** Record HIGH and MEDIUM only; record every finding one by one.
**Rationale:** Reviewed stories average under three findings each, and closing LOW findings together keeps them tracked at small cost.
**Made by:** Hamish King — Platform Owner
**Revisit trigger:** Outcomes are missing, or filled in with no usable reason, on the first features that use them.
---
**2026-12-29 | ASSUMPTION | discovery**
**Decision:** We assume a review run in a clean session may find more that is worth raising than one run in the authoring session, and we trial it before requiring it.
**Alternatives considered:** Require a clean session straight away; leave `/review` as it is.
**Rationale:** The existing review records do not say consistently how each review was run, so they cannot show whether it helps, and a clean session costs time and tokens to re-read the files.
**Made by:** Hamish King — Platform Owner
**Revisit trigger:** The trial on about 10 stories shows no worthwhile difference, or a cost the operator will not accept.
---
**2026-12-29 | DESIGN | definition**
**Decision:** Finding outcomes are written as a table inside the review artefact, not as new fields in `pipeline-state.json`.
**Alternatives considered:** Fields in pipeline state; a separate outcomes file per story.
**Rationale:** The outcome sits beside the finding it answers, needs no schema change, and the artefact on disk is already what `/trace` reads.
**Made by:** Claude (coding agent), proposed at /definition; open to the operator changing it
**Revisit trigger:** A dashboard or gate needs outcomes without reading review files.
---
**2026-12-29 | SCOPE | definition**
**Decision:** The work is two stories and a one-off trial, replacing the ten stories first written; comparing skill versions and feeding the improvement agent are deferred.
**Alternatives considered:** Keep all ten stories; build outcome recording alone and decide the rest later.
**Rationale:** Ten stories was too much, and several parts only need doing once.
**Made by:** Hamish King — Platform Owner
**Revisit trigger:** Outcomes from the first 10 stories are in, or a reviewing skill is about to be changed.
---
**2026-12-29 | SCOPE | review**
**Decision:** A named person can decline a HIGH finding as wrong, with a reason and date, and that closes it; a deferred HIGH finding still blocks.
**Alternatives considered:** Record declines but keep every HIGH finding blocking until it is fixed or no longer raised.
**Rationale:** A wrong finding should not force a change to a story.
**Made by:** Hamish King — Platform Owner
**Revisit trigger:** A declined HIGH finding turns out to have been right, or names appear that the person did not give.
---
**2026-12-29 | SLICE | review**
**Decision:** The change to definition-of-ready check H7 is its own short-track story (rll-s3), built before rll-s1.
**Alternatives considered:** Keep it inside rll-s1.
**Rationale:** The check has a present defect, and the gate change caused most of rll-s1's review findings.
**Made by:** Hamish King — Platform Owner
**Revisit trigger:** None.
---
**2026-12-30 | SLICE | review**
**Decision:** rll-s3 goes through /review as a normal story instead of the short track; it stays separate and is built first.
**Alternatives considered:** Keep it short-track in its own feature.
**Rationale:** The gate skips the review requirement only for a whole short-track feature, so a short-track story inside this standard feature would be refused.
**Made by:** Hamish King — Platform Owner
**Revisit trigger:** None.
---
