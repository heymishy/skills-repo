# Review Report: Apply the organisation's effective settings on the web and the command line and show them beside the platform's — Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c.md`
**Date:** 2026-12-18
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey.js, skills.js or journeys.js test file named in the story; the test plan will touch `routes/journey.js` and must then run Category F)
**Outcome:** FAIL

---

## HIGH findings — must resolve before /test-plan

- **[1-H1]** C — The validators are called from at least four places and the story tests "the web" and "the command line" generally. `validate(...)` is called in `src/web-ui/routes/journey.js` inside `runAndRecord` (via `gate-check-results.js`), again in the definition-of-ready refusal path of the same handler (about line 2807, with no settings), in `src/enforcement/cli-gate-advance.js` (line 217) and in `src/enforcement/governance-package.js` (`checkHGates`, line 293, used by CI). AC2 says "both apply the raised value and an artefact that passed at 3 now fails on both", but definition of ready is the one stage that blocks, and on the web its blocking decision is the second, separate call. Failure scenario: the first call (recorded results) uses the organisation's 4 and records a failure, while the refusal call still uses 3 and lets the stage through; the record says the check failed and the gate did not block. The story's own "Tier 3" purpose is not met on the one stage that matters.
  Fix: list the four call sites as touchpoints, and give each its own AC or one parameterised test that asserts, per call site, that a raised value changes the verdict and that the recorded settings, the refusal and the notice all agree for the same input.

- **[1-H2]** C — The command line and the web can disagree for the same repository state, and the story hides it. Quoted: "The command line reads `governance/tenant-rules.json` from the working copy it is run in" against the web reading the default branch through the connection (gac-s10b, no branch parameter in `fetchRepoPath`). AC1's setup is "a working copy holding the same file", which is the one case where they agree. Not stated: (a) a feature branch or an old checkout holds a different version, or none; (b) uncommitted edits (a developer can delete or revert the file locally and the command line passes while the web refuses); (c) in CI the checkout is the pull request branch, so a pull request that weakens the file (down to the platform floor) is judged against its own edited file, and the story does not require base-branch reading or protection of the file (for example CODEOWNERS); (d) the SHA-256 hash of the same commit differs between a Windows working copy with CRLF and the web's decoded text (see gac-s10a 1-M3); (e) the CI assurance path (`checkHGates`) is not named as a surface at all, although the user story says "every surface", so organisation settings would silently not apply in CI. The owner-approved format names two surfaces (web and command line); CI is neither included nor excluded.
  Fix: add a statement of which version each surface judges (web: default branch through the connection; command line: working copy; CI: decided, base branch recommended in this review but the owner decides), an AC that the notice on the command line names the file path and hash it used, and either an AC that CI applies the file or an explicit out-of-scope line with a RISK-ACCEPT in `decisions.md`.

- **[1-H3]** C — AC5 cannot be built as specified: the data source contradicts itself. Architecture constraints: "The view shows what was applied from the settings recorded with results (gac-s10b), not a separate reading." gac-s10b AC1 and AC2 say opening the view reads the file through the cache. AC5 says "Given the gates view, When it is opened for an organisation with a file, Then each setting shows the platform value and the organisation's value side by side, the rejections and the 'not recognised' keys are listed, and the organisation's note appears". An organisation that has never confirmed a stage has no recorded results, so nothing would show; and gac-s10b records only "the effective settings as JSON text", with no rejections, no not-recognised list and no note. Showing recorded values also differs from the current file for up to the cache time, or after an edit, so the view would not match what the next confirm applies (Metric 2).
  Fix: decide the source (current effective settings from the cache, with the last recorded hash alongside, is the likelier), and make gac-s10b's `applied_settings` carry whatever AC5 shows if the recorded source is chosen. AC5 also holds four assertions (side by side, rejections listed, not-recognised listed, note escaped and at most 500 characters): split.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** C — "stricter modes change the verdict on every surface" is not true for modes. `cli-gate-advance.js` already blocks (state not modified) on any validation failure; there is no warn on the command line, so an organisation's `warn` or `block` has no effect there. AC3 and AC4 are web only, which is consistent, but the user story and the title overclaim. State it.

- **[1-M2]** C — AC3 says "Then the stage is refused". On the web the stage is already recorded complete when a block outcome is reached ("The stage is already recorded as complete; this refusal stops the move on to the next stage", `journey.js`); what is refused is the move on, with HTTP 422. Say what the person observes. AC3 also asserts two things (this organisation blocked; other organisations still warn): split into two ACs. For definition of ready the refusal comes from the separate validator call (see 1-H1).

- **[1-M3]** C — "Both fail it for the same reason" (AC1) is untested prose: the web returns a recorded check result and a 422 or notice, the command line an exit code and stderr. Define sameness as identical check names and identical detail strings (and threshold named) and say which fixture file both read, so a plain Node test can assert it.

- **[1-M4]** C — The unreadable case again (see gac-s10b 1-H1, 1-H2): AC6 lists "no file, a malformed file or no connected repository" and shows "the notice from gac-s10b". Whatever the owner decides for the unreadable repository must appear here as a view state and a stage outcome. Also state what the view shows for a viewer whose own token cannot read (it must not say "platform defaults apply").

- **[1-M5]** C — NFR: "add under 100 milliseconds when cached" says nothing about uncached, and the nfr-profile caps rule checks at 2 seconds on stage confirmation while gac-s10b allows a 10 second read.

- **[1-M6]** D — A raised acceptance-criteria minimum of up to 20 and a Given/When/Then minimum above the criteria minimum make a stage impossible to pass (an organisation can lock itself out of definition of ready, which blocks). gac-s10a should reject or warn (see its 1-M2); this story should have an AC that the view shows the lock-out clearly.

- **[1-M7]** E — Design: `hasDesignSystemTrack: true` and the 768px rule are present and AC8 is named for classification. But "no text is cut off" is not objectively assertable: name the breakpoints and the visual test or the RISK-ACCEPT plus smoke script now, as `CLAUDE.md` B2 requires at definition of ready. Structural compliance of the side by side pattern is manual reviewer judgement against `DESIGN.md`; record who.

- **[1-M8]** C — Dependents. gac-s13 (declared CI checks in the rule file) and gac-s11 (writes a new versioned rule file) depend on this story, but format version 1 has no key for CI checks and `gac-s10a` rejects any `schemaVersion` other than 1 and ignores unknown keys. gac-s13 AC1 ("a tenant rule file listing CI checks") cannot pass until a version 2 format exists, and that decision (see gac-s18 review) is not listed as gac-s13's dependency. Raise at epic level.

---

## LOW findings — note for retrospective

- **[1-L1]** C — AC1, AC2 and AC4 name "the failure message" or "the rejection naming the setting and the platform mode": make the text of each part of the expected output so the tests do not invent it.
- **[1-L2]** C — The note appears here (AC5) and gac-s19 shows the whole file text, which contains the note. Not a conflict, but two renderings of the same text; keep one escaping function.
- **[1-L3]** D — Abbreviations not expanded on first use: `GWT`-style `Given/When/Then` is spelled out; `ADR-012` is named only by number; `NFRs` and `DoR` in the pre-check.
- **[1-L4]** A — Dependencies name only gac-s10b as upstream; the validators' interface comes from gac-s10a, so list it.
- **[1-L5]** A — Downstream includes gac-s19 and gac-s18 as well as gac-s11 and gac-s13: matches the epic. gac-s11's AC6 depends on gac-s18, not on this story alone.
- **[1-L6]** C — AC7 ("every verdict and mode is unchanged") needs a fixture (see gac-s10a 1-M4); without it the assertion is "existing tests still pass", which is weaker.

---

## Summary

3 HIGH, 8 MEDIUM, 6 LOW across 1 story.
**Outcome:** FAIL

### SCORE

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS |
| Scope integrity | 3 | PASS at the threshold: "every surface" claims more than the ACs and the approved format cover (CI, command line modes) |
| AC quality | 2 | FAIL: AC1 and AC2 do not cover all call sites (1-H1); AC5 source contradiction (1-H3); AC3 and AC5 hold several assertions; AC8 not objectively testable |
| Completeness | 4 | PASS (persona, NFRs, complexity, design flag present) |

Category E: ADR-012 and ADR-013 respected; MC-SEC-01 and product constraints 2 and 5 cited; design system track set; warn-then-block decision followed.

### VERDICT

FAIL — three HIGH findings: a raised value is not guaranteed to change the verdict at every validator call site, the web and command line can disagree and be bypassed without the story saying so, and AC5 has no consistent data source.
