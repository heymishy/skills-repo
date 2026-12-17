---
name: implementation-plan
description: >
  Produces a bite-sized, task-by-task implementation plan from a DoR artefact
  and test plan. Every task has exact file paths, complete code, TDD steps,
  run commands with expected output, and a commit message. Assumes the
  implementing agent has zero codebase context. Use after branch setup and
  before subagent-execution or task-by-task TDD. Run when someone says
  "write the implementation plan", "plan the tasks", "break this into tasks",
  or "task plan".
triggers:
  - "write the implementation plan"
  - "implementation plan"
  - "plan the tasks"
  - "break this into tasks"
  - "task plan"
---

# Implementation Plan Skill

**Timing capture:** Note the current time (ISO 8601) as `startedAt` before doing anything else below — pass it through to the `appendTimingRecord` call in this skill's State-update step so `durationMs` reflects this skill's own elapsed time.

## Entry condition

1. DoR artefact at `artefacts/[feature]/dor/[story-slug]-dor.md` with `Proceed: Yes`
2. Test plan at `artefacts/[feature]/test-plans/[story-slug]-test-plan.md`
3. Worktree exists — run /branch-setup first if not

If not met:

> ❌ Entry condition not met.
> Missing: [list what is missing]
> Run /workflow to see your current pipeline state.

---

## Step 1 — Load inputs

Read:

1. DoR coding agent instructions block (goal, constraints, oversight level)
2. Test plan — all ACs and their test cases
3. AC verification script
4. Architecture constraints from the story artefact

State what was loaded:

> **Loaded:** [story title]
> ACs: [N] | Tests: [N] | Arch constraints: [summary or "None specified"]
>
> Building implementation plan.

---

## Step 1.5 — Apply context policy overlays

Before planning tasks, read `.github/context.yml` and apply:

- `optimization.token_policy.*`: keep the plan concise by default; include full
  code blocks only where needed for execution clarity
- `optimization.routing.*`: annotate each task with recommended model class
  (`fast/cheap`, `balanced`, or `deep-reasoning`) for /subagent-execution
- `mapping.stage_aliases` and `mapping.artefact_aliases`: include org-specific
  labels in section headings (keep canonical pipeline names in parentheses)

If no context values exist, use canonical names and default verbosity.

---

## Step 2 — Map file structure

Before writing tasks, identify every file to be created or modified.

Rules:
- One clear responsibility per file
- Test files mirror source files (e.g. `src/foo.ts` → `tests/foo.test.ts` for TypeScript, `src/foo.py` → `tests/test_foo.py` for Python, etc.)
- Follow existing patterns in the codebase — do not restructure unilaterally
- Files that change together live together
- Prefer smaller, focused files over large files that do too much

Output a file map using the `## File map` section from `templates/implementation-plan.md`.

Ask for confirmation before writing tasks:

> **File map above.** Does this look right, or should I adjust anything?
> Reply: looks good — or describe the change

---

## Step 3 — Write the plan

Save this plan to `artefacts/[feature]/plans/[story-slug]-plan.md`.

Conforms to `templates/implementation-plan.md`.

Populate one Task block per AC (or per logical behaviour if an AC is broad).
Follow the file map produced in Step 2. Every task must have:
- Exact file paths (no `[placeholder]` remaining in paths)
- Complete code in Step 3 (not "add validation here")
- A failing test written before the implementation step
- Expected output for every run command
- A commit message in imperative mood

**Task granularity rules:**

- Each task = 2–5 minutes of focused work
- One AC per task (or one logical behaviour if an AC is broad)
- Never "implement X" — show the actual code
- Never "run tests" without showing the expected output

---

## Step 4 — Self-review checklist

After writing the plan, check each task:

- [ ] Exact file paths (no `[placeholder]` remaining in paths)
- [ ] Complete code in Step 3 (not "add validation here")
- [ ] Failing test written before implementation step
- [ ] Expected output for every run command
- [ ] Commit message in imperative mood
- [ ] No scope beyond the relevant AC

Fix any issues before saving.

---

## Step 5 — Save and hand off

Save to `artefacts/[feature]/plans/[story-slug]-plan.md`.

The plan is an inner loop artefact (`governance/inner-loop-artefacts.json`): it must name the story ID, and the branch complete gate reads the file.

**Before reporting completion, write pipeline-state.json** (see State update below).
This must happen as part of this step — not deferred to "after we start coding".
The visualiser shows tasks as soon as the plan is saved; if you skip this write, the viz shows 0 tasks throughout execution.

> ✅ **Implementation plan saved**
>
> Path: `artefacts/[feature]/plans/[story-slug]-plan.md`
> Tasks: [N]
> ACs covered: [N]/[N]
> pipeline-state.json: tasks array written ✅
>
> **Next step:**
> 1. Subagents available → run /subagent-execution (recommended)
> 2. Single session → use /tdd task by task
>
> Reply: 1 or 2

---

## Red flags

- Plan shows "implement X" rather than actual code → fill it in
- Tasks longer than 5 minutes → split them
- ACs not covered by any task → add a task or note the gap in a PR comment
- Scope beyond the DoR → remove it

---

## Integration

**Reads:** DoR artefact, test plan, AC verification script, story artefact
**Produces:** `artefacts/[feature]/plans/[story-slug]-plan.md`
**Follows:** /branch-setup
**Precedes:** /subagent-execution or /tdd (task by task)

---

## State update — mandatory final step

**Timing instrumentation:** Append one record to `.github/pipeline-timings.jsonl` via `scripts/lib/pipeline-timings.js`'s `appendTimingRecord({skill, featureSlug, storySlug, stage, startedAt})` — `skill` is this skill's own name, `stage` matches this skill's stage value, `startedAt` is the time captured at the top of this skill. A write failure here is non-fatal and must not block this skill's own completion. `featureSlug`/`storySlug` are the same `[feature]`/`[story-slug]` values already used throughout this skill's own artefact path references — known from the active story/worktree this session is executing, not something this skill resolves separately.

> **Mandatory.** Do not close this skill or produce a closing summary without writing these fields. Confirm the write in your closing message: "Pipeline state updated ✅."

**Pipeline-state write safety — fetch from master before every write:**

Fan-out concurrent worktrees each hold a stale copy of `pipeline-state.json` from branch-creation time. Writing to that stale copy silently overwrites every other story's updates that merged while this branch was open. Always fetch from `origin/master` immediately before writing — never from the worktree's disk copy. (This "always fetch" framing is correct specifically because this skill writes exactly once, at the very start of the inner coding loop — there is no prior local-only accumulation on this branch yet to lose. `subagent-execution/SKILL.md`'s own Pipeline-state write safety section explains why this framing becomes wrong for a skill that writes multiple times per story — do not copy this "always fetch" wording into a multi-write context without also copying that scoping nuance.)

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
// outputs) -- the accumulated source of truth for every field this branch
// has already written locally (e.g. dorStatus from /definition-of-ready's
// own earlier checkpoint on master, already present in the fetched copy
// here since that ran before this worktree existed -- but never assume;
// always read local first).
const localNow = JSON.parse(require('fs').readFileSync('.github/pipeline-state.json', 'utf8'));
const localStoryEntry = /* find this story's own entry in localNow.features[...].stories[...] */;
// --- merge localStoryEntry's fields onto s's corresponding story entry ---
require('fs').writeFileSync('.github/pipeline-state.json', JSON.stringify(s, null, 2) + '\n', 'utf8');
```

**Rule (six steps, no exceptions):**
1. `git fetch origin master` with a 5-second timeout — if origin is not reachable, warn and fall back to the local branch copy
2. Read from `git show origin/master:.github/pipeline-state.json` (or the local worktree file on fallback) — not from the stale worktree file unless origin is unreachable
3. Log the SHA — one-line audit trail enabling post-hoc reconstruction of any merge inconsistency
4. **Separately, read this story's own current entry from the local worktree file on disk** (`fs.readFileSync`, not from memory) — the accumulated source of truth for every field already written locally, not the fetched master copy's version of this story, and not a reconstruction from only this step's own new outputs (psms-s1)
5. Merge that local entry's fields onto the fetched master copy's corresponding story entry
6. Write back — the worktree file is now current-master (for every other story/feature) + this story's own locally-accumulated update

This applies even when the worktree copy appears current — always fetch immediately before the write, not at branch-creation time.

Update `.github/pipeline-state.json` in the **project repository** when the implementation plan is saved:

- Set the story `stage: "implementation-plan"`, `health: "green"`, `updatedAt: [now]`
- Populate the story `tasks` array from the plan. Each task entry:
  ```json
  {
    "id": "task-1",
    "name": "Short task title",
    "tddState": "not-started",
    "file": "artefacts/[feature-slug]/plans/[story-slug]-plan.md"
  }
  ```
  Set `file` to the path of the plan artefact (all tasks in a story share the same plan file). The visualiser will render each task name as a clickable link to the plan markdown.

**Parent propagation (apply to every inner loop state write):**
- Do **not** bump the feature-level `updatedAt` from this per-story write. Only a genuine feature-level milestone (`/discovery`, `/benefit-metric`, `/definition`) bumps it, via a `feature.<field>=...` argument to `bin/skills advance`/`gate-advance` — that is the only write path that touches `feature.updatedAt`. `bin/skills advance` stamps this story's own `updatedAt` automatically; you do not need to pass it explicitly. Unconditionally bumping `feature.updatedAt` on every per-story write was the root cause of concurrent same-feature stories colliding on that one shared JSON line — see `artefacts/2026-07-11-pipeline-conflict-reduction/decisions.md` (pcr-s1, AC3/AC4).
- Recompute the parent epic `status` from its stories: if every story in the epic is done (`dodStatus: "complete"`, `prStatus: "merged"`, or all tasks `tddState: "committed"`), set epic `status: "complete"`; if any story has an active inner loop stage, set `status: "in-progress"`; otherwise `"not-started"`
