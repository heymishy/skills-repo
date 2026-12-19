## Benefit Metric: Gates audit and tenant-configurable checks

**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md` (Approved, Hamish King, 2026-12-16)
**Date defined:** 2026-12-16
**Metric owner:** Hamish King, Platform Owner (proposed). This is an engineering-side role. The skill asks for a non-engineering owner for Tier 1 product metrics, and no one else has been named; see the open points at the end.
**Reviewers:** Hamish King, Platform Owner. No non-engineering reviewer has reviewed this artefact.

**Product context read:** `product/mission.md` success outcome 4 ("Trust the governance output": a risk or compliance stakeholder can answer, without engineering assistance, what governed an action, which standards applied, which model produced the output and whether it was validated) is the closest match, and this feature extends it from the audit trace to the rules themselves. `product/roadmap.md` has no item that names this feature; the nearest are the model evaluation capability (Phase 5) and the commercialisation track (adoption by more teams). Alignment with a roadmap priority is therefore not confirmed and is listed in the open points.

Abbreviations used below: CI (continuous integration), DoR (definition of ready), DoD (definition of done), and a tenant is an organisation or team using the platform.

---

## Tier Classification

**⚠️ META-BENEFIT FLAG:** Yes

The feature delivers user value (a sceptic, and the people who work with one, can see how the governing rules work, how they are configured and how reliable they are) and it also tests three things the team does not yet know: whether the model that judges the evaluations can be cited, whether a tenant's edit to a model-judged check can be scored fairly, and what a full refresh of the evaluations costs on current models. Those are Tier 2 meta metrics and are kept separate. The feature also adds controls (tenant editing within platform floors, a read-only view, tenant CI access) that carry governance risk, so there are Tier 3 metrics too.

The discovery's core hypothesis, that showing real numbers will persuade sceptics, is not a metric. It was dropped at discovery as unmeasurable, and nothing here claims persuasion. Metric 3 below measures the part that can be measured: whether a person who has not built the view can understand it.

Targets marked "(proposed)" were set in this single-pass run by the agent. They are starting positions for the metric owner to confirm or change, and the list is in the open points. No baseline below is invented: where a number is unknown it says how it will be established.

---

## Tier 1: Product Metrics (User Value)

### Metric 1: Checks shown with a current evaluation (primary, with Metric 3)

| Field | Value |
|-------|-------|
| **What we measure** | Of all the checks the view lists across the three layers (gate verdicts, checks inside skills, CI checks), the share that show a measured result from an evaluation run on the models and skills in use, no more than 30 days before the release date. A check with no such evaluation must show as "uncovered". The measure also counts any check that is neither covered nor labelled uncovered, which must be zero |
| **Baseline** | Not yet established. The full list of checks has not been enumerated; seven skills have a rubric (`skills/*/EVAL.md`) and the existing results are about six months old (May to June 2026). The first task is the enumeration, and the baseline is the covered share against that list before any refresh |
| **Target** | At least 90% of listed checks covered and in date at release, and 0 checks that are neither covered nor labelled uncovered (proposed) |
| **Minimum validation signal** | At least 60% covered and in date, with every other check labelled uncovered (proposed). Below that, the view mostly shows gaps and the release is held |
| **Measurement method** | A script counts the checks in the view's own data against the evaluation results and their dates. The platform owner runs it before each release and monthly after |
| **Feedback loop** | If below the minimum: hold the release and prioritise the refresh of the largest uncovered group. If between the minimum and the target: release, with the uncovered checks shown plainly, and the platform owner decides which to cover next. The count is shown in the view itself |

### Metric 2: The diagram matches what actually runs

| Field | Value |
|-------|-------|
| **What we measure** | In an audit of the diagram against the sources, the number of mismatches: a gate, check, kind (deterministic or model-judged), threshold, tenant setting or connection that the diagram shows differently from `.github/governance-gates.yml`, `src/enforcement/gate-map.js`, the skills' rubrics, the tenant's rule files or the CI configuration. Also counts any connection drawn that the rule files cannot prove |
| **Baseline** | Not applicable: the diagram does not exist. The existing pipeline visualiser (`dashboards/pipeline-viz.html`) is not audited here |
| **Target** | 0 mismatches in an audit of every gate and a sample of at least 10 model-judged checks and 5 CI checks, at release (proposed) |
| **Minimum validation signal** | 0 mismatches on gates and 0 drawn connections that cannot be proved; at most 2 mismatches in the sampled checks, each fixed before release (proposed) |
| **Measurement method** | A repeatable check script compares the view's data with the sources, and a person reads the sample against the files. The platform owner runs it at each release; the script also runs in CI so a drift fails the build |
| **Feedback loop** | Any mismatch on a gate or a drawn connection blocks the release, because a sceptic who finds one false line will reject the whole view. A sampled-check mismatch is fixed and the sample enlarged |

### Metric 3: A person who did not build it can understand the view, unaided (primary, with Metric 1)

| Field | Value |
|-------|-------|
| **What we measure** | Shown the diagram with no explanation, how many of five fixed questions a person answers correctly: which checks are deterministic and which model-judged, how a named gate is configured compared with the platform default, how reliable a named model-judged check is and when it was last measured, which checks are uncovered, and what a tenant can and cannot change |
| **Baseline** | Not yet established. The same five questions are put to the same kind of people using today's sources (the rule files and rubrics) with the first three people, before the view is built, and their scores are the baseline |
| **Target** | At least 4 of 5 questions correct for at least 4 of 5 people, none of whom built or specified the view (proposed) |
| **Minimum validation signal** | At least 3 of 5 questions correct for at least 3 of 5 people, with at least one person from outside engineering (proposed) |
| **Measurement method** | Hamish King arranges a 20-minute test with five people, at least two of them engineers who are sceptical of AI in delivery and at least one outside engineering. Each is shown the view cold and asked the five questions; the answers are scored against a key written before the test. Run once on a prototype and once before release |
| **Feedback loop** | If below the minimum, the diagram is redesigned before more is built on it. A question that most people miss is read as a design fault in the view, not a fault in the people. Results are saved with the test date |

### Metric 4: People open the view and come back (proxy for evidence being looked at)

| Field | Value |
|-------|-------|
| **What we measure** | The number of distinct signed-in people, other than the platform owner, who open the gates view, and how many of them open it again in a later week. This is a proxy: it shows the evidence is being looked at, not that anyone was persuaded |
| **Baseline** | 0: the view does not exist |
| **Target** | At least 3 distinct people other than the platform owner open it in the first 4 weeks after release, and at least 2 of them return in a later week (proposed) |
| **Minimum validation signal** | At least 1 person other than the platform owner opens it, and 1 returns (proposed) |
| **Measurement method** | The platform's page-view tracking, if it covers this view; whether it does is unconfirmed and must be checked at `/definition`. If it does not, a counter is added and its absence is recorded as a gap. Read by the platform owner at 4 and 8 weeks after release. The read-only route for people who are not platform users is counted separately where it can be |
| **Feedback loop** | If the minimum is not met at 8 weeks, the platform owner asks the people who should have used it why not (the three routes in the discovery: a link in a session, the main navigation, the read-only view) and changes the route, not the numbers |

### Metric 5: Tenants use the configurability

| Field | Value |
|-------|-------|
| **What we measure** | The number of tenants, other than the platform's own, with a rule file that differs from the platform defaults and an edit that took effect through the approval path |
| **Baseline** | 0: editing does not exist |
| **Target** | At least 1 tenant other than the platform's own, with an edit that took effect, within 8 weeks of release (proposed) |
| **Minimum validation signal** | The platform's own tenant has made an edit that went through the approval path from start to finish, to show the path works (proposed) |
| **Measurement method** | A count of tenant rule files that differ from the defaults, from the versioned rule files and the audit log. Read by the platform owner at 8 weeks after release |
| **Feedback loop** | If no tenant edits anything, the platform owner asks whether tenants want the controls, finds the friction in the edit path, and reconsiders whether tenant editing belongs in the first release. This feedback is also a test of whether the largest part of the work was worth building |

---

## Tier 2: Meta Metrics (Learning / Validation)

### Meta Metric 1: The judge's scores can be cited

| Field | Value |
|-------|-------|
| **Hypothesis** | The second model that scores the evaluations agrees with human reviewers closely enough that a sceptic can be shown its numbers. This is the discovery's assumption that the judge is reliable enough to cite |
| **What we measure** | On a sample of model-judged outputs from the refreshed evaluations (at least 30, across at least 5 skills), the share where the judge's pass or fail agrees with a human's label, with the sample, the labeller and the date saved |
| **Baseline** | Not yet established. The existing experiments do not measure it: EXP-014 (Experiment 014) tested whether the judge scores unfairly low and found no ceiling bias, and EXP-015 compared two models at the definition-of-done gate. Neither compared the judge with human labels. This corrects the discovery, which cited them as the basis |
| **Target** | At least 90% agreement, and no check whose pass or fail depends on a disagreement (proposed) |
| **Minimum signal** | At least 80% agreement, with every disagreement listed in the view's notes for that check (proposed) |
| **Measurement method** | Hamish King, or a named second person, labels the sample without seeing the judge's scores; the agreement is computed once on the refreshed run and again whenever the judge model changes |
| **Feedback loop** | Below the minimum, the view does not present the judge's numbers as reliability evidence; it shows them labelled as unverified, and the choice of judge is revisited |

### Meta Metric 2: The cost of a full refresh

| Field | Value |
|-------|-------|
| **Hypothesis** | Refreshing the evaluations against current models and skills stays cheap enough to repeat before every release |
| **What we measure** | The model API cost and the elapsed time of one full refresh of every evaluation the view depends on |
| **Baseline** | About $15 to $20 in model API cost in total for the earlier programme (about 35 experiments, over 700 runs, May to June 2026), from `workspace/experiments/EXPERIMENTS-SUMMARY.md`. A larger list of checks and current models may change that |
| **Target** | Ceiling to be set after the first full refresh; the cost and time are recorded for every refresh |
| **Minimum signal** | The first refresh completes and its cost is recorded; if it is more than 5 times the earlier programme's cost, the platform owner reviews the scope before the next one (proposed) |
| **Measurement method** | The refresh run records tokens and cost per run, summed in the saved result. Read by the platform owner |

### Meta Metric 3: A tenant's edit to a model-judged check can be scored fairly

| Field | Value |
|-------|-------|
| **Hypothesis** | Running the same test cases against a tenant's edited criteria tells an improved check from a weakened one (the discovery's assumption that an edit can be measured) |
| **What we measure** | In a test with five edits to model-judged checks written on purpose (three that tighten a check and two that weaken it), how many are classified correctly by the pass mark, which is the platform default's score on the same cases |
| **Baseline** | Not applicable: tenant editing does not exist |
| **Target** | 5 of 5 classified correctly (proposed) |
| **Minimum signal** | 4 of 5 classified correctly, and none of the weakening edits takes effect (proposed) |
| **Measurement method** | The test edits are written by the platform owner and stored with the check, so the same set can be re-run when a check's cases change. Run before release and whenever the test cases change |

---

## Tier 3: Compliance and Risk-Reduction Metrics

Tier 3 applies: the feature adds a way for a tenant to change governance, a read-only view for people who are not users, and access to a tenant's CI. These are binary controls, validated by the platform owner. There is no named compliance or security owner other than the platform owner; that is recorded in the open points.

**Tier 3 metric: tenant edits that take effect below a platform floor**
Obligation source: `product/constraints.md` constraint 2 (floors cannot be weakened)
Metric: the number of tenant edits that take effect with a value below the platform floor, across the test suite and the audit log
Target: 0, every release and every month
Validated by: the platform owner
Sign-off required at DoR: Yes

**Tier 3 metric: model-judged edits that take effect without a named approver and passing test cases**
Obligation source: constraints 3 and 4 (criteria immutable to automated agents; human approval for instruction-set changes), and the discovery's tiered approval
Metric: the number of edits to a model-judged check that take effect without a named human's approval or without passing the refreshed test cases, or that were applied by an automated agent
Target: 0
Validated by: the platform owner
Sign-off required at DoR: Yes

**Tier 3 metric: tenant CI credentials found outside the secrets store**
Obligation source: constraint 12 (credentials are structural)
Metric: the number of tenant CI credentials found in tracked files, the agent's environment or the view's data, by a scan of the repository, the build and the view's output
Target: 0
Validated by: the platform owner
Sign-off required at DoR: Yes

**Tier 3 metric: tenant rules or results exposed to the wrong person through the read-only view**
Obligation source: the isolation of tenants (cross-tenant isolation is already a zero-tolerance test in CI); the discovery's read-only route
Metric: the number of cases in a cross-tenant and unsigned-in test where the read-only view shows a tenant's rules or results to someone not entitled to see them
Target: 0, in a test repeated at least 20 times, as the existing cross-tenant isolation test does
Validated by: the platform owner
Sign-off required at DoR: Yes

---

## Metric Coverage Matrix

<!--
  Populated by the /definition skill after stories are created.
-->

| Metric | Stories that move it | Coverage status |
|--------|---------------------|-----------------|
| Metric 1: Checks shown with a current evaluation | gac-s1, gac-s7, gac-s8 | Covered |
| Metric 2: The diagram matches what actually runs | gac-s1, gac-s2, gac-s4, gac-s5, gac-s6, gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10b2a, gac-s10b2b1, gac-s10b2b2, gac-s10c1a, gac-s10c1b, gac-s10c2, gac-s10c3a, gac-s10c3b, gac-s10c4a, gac-s10c4b, gac-s13, gac-s14, gac-s17, gac-s18 | Covered |
| Metric 3: A person who did not build it can understand the view | gac-s2, gac-s3, gac-s5, gac-s9, gac-s16 | Covered |
| Metric 4: People open the view and come back | gac-s2, gac-s3, gac-s5, gac-s15, gac-s16, gac-s17 | Covered |
| Metric 5: Tenants use the configurability | gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10b2a, gac-s10b2b1, gac-s10b2b2, gac-s10c1a, gac-s10c1b, gac-s10c2, gac-s10c3a, gac-s10c3b, gac-s10c4a, gac-s10c4b, gac-s18, gac-s19, gac-s11, gac-s12, gac-s13 | Covered |
| Meta Metric 1: The judge's scores can be cited | gac-s9 | Covered |
| Meta Metric 2: The cost of a full refresh | gac-s8 | Covered |
| Meta Metric 3: A tenant's edit can be scored fairly | gac-s12 | Covered |
| Tier 3: edits below a floor | gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10b2a, gac-s10b2b1, gac-s10b2b2, gac-s10c1a, gac-s10c1b, gac-s10c2, gac-s10c3a, gac-s10c3b, gac-s10c4a, gac-s10c4b, gac-s11 | Covered |
| Tier 3: edits without approver and passing cases | gac-s12 | Covered |
| Tier 3: credentials outside the secrets store | gac-s14 | Covered |
| Tier 3: exposure through the read-only view | gac-s15, gac-s16 | Covered |

---

## Open points for the metric owner

1. **Proposed targets.** The numeric targets and minimum signals marked "(proposed)" were set by the agent in a single pass and have not been agreed with you. They are: Metric 1 (90% and 60%), Metric 2 (0 mismatches, a sample of 10 and 5), Metric 3 (4 of 5 for 4 of 5 people; 3 of 5 for 3 of 5), Metric 4 (3 people, 2 returning; minimum 1 and 1), Metric 5 (1 other tenant in 8 weeks), Meta Metric 1 (90% and 80%), Meta Metric 2 (the 5 times cost review line), Meta Metric 3 (5 of 5 and 4 of 5).
2. **No non-engineering owner or reviewer.** Tier 1 product metrics should have a non-engineering owner and at least one reviewer from outside engineering. Neither exists. The discovery already noted this. It may raise a governance block at DoR, and Metric 3 needs at least one non-engineering participant in any case.
3. **The judge baseline is unknown.** Meta Metric 1 shows the discovery's reliance on EXP-014 and EXP-015 does not hold for agreement with human labels. Until Meta Metric 1 is measured, the view should not present the judge's numbers as reliability evidence.
4. **Page-view tracking.** Whether the platform's tracking covers the new view, and the read-only route, is unconfirmed (Metric 4).
5. **Roadmap alignment** is not confirmed; no roadmap item names this feature.
6. **The eight assumptions** in the discovery are still unconfirmed and several affect these metrics: the complete check list (Metric 1), the per-tenant CI credential design (Tier 3 credentials), the read-only access mechanism (Tier 3 exposure), and the measurability of an edit (Meta Metric 3).

---

## What This Artefact Does NOT Define

- Individual story acceptance criteria — those live on story artefacts
- Implementation approach — that is the definition and spec skills
- Sprint targets or velocity — these metrics are outcome-based, not output-based
- Whether sceptics are persuaded — the core hypothesis stays unmeasured, as decided at discovery
