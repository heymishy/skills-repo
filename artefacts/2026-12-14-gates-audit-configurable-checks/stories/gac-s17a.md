## Story: Record each check's result in the repository when the command line passes a stage

**Story ID:** gac-s17a
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e2-see-what-was-applied.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [enforcement]
**Supersedes (part of):** gac-s17 (split on 2026-12-21 into gac-s17a and gac-s17b; see `reference/gac-s5-s17-owner-confirmations.md`)

## User Story

As a **sceptical lead engineer**,
I want to **have the command line save, in my own repository, each check's result when it passes a stage**,
So that **the status page can later show what ran for work I did without the web interface, from a record and not from the stage's name**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs)
**How:** gac-s4 records every web check result, but the command line records nothing about which checks ran. Without this the status page can only say `Passed, checks not recorded` for command line work.

## What changed since gac-s17 was written (re-read against master on 2026-12-21)

- **Built since:** each validator now reports a result for every check (`checks`, gac-s4: names are stable; results are `pass`, `fail` or `not-run`), the command line reads the working copy rule file and prints the hash it judged (gac-s10c1b, `src/enforcement/working-copy-rules.js`), and `gate-advance` refuses writes outside its gate's own fields (`GATE_WRITES`).
- **Corrected, important:** the old AC1 said results are saved "when rule checks are run from the command line for a stage". `bin/skills validate` only prints; `gate-advance` runs the validator and, when it fails, leaves the state file untouched (an acceptance criterion of gac-s10c1b and of several older stories). A failed command line check therefore has no place to be recorded without breaking that rule. This story records only when the gate passes and the stage advances; a failed run records nothing, exactly as today. The status page (gac-s17b) shows what the recorded passes say and says nothing about failed attempts. The owner is asked to confirm (owner confirmation C1).
- **Dropped:** the old AC2 to AC5 (listing, reading and tenant isolation) are gac-s17b; the old AC3 (`passed, checks not recorded`) is gac-s5a AC5 and gac-s17b.
- **New fact:** the platform's own `pipeline-state.json` is 2.4 million bytes and is the hotspot for merge conflicts when stories advance in parallel (`pcr-s1` scoped writes to the story's own fields for this reason). The record is therefore one small object on the story's own entry, only the newest run for each gate, so it adds to the story's lines and to no shared line, and the file's growth is bounded (about 8 gates times the checks of each, 6 to 10).
- **Two places claim the opposite today and must be changed with this story so they stay true:** `routes/gates.js` (the Limits list: "The command gate-advance writes only the fields of the gate named, plus stage, health, blocker and date") and the check list entry `A gate writes only its own fields` in `governance/check-list.json`, with the assertion in `tests/check-gac-s2-gates-view.js` (AC2 and the Limits text test) that quotes that sentence.

## Architecture Constraints

- ADR-013: the per-check results are the ones the shared validators return; the command line adds none and decides none. The same `validate()` gives the web and the command line the same list for the same artefact (gac-s4 AC5); a test compares the two.
- ADR-003 (schema first): the new field is added to `.github/pipeline-state.schema.json` before any code writes it, in both places a story shape is defined (`features[].stories[]` and `features[].epics[].stories[]`), and `node scripts/check-pipeline-state-integrity.js` passes.
- Harness rule (CLAUDE.md, `skills advance`): the record is written through the same module as `advance` (`src/enforcement/cli-advance.js`), by a new exported function that reuses `findStory`, the prototype-name guard (`__proto__`, `constructor`, `prototype`) and the temporary-file-then-rename write; it is not a hand edit of the JSON by any other path.
- Scoped writes (`pcr-s1`): the function changes only `story.gateChecks[<gate>]` of the one story, and never bumps `feature.updatedAt` or any other story.
- The record (one object for each gate on the story entry; an example): `gateChecks: { "definition-complete": { "ranAt": "2026-12-21T10:15:00.000Z", "ruleVersion": "ab12cd34ef56", "actor": "alice", "ruleFile": { "source": "working-copy", "hash": "none" }, "checks": [ { "name": "ac-count", "result": "pass" } ] } }`. `ruleVersion` is the first 12 hex characters of the SHA-256 of `src/enforcement/cli-outer-loop.js` with line endings normalised, the same value the web saves (`ruleVersionOf` in `modules/gate-check-results.js`); `ruleFile` is present only for the gates that read the working copy rule file (`definition-complete`, `dor-signed-off`, `definition-of-ready`) and holds `none` or the hash the command printed. The key is the gate name as given to the command.
- MC-SEC-01 and untrusted input: the actor is cut to 100 characters and control characters are removed; check names come from the validator's fixed lists; nothing from the artefact's text is stored.
- ADR-020 and ADR-012 are not involved: no network call is made.
- Touchpoints: `.github/pipeline-state.schema.json`, `src/enforcement/cli-advance.js` (new exported `recordGateChecks`), `src/enforcement/cli-gate-advance.js` (one call after a successful advance), `src/enforcement/working-copy-rules.js` (return the hash it judged; no change to what it prints), `src/web-ui/routes/gates.js` (one sentence in Limits), `governance/check-list.json` (one note), `tests/check-gac-s2-gates-view.js` (the quoted sentence), `tests/check-gac-s17a-record-checks.js` (new).

## Dependencies

- **Upstream:** gac-s4, gac-s10c1b, gac-s10a2 (all merged).
- **Downstream:** gac-s17b (reads this record; works without it and says `Passed, checks not recorded`).

## Acceptance Criteria

**AC1:** Given the pipeline state schema, When a story entry holds `gateChecks` as described (each gate holds `ranAt` as a date-time, `ruleVersion`, `actor`, optional `ruleFile` and `checks` whose results are only `pass`, `fail` or `not-run`, with no other properties), Then the schema and `node scripts/check-pipeline-state-integrity.js` accept it in both story shapes, and reject a result `passed` and an unknown property.

**AC2:** Given a story and an artefact that passes a gate, When `gate-advance` runs, Then the story's `gateChecks[<gate>]` holds one entry for each check the validator reported, in the validator's order, with its name and its result, the time, the rule version, the actor (the operating system user name of the person running the command, from `os.userInfo().username`, or `unknown` when it cannot be read; owner confirmation C3) and (for the three threshold gates) the rule file, and every other field of the state file equals what `advance` alone writes for the same call (a test computes the expected state by applying `advance` to a copy).

**AC3:** Given a check that does not apply to the artefact (the validator reports `not-run`), When the gate passes, Then it is recorded as `not-run` and never as `pass`.

**AC4:** Given an artefact that fails a gate, or a gate refused before it runs (order, fields, a rule file that cannot be read), When `gate-advance` runs, Then nothing is recorded, the state file is byte for byte what it was, and the exit code, streams and messages are exactly what they were before this story.

**AC5:** Given the same artefact checked by `validate()` and by `gate-advance`, When the gate passes, Then the recorded names and results equal `validate()`'s per-check list for it, and the recorded `ruleVersion` equals `ruleVersionOf` of the same validator file as the web computes it.

**AC6:** Given a gate that is run again, When it passes, Then only that gate's entry is replaced; the entries of other gates, every other field of the story, every other story and `feature.updatedAt` are unchanged.

**AC7:** Given writing the record fails (the state file cannot be replaced), When `gate-advance` finishes, Then the exit code is what the advance gave, the advance's own write stays, and the stderr text ends with the line `Check results were not recorded: the state file could not be written.`; and given the state file was changed to something that is not valid JSON between the advance and the record, the same line ends `the state file could not be read.` and the exit code is unchanged.

**AC8:** Given `bin/skills advance` and `bin/skills validate` (no gate crossing), When they run, Then they record nothing.

**AC9:** Given the Limits text on the gates view and the check list note, When they are read, Then they say that a gate writes its own fields and, on a pass, the record of its checks (`gateChecks`), and the test that quoted the old sentence quotes the new one; no other cited line in `governance/check-list.json` moves (the check list tests pass).

**AC10:** Given an actor name containing markup, control characters or more than 100 characters, and a story id such as `__proto__`, When the record is written, Then the actor is stored cut and cleaned, nothing is stored under a forbidden name, and the state file stays valid.

## Out of Scope

- Recording a failed or refused run (owner confirmation C1).
- Back-filling stages already passed.
- Reading the record in the web interface (gac-s17b).
- Changing what any check tests, and the web's own recording (gac-s4).
- Protecting against two commands writing the same state file at the same moment (the advance has the same limit today; a later write can replace an earlier one).
- A history of earlier runs: only the newest run of each gate is kept; git history holds the earlier ones (owner confirmation C2).

## NFRs

- **Performance:** one extra read and write of the state file only on a pass (already done by the advance); the new test file runs alone in under 30 seconds.
- **Security:** MC-SEC-01 as above; no network; the state file is replaced atomically.
- **Accessibility:** not applicable (no screen).
- **Audit:** each recorded run carries time, actor, rule version and rule file hash.

## Complexity Rating

**Rating:** 2
**Scope stability:** Unstable (the state file shape and the actor rule await the owner: owner confirmations C1 to C3)
