# Implementation review: inner loop artefacts required at branch complete (ils-s1)

**Date:** 2026-12-17
**Reviewer:** a separate AI agent from the builder, read only; this record is the orchestrating session's summary of its reports for story ils-s1.

## First review (commit 59f2b87db): FAIL

The gate could be passed with no inner loop work: another story's record passed; any file mentioning the story counted, including the record itself; a sentence saying a step must not be skipped counted as a skip; `skills/subagent-execution` never said to save the review record.

## Second review (commit 0f5f50aa1): PASS, one item open

The findings above were closed, including the two files the owner approved adding and the restriction on which fields `gate-advance` may write. Still open: a sibling story's plan and review passed if they mentioned the story.

## Third review (commit 1221703c0): PASS

Sibling files are refused and `Skip:` lines inside fenced blocks are ignored.

## Left open

- The gate proves files and lines exist, not that the work was done.
- The web definition-of-ready confirm and `skills advance` set `branch-complete` without the gate.
- The artefact list can be edited; only pull request review catches that.
- A `Skip:` line inside an indented code block or an HTML comment still counts.
