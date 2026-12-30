# Story cgm-s6: a quality benchmark from delivery history (not yet started)

Raised by the operator on 2026-12-31: use the repo's own history of outer loop artefacts, and what each story cost in the inner loop, to inform what good looks like.

## What is recorded (checked 2026-12-31)

| Data | Amount |
|------|--------|
| Stories in pipeline state | 951, of which 838 reached or recorded definition of done and 550 have a pull request |
| Artefact files | 1,106 stories, 975 reviews, 889 definitions of done |
| Story ids in commit subjects | 585, of which 523 appear in more than one commit |
| Stage timings (`.github/pipeline-timings.jsonl`) | 115 records, 35 stories, durations only, from 2026-11-11 |
| Token counts per story | None found in the repo. The web UI sends token use to PostHog for its own sessions; local Claude session logs hold usage |

## Proposed approach

For each delivered story, join its artefact chain to outcomes that happened afterwards: review reruns and HIGH findings, definition-of-done deviations, later fix stories on the same feature, commits per story, and tokens where they can be recovered. Take the clearest good and poor chains as reference examples for judge calibration and hand labelling, and test which artefact properties predict rework.

## Cautions

Review and done verdicts came from the skills being evaluated, so they are not independent evidence; later fixes and human corrections are better. Harder stories cost more whatever their artefacts, so compare within similar complexity. Early and recent stories followed different skill versions.

## Needs before a test plan

Where the operator's token figures live, and acceptance criteria.

## First slice (operator, 2026-12-31): token counts per story from local session logs

- AC1 (Acceptance Criterion 1): a single script with no dependencies reads Claude Code session logs, including subagent logs, and writes one CSV row per feature, story, model and date.
- AC2: a reply logged on several lines is counted once.
- AC3: a row says how it was attributed: branch or worktree name, else the artefact last touched in the session, else none.
- AC4: the output holds no message text, tool input or file path.
- AC5: only sessions from the named repository folder are counted.
