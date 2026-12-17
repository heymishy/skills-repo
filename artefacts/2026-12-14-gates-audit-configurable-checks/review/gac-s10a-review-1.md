# Review Report: Hold the platform floors as data and read an organisation's rule file text against them — Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10a.md`
**Date:** 2026-12-18
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey.js, skills.js or journeys.js test file in scope)
**Outcome:** FAIL

---

## HIGH findings — must resolve before /test-plan

- **[1-H1]** C (AC quality) and E (fail-open) — Nothing says what happens when the new floors file, or the modes file the function reads, is missing, unparsable or holds a bad value. Quoted: "`governance/platform-floors.json` is new and holds the acceptance criteria minimum (3) and the Given/When/Then minimum (3)" and "the function reads the modes from it rather than duplicating them". The validators today compare with a literal (`acCount < 3`, `cli-outer-loop.js` lines 229, 643, 660). Once the literal becomes a value read from a file, a missing or mistyped file yields `undefined` or `NaN`, and `acCount < undefined` is false, so every story passes the acceptance criteria count and the Given/When/Then count. Failure scenario: a bad merge deletes or mangles `governance/platform-floors.json`; every definition and definition-of-ready check on every surface silently passes, in a story whose whole purpose is that no setting can go below a floor. The existing modes reader (`readCheckModes` in `gate-check-results.js`) already fails closed (every stage blocks) and the story does not carry that rule over. No AC, and no test, covers it.
  Fix: add an AC (and an architecture constraint) that a missing, unreadable, non-object or invalid floors file, or a non-integer or below-3 floor, makes the function use hard-coded last-resort values (3, 3 and every stage `block`) and return a notice saying so, and that this is tested by deleting and corrupting the file. State that the last-resort constants are the only numbers left in code and name the test that guards them.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** C / E — The "pure function" contradicts itself and the way validators receive settings is not defined. Architecture constraints say the function "is pure: text and floors in, settings and lists out, no file, network or clock access" and, three bullets later, that "the function reads the modes from" `governance/check-modes.json`. AC7 says "the validators now read their three numbers from the function", but `validate(artefactPath, gateName, repoRoot, context)` has no settings parameter and has at least four call sites: `src/web-ui/routes/journey.js` (inside `runAndRecord`, and again in the definition-of-ready refusal path near line 2807), `src/enforcement/cli-gate-advance.js` line 217, and `src/enforcement/governance-package.js` line 293 (`checkHGates`, used by CI). Failure scenario: gac-s10c cannot be built without redesigning this interface, and any call site that does not pass the organisation's settings silently applies the platform's. Risk if proceeding: the interface is decided inside gac-s10c under time pressure.
  Risk if proceeding: the effective settings reach some call sites and not others.
  Fix: state the signature (a pure function taking text, floors object and modes object, plus a separate small loader for the two files), and state how a validator receives settings (an optional argument or a field on `context`, defaulting to the platform values), listing all four call sites as touchpoints.
  To acknowledge: run /decisions, category RISK-ACCEPT.

- **[1-M2]** C — The combination rule is not fully defined, and `reference/tenant-rules-format.md` is itself inconsistent in two places the story inherits. The story never states the rule as a formula ("the effective value is the larger of the floor and the organisation's value; a mode is the stricter of the two, block above warn"). Undefined cases a plain Node test cannot be written for: (a) `schemaVersion` missing: the format says "All keys are optional" yet rule 1 requires `schemaVersion` equal to 1, and AC6 only covers "a `schemaVersion` other than 1"; (b) valid JSON that is not an object (`null`, `[]`, `"x"`, `4`); (c) unknown keys inside `thresholds` and `modes` (for example `modes.deploy`, `thresholds.foo`), since AC5 only says "keys the format does not define"; (d) "10 KB" in bytes or characters, and 10240 or 10000 (a multi-byte note can pass one and fail the other); (e) the 500-character note counted in UTF-16 units or code points, and whether a non-string note or control characters are allowed; (f) a leading byte order mark (Windows editors add one and `JSON.parse` rejects it; `readCheckModes` already strips it); (g) a threshold written as `4.0`, `"4"`, `true` or `1e1`; (h) duplicate keys; (i) cross-setting contradictions such as a Given/When/Then minimum larger than the acceptance criteria minimum, which no story can ever satisfy (a Given/When/Then count cannot exceed the criteria count), so an organisation can lock its own definition of ready.
  Risk if proceeding: the test plan invents answers and the web and the command line, which both call this function, still agree but disagree with what the owner approved.
  Fix: add a short table of these cases to the story or its format file with the expected outcome, and either reject or warn on the contradiction in (i). Take (a) back to the owner as a format clarification.

- **[1-M3]** C — The SHA-256 hash is defined only as "the hash of the text it was given". The web path hands over text decoded from the GitHub Contents API (LF line endings, no byte order mark stripped); the command line (gac-s10c) reads a working copy that, on Windows with `core.autocrlf`, holds CRLF. The same commit therefore hashes differently on the two surfaces, so "which rules were in force" (product constraint 5) cannot be compared between a web result and a command line run.
  Risk if proceeding: audit hashes that never match.
  Fix: define the hash input (raw bytes of the committed blob, or text after stripping a byte order mark and converting CRLF to LF) and test both.

- **[1-M4]** C — AC7 is not testable by a plain Node test as written. "a comparison of old and new verdicts over the repository's stored stories" needs the old verdicts frozen before the change; if the old code is replaced the comparison has nothing to compare against. It also bundles two assertions (verdicts equal; failure messages naming 3 unchanged).
  Fix: split into two ACs and say the old verdicts are captured to a committed fixture from the unchanged validator before the edit (the fixture is a test artefact, generated once, and named in the story).

- **[1-M5]** D / E — Touchpoints that will break are not named. `governance/check-list.json` (lines 1146 and 1189) quotes the exact validator line "stderr: `H2 FAIL: minimum 3 ACs required, found ${acMarkers.length}`," and `src/enforcement/check-list.js` fails when a cited line "no longer holds the quoted text" or moves. Turning the 3 into a variable changes that line. Existing tests assert the text (`tests/check-cli-outer-loop.js` T8c and T9c). `ruleVersion()` in `gate-check-results.js` hashes the whole validator file, so every result recorded afterwards carries a new rule version (acceptable, but unsaid).
  Fix: add `governance/check-list.json` and its test to the story's touchpoints, and say that the rule version changes.

---

## LOW findings — note for retrospective

- **[1-L1]** A — Benefit linkage names the Tier 3 metric (no edit takes effect below a platform floor) and Metric 5 but not Metric 2 (the diagram matches what actually runs), although the benefit-metric coverage matrix and the epic table both list gac-s10a under Metric 2.
- **[1-L2]** E — AC6 rejects the whole file for a prototype pollution key (`__proto__`, `constructor`, `prototype`); the owner-approved format (rule 4) rejects the whole file only for "malformed or too large", and the story says the format file wins on any difference. Say at what depth the key is looked for (any depth, or only the top level and `thresholds` and `modes`) and record the addition in `decisions.md`.
- **[1-L3]** C — AC3, AC4 and AC8 carry several assertions each (for AC3: rejected, platform value applied, rejection names three things, other settings unaffected). Split or list as sub-checks of one observable result.
- **[1-L4]** D — Abbreviations not expanded on first use: `H2` ("definition-of-ready check H2"), `SHA-256`, `ACs` (in the pre-check). The ADR is expanded.
- **[1-L5]** A — The Tier 3 metric rows say "Sign-off required at DoR: Yes"; the story does not mention who signs, which will surface at definition of ready.
- **[1-L6]** E — The floors file duplicates nothing, but its relation to `gac-s6` (the platform owner switching a stage's platform mode) is only implicit: when the platform switches a stage to `block` later, the organisation's floor for that stage rises with it. Say so in one line.

---

## Summary

1 HIGH, 5 MEDIUM, 6 LOW across 1 story.
**Outcome:** FAIL

### SCORE

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS (epic, discovery, metric references present; Metric 2 missing from linkage) |
| Scope integrity | 4 | PASS (out of scope names four excluded behaviours; nothing from the epic out-of-scope list is built) |
| AC quality | 3 | PASS at the threshold, but the HIGH finding is an AC gap that blocks progression |
| Completeness | 4 | PASS (named persona, NFRs, complexity 2 and stability stated) |

Category E: ADR-012 and ADR-013 respected; MC-SEC-01 respected (nothing from the file executed or logged raw); product constraints 2 and 5 cited.

### VERDICT

FAIL — one HIGH finding (the floors file is a new fail-open path with no AC), so /test-plan is blocked until 1-H1 is resolved; the five MEDIUM findings should be resolved in the same edit because three of them decide the function's interface.
