## Benefit Metric: A learning loop for the review steps

**Status:** Active — targets confirmed by the metric owner on 2026-12-29
**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Date defined:** 2026-12-29
**Metric owner:** Hamish King — Platform Owner
**Reviewers:** Pending (at least one reviewer from outside engineering is required for Tier 1 metrics)

---

## Tier Classification

**⚠️ META-BENEFIT FLAG:** Yes. The feature improves what the operator gets from reviews, and also tests whether a model judge and a clean review session can be relied on.

---

## Tier 1: Product Metrics (User Value)

### Metric 1: Findings with a recorded outcome

| Field | Value |
|-------|-------|
| **What we measure** | Share of review findings that carry an outcome (fixed, declined or deferred, with a reason for the last two), HIGH and MEDIUM recorded one by one, LOW one by one or in a named group |
| **Baseline** | No outcome field exists. A text search on 2026-12-29 found some trace for 727 of 1,685 findings (43%) |
| **Target** | 100% on stories reviewed after outcome recording ships |
| **Minimum validation signal** | 90% of HIGH and MEDIUM findings on the first 10 such stories |
| **Measurement method** | A check over review artefacts, run by the coding agent, read by the metric owner after the first 10 stories |
| **Feedback loop** | Below the minimum, the metric owner decides whether to simplify the recording or make it block the next stage |

### Metric 2: Planted bad comments declined

| Field | Value |
|-------|-------|
| **What we measure** | Share of deliberately empty or wrong findings that the implementer declines |
| **Baseline** | Not yet established. Never tried; the first run of the planted set establishes it |
| **Target** | At least 80% of a set of 15 declined |
| **Minimum validation signal** | At least 10 of 15 declined |
| **Measurement method** | The planted set is run outside any real branch, after outcome recording ships and after each change to the implementer or reviewer skills |
| **Feedback loop** | Below the minimum, the metric owner decides what habit to add to the implementer skill, then the set is run again |

### Metric 3: Review findings worth raising

| Field | Value |
|-------|-------|
| **What we measure** | Share of sampled findings graded worth raising, by a judge that has passed Meta Metric 1, blind to severity and run number |
| **Baseline** | 25 of 46 (54%) in an unchecked grading on 2026-12-29; to be established again once the judge is checked |
| **Target** | 10 percentage points above the re-established baseline after the first change to a reviewing skill, on the same revisions |
| **Minimum validation signal** | No fall from the re-established baseline |
| **Measurement method** | The coding agent runs old and new skill versions on the same revisions and grades a sample before the change is approved |
| **Feedback loop** | A change that lowers the share is not approved; the metric owner decides whether to revise or drop it |

---

## Tier 2: Meta Metrics (Learning / Validation)

### Meta Metric 1: The judge agrees with a person

| Field | Value |
|-------|-------|
| **Hypothesis** | A model judge's grades are close enough to a person's to compare two versions of a reviewing skill |
| **What we measure** | Findings, out of 20, where the person and the judge agree on whether it is worth raising |
| **Baseline** | Not yet established |
| **Target** | 18 of 20 |
| **Minimum signal** | 16 of 20 |
| **Measurement method** | The person grades first, without seeing the judge's scores |

### Meta Metric 2: A clean review session finds more

| Field | Value |
|-------|-------|
| **Hypothesis** | A review given only the skill and the artefact files finds more that is worth raising than one in the authoring session |
| **What we measure** | HIGH and MEDIUM findings graded worth raising, both ways, on the same 10 stories, with time and token cost |
| **Baseline** | The authoring-session review of those 10 stories |
| **Target** | At least 25% more worth-raising findings from the clean session |
| **Minimum signal** | At least 3 more across the 10 stories |
| **Measurement method** | Both reviews are run, findings are mixed and graded without saying which run each came from |

---

## Metric Coverage Matrix

| Metric | Stories that move it | Coverage status |
|--------|---------------------|-----------------|
| Metric 1: Findings with a recorded outcome | rll-s3, rll-s1, rll-s2 | Covered |
| Metric 2: Planted bad comments declined | Review trial, part 3 (rll-s1 lets the implementer decline) | Covered by trial |
| Metric 3: Review findings worth raising | None | Deferred with the version comparison |
| Meta Metric 1: The judge agrees with a person | Review trial, part 1 | Covered by trial |
| Meta Metric 2: A clean review session finds more | Review trial, part 2 | Covered by trial |

---

## What This Artefact Does NOT Define

- Individual story acceptance criteria — those live on story artefacts
- Implementation approach — that is the definition and spec skills
- Sprint targets or velocity — these metrics are outcome-based, not output-based

No Tier 3 (compliance or risk-reduction) metrics apply: the discovery names no regulatory obligation and the repository profile is non-regulated.
