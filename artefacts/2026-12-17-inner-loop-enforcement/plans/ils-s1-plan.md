# Implementation plan: ils-s1, a story cannot be marked branch complete without its inner loop artefacts

**Story:** artefacts/2026-12-17-inner-loop-enforcement/stories/ils-s1.md
**Test plan:** artefacts/2026-12-17-inner-loop-enforcement/test-plans/ils-s1-test-plan.md
**Definition of ready:** artefacts/2026-12-17-inner-loop-enforcement/dor/ils-s1-dor.md (Proceed: Yes)

## Findings before planning

- The only reader of a branch-complete record is `validateBranchComplete` in `src/enforcement/cli-outer-loop.js`, reached by `skills validate` and `skills gate-advance`. No code writes a record, and `skills/branch-complete/SKILL.md` does not mention one today.
- `src/web-ui/routes/journey.js` (about line 2836) sets `stage: "branch-complete"` when definition of ready is confirmed in the web interface. It writes no record and does not call the gate. It is a direct state write, out of scope for this story, and `journey.js` is not a touch point.
- `.github/` holds no second copy of skills or templates.
- `governance/check-list.json` quotes validator and skill lines by number, so it is updated after the edits.
- Baseline before changes: 82 test files that read the files concerned, plus the check list, state integrity, lint and skill contract checks, all pass. `npm test` is not run (instruction: it runs git commands).

## File map

| File | Change |
|------|--------|
| `tests/check-ils-s1-inner-loop-record.js` | New tests for AC1 to AC8 and the security and time requirements |
| `governance/inner-loop-artefacts.json` | New list of the inner loop artefacts |
| `src/enforcement/cli-outer-loop.js` | Branch complete gate reads the list |
| `tests/check-gav-s1-gate-advance-validation.js` | Passing fixture gains artefact files |
| `tests/check-cdg7-gate-advance.js` | Fixture gains artefact files |
| `templates/definition-of-ready-checklist.md`, `skills/definition-of-ready/SKILL.md` | Coding agent instructions say to follow the inner loop |
| `skills/branch-complete/SKILL.md` | Write the record, run the gate |
| `skills/implementation-plan/SKILL.md`, `skills/implementation-review/SKILL.md` | Save the artefact to a file |
| `governance/check-list.json` | Line numbers, quoted text, branch complete note |

## Record format

```json
{
  "storyId": "<story id>",
  "prUrl": "<pull request URL>",
  "verifyStatus": "passed",
  "innerLoopArtefacts": {
    "<id from the list>": "<path from the repository root>",
    "<id from the list>": { "skipped": true, "decisions": "artefacts/<feature>/decisions.md" }
  }
}
```

"Names the story" means the file contains the story id as a whole token (`ils-s1` does not match `ils-s10`). A skip needs a file called `decisions.md`, inside the repository, containing the story id and the artefact's name or id.

## Task 1: list and gate, path present (AC1, AC2, AC7, AC8, NFRs). Model class: balanced

1. Write `tests/check-ils-s1-inner-loop-record.js`: each case makes its own temporary repository folder holding a fixture list and files, and calls `validate(record, 'branch-complete', root)`.
2. Run `node tests/check-ils-s1-inner-loop-record.js`. Expected: FAIL (the gate ignores artefacts).
3. Add `governance/inner-loop-artefacts.json` with `implementation-plan` ("implementation plan", skill `implementation-plan`) and `review-record` ("review record", skill `implementation-review`). In `cli-outer-loop.js` add:

```js
const INNER_LOOP_LIST = 'governance/inner-loop-artefacts.json';

// Contents of a file the record names, or why it is refused.
function readRecordedFile(relPath, repoRoot) {
  if (typeof relPath !== 'string' || !relPath.trim()) return { problem: 'no file path is recorded' };
  const root = path.resolve(repoRoot);
  const abs = path.resolve(root, relPath);
  const outside = { problem: `${relPath} is outside the repository` };
  if (!abs.startsWith(root + path.sep)) return outside;
  try {
    const real = fs.realpathSync(abs);
    if (!real.startsWith(fs.realpathSync(root) + path.sep)) return outside;
    const content = fs.readFileSync(real, 'utf8');
    return content.trim() ? { content } : { problem: `${relPath} is empty` };
  } catch (_) {
    return { problem: `${relPath} is missing or unreadable` };
  }
}
```

and `checkInnerLoopArtefacts(data, repoRoot)`, returning `{ errors, skips }`, which fails closed when the list is missing, unreadable or empty, or the record has no `storyId`; `validateBranchComplete(resolved, repoRoot)` calls it after the existing `prUrl` and `verifyStatus` checks.
4. Give the passing fixtures in `check-gav-s1` and `check-cdg7` their artefact files.
5. Run the three test files. Expected: PASS. Commit "Require inner loop artefacts at the branch complete gate".

## Task 2: recorded skip (AC3, AC4). Model class: balanced

Add the skip tests first (expected FAIL), then in the loop over the list:

```js
if (entry && typeof entry === 'object' && entry.skipped === true) {
  // needs a decisions.md that names the story and the artefact
}
```

The passing output lists each skip with its decisions path. Commit "Accept an inner loop skip that a decisions file records".

## Task 3: instructions (AC5, AC6). Model class: fast

Add the text tests first (expected FAIL), then edit the template, the four skills. They refer to "the inner loop artefacts" and `governance/inner-loop-artefacts.json`, not to individual names. Run the tests and `node .github/scripts/check-skill-contracts.js`. Expected: PASS. Commit "Tell the inner loop to record its artefacts".

## Task 4: check list. Model class: fast

Run `node scripts/check-gate-list.js`, update line numbers and the branch complete entry's note so it states what the gate checks and what it does not. Expected: OK. Commit "Update the check list for the branch complete gate".

## Verify

Run every test that reads a changed file, the four checks, walk the verification script's eight scenarios, then an implementation review saved to `review/ils-s1-implementation-review.md` is part of this story's own inner loop. That file is outside the files this session may write, so the review is reported to the caller instead.

## Fixes after the independent review

The review found the gate could be passed with no inner loop work. These rules replace the ones under "Record format" above. Each is tested first.

1. The record itself is refused as an artefact, one file cannot serve two artefacts, and each artefact sits in `artefacts/<feature>/<folder>/`, with `folder` named in the list.
2. A skip needs the line `Skip: <story-id> <artefact-id>, approved by <name>` in a `decisions.md`, written only after the owner says so.
3. A longer story ID that contains the story ID does not count.
4. A path with backslashes is refused on every platform.
5. Local merge instructions: record and gate, remove the worktree, then delete the branch.
6. The numbered inner loop list in the definition of ready skill includes the implementation review.

## Extension approved by the owner

The owner approved adding `src/enforcement/cli-gate-advance.js` and `skills/subagent-execution/SKILL.md` to the files of this story. Tested first.

1. Through `gate-advance`, the branch complete record must be for the story being advanced, and its artefacts and decisions file must be in that feature's folder.
2. `gate-advance` writes only the fields and stage values of the named gate, and refuses the whole call otherwise.
3. Subagent execution says to save the review record.
4. Each list entry names a file name suffix (`-plan.md`, `-implementation-review.md`), so that an outer loop review report or another note in the same folder cannot stand for an artefact.
5. A file must be named `<story id or slug><suffix>`, the names taken from `pipeline-state.json`, so that a sibling story's file cannot stand for this one.
6. A `Skip:` line inside a fenced code block does not count.
