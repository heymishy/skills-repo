# Owner confirmations for gasb-s1 (gate-advance stage bug)

**Date:** 2026-12-21
**Status:** C1 is answered (below). C2 (revised), C3 to C6 and the new C7 and C8 are unanswered; their recommendations are the story's default scope. An answer that differs from a recommendation changes the story, the test plan and the DoR contract (definition of ready contract) before the build. Nothing here is signed off.

The root cause, evidence and pinned stage table are in `root-cause.md` in this folder.

## C1. Which gates default their stage: ANSWERED, widened to all seven

The question put to the owner: should C1 stay as proposed (definition-of-done only), or be widened to all seven gates with the spellings pinned from the state file. The owner's exact words: "Wide ended for completeness". The orchestrating session read this as "widen it for completeness", meaning all seven gates. That reading is recorded here as a reading, not as a verified statement of intent; if it is wrong, say so and the story goes back to the one-gate scope. Nothing beyond C1 is treated as answered.

The pinned spellings and their evidence are in the story and in `root-cause.md`: `discovery`, `benefit-metric` and `definition` (written as the feature's stage), and `test-plan`, `definition-of-ready`, `branch-complete` and `definition-of-done` (written as the story's stage).

## C2 (revised). The call with no fields

Before the widening, C2 asked what the message should be when a gate is given no field at all. With a stage default at every gate that call no longer reaches the old usage text: it passes the earlier checks and writes the pinned stage (acceptance criterion AC2). A call missing a positional argument still gets the usage text of `gate-advance`. Two consequences follow and are stated plainly: (1) at `dor-signed-off` a no-field call writes `stage=definition-of-ready` while `dorStatus` stays unset, so a story can show the stage with no sign-off recorded (C3 keeps `dorStatus` an explicit field); (2) at a story-level gate a mistyped story id with no fields now creates a new story record and exits 0 with the existing warning on stderr, where before the no-field call exited 8 (a call with fields already behaves this way).

- **Option A (recommended):** accept the new behaviour: a no-field call at a gate is a valid way to cross the gate and write its stage. It removes the confusing usage message by removing its cause. This differs from the earlier recommendation (leave the message) only because the widened scope makes the message unreachable after validation.
- **Option B:** keep a no-field call an error at the six gates other than definition-of-done, with a clear `gate-advance` message. Not recommended: it keeps the stage-by-hand step the story removes, for a convenience nobody asked for.

## C3. Defaulting `dorStatus=signed-off` at the definition-of-ready gate

The gate validates an artefact; the owner's sign-off is a separate human act, and a default would let a command line stand in for a sign-off.

- **Option A (recommended):** no default. Keep `dorStatus=signed-off` an explicit argument typed only after the owner has signed off, and say so in the definition-of-ready skill later.
- **Option B:** default it. Not recommended: it moves approval-recording into a command side effect. Note that the stage default of this story writes only the stage, not the sign-off status.

## C4. Boolean fields stored as text (`hasDesignSystemTrack`)

`advance` coerces only the eight fields in `BOOLEAN_FIELDS`; others are stored as the string `true`.

- **Option A (recommended):** a separate story. Adding fields to the list needs a check of which scripts and tests read these values as text, and of existing state entries holding the string.
- **Option B:** add `hasDesignSystemTrack` to the list inside gasb-s1. Not recommended: it widens a stage fix into a shared-list change.

## C5. Undated feature slug

`gate-advance` and `advance` require the dated feature slug and answer only "Feature not found".

- **Option A (recommended):** a separate story to improve the message (list close matches) without accepting undated slugs. Accepting undated slugs risks matching the wrong feature when slugs repeat across dates.
- **Option B:** leave as is. The definition-of-done skill text of this story already shows the call with the dated slug.

## C6. Whether CLAUDE.md's gate-advance mandate is reworded

The mandate does not say the command writes the stage. Changing CLAUDE.md is a behavioural change to a governed file.

- **Option A (recommended):** do not reword; the definition-of-done skill text and the usage text carry the new behaviour, and the mandate stays accurate because it does not claim the opposite.
- **Option B:** add one sentence to the mandate. Then it goes in the same pull request.

## C7 (new). A one-line note in each of the other six gate skills

The default is documented in the definition-of-done skill and in the usage text. The other six gate skills (discovery, benefit-metric, definition, test-plan, definition-of-ready, branch-complete) each have a state update section that could gain a line saying the gate sets the stage itself. Skill files are covered by the skill contract checks and are public text.

- **Option A (recommended):** not in this story; add the notes in one follow-up change once the new behaviour has been used, so the story's touch points stay at four files plus the test.
- **Option B:** add the six lines now. They are small but touch six governed files and their contract checks, and a slip in one would block the whole pull request.

## C8 (new). A re-run of an earlier gate

Re-running an earlier gate (for example `discovery-approved` after the feature has reached `definition`) would now write `feature.stage=discovery` and move the feature stage back, where today it writes nothing. A caller can already do the same by naming `feature.stage`.

- **Option A (recommended):** accept; the default behaves exactly like the explicit call it replaces, and re-running an earlier gate is deliberate.
- **Option B:** only write the default when it is later than the current stage. Not recommended: it needs a stage order table that would be a second copy of the one in the visualiser.

## What the build does with these

Default scope (C1 widened, every other recommendation taken): the stage default for all seven gates with the pinned table, its tests, the definition-of-done skill paragraph and the usage text. Nothing for C3 to C8 is built unless the owner chooses the other option, and the DoR contract is updated before the sign-off question is asked if any answer changes.
