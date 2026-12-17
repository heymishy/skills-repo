---
name: branch-complete
description: >
  Completes a development branch: runs final test verification, presents four
  structured options (merge locally, open draft PR, keep branch, discard),
  executes the chosen option, and cleans up the worktree. PRs are always opened
  as drafts - never mark ready for review. Use when implementation is done and
  /verify-completion has passed in this session.
triggers:
  - "complete the branch"
  - "open a PR"
  - "finish the implementation"
  - "wrap up the branch"
  - "branch complete"
  - "ready to PR"
---

# Branch Complete Skill

**Timing capture:** Note the current time (ISO 8601) as `startedAt` before doing anything else below — pass it through to the `appendTimingRecord` call in this skill's State-update step so `durationMs` reflects this skill's own elapsed time.

## Entry condition

/verify-completion must have passed in this session.

If not:

> ❌ Run /verify-completion first.
> Do not open a PR against failing tests or unverified ACs.

---

## Step 1 - Final test verification

**Before running the full suite below, check for an already-fresh `/verify-completion` result** — read the most recent `verify-completion`-stage record for this story via `scripts/lib/pipeline-timings.js`'s `getMostRecentRecord({storySlug, featureSlug, stage: 'verify-completion'})` (both `storySlug` and `featureSlug` as the filter, not just "this story," to guard against slug collisions across features) and pass the result to `scripts/lib/branch-complete-freshness.js`'s `decideSkipOrRun(record, {lastCommitTimestamp})`. `lastCommitTimestamp` MUST be obtained from this same module's `getLastCodeCommitTimestamp()` — never from a raw `git log -1` — because a raw git-log call always picks up `/verify-completion`'s own just-made bookkeeping commit (its mandatory bookkeeping writes to pipeline state and pipeline timings), which always postdates its own record, making the freshness check always report not-fresh even when nothing actually changed. `getLastCodeCommitTimestamp()` excludes a commit from consideration only when every file it touches matches one of its bookkeeping-path exclusions -- a commit that touches a bookkeeping path alongside any real code file is still counted as a code commit. If `decideSkipOrRun` returns `{skipped: true}`, reuse that result and skip the rerun below and proceed to Step 2. If `{skipped: false}`, run the full suite as below. Either way, do not append a timing record here — hold this decision for the State-update step below, which appends the single timing record for this run, including `skipped`.

```bash
[test command]
```

Also re-run `/verify-completion`'s route/handler E2E coverage check if the diff has changed since that gate last ran — confirm nothing new is broken and the same residual-risk list from its Step 4 report still holds. This E2E recheck has its own independent condition (whether the diff has changed since that gate last ran) and always runs as specified above regardless of the skip/run decision above — skipping the full-suite rerun does not skip or otherwise affect it.

**If tests fail:**

> Tests failing ([N] failures). Must fix before completing.
>
> [Show failures]
>
> Cannot proceed with merge or PR until all tests pass.

Stop. Do not present options.

**If tests pass:** continue to Step 2.

---

## Step 2 - Determine base branch

Read `source_control.base_branch` from `.github/context.yml` if the file exists.
If not present, detect from git:

```bash
git merge-base HEAD main 2>/dev/null || git merge-base HEAD master 2>/dev/null
```

Use the configured or detected base branch in all subsequent steps.

---

## Step 3 - Present options

```
Implementation complete. What would you like to do?

1. Merge back to [base-branch] locally
2. Push and open a draft PR (recommended for this pipeline)
3. Keep the branch as-is for now
4. Discard this work

Reply: 1, 2, 3, or 4
```

---

## Step 4 - Execute choice

### Option 1 - Merge locally

Run these in the main checkout, where the base branch can be checked out. Commit the inner loop artefacts on the story branch first, so that the merge brings them.

```bash
git checkout [base-branch]
git pull
git merge feature/[story-slug]
[test command]
```

If tests pass after merge, do these in order:

1. Record and gate (below), on the base branch. There is no PR, so `prUrl` is the output of `git rev-parse HEAD` and `prStatus` is `merged`. Commit the record and the state change on the base branch.
2. Remove the worktree (Step 5): `git worktree remove [worktree-path]`
3. Delete the merged branch: `git branch -d feature/[story-slug]`

---

### Option 2 - Push and open a draft PR (default)

```bash
git push -u origin feature/[story-slug]
```

Open a draft pull request / merge request using the command configured in
`context.yml` (`source_control.pr_command`).

**If using GitHub (default):**

```bash
# bash / Git Bash / WSL
gh pr create \
  --title "[story title]" \
  --draft \
  --body "$(cat <<'EOF'
## Story
[Path: artefacts/[feature]/stories/[story-slug].md]

## ACs satisfied
[List each AC from the story with ✅]

## Test plan
[Path: artefacts/[feature]/test-plans/[story-slug]-test-plan.md]

## DoR
[Path: artefacts/[feature]/dor/[story-slug]-dor.md]

## Notes
[Any ambiguities encountered during implementation - if none, write "None"]

## Source issue
[Only when the story has a source issue (pipeline-state `sourceIssue`): write "Fixes #N". Otherwise omit this section.]
EOF
)"
```

```powershell
# PowerShell (Windows native) — write body to temp file, then pass it
$body = @'
## Story
[Path: artefacts/[feature]/stories/[story-slug].md]

## ACs satisfied
[List each AC from the story with ✅]

## Test plan
[Path: artefacts/[feature]/test-plans/[story-slug]-test-plan.md]

## DoR
[Path: artefacts/[feature]/dor/[story-slug]-dor.md]

## Notes
[Any ambiguities encountered during implementation - if none, write "None"]

## Source issue
[Only when the story has a source issue (pipeline-state `sourceIssue`): write "Fixes #N". Otherwise omit this section.]
'@
$tmp = New-TemporaryFile
Set-Content $tmp $body -Encoding UTF8
gh pr create --title "[story title]" --draft --body-file $tmp
Remove-Item $tmp
```

**If using a different platform**, adapt accordingly:
- GitLab: `glab mr create --draft --title "[story title]" --description "[body]"`
- Azure DevOps: `az repos pr create --draft --title "[story title]" --description "[body]"`
- Bitbucket / other: open the PR/MR in the web UI and leave it in draft / review-pending state

The body content (story path, ACs, test plan path, DoR path, notes) is the same regardless of platform.

> Adjust paths if `artefact_root` in `context.yml` is not `.github`.

**Source issue (icf-s1).** If the story fixes a GitHub issue (its `Source issue: #N` line, recorded as `sourceIssue` in `pipeline-state.json`), the PR body MUST contain the closing keyword `Fixes #N`. A sentence that only mentions the issue does not close it (PR #1127 mentioned issue #1121 and left it open). After opening the PR, verify it:

```bash
node scripts/check-source-issue-closure.js --pr <PR number> --issue <N>
```

If it reports that the PR does not list the issue as a closing reference, correct the PR body (`gh pr edit <PR number> --body-file <file>`) and run the check again before reporting the PR URL. The check only reads from GitHub and skips cleanly when `gh` is unavailable. Never close the issue yourself: it closes when the operator merges the PR, and `/definition-of-done` confirms it.

**Leave the PR/MR in draft / review-pending state. Do not mark ready for review.** That is a human action.

Report:

> ✅ Draft PR opened: [PR URL]
>
> Next: after the PR is merged, run /definition-of-done.

Then: record and gate, then cleanup worktree (Step 5).

---

### Option 3 - Keep as-is

> Branch `feature/[story-slug]` kept at [path].
> Worktree preserved.

Do not cleanup worktree.

---

### Option 4 - Discard

**Confirm first:**

> This will permanently delete:
> - Branch `feature/[story-slug]`
> - All commits: [git log --oneline output]
> - Worktree at: [path]
>
> Type **discard** to confirm.

Wait for the exact word "discard". Do not proceed on "yes" or any other input.

If confirmed:

```bash
git checkout [base-branch]
git branch -D feature/[story-slug]
```

Then: cleanup worktree (Step 5).

---

## Record and gate (options 1 and 2, before Step 5)

A story is branch complete only when the gate passes on its record. The inner loop artefacts are listed in `governance/inner-loop-artefacts.json`.

Write the record to `artefacts/[feature-slug]/branch-complete/[story-slug]-record.json`, with one entry under `innerLoopArtefacts` for each `id` in the list:

```json
{
  "storyId": "[story id as in pipeline-state.json]",
  "prUrl": "[PR URL; for a local merge, the output of git rev-parse HEAD]",
  "verifyStatus": "passed",
  "innerLoopArtefacts": {
    "[id from the list]": "[path from the repository root]",
    "[id of a skipped one]": { "skipped": true, "decisions": "artefacts/[feature-slug]/decisions.md" }
  }
}
```

Each artefact needs its own file, in `artefacts/[feature-slug]/[folder the list names]/`, not empty, naming the story ID. Its name is the story's id or slug from `pipeline-state.json` followed by the suffix the list gives, so another story's file, an outer loop review report or another note in the same folder does not count. The record itself does not count. Write paths with forward slashes.

A skip is recorded by this line in the feature's `decisions.md`, on its own line and outside any code block:

```
Skip: [story-id] [artefact-id], approved by [name]
```

The owner's say-so is required before that line is written, and the name is the person who gave it. Never write it on your own judgement, and do not create a file after the fact to stand in for a step that was not done.

Then run the gate. It sets the stage only if the record passes, is for the story named in the command, and every file it names is under that feature's `artefacts/[feature-slug]/` folder. The command writes only the fields of this gate; use `bin/skills advance` for any other field:

```bash
node bin/skills gate-advance [feature-slug] [story-id] branch-complete artefacts/[feature-slug]/branch-complete/[story-slug]-record.json stage=branch-complete prStatus=draft prUrl=[url]
```

If the gate fails, the story is not branch complete: report what it names, then produce the artefact or ask the owner about a skip. For a draft PR, commit the record and the state change and push them to the story branch. Put any skip the gate lists in the PR body.

---

## Step 5 - Cleanup worktree

**For Options 1, 2, and 4 only:**

```bash
git worktree list | grep feature/[story-slug]
git worktree remove [worktree-path]
```

**For Option 3:** keep the worktree.

---

## Quick reference

| Option | Merge | Push | Draft PR | Keep worktree | Remove branch |
|--------|-------|------|----------|---------------|---------------|
| 1. Merge locally | ✓ | - | - | - | ✓ |
| 2. Draft PR | - | ✓ | ✓ (draft) | - | - |
| 3. Keep branch | - | - | - | ✓ | - |
| 4. Discard | - | - | - | - | ✓ (force) |

---

## Red flags

**Never:**

- Open a PR without /verify-completion passing in this session
- Set `stage: "branch-complete"` any other way than through the gate command
- Mark a PR as ready for review (always draft - merge is a human action)
- Merge without verifying tests on the merged result
- Delete work without explicit typed confirmation ("discard")
- Force-push without explicit request

---

## Integration

**Requires:** /verify-completion passed in this session
**Follows:** /verify-completion
**Precedes:** /definition-of-done (run after the PR is merged)
**Cleanup for:** /branch-setup worktree

---

## State update - mandatory final step

**Timing instrumentation:** Append exactly one record to `.github/pipeline-timings.jsonl` via `scripts/lib/pipeline-timings.js`'s `appendTimingRecord({skill, featureSlug, storySlug, stage, skipped, startedAt})` — `skill` is this skill's own name, `stage` matches this skill's stage value, `skipped` carries the `{skipped: true|false}` decision computed by Step 1's `decideSkipOrRun` call, and `startedAt` is the time captured at the top of this skill. This is the one-and-only timing record written for this skill run — Step 1 only computes and holds the decision; it does not append anything itself. A write failure here is non-fatal and must not block this skill's own completion. `featureSlug`/`storySlug` are the same `[feature]`/`[story-slug]` values already used throughout this skill's own artefact path references — known from the active story/worktree this session is executing, not something this skill resolves separately. The timing record's `stage` is always the literal `'branch-complete'`, regardless of what value this skill writes to `pipeline-state.json`'s own `stage` field in the discard-without-PR case — these are two different concepts that happen to usually match.

> **Mandatory.** Do not close this skill or produce a closing summary without writing these fields. Confirm the write in your closing message: "Pipeline state updated ✅."

**Pipeline-state write safety — fetch from master before every write:**

Fan-out concurrent worktrees each hold a stale copy of `pipeline-state.json` from branch-creation time. Writing to that stale copy silently overwrites every other story's updates that merged while this branch was open. Always fetch from `origin/master` immediately before writing — never from the worktree's disk copy. (This "always fetch" framing is correct specifically because this skill's write is a genuine checkpoint commit that will be pushed shortly after — `subagent-execution/SKILL.md`'s own Pipeline-state write safety section explains why this framing would be wrong for a per-task, pre-checkpoint write within the same branch's uncommitted session.)

**This write happens after `/subagent-execution`'s own per-task local writes have already accumulated this story's `tasks[]` array (and after `/verify-completion`'s own local write) — reading the local file first before merging is critical here, not optional, or this final write silently discards everything those earlier same-session writes accumulated.**

```js
const { execSync } = require('child_process');
// Wrap fetch in try/catch with a 5-second timeout. If origin is not reachable,
// fall back to the local branch copy of pipeline-state.json and warn the operator.
let usingLocalCopy = false;
try {
  execSync('git fetch origin master', { timeout: 5000 });
} catch (_) {
  console.warn('[pipeline-state] WARNING: origin not reachable — falling back to local branch copy. Verify state accuracy before merging.');
  usingLocalCopy = true;
}
const masterSha = usingLocalCopy
  ? execSync('git rev-parse HEAD').toString().trim()
  : execSync('git rev-parse origin/master').toString().trim();
const s = usingLocalCopy
  ? JSON.parse(require('fs').readFileSync('.github/pipeline-state.json', 'utf8'))
  : JSON.parse(execSync('git show origin/master:.github/pipeline-state.json').toString());
console.log(`[pipeline-state] read from ${usingLocalCopy ? 'local worktree file' : 'master'} @ ${masterSha}`);
// psms-s1: read this story's own CURRENT entry from the LOCAL worktree file
// on disk (not from memory, not reconstructed from only this step's new
// outputs) -- the accumulated source of truth for tasks[], testPlan.passing,
// and every other field already written locally by /subagent-execution and
// /verify-completion earlier in this same session.
const localNow = JSON.parse(require('fs').readFileSync('.github/pipeline-state.json', 'utf8'));
const localStoryEntry = /* find this story's own entry in localNow.features[...].stories[...] */;
// --- merge localStoryEntry's fields onto s's corresponding story entry ---
require('fs').writeFileSync('.github/pipeline-state.json', JSON.stringify(s, null, 2) + '\n', 'utf8');
```

**Rule (six steps, no exceptions):**
1. `git fetch origin master` with a 5-second timeout — if origin is not reachable, warn and fall back to the local branch copy
2. Read from `git show origin/master:.github/pipeline-state.json` (or the local worktree file on fallback) — not from the stale worktree file unless origin is unreachable
3. Log the SHA — one-line audit trail enabling post-hoc reconstruction of any merge inconsistency
4. **Separately, read this story's own current entry from the local worktree file on disk** (`fs.readFileSync`, not from memory) — the accumulated source of truth for every field already written locally this session, not the fetched master copy's version of this story, and not a reconstruction from only this step's own new outputs (psms-s1)
5. Merge that local entry's fields onto the fetched master copy's corresponding story entry
6. Write back — the worktree file is now current-master (for every other story/feature) + this story's own locally-accumulated update

This applies even when the worktree copy appears current — always fetch immediately before the write, not at branch-creation time.

Update `.github/pipeline-state.json` in the **project repository** after the chosen option is executed. Do this write before the gate command in "Record and gate", and leave `stage: "branch-complete"` to that command, which sets it only if the record passes:

- **Draft PR opened:** set story `prStatus: "draft"`, `prUrl: "[url]"`, `health: "green"`, `testPlan.passing: [confirmed passing count from verify-completion]`, `acVerified: [confirmed AC count]`, `updatedAt: [now]`
- **PR opened (ready for review):** set `prStatus: "open"`, `prUrl: "[url]"`, `testPlan.passing: [confirmed passing count]`, `acVerified: [confirmed AC count]`
- **Merged locally:** set `prStatus: "merged"`, `health: "green"`, `testPlan.passing: [confirmed passing count]`, `acVerified: [confirmed AC count]`
- **Branch kept / discarded:** set `stage: "verify-completion"` (no PR yet)

> **Why testPlan.passing matters:** The CI audit comment reads this value directly from pipeline-state.json on the PR branch HEAD. If it is 0 while `prStatus` is `draft` or `open`, every story in the audit record shows `0/N passing` regardless of actual test results. Set it to the confirmed count from /verify-completion before or immediately after opening the PR.

**Parent propagation (apply to every inner loop state write):**
- Do **not** bump the feature-level `updatedAt` from this per-story write. Only a genuine feature-level milestone (`/discovery`, `/benefit-metric`, `/definition`) bumps it, via a `feature.<field>=...` argument to `bin/skills advance`/`gate-advance` — that is the only write path that touches `feature.updatedAt`. `bin/skills advance` stamps this story's own `updatedAt` automatically; you do not need to pass it explicitly. Unconditionally bumping `feature.updatedAt` on every per-story write was the root cause of concurrent same-feature stories colliding on that one shared JSON line — see `artefacts/2026-07-11-pipeline-conflict-reduction/decisions.md` (pcr-s1, AC3/AC4).
- Recompute the parent epic `status` from its stories: if every story in the epic is done (`dodStatus: "complete"`, `prStatus: "merged"`, or all tasks `tddState: "committed"`), set epic `status: "complete"`; if any story has an active inner loop stage, set `status: "in-progress"`; otherwise `"not-started"`

**Human action note:** When a human merges the PR, update `prStatus: "merged"` in the state file, or run `/workflow` to reconcile - it will detect the merge from artefacts.
