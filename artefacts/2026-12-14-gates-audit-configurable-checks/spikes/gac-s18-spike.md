# Decision spike gac-s18-spike: the format of version 2 of the organisation rule file

**Status:** proposal for the owner to review and decide. Nothing is built from it until the owner decides and the decision is recorded in `decisions.md`. This is a design and decision document, not a story, so it has no review, test plan or definition of ready.
**Date:** 2026-12-21
**Asked for by:** the owner's decision of 2026-12-21 (`decisions.md`, "owner decisions on the unbuilt stories"): write the spike, then the owner reviews and decides the format before any dependent story is built.
**Dependent stories:** gac-s18 (run a check an organisation has added, labelled as the organisation's), gac-s13 (declare an organisation's continuous integration (CI) checks and show them on the diagram), and AC6 (Acceptance Criterion 6: an added check is proposed, approved, written to the rule file and runs from the next stage confirmation) of gac-s11 (edit a threshold with a named approver). gac-s14 (read CI checks from GitHub and flag differences) depends on gac-s13 and is affected only through the shape of a declared check.

## 1. The problem, and what version 1 cannot say

Version 1 of the organisation rule file (`reference/tenant-rules-format.md`, read by `interpretTenantRules` in `src/enforcement/tenant-rules.js`) can only change settings that already exist in the platform: two thresholds (`thresholds.acceptanceCriteriaMinimum`, `thresholds.givenWhenThenMinimum`), the warn or block mode of each of five stages (`modes.<stage>`), and a short `note`. Every setting can only be made stricter than the platform value.

Version 1 has no way to say two things the discovery promises (tighten or add):

1. "My organisation also requires this of the artefact at this stage." There is no key that describes a check. The reader keeps a fixed list of known keys (`schemaVersion`, `thresholds`, `modes`, `note`) and reports every other key as "not recognised"; it never acts on it.
2. "My organisation's own CI runs these checks." There is no key that names a CI job, so the gates view cannot show the organisation's own layer of checks, and gac-s14 has nothing to compare the real CI configuration with.

The reader also refuses any file whose `schemaVersion` is not the number 1 (`interpretTenantRules` returns the malformed state with the text "schemaVersion is missing or not 1"), and every caller then refuses the stage rather than falling back to platform values. So a version 2 file cannot be introduced by simply adding keys: an older reader must refuse it, and the new reader must keep reading version 1 unchanged.

## 2. Requirements, each tied to a source

| # | Requirement | Source |
|---|-------------|--------|
| R1 | Input from an organisation's file is treated as data, never run. The platform must never run code supplied by an organisation file, and no surface runs code from an organisation's repository. | ADR-013 (architecture decision record 13: rules are read and applied only in the shared governance package `src/enforcement/`); gac-s18 architecture constraints and out of scope; owner's principles in `decisions.md` |
| R2 | A setting or check can only be stricter than the platform. An added check can block more, never less; modes can only go from warn to block. It never replaces, disables or weakens a platform check. | Product constraint 2 (floors cannot be weakened); `reference/tenant-rules-format.md` "What the file is for"; gac-s18 architecture constraints |
| R3 | Fail closed. A malformed file refuses the stage and nothing falls back silently to platform values. A file of a version the reader does not know is refused. | `decisions.md` 2026-12-18 "a malformed rule file is refused"; `interpretTenantRules` |
| R4 | Version 1 files keep working unchanged: the same settings, the same verdicts, the same recorded results. | `reference/tenant-rules-format.md`; gac-s10a2 frozen verdict fixture; the owner's instruction for this spike |
| R5 | The rule file lives in the organisation's own repository on its default branch. The web judges the default branch; the command line judges the working copy; CI judges the base branch and is advisory. | `decisions.md` 2026-12-18 ("Whose credential reads the organisation rule file, and which version each surface judges"; "continuous integration is advisory"); gac-s10c1b, gac-s10c3a |
| R6 | An added check's result is saved with an identifier that carries the organisation's prefix, so it cannot collide with or shadow a platform check, and is labelled as the organisation's in the gates view. | gac-s18 architecture constraints (ADR-012) and AC1 to AC3 |
| R7 | Each result carries the SHA-256 hash of the rule file in force. | Product constraint 5; gac-s10b2a; gac-s18 NFRs |
| R8 | A declared CI check has a name, the workflow file and the job it refers to, and optionally the stage it guards; it is labelled "declared" and is attached to a stage only when a stage is stated. | gac-s13 AC1, AC3, AC4 |
| R9 | The unit gac-s14 compares is a workflow job matched on workflow file and job name. The declaration must therefore carry exactly that pair, in a form that can be matched. | gac-s14 AC1 |
| R10 | A check that is invalid, of an unsupported kind or malformed is rejected alone with a reason, and the rest of the file applies. | gac-s18 AC4; the version 1 rule "below a floor is rejected for that setting only" |
| R11 | Edits to the rule file are proposed as pull requests on the organisation's own repository; there is no new approval system on the platform's side and the rule file stays the single source of truth. The format must therefore be easy to validate before a pull request is opened and to review as a text diff. | Owner decision 2026-12-21 (approval for edits); gac-s11 |
| R12 | Limits: a bounded file (10240 bytes in version 1), bounded counts and lengths, bounded work per stage confirmation (added checks together add under 1 second). | `MAX_BYTES` in `tenant-rules.js`; gac-s18 NFR performance |
| R13 | Text from the file that reaches a page is escaped and sanitised, and no organisation can read or affect another's checks. | MC-SEC-01 (the mandatory security constraint on unsanitised text); gac-s18 AC6 |
| R14 | A tenant's own checks are not in the static platform check list (`governance/check-list.json` states that it "does not hold ... tenant checks"); the view must show both without an added check shadowing a platform one. | `scopeNote` of `governance/check-list.json`; gac-s18 placeholder "What must be decided first" |

## 3. Options for describing an added check and a declared CI check

The two needs differ in kind. An added check is something the platform itself judges when a stage is confirmed. A declared CI check is something the organisation's own CI judges; the platform only lists it and (gac-s14) compares it with what GitHub reports. The options are described for both.

### Option A: a declarative check from a fixed, reviewed set of check types

The file names a check type from a short list that the platform's code defines and reviews (for example "a heading with this text is present", "this text is absent", "this field is filled in"), plus literal text to look for and the stage it applies to. The shared function reads only the one artefact the stage is confirming, applies the fixed type to it, and returns pass or fail.

- **What the file can make the platform do:** choose one of the platform's own types, name a stage, and supply a short piece of text to compare against. The text is only ever compared as text; it is never turned into a pattern, a command, a file path or a script. The file cannot name another file to read, cannot reach the network, and cannot change how a type behaves.
- **Stays within the rule:** nothing from the file is run; the file selects among behaviours the platform already contains and reviewed. An unknown type is rejected.
- **For:** easy to understand and review as a text diff; fits a pull request approval; bounded work; the result is exactly reproducible on the web, the command line and CI.
- **Against:** an organisation can only say what the fixed types allow; a new kind of check needs a platform change. Plain text matching cannot express "heading followed by at least two bullet points".
- **Variant A2, with patterns:** also allow a pattern (a regular expression) in the file. It is much more expressive, but pattern matching can take unpredictable time on some inputs, which would have to be bounded with a time limit and a restricted pattern language, and it is harder for a reviewer to read. Not recommended for version 2; it can be added in a later version.

### Option B: a reference to a script in the organisation's repository, run by the platform

The file names a script path in the organisation's repository, and the platform fetches and runs it at stage confirmation.

- **What the file can make the platform do:** run whatever the script contains, on the platform's machines and credentials.
- **Stays within the rule:** it does not. This breaks R1 and ADR-013 outright, so it is listed only to be rejected. It is rejected for both added checks and declared CI checks.
- **Variant B2, a script run only by the organisation's own CI:** the organisation keeps its script in its own repository and runs it in its own CI job; the file only declares that the job exists (this is Option C below applied to a CI check). The platform never fetches or runs the script. This variant is the right home for any check too expressive for Option A.

### Option C: declared-only labels, with no execution by the platform

The file lists a check by name, with a description and optionally where it applies; the platform shows it and records that it was declared, but never judges anything.

- **What the file can make the platform do:** show a label, escaped, in the view. Nothing else.
- **Stays within the rule:** fully; there is no behaviour to choose.
- **For:** trivial, and exactly what a declared CI check needs (the check really runs in the organisation's CI, and gac-s14 compares the declaration with the CI configuration).
- **Against, for an added check:** the platform never judges it, so it can never warn or block at stage confirmation, which is the point of gac-s18. A declared-only "added check" would look like enforcement and be none, which is misleading.

### Option D (combination): Option A for added checks, Option C for declared CI checks

An added check is judged by the platform using a fixed type (Option A). A CI check is declared only (Option C), and checks too expressive for Option A are written as scripts the organisation runs in its own CI and declares (Variant B2). The two have separate keys because they mean different things and have different guarantees.

### Comparison

| | A: fixed types | B: run a script | C: declared only | D: A plus C |
|---|---|---|---|---|
| Platform runs code from the file | No | Yes (rejected) | No | No |
| Can warn or block at stage confirmation | Yes | Yes | No | Yes for added checks |
| Expressive power | Low, grows by platform release | Unlimited | None | Low, plus unlimited in the organisation's own CI |
| Reviewable as a pull request diff | Yes | Needs the script reviewed too | Yes | Yes |
| Fit for gac-s18 | Yes | No | No | Yes |
| Fit for gac-s13 and gac-s14 | Partly | No | Yes | Yes |

## 4. Recommendation: Option D, the version 2 format

### 4.1 The recommendation in one paragraph

Adopt Option D. Version 2 keeps every version 1 key and adds two optional lists: `addedChecks`, each entry choosing one of four platform-defined check types and supplying a short piece of literal text, which the platform judges against the one artefact a stage is confirming; and `ciChecks`, each entry declaring a job in the organisation's own CI by workflow file and job, which the platform only lists, labels "declared" and (in gac-s14) compares with what GitHub reports. The file selects behaviours the platform already contains; it never supplies code, patterns, paths to read or scripts to fetch. An added check has its own mode, `warn` by default, and can only add a failure, never remove or soften a platform result. Added checks carry the identifier `org-check:<name>`, which no platform id can start with, and are labelled as the organisation's. A version 1 file is read exactly as today; a version 2 file read by a version 1 reader is refused by the existing rule (malformed: "schemaVersion is missing or not 1") and the stage is refused.

### 4.2 A version 2 example file

```json
{
  "schemaVersion": 2,
  "thresholds": {
    "acceptanceCriteriaMinimum": 4,
    "givenWhenThenMinimum": 4
  },
  "modes": {
    "definition-of-ready": "block"
  },
  "note": "Why we set these (shown in the gates view, at most 500 characters, plain text)",
  "addedChecks": [
    {
      "name": "security-section",
      "stage": "definition",
      "type": "heading-present",
      "text": "Security considerations",
      "mode": "warn",
      "message": "Every story needs a Security considerations section."
    },
    {
      "name": "no-todo-markers",
      "stage": "definition-of-ready",
      "type": "text-absent",
      "text": "TODO",
      "mode": "block",
      "message": "Remove TODO markers before sign-off."
    },
    {
      "name": "owner-named",
      "stage": "definition",
      "type": "field-filled",
      "text": "Service owner",
      "mode": "warn"
    }
  ],
  "ciChecks": [
    {
      "name": "unit-tests",
      "workflowFile": ".github/workflows/ci.yml",
      "job": "test",
      "guards": "definition-of-ready",
      "description": "Unit tests on every pull request"
    },
    {
      "name": "dependency-audit",
      "workflowFile": ".github/workflows/audit.yml",
      "job": "audit"
    }
  ]
}
```

### 4.3 The exact new keys

All new keys are optional. A missing key means no added checks and no declared CI checks. Every existing version 1 key and rule is unchanged.

| Key | Type and limits | Meaning |
|-----|-----------------|---------|
| `schemaVersion` | the number `1` or the number `2` | `2` is required for any of the keys below to be read. In a file with `schemaVersion` `1`, `addedChecks` and `ciChecks` are reported as "not recognised" and never act, exactly as any unknown key is today. |
| `addedChecks` | array, at most 10 entries | Checks the platform judges. |
| `addedChecks[].name` | text matching `^[a-z][a-z0-9-]{1,39}$`, unique in the file | The organisation's own name for the check. The recorded identifier is `org-check:<name>`. |
| `addedChecks[].stage` | one of `discovery`, `benefit-metric`, `definition`, `test-plan`, `definition-of-ready` | The stage at which the check is judged (the same five stages as `modes`). One stage per entry; to check two stages write two entries. |
| `addedChecks[].type` | one of the four types below | Which platform-defined behaviour to apply. |
| `addedChecks[].text` | text of 1 to 120 characters, no control characters | The literal text the type compares against. Never a pattern. |
| `addedChecks[].mode` | `warn` or `block`; default `warn` | What a failure of this check does on the web (see 4.6). |
| `addedChecks[].message` | optional text of at most 200 characters, no control characters | The sentence shown when the check fails. If missing, the platform builds a fixed sentence from the type and text. Shown escaped, as plain text. |
| `ciChecks` | array, at most 20 entries | Jobs in the organisation's own CI that it declares. |
| `ciChecks[].name` | text matching the same pattern as `addedChecks[].name`, unique among `ciChecks` | The organisation's name for the declared check. |
| `ciChecks[].workflowFile` | text beginning `.github/workflows/`, ending `.yml` or `.yaml`, at most 100 characters, no `..`, no backslash | The workflow file, compared exactly (case sensitive) by gac-s14. |
| `ciChecks[].job` | text of 1 to 100 characters, no control characters | The job as named in the workflow file (see open question 5 for which name). |
| `ciChecks[].guards` | optional, one of the five stages | The stage the check guards. With none, the check is listed but not attached to a stage by a line (gac-s13 AC3). |
| `ciChecks[].description` | optional text of at most 200 characters, no control characters | Shown escaped. |

The pair (`workflowFile`, `job`) must be unique among `ciChecks`; a repeat is rejected.

The four check types (the whole set in version 2; each is a pure function of one artefact's text and the entry's `text`):

| Type | Passes when | Fails when |
|------|-------------|------------|
| `heading-present` | the artefact has a markdown heading line (any level) whose text equals `text`, ignoring case and surrounding spaces | there is none |
| `text-present` | `text` occurs in the artefact as a literal substring (case sensitive) | it does not |
| `text-absent` | `text` does not occur in the artefact as a literal substring | it occurs |
| `field-filled` | the artefact has a line labelled `text` in the story field form `**<text>:** <value>` with a value that is not blank and not a placeholder (`N/A`, `NA`, `None`, `TBD`, case insensitive; the platform out-of-scope check H4 already treats the first three as placeholders) | there is none, or its value is blank or a placeholder |

What an added check reads: only the artefact the stage is confirming, which is the same file the platform's own checks for that stage read, read from the same place by each surface (web: the confirmed artefact; command line: the working copy file). It reads nothing else: no other repository file, no network, no clock or environment. An artefact over 1 MB is not judged by added checks and the result says so.

### 4.4 How a check identifier cannot collide with a platform check

Platform identifiers in `governance/check-list.json` have the form `<type>:<key>` or `<type>:<skill>:<key>` (for example `gate:discovery` and `hard-block:definition-of-ready:H4`). An added check is recorded as `org-check:<name>`, where `<name>` matches `^[a-z][a-z0-9-]{1,39}$`. Two guarantees:

1. `org-check:` is a reserved prefix. No platform entry may begin with it; a test over the whole of `governance/check-list.json` asserts none does, and the platform check list loader refuses an entry that does. A platform check can therefore never be shadowed, whatever name the organisation picks.
2. The name cannot contain a colon, so the organisation cannot write a name that parses as a platform identifier (for example `gate:discovery`); such a name fails the name pattern and that check alone is rejected.

This reworks AC3 of gac-s18 ("an added check whose name matches a platform check is rejected"): a name cannot match a platform check by construction, so the criterion becomes "a name that does not match the pattern, or repeats another added check's name, is rejected for that check alone".

### 4.5 Keeping version 1 working, and how a version 2 file fails in an older reader

- **Version 1 file, version 2 reader:** read exactly as today. `schemaVersion: 1` selects the version 1 path: the known keys are `schemaVersion`, `thresholds`, `modes`, `note`; `addedChecks` and `ciChecks` in such a file are reported as "not recognised" and have no effect. The result has an empty `addedChecks` and an empty `ciChecks`. The frozen verdict fixture of gac-s10a2 and the existing tests of `interpretTenantRules` pass unchanged.
- **Version 2 file, version 1 reader (an older command line install, or CI running older code):** `interpretTenantRules` finds `schemaVersion` is not 1 and returns the malformed state with the existing reason text "schemaVersion is missing or not 1", and every caller refuses, as for any malformed file. Nothing falls back to platform values. The owner's rule (fail closed) is kept without a change to old code. The cost, accepted by the recommendation: an organisation that adopts version 2 while a person still runs an older command line gets a refusal there until they update. The web is one deployment, so it is always on the new reader.
- **Version 2 reader, any other value:** `schemaVersion` of 0, 3, a string or missing is malformed with the same reason text, extended to "schemaVersion is missing or not 1 or 2".

### 4.6 How added checks can only add strictness

1. **No key lowers anything.** Version 2 adds no key that names, disables, replaces or relaxes a platform check, threshold or mode. The only new keys add entries that can fail.
2. **Results only add.** At a stage, the platform's verdict is computed as today. The added checks are then judged and their failures are appended to the same result list. The final verdict is the platform verdict with extra failures; an added check that passes changes nothing, and nothing an added check does can turn a platform failure into a pass.
3. **Modes.** An added check has its own `mode`, default `warn`. In `warn` its failure is shown and saved and the person can continue; in `block` the web refuses the move on, in the same way as a platform check in block mode. The existing `modes.<stage>` rules are unchanged: a stage mode can only be raised, never lowered. An added check's own mode is independent of the stage mode, so a new check can start as `warn` even at a stage that blocks on platform failures (this is the warn then block rule applied to the organisation's own check; open question 2). Warn can be changed to block by a pull request; changing block to warn on an added check is allowed because the check is the organisation's own addition and the platform requirement is unaffected (it adds strictness relative to the platform in both states).
4. **Surfaces.** As for version 1 modes, `block` applies on the web only. The command line and CI report an added check's failure as advisory, and CI never changes its exit code for it.
5. **Rejection is per entry.** An invalid entry is dropped and reported (see 4.8); it never makes the file apply less than the platform values. The file is as strict as the platform even if every added check is rejected.

### 4.7 How results are recorded and labelled as the organisation's

- Each judged added check is saved to the gac-s4 results store as a result with `checkId` `org-check:<name>`, the stage, the outcome (pass or fail), the mode in force, the message shown, and the SHA-256 hash of the file in force (already recorded with every result by gac-s10b2a). The label "organisation" is derived from the identifier prefix, so no new column is required unless the results store needs one for efficient listing (a detail for the story).
- The gates view lists organisation checks in a separate, plainly labelled group ("Your organisation's checks"), each marked with text, not colour alone, as "organisation's check", with the stage, mode and the file hash. Declared CI checks appear in their own group labelled "declared" with an explanation that the platform did not run them.
- Platform checks are not changed. The static `governance/check-list.json` stays platform-only (its scope note says so); the view merges the platform list with the organisation's checks from the interpreted file at render time, from the file in force, so an added check can never replace or hide a platform entry.
- Text from the file (names, messages, descriptions, note) is escaped wherever it is shown (MC-SEC-01) and appears only as text.

### 4.8 Rejections, limits and notices

- **Per entry rejection.** An entry of `addedChecks` or `ciChecks` that is not an object, has a key that is not in its list of keys (an unknown key inside an entry rejects that entry, because ignoring a key could change what a future key meant), has a field of the wrong type, a text outside its limits, a type not in the list, a stage not in the list, a repeated name or a repeated (`workflowFile`, `job`) pair, is rejected alone, with the setting (for example `addedChecks[2].type`), the value given (cut to 100 characters) and a fixed reason, in the same `rejections` list and shape as version 1. Reasons are fixed text and never echo a value.
- **Whole file.** Unchanged malformed rules (not valid JSON, not an object, over 10240 bytes, duplicate or forbidden key at any depth, bad `schemaVersion`). More than 10 `addedChecks` entries or more than 20 `ciChecks` entries: the entries past the limit are rejected with the reason "more than N entries" and the first N apply (open question 6 on whether this should instead refuse the whole file).
- **Limits (summary):** file 10240 bytes; 10 added checks; 20 declared CI checks; names 2 to 40 characters; text 120; message and description 200; note 500 (unchanged). With the limits fully used the entries total well under 10240 bytes.
- **Work per confirmation:** four literal text tests over at most 1 MB, at most 10 times, which is far under the 1 second limit.

### 4.9 What would have to change in the code (no code written by this spike)

- `src/enforcement/tenant-rules.js`
  - `interpretTenantRules`: accept `schemaVersion` of 1 or 2 where it now accepts only 1 (the check after `JSON.parse`); keep the same malformed reason text, extended as in 4.5.
  - `applyFile`: take the version; for version 2 add `addedChecks` and `ciChecks` to the known keys (the `Object.keys(file).forEach` list) and read both lists; for version 1 leave the known keys as they are so the new keys are "not recognised".
  - Add `resolveAddedChecks(list)` and `resolveCiChecks(list)` helpers beside `resolveThreshold`, returning the accepted entries and per entry rejections through the existing `reject` and `givenOf` helpers. The result gains `addedChecks`, `ciChecks` (both empty arrays for version 1, no file and malformed) and `schemaVersion` of 2 when version 2. Constants for limits sit beside `MAX_BYTES`.
  - The no-file and malformed return shapes gain the two empty arrays so every caller sees one shape.
- A new pure module in the shared governance package, for example `src/enforcement/added-checks.js` (ADR-013), with `evaluateAddedChecks(artefactText, stage, addedChecks)` returning one result per check for that stage (id `org-check:<name>`, outcome, mode, message) and a `buildOrgCheckId(name)` helper. No file, network or clock access; it is where the four types live.
- The validators: `validate()` in `src/enforcement/cli-outer-loop.js` (the entry the web and command line both call, with the settings built by `settingsForGate` in the check wiring used by `src/web-ui/routes/journey.js`) appends the added check results for the stage to its result and keeps its own verdict rule (platform failures first, then added failures, each at its mode). The settings object it receives gains the stage's added checks.
- The web confirm path (`src/web-ui/routes/journey.js` and the gac-s4 recording code): save each added result with the file hash in force, and refuse the move on when an added check in `block` mode fails, using the same refusal route as a blocking platform check.
- The gates view (the gac-s10c4a and gac-s10c4b renderers): a group for the organisation's checks and a group for declared CI checks, each labelled in text; merged with, not written into, the platform list.
- The validator for the platform check list (`governance/check-list.schema.json` and the script that checks `check-list.json`): add the assertion that no platform id begins `org-check:`. `check-list.json` itself is unchanged.
- `reference/tenant-rules-format.md`: a version 2 section (this spike's tables, after the owner decides); `governance/platform-floors.json` and `governance/check-modes.json` are unchanged.
- The command line (`gate-advance`, `bin/skills validate`) and the CI advisory report (gac-s10c3b) print the added check results as advisory lines, after the platform lines.

## 5. What each dependent story would then need changed

### gac-s18 (run a check an organisation has added)

It is a placeholder today. After the owner decides, it would be defined and probably cut into smaller stories (the pure reader and evaluator; the web run, recording and refusal; the view label), because the owner's earlier pattern for large stories was to split. Its acceptance criteria change as follows.
- Remove the "What must be decided first" block; point to this spike and the recorded decision.
- AC1: the added check runs with the platform checks at the stage it names and its result is saved with the identifier `org-check:<name>` and the file hash.
- AC2: the view lists the added check in the organisation's group with a text label "organisation's check", separate from the platform checks.
- AC3 (reworded, see 4.4): a name that does not match the name pattern, or repeats another's, is rejected for that check alone; no organisation name can match or shadow a platform check; a test asserts no platform id starts with `org-check:`.
- AC4: unchanged in spirit, with the reasons of 4.8: an entry with an unsupported type, an unknown key, a bad stage or out-of-limit text is rejected alone with a reason and the rest of the file applies.
- AC5: in `warn` the failure is shown and saved and the person continues; in `block` the web refuses the move on. Add: the mode defaults to `warn`; the command line and CI show the failure as advisory only.
- AC6: unchanged (two organisations, only their own checks).
- New criteria: one per check type with a passing and a failing artefact (four types); the artefact read is only the one the stage confirms; limits (11th added check rejected, text over 120 characters rejected); a version 1 file with an `addedChecks` key reports it as not recognised and runs nothing; a version 2 file read by a version 1 reader is refused with the existing reason text; an added check can never lower a platform result (a platform failure plus a passing added check still fails).
- Out of scope additions: patterns in the file, scripts, reading any file other than the confirmed artefact, editing from the web interface (gac-s11 AC6).
- Dependencies: remove "gac-s18-spike not yet created"; add the decision entry.

### gac-s13 (declare an organisation's CI checks and show them on the diagram)

- AC4 is now fully specified: a declared check has `name`, `workflowFile` (under `.github/workflows/`, `.yml` or `.yaml`), `job`, and optional `guards` (a stage) and `description`; entries failing these are rejected alone with a reason.
- AC1: the declared checks appear labelled "declared", in a group that says the platform did not run them.
- AC2: with none (no `ciChecks`, or a version 1 file) the view says none are declared.
- AC3: unchanged: no `guards` means no line to a stage.
- New criteria: a repeated (`workflowFile`, `job`) pair is rejected; at most 20 entries; a version 1 file's `ciChecks` key is "not recognised"; declared text is escaped.
- The dependency note "version 2 format decision, not yet created" becomes a reference to the recorded decision. Its upstream also needs gac-s18's reader work (the pure interpretation of version 2), so the build order is the shared reader first, then gac-s18 and gac-s13 in either order.

### AC6 of gac-s11 (an added check is proposed, approved, written, and runs from the next confirmation)

- Under the owner's decision of 2026-12-21, a proposal is a pull request on the organisation's own repository that changes `governance/tenant-rules.json`. AC6 becomes: "Given a proposed added check, When the proposal is made, Then the platform validates the resulting file with the version 2 reader and refuses a proposal whose entry would be rejected, and otherwise opens a pull request that adds the entry; the check runs from the next stage confirmation after the pull request is merged to the default branch and the cache has refreshed (at most 5 minutes, or the refresh control), and before the merge it does not run."
- "Before approval it does not run" holds automatically, because the web judges only the default branch and the proposal sits on a branch. The approver is whoever the organisation's repository requires to review the pull request.
- A proposed mode of `block` for a new added check is allowed; no floor applies to added checks (they only add strictness).
- The proposal must write `schemaVersion` 2 when it adds a version 2 key to a version 1 file, and say so in the pull request text, because an older command line would then refuse the file.

### gac-s14 (read CI checks and flag differences)

No acceptance criterion changes. Its unit (workflow file plus job) is exactly the pair gac-s13 now carries. It reads the declared entries from the interpreted file, not from the raw text. The question of which job name to compare (open question 5) affects its AC1 wording.

## 6. Open questions for the owner, each with a recommended answer

1. **Is the set of four check types right (`heading-present`, `text-present`, `text-absent`, `field-filled`), with no patterns in version 2?** Recommended: yes. Add patterns or further types only in a later version, after real organisations ask, because each type is platform code the owner reviews and patterns need a time limit and a restricted language.
2. **What mode does a new added check have, and does it follow the stage mode?** Recommended: its own `mode`, default `warn`, independent of the stage mode, so a new check can start as a warning even at a stage that blocks platform failures (the warn then block rule). The alternative, that an added check at a blocking stage always blocks, is stricter but makes a trial run of a new check impossible.
3. **When an added check entry is invalid, is it dropped alone (as version 1 does for a setting) or should any invalid entry refuse the whole file?** Recommended: drop that entry alone and show the rejection prominently in the view and in the recorded result; refusing the whole file would let one typo in an optional extra stop the organisation's whole delivery.
4. **Is it right that an added check reads only the one artefact the stage confirms?** Recommended: yes. Cross-file checks (for example "a test plan exists for each story") are a separate, later decision because they widen what a file can make the platform read.
5. **For a declared CI job, which name is compared: the job's identifier in the workflow file (the key under `jobs:`), or its optional display name?** Recommended: the identifier (the key), because it is always present and stable; gac-s14's matching and its wording of AC1 then use "job identifier". Matrix expansions would be matched on the identifier, ignoring the expanded suffix.
6. **Limits: 10 added checks, 20 declared CI checks, file size left at 10240 bytes. Entries past the count are rejected and the rest apply, or the file is malformed?** Recommended: the stated counts and the unchanged size; over-limit entries are rejected individually (consistent with question 3), because a hard refusal would be disproportionate.
7. **Older readers: is it acceptable that a version 2 file makes an older command line install refuse the stage (closed, with the existing wording)?** Recommended: yes. It keeps the fail closed rule without touching old code, the web is always current, and a pull request that introduces version 2 states it. The alternative is a long transition period where the organisation keeps version 1 until all installs are updated, which needs no decision.
8. **Identifier format `org-check:<name>`, with the name pattern `^[a-z][a-z0-9-]{1,39}$` and the reserved prefix tested over the platform check list.** Recommended: yes. If you would prefer the organisation's own name inside the identifier (for example `org-check:acme:security-section`), say so; the recommendation is the shorter form because the results store is already per organisation.
9. **Should a declared CI check be allowed to guard more than one stage?** Recommended: no, one optional stage (`guards`), as the story's own wording ("the stage it guards") says. A check guarding two stages can be declared twice with different names only if the job differs, since the (`workflowFile`, `job`) pair must be unique; if you want one job on two stages, change `guards` to an array.
10. **Should a version 2 file be required to say `schemaVersion` 2 before `addedChecks` or `ciChecks` are read, or may a version 1 file carry them?** Recommended: a version 1 file never acts on them (they are reported "not recognised"), so adopting the new keys is always a visible, reviewed change of the version number.
11. **Is the split of gac-s18 into smaller stories (pure reader and evaluator, web run and recording, view) acceptable to take through the readiness process once this is decided?** Recommended: yes; the work touches the interpreter, a new evaluator, the confirm path, recording and the view, which is more than one story is sized for.

## 7. What this spike does not decide

- It does not decide the credential or the cadence for reading CI configuration (decided 2026-12-21: reuse the connected repository token).
- It does not design the pull request proposal screens of gac-s11; only the file contents they write.
- It does not change any file other than this document. No code, schema or governed file was edited.
