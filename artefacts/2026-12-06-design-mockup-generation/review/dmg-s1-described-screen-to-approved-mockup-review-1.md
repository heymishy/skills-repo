# Review Report: Take a described screen to an approved mock-up with a standalone preview — Run 1

**Story reference:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s1-described-screen-to-approved-mockup.md`
**Date:** 2026-12-07
**Categories run:** A (Traceability), B (Scope discipline), C (AC quality), D (Completeness), E (Architecture compliance), F, G and H (fixture hygiene: N/A, no test file that requires the journey, skills or journeys routes is in scope)
**Outcome:** PASS

---

## HIGH findings — must resolve before /test-plan

None.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** E (Architecture compliance), C (AC quality) — The security note "the standalone file carries its own fonts and images and makes no network request" is an NFR with no acceptance criterion behind it. AC6 says "no outside dependencies", which is a statement about the file's contents, not a control. The safe-display recipe from the spike (a content security policy with no network sources) is built into the preview pane by dmg-s9, but nothing in this story puts the same policy into the standalone file, which a person opens straight in a browser. A generated script in that file could still request a network address.
  Risk if proceeding: the first route to a preview, the one every user has until dmg-s9 lands, is the one without the control.
  Fix: add an AC that the standalone file carries the same policy as the pane, and say where the single source for it lives. ADR-028 (one canonical builder) is not referenced in this story, yet dmg-s9 and dmg-s13 both rely on one source shared with this file. A skill written in prose cannot import code from `src/web-ui/`, so the practical option is a small template file under `templates/` that the skill tells the agent to copy and the pane's builder reads or is tested against.
  To acknowledge: run /decisions, category RISK-ACCEPT.

- **[1-M2]** C (AC quality) — AC9: "it asks someone other than the generator whether they can tell the options apart and say what each gives up, and the answer is saved with the approval". The persona is a solo engineer, and the benefit metric says the owner, reviewer and builder are one person. The AC does not say what is recorded when no second person exists, so it cannot be tested in the case that applies today.
  Risk if proceeding: Meta Metric 1 is recorded as if independently checked when it is the generator's own judgement.
  Fix: say who answers (the user, as someone other than the model that generated the options), and add that the record states whether the answerer was also the author of the feature.

- **[1-M3]** B (Scope discipline) — The out-of-scope section says "This story's own text handling is minimal until dmg-s3 lands, so it must not ship alone to users." That is a release constraint, but it lives only in prose. The story's own Dependencies section lists dmg-s3 as downstream, not as a condition of release.
  Risk if proceeding: dmg-s1 merges and ships on its own, and the step reads untrusted web pages with none of dmg-s3's handling.
  Fix: record the release rule at epic level (dmg-s1 to dmg-s3 ship together) or add it to this story's dependencies as "release gate: dmg-s3".

- **[1-M4]** C (AC quality) — Cross-cutting, raised here once for all skill-instruction stories (dmg-s1 to dmg-s8, dmg-s10 to dmg-s12). The ACs describe what an agent does when it follows a SKILL.md ("the step reads", "it states in chat", "it asks"). The repo's skill-contract checks cover the text of a skill, not an agent's behaviour, and the story names no way to verify the behaviour.
  Risk if proceeding: the test plan has nothing to run, and the ACs end up verified by reading the skill text.
  Fix: decide at test-plan how behaviour is checked (for example a recorded fixture run of the step against a small sample feature, with a checklist of expected outputs) and say so in the epic. One decision covers all the stories.

---

## LOW findings — note for retrospective

- **[1-L1]** A (Traceability) — The coverage matrix lists dmg-s1 under Metric 1, Metric 2, Metric 4, Meta Metric 1 and Meta Metric 2. The story's Benefit Linkage names only Metric 2 and Meta Metric 1, and its "so that" adds Metric 1. Align the field with the matrix (the time and cost records are dmg-s8's work, so the matrix row for Metric 4 and Meta Metric 2 may be the one to change).
- **[1-L2]** D (Completeness) — The story has 10 ACs and covers reading, research, options, preview, revision, approval and the reviewer question. Complexity is rated 2. It is the walking skeleton by design, but a rating of 3 would match the amount of ground it covers.

---

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS |
| Scope integrity | 3 | PASS |
| AC quality | 3 | PASS |
| Completeness | 4 | PASS |
| Architecture compliance (E) | 3 | PASS |
| F, G, H fixture hygiene | 5 | N/A |

## Summary

0 HIGH, 4 MEDIUM, 2 LOW across 1 story.
**Outcome:** PASS — no HIGH finding. The four MEDIUM findings are real gaps (a control missing from the standalone route, an untestable reviewer question, an unrecorded release rule and an unspecified verification method), so address 1-M1 and 1-M4 before /test-plan.
