# Spike outcome: are UX and CX adequately catered for in the outer and inner loops?

**Date:** 2026-12-06
**Type:** 3 (design decision)
**Question:** Do the outer and inner loops adequately cater for strong design, and if not, what should change?
**Process note:** The question, scope and done condition were inferred from the operator's request and written down after the investigation, not confirmed beforehand as `/spike` requires. The operator confirmed only: start the spike, skip the enterprise fork, run the UI locally.
**Done condition:** Evidence of the current UI state, a stage-by-stage gap analysis, and recommended changes.
**Out of scope:** The enterprise fork; implementing any change.

## Outcome: REDESIGN (proposed, awaiting operator decision)

The loops do not adequately cater for design. Change `/design`, `/review`, `/definition-of-ready`, the inner-loop verification and `/definition-of-done` for stories that touch the user interface, and fix the broken screens first. Findings and recommendations are in `../research/ux-cx-research-report.md`.

## Still unknown

Enterprise fork comparison, database-backed pages, light theme, keyboard and screen reader behaviour, and any real user's experience.

## Not done

No `/decisions` entry, no `pipeline-state.json` update (there is no registered feature for this spike yet), and nothing committed.
