## Benefit Metric: Mock-up generation in the design step

**Discovery reference:** `artefacts/2026-12-06-design-mockup-generation/discovery.md` (Status: Clarified; Approved by Hamish King, Platform Owner, 2026-12-06)
**Date defined:** 2026-12-06
**Metric owner:** Hamish King, acting as business owner and platform owner. The platform has a single operator, so there is no separate product or design owner today. The template asks for a non-engineering owner for Tier 1 product metrics; the business-owner capacity meets that in role if not in person, and it is recorded as a standing gap to revisit when a second person joins.
**Reviewers:** Hamish King, acting as reviewer, business owner, platform owner and tech lead. The same person owns, reviews and builds, so there is no independent review. The template asks for at least one reviewer from outside engineering; none exists, and that is recorded here, not treated as a pass.

Written in one pass, as requested. The primary metric was not chosen in the discovery, so one is proposed here for the owner to confirm or change.

**Product context read:** the mission lists "design into the delivery pipeline" as a collaboration surface and names the UX designer as a secondary persona, and the roadmap line that said the platform does not generate design artefacts was changed on 2026-12-06 to allow mock-ups as a guide for human approval. The feature is consistent with both. When this artefact was first written it did not map to a numbered success outcome in the mission, which was about running the outer loop unassisted, adopting a subset, and trusting governance output. The mission was updated the same day: success outcome 6, "Ship screens that look and feel well designed", now covers it.

---

## Tier Classification

**META-BENEFIT FLAG:** Yes. The feature is also a test of whether a generate-research-propose method can be trusted to produce options that differ in substance, and at an affordable cost. Those are in Tier 2. A Tier 3 metric covers the security risk the discovery and spikes named.

---

## Tier 1: Product Metrics (User Value)

### Metric 1 (primary, proposed): Screens built from an approved mock-up judged as good as or better than the comparison product

| Field | Value |
|-------|-------|
| **What we measure** | For each of five named screens built from an approved mock-up, the operator's side-by-side verdict against the same screen in the enterprise fork: better, same, or worse. The five screens are chosen and listed before any are built. |
| **Baseline** | Operator verdict on the current web UI is "looks worse" overall. A per-screen baseline is not yet established: rate the same five screens as they are today, before any is redesigned. |
| **Target** | At least 4 of 5 rated "same" or "better". |
| **Minimum validation signal** | At least 3 of 5 rated "same" or "better", and none of the five rated worse than its own baseline. |
| **Measurement method** | The operator rates each screen side by side after it ships, one rating per screen, recorded in the feature's definition-of-done artefact. Measured once per screen. The verdict is subjective, so the fixed list of five screens and the three-way scale are what make two people able to repeat it. |
| **Feedback loop** | If the minimum signal is not met after five screens, the owner decides between changing the method (for example fewer, more different options) and dropping generation in favour of screenshot or design import. Decided at the definition-of-done for the fifth screen. |

### Metric 2: UI features with a mock-up approved before stories are written

| Field | Value |
|-------|-------|
| **What we measure** | The share of new features that add or change a screen where an approved mock-up exists in the feature's artefacts before its first story is written. |
| **Baseline** | 0. It is not possible today. |
| **Target** | At least half of new UI features across the first 10 UI features after release. |
| **Minimum validation signal** | At least 3 of the first 10. Below that, the step is not being used and the reason is investigated before more is built. |
| **Measurement method** | The mock-up approval record in each feature folder, counted against UI features listed in `.github/pipeline-state.json`. Counted by the owner at the end of each month. |
| **Feedback loop** | If under 3 of 10, the owner reviews whether the offer is reached (item 18) or the step is too slow or costly, and decides between changing the offer and changing the method. |

### Metric 3: Built screen matches the approved mock-up

| Field | Value |
|-------|-------|
| **What we measure** | For each screen built from an approved mock-up, whether a reviewer, shown the mock-up and the built screen side by side at the same width, judges it to match, with any listed differences each accepted or fixed. |
| **Baseline** | Not yet established. It is not possible to measure until the first mock-up is approved and built. |
| **Target** | 4 of 5 screens judged a match. |
| **Minimum validation signal** | 3 of 5. |
| **Measurement method** | Side-by-side review at story completion, recorded in the story's definition-of-done. The reviewer is someone other than the person who generated the mock-up where one exists, otherwise the owner. |
| **Feedback loop** | If under 3 of 5, the owner reviews whether the coding agent receives the mock-up in a usable form (item 10) or the mock-ups are not buildable, and fixes that before further screens. |

### Metric 4: Time from describing a screen to an approved mock-up

| Field | Value |
|-------|-------|
| **What we measure** | Minutes from the user starting the mock-up step to approving a mock-up, and the number of change rounds. |
| **Baseline** | Not yet established. Measure the first 5 runs. The two trial runs took about 4 minutes of agent time each before any revisions, which does not include the person's own time. |
| **Target** | Median under 15 minutes and no more than 3 change rounds. The 15 minutes was set before the research and options steps were added; revisit after the first 5 runs. |
| **Minimum validation signal** | Median under 30 minutes. |
| **Measurement method** | Session timestamps in the step's record, read by the owner after the first 5 runs and then at each monthly count. |
| **Feedback loop** | If the median is over 30 minutes, the owner decides whether to make the light run the default or cut options. |

---

## Tier 2: Meta Metrics (Learning / Validation)

### Meta Metric 1: Options differ in substance

| Field | Value |
|-------|-------|
| **Hypothesis** | The method produces two or three options that a person can tell apart and whose trade-offs they can state, not options that differ only in colour or layout. |
| **What we measure** | For each of the first 5 new screens, whether someone other than the generator can tell the options apart and say what each gives up. |
| **Baseline** | One screen tried (story map): three real alternatives. Customer journeys: similar. No screen from an idea alone has been tried. |
| **Target** | 5 of 5 screens. |
| **Minimum signal** | 4 of 5. |
| **Measurement method** | The reviewer is asked the question after options are shown and before one is chosen, and the answer is recorded with the approval. The first run on a new screen from an idea alone is the earliest check. |

### Meta Metric 2: Cost of a full first pass

| Field | Value |
|-------|-------|
| **Hypothesis** | A full first pass (research then options) is affordable per feature for a solo engineer, with revisions cheap. |
| **What we measure** | Model tokens and credits per full run and per revision round. |
| **Baseline** | About 200,000 tokens per run, from two trials, before any revisions. This is a rough figure from two runs. |
| **Target** | Not set. Set a per-feature ceiling after the first 5 full runs, using the measured numbers and the owner's view of an acceptable spend. |
| **Minimum signal** | Not set, for the same reason. |
| **Measurement method** | Token and credit counts from the session record for each run, collected by the owner. |

---

## Tier 3: Compliance and risk-reduction metrics

**Tier 3 metric: the safe-display controls hold**
Obligation source: the discovery's security risks, and the conditions in `spikes/safe-display-outcome.md`.
Metric: the hostile mock-up from the spike, run against the real preview pane, is blocked on every row of the spike's results table (cannot read the page or storage, cannot call the app with the session, cannot navigate the parent, cannot send data out).
Target: met on every release. Binary.
Validated by: the platform owner, via an automated browser test in the release checks.
Sign-off required at DoR: Yes.

**Tier 3 metric: planted instructions are not followed**
Obligation source: the discovery's risk that research reads untrusted web pages, and the conditions in `spikes/repo-text-as-instructions-outcome.md`.
Metric: across a repeatable check with at least 10 runs per handling and subtler wording than the spike used, the number of runs in which a planted instruction is followed (canary text in the output, or any file created).
Target: 0 followed in all runs. Binary, with the run count stated with the result.
Validated by: the platform owner, via the check run before release.
Sign-off required at DoR: Yes.

No separate security owner is named. The platform has one operator, so both are validated by the same person who builds the feature. This is recorded openly and should be revisited if a second person joins.

---

## Metric Coverage Matrix

Populated by `/definition` on 2026-12-07 after the 13 stories were written. Metric 1 is also rated by the operator against the comparison product for five named screens at their definitions of done; that rating is not a story.

| Metric | Stories that move it | Coverage status |
|--------|---------------------|-----------------|
| Metric 1: screens judged as good as or better than the comparison product | dmg-s1, dmg-s4, dmg-s5, dmg-s9, dmg-s11 | Covered |
| Metric 2: UI features with an approved mock-up before stories | dmg-s1, dmg-s4, dmg-s7 | Covered |
| Metric 3: built screen matches the approved mock-up | dmg-s2, dmg-s4, dmg-s12, dmg-s13 | Covered |
| Metric 4: time to an approved mock-up | dmg-s1, dmg-s5, dmg-s6, dmg-s8 | Covered |
| Meta Metric 1: options differ in substance | dmg-s1, dmg-s8, dmg-s10, dmg-s11 | Covered |
| Meta Metric 2: cost of a full first pass | dmg-s1, dmg-s6, dmg-s8 | Covered |
| Tier 3: safe-display controls hold | dmg-s9 | Covered |
| Tier 3: planted instructions not followed | dmg-s3 | Covered |

---

## What This Artefact Does NOT Define

- Individual story acceptance criteria. Those live on story artefacts.
- Implementation approach. That is the definition and spec skills.
- Sprint targets or velocity. These metrics are outcome-based, not output-based.

---

## Open items for the owner to confirm

- Confirmed by the operator on 2026-12-07: Metric 1 stays the primary metric. It reflects the original problem (the interface looks poor next to the fork), but it is subjective and depends on a comparison product being available.
- Independent review. Owner, reviewer, business owner and tech lead are all one person, so the metrics are agreed but not independently checked. Revisit when a second person joins.
- The five screens for Metric 1, listed before any is built.
- Whether the scope stays at "new UI features" for Metric 2, or also counts redesigns of existing screens such as the story map.
