# Owner confirmations for the status view stories (gac-s5a, gac-s5b, gac-s17a, gac-s17b)

**Date:** 2026-12-21
**Written by:** Claude Code (AI assistant), from the refresh the owner asked for on 2026-12-21 ("Yes, refresh both").
**Status:** none of these has been answered. Each story and its definition of ready assume the recommendation. Nothing here blocks a build; items marked "changes the story" would change acceptance criteria if answered the other way.

Terms: AC means acceptance criterion; DoR means definition of ready; ADR means architecture decision record.

## Why gac-s5 and gac-s17 were split

Both predate the gates view. Re-read against master on 2026-12-21, each was too large to build in one sitting and each mixed independent parts, so they were split (the old stories stay in the folder, marked superseded):

| Old story | New stories | What each holds |
|-----------|-------------|-----------------|
| gac-s5 (5 ACs, complexity 3) | gac-s5a (11 ACs) | The page `/gates/work/<journey id>`: every stage of the picture with a state phrase decided from recorded evidence, the checks and the rule file in force, tenant isolation, unreadable results |
| | gac-s5b (9 ACs) | The marks on the picture, selecting a gate on the page, and the link from every stage screen (three navigator bars and the page after a confirm) |
| gac-s17 (6 ACs, complexity 3) | gac-s17a (10 ACs) | Recording each check's result in the repository's state file when the command line passes a gate |
| | gac-s17b (10 ACs) | Listing a connected repository's work from its state file and opening it on the status page |

Build order: gac-s5a, then gac-s5b and gac-s17a (independent of each other), then gac-s17b.

## What changed since the old stories were written (and what is already built)

- Built and not repeated: the gates view and its picture (gac-s2), the gate panel, gate addresses and the link from a failed definition of ready to its gate (gac-s3, including its AC6), recorded results with the rule file in force (gac-s4, gac-s10b2a), the settings block and the wording `recorded before rule files existed` (gac-s10c4a, gac-s10c4b).
- Dropped as not applicable: the old gac-s5 AC4 (short track reads review as not applicable). A web journey has no track; only the state file has one. The criterion moved to gac-s17b.
- Corrected: "passed stage" in the old gac-s5 AC2 and AC3. In the web, a stage is recorded complete before its checks run and a blocked definition of ready still leaves the stage complete. A stage is called passed only from its recorded results (ADR-002).
- Corrected: the old gac-s17 AC1 said results are saved when checks run from the command line. A failed `gate-advance` leaves the state file untouched (an acceptance criterion of gac-s10c1b), so only a passing gate can record.
- Found: the reader for a connected repository's state file already exists (`fetchPipelineState`, with a fallback for files over 1 MB, used by the product page). gac-s17b reuses it and adds a time limit, safe parsing and named failures. There is no stored repository token on this platform: "reuse the connected repository token" means the signed-in person's own token, as the rule file reader uses.
- Found: `requireJourneyAccess` lets any signed-in person open a journey that has no owner, whatever its organisation. gac-s5a adds its own organisation check so the "another organisation sees nothing" criterion holds.
- Found: the three stage navigator bars are separate copies in `routes/journey.js` (two) and `routes/skills.js` (one). gac-s5b adds one helper and calls it from all of them.
- Found: this platform's own state file has no `discoveryStatus` on 324 of 419 features and a `benefitMetricStatus` on 9, so most real work will read `Not recorded as passed` for early stages. That is the honest result under ADR-002, not a defect.

## Questions, each with a recommendation

**C1 (changes gac-s17a): record only when the command line passes a gate?** A failing `gate-advance` does not touch the state file today and several merged stories assert that. Recording failures would need a second write on failure. Recommendation: record passes only; the status page then shows what a passing advance recorded and nothing about failed attempts. Alternative: a later story that also records failures (it changes the "state file is unchanged" rule).

**C2 (changes gac-s17a): where and how much?** Recommendation: one small object `gateChecks` on the story's own entry, newest run for each gate only (git history keeps earlier runs). This adds lines only to the story's own entry (no shared line, so no new merge conflict hotspot) and bounds the file's growth. Alternatives: a history list on the story (the 2.4 MB platform file grows quickly), or a separate results file per feature (an extra read for the status page; no conflicts in the state file).

**C3 (changes gac-s17a): who is the actor on the command line?** Recommendation: the operating system user name of whoever runs the command (`unknown` if it cannot be read). It is not a full name or an email address (the schema forbids those in sign-off fields). Alternative: a configured GitHub login in `.github/context.yml`.

**C4 (changes gac-s17b): the evidence each stage needs when the status comes from a state file.** The table is in the story: discovery from `discoveryStatus` `approved` or `complete`; benefit metric from `benefitMetricStatus` `active`; definition from `storyCount` of at least 1; review from `reviewStatus` `passed`; test plan from `testPlan.status` `written` or `all-passing`; definition of ready from `dorStatus` `signed-off`; verify from `verifyStatus` `passed`; branch complete from `prStatus` `draft`, `open` or `merged`; definition of done from `dodStatus` `complete`. Anything else reads `Not recorded as passed`. Recommendation: accept the table. Please look at whether `complete` counts for discovery and whether `draft` counts for branch complete.

**C5 (changes gac-s17b): a short cache of the state file?** Reading and parsing a 2.4 MB file on every page view may exceed the 2 second target. Recommendation: do not add a cache now; the verification script times it on staging (scenario 8) and a follow-up story adds a 60 second per-person memory if the time is over 2 seconds.

**C6 (classification, gac-s17b AC10): the layout criterion.** Recommendation: record a risk (RISK-ACCEPT in `decisions.md`, a manual step in the verification script, and a post-deployment action) because the list uses the same list markup and styles that gac-s5a covers with an automated test at 390, 768 and 769 pixels. Alternative: one more automated spec for gac-s17b (about a day more).

**C7 (classification, gac-s5a AC11 and gac-s5b AC9): the layout criteria.** Recommendation: automated browser specs that render the real page functions with made-up data into a fixture page (the pattern of gac-s2 and gac-s10c4b), each listed once in `tests/e2e/capability-matrix.json`, plus your own manual 768 pixel review as for the earlier gates screens (a pending item that is not new). No screenshot baselines (only Windows baselines exist in this repository).

**C8 (changes gac-s5a and gac-s17b): who may open a status page?** Recommendation: any signed-in person of the same organisation, viewers included, as for the gates view (outsiders stay parked: gac-s15 and gac-s16).

**C9 (changes gac-s5a): wording `Passed, checks not recorded`.** The story keeps your approved wording. Recommendation: keep it, but know the edge: a stage confirmed with a failing check whose results could not be saved also reads this (the person was told at the time, gac-s4 AC4). Alternative wording `Confirmed, checks not recorded`, which is more exact for the web.

**C10: the address of the page.** gac-s5a puts it at `/gates/work/<journey id>`, a separate path, so the existing gates view's handler and its many tests stay untouched. The design file said "the same picture"; it is the same picture on a different address. Recommendation: accept. Alternative: `/gates?work=<id>` (a larger change to a heavily tested handler).

## Decision log text for the owner to confirm (not yet in `decisions.md`)

On 2026-12-21 the old gac-s5 and gac-s17 were refreshed and split into gac-s5a, gac-s5b, gac-s17a and gac-s17b; the old stories are marked superseded. This file holds the questions. The decisions log was not edited by this work to avoid a merge conflict with other agents appending to it; the orchestrator adds the entry.
