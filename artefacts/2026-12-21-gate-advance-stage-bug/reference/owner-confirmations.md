# Owner confirmations for gasb-s1 (gate-advance stage bug)

**Date:** 2026-12-21
**Status:** awaiting the owner's answers. Nothing here is decided. The default scope of gasb-s1 is the definition-of-done gate only; each answer below that differs from the recommendation changes the story, the test plan and the DoR contract before the build.

The root cause and evidence are in `root-cause.md` in this folder.

## C1. Which gates default their stage

Today no gate writes `stage` unless the caller passes it. The proposal defaults it for `definition-of-done` only.

- **Option A (recommended):** `definition-of-done` only. Its stage value and gate name are the same word, so no vocabulary choice is needed, and it is the one gate whose skill never shows the explicit `stage=` argument. `branch-complete` already works because its skill passes `stage=branch-complete`.
- **Option B:** `definition-of-done` and `branch-complete` (both gates whose stage equals the gate name).
- **Option C:** all seven. This needs a choice of spelling for five gates (for example `test-plan` or `test-plan-complete`, `definition-of-ready` or `dor-signed-off`), and would change what existing scripted callers and dashboards see in `stage` when they pass nothing.

Recommendation: A. It fixes the observed defect with the smallest behaviour change; B and C can follow as their own stories once the spelling question is answered. AC6 of gasb-s1 holds today's behaviour for the other six gates and would be rewritten under B or C.

## C2. The message when a gate is given no field at all

With no `field=value`, `advance()` prints its own usage line ("Usage: skills advance ...") and exits 8 after validation has passed; this is what looked like "dor-signed-off printed usage and did nothing". Under C1 option A the definition-of-done gate no longer hits it.

- **Option A (recommended):** leave it for the other six gates and note it in the skills; it is one line of operator guidance.
- **Option B:** include in gasb-s1 a small change so `gate-advance` names itself and the fields the gate accepts ("gate-advance: no fields given; pass at least one field, for example stage=..."). Adds one AC, a few lines and one test.

Recommendation: A for this story; if the owner prefers B it is small and safe, but it is a message change beyond the stage bug.

## C3. Defaulting `dorStatus=signed-off` at the definition-of-ready gate

The gate is documented as the sign-off boundary, but it validates an artefact and the owner's sign-off is a separate human act; a default would let a command line stand in for a sign-off.

- **Option A (recommended):** no default. Keep `dorStatus=signed-off` an explicit argument typed only after the owner has signed off, and say so in the definition-of-ready skill.
- **Option B:** default it. Not recommended: it moves approval-recording into a command side effect.

## C4. Boolean fields stored as text (`hasDesignSystemTrack`)

`advance` coerces only the eight fields in `BOOLEAN_FIELDS`; others are stored as the string `true`.

- **Option A (recommended):** a separate story. Adding fields to the list needs a check of which scripts and tests read these values as text, and of existing state entries holding the string.
- **Option B:** add `hasDesignSystemTrack` to the list inside gasb-s1. Not recommended: it widens a one-gate fix into a shared-list change.

## C5. Undated feature slug

`gate-advance` and `advance` require the dated feature slug and answer only "Feature not found".

- **Option A (recommended):** a separate story to improve the message (list close matches) without accepting undated slugs. Accepting undated slugs risks matching the wrong feature when slugs repeat across dates.
- **Option B:** leave as is and document "use the dated slug" in the definition-of-done skill. gasb-s1 already puts this in the skill text (AC7).

## C6. Whether CLAUDE.md's gate-advance mandate is reworded

The mandate does not say the command writes the stage. Changing CLAUDE.md is a behavioural change to a governed file.

- **Option A (recommended):** do not reword; the definition-of-done skill text (AC7) carries the new behaviour, and the mandate stays accurate because it does not claim the opposite.
- **Option B:** add one sentence to the mandate saying which gates default their stage. Then it goes in the same pull request.

## What the build does with these

Default scope (all recommendations taken): the definition-of-done gate default, its tests, and the definition-of-done skill paragraph. Nothing for C2 to C6 is built unless the owner chooses the other option, and the DoR contract is updated before the sign-off question is asked if any answer changes.
