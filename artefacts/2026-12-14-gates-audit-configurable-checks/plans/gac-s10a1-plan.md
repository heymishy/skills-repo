# Read an organisation's rule file text against the platform floors with one pure function — Implementation Plan

> **For agent execution:** single session, /tdd task by task.

**Goal:** Make every test in the gac-s10a1 test plan pass, writing the failing tests first, with no scope beyond the story's ACs (Acceptance Criteria).
**Branch:** `feature/gac-s10a1`
**Worktree:** `.worktrees/gac-s10a1`
**Test command:** `node tests/check-gac-s10a1-tenant-rules-function.js` (the full suite is not run in this worktree, because it makes real git commits). Also run `node scripts/check-gate-list.js`, `node scripts/check-pipeline-state-integrity.js` and `node scripts/ci-lint.js`.

---

## File map

```
Create:
  src/enforcement/tenant-rules.js                        — the pure function interpretTenantRules(text, floors, platformModes) and the single normaliser hashRuleText(text); requires only crypto (ADR-013: rules are interpreted only in the shared governance package)
  tests/check-gac-s10a1-tenant-rules-function.js         — plain Node tests, T1 to T66 of the test plan plus extra tokenizer hardening rows
  tests/fixtures/gac-s10a1-gwt-above-criteria.json       — exact content from the test plan, one line feed at the end
  artefacts/2026-12-14-gates-audit-configurable-checks/plans/gac-s10a1-plan.md — this plan
```

Model class for every task: balanced. No other file changes (the contract lists no other touch point; `scripts/run-all-tests.js` discovers the test by name and is not edited). The test file reads `governance/check-modes.json` as an input only.

## Module interface

```js
module.exports = {
  interpretTenantRules(text, floors, platformModes) -> { settings, rejections, notRecognised, notices, state, hash, schemaVersion, note },
  hashRuleText(text) -> 'none' | 64 lower-case hexadecimal characters,
};
```

Internal (not exported, tested only through the two functions): `toBytes`, `normalise` (BOM and CRLF), `findKeyFault` (the hand-written duplicate and forbidden key scanner), `resolveThreshold`, `resolveModes`, `resolveNote`.

## Decisions made while planning (not stated in the story)

- Order of the malformed checks: empty, then not valid UTF-8 (8-bit Unicode Transformation Format), then over 10240 bytes, then not valid JSON, then not a JSON object, then forbidden or duplicate key (first one met in file order), then schemaVersion. Every test uses one fault, so the order is not asserted beyond this.
- `platformModes` may be the stage map itself or the whole `governance/check-modes.json` object (the map is then `.stages`); the five stage names are fixed. Floors and platform modes that are not valid throw a `TypeError` (a caller defect, never a silent default).
- `given` in a rejection: strings are cut to the first 100 code points; arrays and objects become their JSON text cut to 100 code points; other values are carried as they are. This keeps any rejected value small, as the story requires for a note.
- Rejection order: thresholds (criteria, then Given/When/Then), then modes in stage order, then note; a rejected section sits where its settings would. `notRecognised` order: top level, then `thresholds.`, then `modes.`, each in file order.
- A string or Buffer is accepted; any other non-null type throws `TypeError`. `Uint8Array` is treated as a Buffer.

## The scanner (the main risk)

`findKeyFault(text)` runs only on text that `JSON.parse` already accepted, so it need not validate. It walks characters with a stack of open containers. A string token is read by skipping a backslash and the character after it; at a key position (inside an object, after `{` or `,`) the token is decoded with `JSON.parse` so escapes and surrogate pairs compare on their decoded names, checked against the forbidden names (`__proto__`, `constructor`, `prototype`) and a per-object `Set` of seen keys. Arrays push a container with no key set; values that are strings never reach the key checks. Everything else (numbers, literals, punctuation) only moves the position.

---

## Tasks (each: failing test, run RED, minimal code, run GREEN)

### Task 1: the normaliser, the hash and the no-file result (AC1, AC11 partly, T52)
Tests T1 to T3, T52, plus hash independence rows. Code: skeleton, `toBytes`, `normalise`, `hashRuleText`, no-file result, validation of floors and modes.

### Task 2: the malformed gate before the scanner (AC8 rows, AC9, AC10, AC12)
Tests T24 to T31, T36, T45 to T49, T53, T55. Code: empty, UTF-8, size, JSON parse, object, schemaVersion, the malformed result carrying the hash.

### Task 3: the duplicate and forbidden key scanner (AC8 rows, hardening) — built first on its own tests
Tests T32 to T35, T38 to T44, T54, plus extra rows for strings, escapes, nesting and arrays (braces and quotes inside strings and keys, an escaped quote and an escaped backslash in a key, a colon inside a key, keys with unicode escapes and surrogate pairs, an object inside an array inside an object, forbidden keys at depth 1 to 5 and under unknown keys, the same key in sibling objects, a value equal to a forbidden name). Code: `findKeyFault`.

### Task 4: the combination rule, the reasons and the unknown keys (AC2 to AC7, AC13, AC16, T37)
Tests T4 to T23, T37, T56 (with the fixture file), T62. Code: thresholds, modes, note, sections, unknown keys, rejection objects, the cut `given`.

### Task 5: whole-function properties and NFRs (AC11 full, AC14, AC15, NFR)
Tests T50, T51, T57 to T61, T63 to T66. Code: any fix these expose (the module is expected to pass already; if one fails, fix the module, not the test).

---

## Check after the last task

`node tests/check-gac-s10a1-tenant-rules-function.js` all green; `scripts/check-gate-list.js`, `scripts/check-pipeline-state-integrity.js` and `scripts/ci-lint.js` pass; `git status` shows only the four files above. The implementation review record is written by the orchestrator after an independent review.
