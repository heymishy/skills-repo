# Owner questions for sarm-s1 and sarm-s2, with recommended answers

**Date:** 2026-12-23
**Story reference:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s1.md

None of these blocks sarm-s1. Questions 3 to 5 decide what sarm-s2 contains. Nothing here has been answered; each recommendation is the author's, not a decision.

## 1. Should the loader read the archive file only when a lookup misses?

Recommendation: yes. A lookup that finds its feature in the active file (the common case after archiving, about 1 MB) never parses the archive file (about 1.8 MB and growing); a miss reads it once. `loadMerged` exists for the few whole-state readers (reports, trace validation) that need everything. This is what sarm-s1 builds (AC1 and its read-count test).

## 2. Does the web reader for connected repositories (`src/web-ui/modules/repo-work.js`) need the archive?

Recommendation: no, it stays out of scope. It reads each connected repository's own state file through the GitHub contents adapter, and its purpose is work in progress, which archived (finished) features are not. One related file does need a change in sarm-s2: the local-first wiring in `src/web-ui/server.js` (about line 1790) returns this checkout's active file for the feature list and for connected-repository lookups when run locally; that local branch should return the merged view so the local web pages (playback, artefact trace, feature pages) still find archived features. The connected repository's own archive file, if it has one, is not read.

## 3. How should archived features appear in dashboards and lists?

Recommendation: hidden from boards and lists of active work (the kanban view, the feature picker, the status report body, the dashboards in `dashboards/`), but always resolvable by slug (playback, artefact trace, feature detail pages, `validate`, `trace-report`). The status report could carry one line, "N features archived". A visible "include archived" switch on the boards is a later, separate story. Why: the point of archiving is a short active list; the lookup fix is about not breaking direct links and tools. The seven dashboard and report files in the inventory are marked "decision" until you answer. If you want archived features drawn on the dashboards, say so now, because the dashboards are browser pages that fetch one file by URL and would need a second fetch and a merge.

## 4. Should `bin/skills advance` (and `gate-advance`, `init`) refuse, or un-archive, when asked to change an archived feature?

Recommendation: refuse, with a clear message ("feature X is archived; its record lives in the archive file; restore it before changing it") and exit 8, and make `init` refuse a slug that exists in the archive (otherwise the same slug is created twice and `mergeState` then treats the active copy as a partial archive). Do not un-archive silently: a write that moves data between two files is exactly the kind of change that should be an explicit, separate tool. If a restore tool is wanted (for a feature reopened after a defect), it is a small separate story. Related: the amber features archived in the trial are the ones most likely to need reopening, so it is worth deciding before the archive is merged.

## 5. In what order should the archive and the readers land?

Recommendation: sarm-s1, then sarm-s2, then merge the archive of the rest. The 152 plus 120 plus 5 features already on the trial branch already break five tests; the further 130 will break more. Merging the archive first would leave master red until sarm-s2 is done. If you need the file under 1 MB sooner, the alternative is to archive in tranches, each merged only when its readers are converted, but the guard and the loader should come first either way.

## 6. Should the state integrity script and the trace checks cover archived features?

Recommendation: `scripts/validate-trace.sh` and `.ps1` must use the merged view for their track and stage map (a short-track archived folder has no discovery file and would otherwise fail the hard discovery check; this is a must-change reader, in sarm-s2). The other trace checks (test plan coverage, blockers, schema validity) can stay on the active file. `scripts/check-pipeline-state-integrity.js` should additionally validate the archive file once so a damaged archive is caught, but not recheck every archived story's counts (they were green when archived). This changes only what is read, not what is judged.

## 7. Registration of this feature folder

The folder `artefacts/2026-12-23-state-archive-reader-merge/` has no discovery file (short track). To pass the hard discovery check in trace validation, register the feature in the pipeline state file with `track: short` (the same way the other short-track features are registered) in the same push as the artefacts; the alternative, adding it to `reference_dirs` in `.github/trace-validation.yml`, is wrong because it is a real story. Recommendation: register it; the commands are in the closing report.

## 8. The assurance gate workflow

`.github/workflows/assurance-gate.yml` has about five inline lookups that read the active file. A workflow is not named in the platform change policy list, but it is infrastructure; the sarm-s2 contract gives it its own row. Recommendation: treat it as policy-governed (pull request, your review), and convert it by calling a small script that uses the loader, so the workflow YAML stays free of lookup logic.

## Owner decisions already given (recorded for sarm-s2, 2026-12-23)

Questions 1 to 6 were answered "as recommended" in the sarm-s1 sign-off (see `dor/sarm-s1-dor.md`): the archive file is loaded lazily, only on a miss; the connected-repository reader is out of scope; archived features are hidden from boards and lists but resolvable by slug; `advance`, `gate-advance` and `init` refuse on an archived feature and never silently un-archive; the order is sarm-s1, sarm-s2, then the archive merge; trace validation uses the merged view and the integrity script validates the archive file. Question 7 (registration as short track) is done for this feature folder.

## 8 (restated for the owner). How should `.github/workflows/assurance-gate.yml` be changed?

Status: open. This is the only question that holds part of sarm-s2 (AC8 and its contract row).

What the file does today: it reads `.github/pipeline-state.json` inline in five places (the regulated flag, the branch-name to slug step, the auto-resolve step, the failure-path read and the story load), so after the further features are archived it would look up an archived feature, find nothing and resolve the wrong or an empty slug.

Options: (A) leave the workflow alone and keep archived features resolvable by moving nothing, which is not possible once the archive is merged; (B) edit the five inline lookups in place to read both files; (C) add one small script `scripts/ci-state-lookup.js` that uses the shared loader and make each step call it, so the workflow carries no lookup logic and the merge rule has one owner.

Recommendation: option C, treated as policy-governed: it goes in the same pull request as the rest of sarm-s2 (or in sarm-s2c if you split), reviewed by you, with no other change to the workflow (permissions, triggers and the two-workflow pattern of ADR-009 and ADR-010 stay as they are). The assurance gate is a required check, so the verification script's scenario 9 requires the check to run green on the pull request before merge.

Answer needed from the owner: C as recommended (yes or no), and whether the workflow change goes in the same pull request or in a separate one.

## 9. Should sarm-s2 be built as one story or split?

Recommendation: split into sarm-s2a (the `findFeature` helper, the `src/` and web readers, the `server.js` branch, the guard register: AC1 to AC3, AC10, AC12), sarm-s2b (refusals, integrity script, trace validation: AC4 to AC6, AC9) and sarm-s2c (the CI script, the workflow and the converted tests: AC7, AC8, AC11), each with its own pull request, so a failure in the largest group does not hold the rest and the workflow change (question 8) can wait without holding the other two. The story is written whole so you can sign it whole or split it; the acceptance criteria and tests already divide along these lines.

## Answers received (2026-12-23, to questions put by the orchestrator)

Question 8 (the assurance gate workflow): answered "Small script, separate PR (Recommended)". `scripts/ci-state-lookup.js` is built on the loader, each of the five workflow steps calls it, there is no other workflow change, the owner reviews it as a policy-governed file, the assurance gate check must run green on the pull request, and the workflow change ships with sarm-s2c in its own pull request, not bundled with sarm-s2a or sarm-s2b. Status: answered; the held acceptance criterion is released (AC2 of sarm-s2c).

Question 9 (how to cut sarm-s2): answered "Split in three (Recommended)": sarm-s2a (helper, `src/` readers, the `server.js` branch, lists and the guard register), sarm-s2b (refusals, integrity script, trace validation) and sarm-s2c (CI script, assurance gate workflow, converted tests). Build order sarm-s2a, sarm-s2b, sarm-s2c. Status: answered; the three stories replace the single sarm-s2 (Decision 11 has the division of the guard register between them).
