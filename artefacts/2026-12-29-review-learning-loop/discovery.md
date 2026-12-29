# Discovery: A learning loop for the review steps

**Status:** Draft — awaiting approval
**Created:** 2026-12-29
**Approved by:** Pending
**Author:** Claude (coding agent), at the operator's request

---

## Problem Statement

The pipeline reviews a great deal of work but cannot tell whether its review advice is any good, and nothing it learns about that reaches the reviewers. In the terms of the article that prompted this ([When coding agents agree](https://commandline.microsoft.com/software-factory-experiment-learning-loop-vs-conversation-loop/), Microsoft Command Line), the platform has a conversation loop (a reviewer comments, the author acts) but no closed learning loop (the reviewer improves from how its comments turned out).

The gaps, as seen in this repository:

1. **A finding cannot be declined on the record.** The inner-loop review decision (`scripts/lib/review-outcome.js`) knows pass and fix-required only, so an implementer has no way to say "not fixing this, because…".
2. **What happened to a finding is lost.** After a fix, the structured record keeps the post-fix result, so the original findings drop out of it.
3. **Reviewers are not tested for accepting bad advice.** Nothing checks whether a plausible but wrong or pointless comment gets acted on. The article reports that comments deliberately saying nothing useful were still accepted 37% of the time, against 59% for ordinary comments, so acceptance alone is weak evidence of value.
4. **Advice is not graded.** Sampled run records carry pass verdicts and no failure patterns, so they give the improvement steps little to learn from.
5. **A changed reviewer is not compared with the old one** on the same work.
6. **Re-review has no stopping rule below HIGH severity.** `/review` blocks on HIGH findings and supports numbered re-runs, but does not say when a further run is no longer worth its cost.
7. **Learning proposals wait.** Most files in `workspace/proposals/` that carry a status are still pending review, and no skill file refers to the review checklist in `REVIEW.md`.

## Who It Affects

- **The platform owner and engineering lead**, who approves changes to skills and cannot show that a change to a reviewing skill made reviews better.
- **The operator running a feature**, who spends time and tokens on review runs and fixes without knowing which of them mattered.
- **The implementing agent**, which can only comply with a finding, including a wrong one.
- **Sceptical engineers and auditors**, who can see that a review happened but not whether its findings were right or what was done about them.

## Why Now

The article gives a small, cheap method for measuring review advice, with published cautions about what the measurements do not show. The platform already has the parts it needs (separate review steps, a model-judge setting in `.github/context.yml`, trace records, an improvement agent with a human gate), so the work is mostly joining them up.

## Evidence from this repository's review records (2026-12-29)

Counted by script from the story review files under `artefacts/`. Findings are written in several formats, so treat the counts as close rather than exact.

- **Volume:** 924 story review files covering 723 stories, listing 1,916 findings (141 HIGH, 896 MEDIUM, 879 LOW), of which 1,685 are not carried over from an earlier run. Implementation reviews add about 100 more.
- **Repeat runs:** 178 stories had more than one run. In 133 of them the later runs added nothing new, 16 gained a new HIGH, 16 a new MEDIUM and no HIGH, and 13 new LOW findings only.
- **Stopping rule, tested on past runs:** 201 runs followed an earlier run. Of the 167 that followed a run with a HIGH or MEDIUM finding, 38 (23%) raised a new HIGH or MEDIUM. Of the 34 that followed a run with only LOW findings or none, 3 (9%) did, one of them HIGH. The proposed rule would have skipped those 34 runs, under 4% of all review runs.
- **Recorded outcomes:** a text search found a trace of what happened (resolved in the file or a later run, or named in `decisions.md`) for 98 of 117 new HIGH findings, 467 of 781 MEDIUM and 162 of 787 LOW. A missing trace does not show a finding was ignored.
- **Graded sample:** 46 findings, drawn evenly across severity and first or later run, graded by a coding agent with severity and run number removed. Worth raising: HIGH 13 of 14, MEDIUM 10 of 16, LOW 2 of 16. None graded wrong. Limits: the grader is likely the same kind of model as the reviewers, story text was shortened, claims about code were not re-checked, and no person has checked the grades.

## MVP Scope

Four improvements, in order. Each is useful without the ones after it.

**1. Record what happened to every finding.** Each finding from `/review` and from the inner-loop reviewers gets one outcome: fixed, declined (with a reason), or deferred (with a reason). The original findings are kept after a fix. Declining a HIGH finding needs a named person.

**2. Stop re-reviewing when only minor findings are left.** Proposed rule for `/review`: run again only while the last run raised a HIGH or MEDIUM finding; fix or note LOW findings without another run; do not record a remark whose recommended action is "none". This is a rule to try and then check against the outcomes recorded in step 1, not a proven one.

**3. Grade the advice, and plant comments that deserve a "no".** Take a sample of real findings and have a judge score each for correctness and thoroughness, without being told which run or severity it came from, and with "unsure" left out of the score. Mix a small set of deliberately empty or wrong findings into an implementer run and count how many are accepted. A person checks part of the judge's scoring, as the judge may share the reviewer's blind spots.

**4. Close the loop through the existing gate.** Before a proposed change to a reviewing skill is approved, run the old and new versions on the same revisions and compare the grades. Feed declined and low-graded findings to the improvement agent, write what it learns as habits to practise rather than bans, and clear the proposals already waiting.

## Out of Scope

- **Reviewers that edit their own instructions without approval** — every change to a skill, standard or policy file keeps its human review and merge.
- **Using acceptance rate as the measure of review quality** — accepted comments include ones that changed nothing.
- **Grading every finding** — sampling is enough to see direction and keeps the cost bounded.
- **Changing what blocks a gate** — HIGH findings block exactly as they do now.
- **Missed-defect measurement** — these steps judge the findings reviewers raise, not what they fail to see; that needs planted defects and is a separate piece of work.

## Assumptions and Risks

- [ASSUMPTION] A model judge's grades agree with a person's often enough to compare two versions of a reviewing skill — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Findings below HIGH and MEDIUM are rarely worth a further review run in this repository — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Recording an outcome per finding costs little enough that it is actually done — unconfirmed, requires /clarify before scope is locked.
- Confirmed by count on 2026-12-29: there are enough past findings to sample from (see Evidence). Whether enough new findings arrive to compare two versions of a skill in reasonable time is not yet known.

Risks: a severity-based stopping rule invites a reviewer to label findings higher, or lower, to steer the number of runs; planted findings must never reach a real branch or a real review record; and a rise in grades does not by itself show why they rose.

## Directional Success Indicators

- **Findings with a recorded outcome:** Baseline: no outcome field exists. Target: all findings on stories reviewed after step 1. Measured via: a check over the review artefacts.
- **Planted findings declined:** Baseline: [UNKNOWN BASELINE], never tried. Target: most declined, figure to be set after the first run. Measured via: a fixed set of planted findings.
- **Graded quality of review findings:** Baseline: an unchecked first grading on 2026-12-29 (25 of 46 sampled findings worth raising). Target: higher after a skill change than before, on the same revisions. Measured via: blind sample grading.
- **Review runs per story:** Baseline (2026-12-29, counted from review file names): of 725 reviewed stories, 547 had one run, 159 two, 17 three and 2 five. Target: fewer, with no rise in defects found after merge. Measured via: review artefacts and definition-of-done records.

## Constraints

- Changes to skills, templates and `scripts/` go through a pull request with human approval (`product/constraints.md` constraint 4).
- The improvement agent may propose changes to skill files and evaluation suite entries only, never to acceptance criteria or policy floors (`product/constraints.md` constraint 3).
- A new governance check or script needs its own story chain (artefact-first rule in `CLAUDE.md`).
- Related draft: `artefacts/2026-12-22-loop-factories/discovery.md` lists a cap on review rounds and scoring the loops against a baseline as ideas to test. If both proceed, one should own them.

## Contributors

- heymishy — operator, set the direction
- Claude — coding agent, drafted this from a reading of the article and of this repository

## Reviewers

- Pending

## Approved By

Pending

---

## /clarify recommendation

This discovery contains 3 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- A model judge's grades agree with a person's often enough to compare two versions of a reviewing skill.
- Findings below HIGH and MEDIUM are rarely worth a further review run in this repository.
- Recording an outcome per finding costs little enough that it is actually done.

---

**Next step:** Human review and approval → /benefit-metric
