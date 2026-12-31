# Spike Outcome: what good looks like in skill evaluation

**Opened:** 2026-12-31 | **Scope:** thorough
**Done condition met:** Partially. Eval practice is well sourced; discovery and specification benchmarks are thin.

## Outcome: REDESIGN

Keep the corpus and harness. Change what counts as evidence: today no score has been compared with a person's judgement, and no run shows that a skill helps.

## Practice compared with ours

| Practice (source) | Ours today | Gap |
|---|---|---|
| Calibrate the judge against domain experts, and report true-positive and true-negative rates, not raw agreement [1][3][4] | Tool exists (gac-s9b); `governance/judge-labels.jsonl` and `eval-results.jsonl` are empty | Largest |
| Compare with the skill and without it [2] | The skill is always the system prompt | Large |
| A task is good if two experts would reach the same pass or fail; give each a reference solution; a 0% pass rate often means a broken task [1] | No reference solutions; EXP-043 found broken tasks | Large |
| Read transcripts before trusting scores [1][4] | Occasional | Medium |
| Several trials; all-trials-pass for consistency [1] | One trial | Medium |
| Code checks where a rule can decide; a judge for the rest [1][4] | Two structural gates only | Medium |
| One judge per failure mode, binary (Hamel [3][4]); Anthropic [1] allows graded dimensions but one isolated judge each | One call scoring 5 to 7 weighted dimensions | Medium. The sources differ on binary; both separate the judges |
| Draw cases from real failures, 20 to 50 to start [1] | Synthetic, 5 to 18 per skill | Medium |
| Balance should-do and should-not-do cases [1] | Partly (clean and planted cases) | Small |
| Retire or harden saturated evals [1][4] | No rule | Small |

## Product discovery

Cagan names four risks discovery must address: value, usability, feasibility, business viability [5]. Our discovery rubric scores problem framing, persona, MVP bound, out of scope, assumptions, success measures and constraints.

| Risk | What our rubric asks |
|---|---|
| Value | A stated problem and persona. Nothing asks what evidence shows anyone wants it solved |
| Usability | Nothing |
| Feasibility | Constraints only (weight 0.05) |
| Business viability | Constraints only |

A rubric over a document cannot show that discovery happened, only that the write-up is well formed. A candidate addition: does the document separate what is evidenced from what is assumed, and name the riskiest assumption and how to test it.

## Product specifications and stories

ISO/IEC/IEEE 29148 lists characteristics of a good requirement: unambiguous, singular, complete, verifiable, appropriate, conforming (judged from the text), and correct, feasible, necessary (need project knowledge) [6, search summary]. The Quality User Story framework adds story-level criteria such as atomic, minimal, problem-oriented and unique [6]. Our review skill checks verifiable and complete well; it has no explicit check for unambiguous, singular or necessary. These are a ready external benchmark for review and definition.

## Related research (search summaries only, not read; check before citing)

- Models often fail to ask good clarifying questions [7][8]. Our sweep leaves the discovery clarification cases out, so we do not measure this.
- One study found comparing two outputs recovered expert quality ordering better than rubric scores, on legal tasks [9].
- No benchmark for product requirement documents turned up in the one search made. That does not show none exists.

## Recommended order

1. Label 30 to 60 outputs by hand and compare with the judge. The existing tool samples only from `eval-refresh` results, which need an API key, so it first needs to accept sweep run files. Hamel suggests about 100 labels per failure mode [3], so this first pass is indicative only.
2. Run the outer and inner loop skills with and without the skill on the same cases.
3. Write a reference answer per case as part of cgm-s4, reviewed by a person.
4. Turn each rubric dimension that code can decide into a code check; split the rest into binary questions.
5. Three trials for any result used for routing.
6. Add the discovery and requirement criteria above, after step 1, so new criteria are not stacked on an unchecked judge.

## What remains unknown

Whether our judge agrees with a person. Whether any skill beats no skill. Which of the specification criteria predict rework in delivery; our own definition-of-done and trace records could be used to test that.

## Sources

1. Read: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
2. Read: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
3. Read in part (rest summarised): https://hamel.dev/blog/posts/llm-judge/index.html
4. Read in part (end not read): https://hamel.dev/blog/posts/evals-faq/
5. Read: https://www.svpg.com/four-big-risks/
6. Search summary: https://arxiv.org/pdf/2403.09442 and https://moodle.insa-toulouse.fr/pluginfile.php/121422/mod_folder/content/0/INCOSE%20Guide%20for%20Writing%20Requirements.pdf
7. Search summary: https://arxiv.org/pdf/2607.00711
8. Search summary: https://arxiv.org/pdf/2405.12063
9. Search summary: https://www.alphaxiv.org/abs/2605.25240

## Addendum: delivery history as a benchmark

Raised after close. The repo holds about 950 stories with artefact chains and outcomes, which could give real reference examples and a test of which spec properties predict rework (story cgm-s6). This answers part of "what remains unknown". Token counts per story were not found in the repo.
