---
name: definition-of-done
description: >
  Post-merge validation. Checks that the merged PR satisfies the ACs and test plan
  for the story. Produces a DoD artefact recording AC coverage, any deviations, and
  metric signal status. Use when a PR is merged and someone says "mark as done",
  "definition of done", "validate the story", or "check what shipped".
  Requires merged PR, story artefact, test plan, and DoR artefact.
triggers:
  - "mark as done"
  - "definition of done"
  - "validate the story"
  - "check what shipped"
  - "post-merge check"
  - after PR merge
---

# Definition of Done Skill

**Timing capture:** Note the current time (ISO 8601) as `startedAt` before doing anything else below — pass it through to the `appendTimingRecord` call in this skill's State-update step so `durationMs` reflects this skill's own elapsed time.

## Eval mode (inline artefacts)

If the operator input is a structured bundle containing the story, test plan summary, DoR artefact summary, metric context, and PR description inline:

- Treat the inline content as satisfying the entry condition check — do not look for artefact files on disk.
- Skip the interactive confirmation at Step 1 — proceed directly through all pipeline steps in a single pass.
- Run the full DoD pipeline against the inline content: AC coverage → out-of-scope check → test plan coverage → NFR check → metric signal → verdict.
- Do not save artefacts or update `pipeline-state.json`.

The inline bundle format looks like: `Operator instruction: Please run /definition-of-done for the story and supporting artefacts below.` followed by structured Story, Test plan summary, DoR summary, Metric context, and PR description sections.

---

## Entry condition check

Before asking anything, verify:

1. PR has been merged (not just opened or approved)
2. Story artefact exists
3. Test plan artefact exists
4. DoR artefact exists (confirms story went through the full pipeline)

If not met:

> ❌ **Entry condition not met**
> [Specific issue — e.g. "PR is not yet merged. Run this after merge, not before."]
>
> **Check PR status:** run `gh pr view <number>` to confirm whether the PR is merged, open, or still a draft.
>
> **Next steps to reach merge:** mark PR ready for review → obtain approval → merge → re-run `/definition-of-done`.
>
> **Why this gate exists:** DoD validates what has actually shipped, not what is proposed in an open PR. Running it before merge produces AC coverage against unmerged code, which is not a valid signal.
>
> Run `/workflow` to see the current pipeline state.

---

## Step 1 - Confirm the story and PR

State what was found:

> **Story:** [story title]
> **PR:** [ref] - merged [date]
> **ACs to check:** [n]
> **Tests from plan:** [n]
>
> Running definition-of-done check. Ready?
> Reply: yes - or specify a different story/PR

**Source issue (icf-s1).** If the story has a source issue (its `Source issue: #N` line, `sourceIssue` in `pipeline-state.json`), run:

```bash
node scripts/check-source-issue-closure.js
```

- Issue closed: record "closed by PR #[n]" in the DoD's **Source Issue Closure** section.
- Issue still open although the PR is merged: this is a **deviation**, not a stop. Record it in the **Source Issue Closure** section and offer the operator the closing action: "Issue #N is still open after PR #[n] merged. Close it with a comment naming the PR and the evidence? (yes / no)". Only on a clear yes, run `gh issue close N --reason completed --comment "[PR and evidence]"`. Never close an issue without that yes.
- The script skips cleanly when `gh` is unavailable: record "not checked" and continue.

---

## Step 2 - AC coverage check

For each AC in the story, verify the merged code satisfies it.
Reference specific test results or observable behaviour where possible.

Use the AC coverage table format from `templates/definition-of-done.md`.

**A deviation is any difference between implemented behaviour and the AC** -
even if minor. Deviations are not failures, but they must be recorded.

If any AC is ❌:

> ❌ **AC[n] not satisfied: [description]**
>
> What do you want to do?
> 1. Create a follow-up story to address it
> 2. Accept the gap and record it in /decisions as RISK-ACCEPT
> 3. Reopen the PR - this should have been caught before merge
>
> Reply: 1, 2, or 3

### Verification strength — tag every AC's evidence, not just its pass/fail state

A ✅ mark tells you an AC was checked; it doesn't tell you how rigorously. Record one of the following tags alongside each AC's evidence in the AC Coverage table:

- `unit` — a test against mocked/stubbed dependencies
- `integration-real-code` — exercises real, unmocked production code (a real handler, a real script) but not a live deployed environment
- `live-verified` — confirmed against a real running instance (staging or production): a real browser session, a real API call, a real restart, etc.
- `production-observed` — confirmed by directly observing production behaviour or data (a real dashboard, a real log, a real user report)

**An AC whose only evidence is `unit` or `integration-real-code`, but whose actual claim is about an external, real-world effect — a third-party system receiving data, a UI element being visible/usable, a system surviving a real failure or restart — is not fully verified.** That evidence class proves the code runs; it does not prove the claimed real-world effect happened. (Source: two DoDs in the same session both closed `COMPLETE` on unit-test evidence alone for exactly this kind of claim — a PostHog group-identify call, and a session surviving a real machine restart. Both later needed a live re-check to actually confirm; one of the two also surfaced a real, separate blocker — a third-party feature-gate the code path had no way of detecting — that no unit test could ever have found.) When this mismatch exists: either perform the live check now, or mark the AC `⚠️` and record a Follow-up Action naming the specific evidence-class gap — never mark it ✅ on the strength of the weaker evidence alone.

### UI-evidence gate (mandatory when an AC describes browser-observable behaviour)

If an AC's satisfaction depends on how something looks or behaves in a browser — visibility, layout, interaction, an element being reachable or clickable at a real viewport — its verification-strength tag cannot be `unit` or `integration-real-code` alone. One of the following is required before the AC can be marked ✅:

1. **A real browser check** — `/verify-completion`'s own live browser render check already produces this pre-merge; cite that evidence directly if it exists and nothing has changed since.
2. **Playwright evidence** — a spec asserting the element's actual visible state (computed style, viewport visibility, or a screenshot comparison), not just DOM presence.
3. **An explicit RISK-ACCEPT** in `decisions.md`, naming the gap — mirrors the CSS-layout-dependent gap audit already required in Step 4.

If none of the three exists at DoD time, do not mark the AC ✅ — record it `⚠️` with a Follow-up Action naming the missing UI verification.

---

## Step 3 - Out-of-scope check

Verify the merged PR did not implement anything in the story's or epic's
out-of-scope section.

If a violation is found:

> ⚠️ **Scope deviation: [behaviour] was explicitly out of scope.**
>
> This is recorded for /trace and may need a follow-up story.
> Acknowledge and continue?
> Reply: yes - I'll note it / no - this needs to be reverted

---

## Step 4 - Test plan coverage

Before running any verification commands, read `.github/context.yml` and check the `tools` block for the configured test runner. Use that runner in all test commands — never assume `npx jest` or any other framework.

Confirm the tests from the test plan were implemented and are passing in CI.

**Coverage gap audit:** If the test plan contains any `CSS-layout-dependent` gaps:
- Were they RISK-ACCEPTed in /decisions before coding started? (check `decisions.md`)
- Was the manual verification scenario actually executed during pre-code sign-off or post-merge smoke test?
- Record both answers in the DoD artefact - this is the audit trail for layout bugs that ship post-merge.
- If a RISK-ACCEPT was not recorded and a layout bug shipped → flag as deviation (not a failure, but must be recorded).

If any tests were not implemented:

> ⚠️ **Test gap: [test name] was not implemented.**
> Risk: [which AC is now less covered]
>
> Accept this gap?
> 1. Yes - log in /decisions as RISK-ACCEPT
> 2. No - create a follow-up to implement it
>
> Reply: 1 or 2

---

## Step 5 - NFR check

Check the feature-level NFR profile at `artefacts/[feature]/nfr-profile.md` (if it exists).
If it does not exist, fall back to individual story NFR fields.

For each NFR in the profile (or story), confirm it was addressed.

**NFR categories to check:**
- Performance targets — evidence of measurement
- Security requirements — code review confirmation or automated scan results
- Data residency — deployment configuration reviewed
- Availability — no SLA degradation from this change
- Compliance — named clause obligations met; sign-off documented if required

If any NFR has no evidence:

> ⚠️ **NFR not evidenced: [NFR description]**
> What evidence exists that this was addressed?
>
> Reply: describe evidence — or "not addressed, I'll log it"

Update the NFR profile's status if all NFRs in the profile are verified:
- Set `Status: Active → Verified at [date]` in `nfr-profile.md`

If no NFR profile exists and no story-level NFRs:
> ✅ **NFR check: No NFRs defined** — confirmed not applicable at [date]

---

## Step 6 - Metric signal

For each metric in the feature's `metrics` array whose `contributingStories` list includes this story's slug:

**Measurement-ready gate (first question per story):** Is measurement possible yet for this story? (yes / not yet)

If the operator answers **"not yet"**:
- Record `not-yet-measured` as the outcome for this metric.
- Ask for a brief evidence note (e.g. "no user-facing features shipped yet — infrastructure only").
- Move on to the next metric in Step 6. Do not ask for a signal value, trend, or rating.

Record in the DoD artefact:

> **[Metric name]**
> Signal: not-yet-measured
> Evidence note: [operator-supplied evidence note — must not be blank or "N/A"]
> Date measured: null

If the operator answers **"yes"** — proceed with the existing signal-capture flow:

1. Ask for the observed result and date measured.
2. Determine signal status: `on-track` / `at-risk` / `off-track` (see definitions below).

> **[Metric name]**
> Signal: [on-track / at-risk / off-track / not-yet-measured]
> Evidence: [observed result, or "Measurement not yet possible - [reason]"]
> Date measured: [date, or null]

**Signal definitions:**
- `on-track` - current result is within acceptable range of the target
- `at-risk` - partial progress but below minimum validation signal
- `off-track` - result is clearly not trending toward the target
- `not-yet-measured` - measurement is not yet possible (e.g. no real sessions run yet)

This section does not claim success - it records what is now observable.

**State write for metrics:** After capturing signals, update the feature's `metrics` array in pipeline-state.json:
- Set `metrics[x].signal` to the determined value
- Set `metrics[x].evidence` to the evidence string or evidence note (not blank, not "N/A" — must include the operator-supplied brief note for `not-yet-measured` stories)
- Set `metrics[x].lastMeasured` to today's date (ISO 8601) if a measurement was taken, else leave `null`

---

## Output

Conforms to `templates/definition-of-done.md`.
Save to `artefacts/[feature]/dod/[story-slug]-dod.md`.

---

## Completion output

> **Definition of done: [COMPLETE / COMPLETE WITH DEVIATIONS / INCOMPLETE] ✅**
>
> ACs satisfied: [n/n]
> Deviations: [None / n recorded]
> Test gaps: [None / n gaps]
> Verification strength: [n unit / n integration-real-code / n live-verified / n production-observed]
> UI-evidence gate: [N/A — no browser-observable ACs] / [n ACs need a real browser check, Playwright evidence, or RISK-ACCEPT before ✅]
>
> [If COMPLETE WITH DEVIATIONS or INCOMPLETE:]
> Follow-up actions: [list]

**Feature-completion trace check (mandatory, before the /release prompt below):** After writing this story's own state update, check `.github/pipeline-state.json` — does every story across every epic in this story's own feature now show `dodStatus: "complete"`? If not, skip this check silently and go straight to the /release prompt below.

**Automatic playback capture (rpca-s5):** If every story is now complete, before checking for a trace report below, automatically run `/feature-playback`'s own Steps 1-3 (generate the walkthrough document, capture real screenshots) for this feature — the operator does not need to separately say "make a playback package." Step 4 (editorial review) remains a mandatory human gate, unchanged — do not set the package status to `"complete"` yourself; that is still a human action.

If the automatic capture run fails for any reason (staging unreachable, the secret not configured in this session, a network error, or any other exception): this does NOT affect this story's own DoD verdict, which was already determined above from that story's own ACs/tests/NFRs — report the verdict exactly as already computed; the capture failure never downgrades it. Add a named follow-up action to `workspace/state.json`'s own `pendingActions`, identifying the feature slug and the capture failure reason, so it is visible later rather than silently lost. Do not retry automatically and do not block on this failure.

If every story is now complete, check `artefacts/[feature]/trace/` for a report. If none exists, or the most recent one is dated before this story's own DoD date:

> ⚠️ **Run /trace before /release** — every story in this feature just reached DoD-complete, but the full chain (metric orphans, scope deviations, broken references across the whole feature) has never been checked, or was last checked before this story shipped. /release does not check this.
>
> Reply: yes - run /trace now - or skip - proceed to /release anyway (not recommended)

If a trace report already exists dated on or after this story's own DoD date, state that explicitly and proceed directly to the prompt below without re-asking.

> Ready to run /release when all stories in this feature are DoD-complete?
> Reply: yes - or there are more stories to process first

---

## What this skill does NOT do

- Does not approve or merge PRs - that is a human action
- Does not claim metric success without evidence - records what is now observable
- Does not create follow-up stories - flags what needs follow-up for humans to action

---

## State update - mandatory final step

**Timing instrumentation:** Append one record to `.github/pipeline-timings.jsonl` via `scripts/lib/pipeline-timings.js`'s `appendTimingRecord({skill, featureSlug, storySlug, stage, startedAt})` — `skill` is `"definition-of-done"`, `stage` is `"definition-of-done"`, `storySlug` is that story's own slug, `startedAt` is the time captured at the top of this skill. A write failure here is non-fatal and must not block this skill's own completion.

> **Mandatory.** Do not close this skill or produce a closing summary without writing these fields. Confirm the write in your closing message: "Pipeline state updated ✅."

Update `.github/pipeline-state.json` in the **project repository** when the DoD artefact is saved:

- Set story `stage: "definition-of-done"`, `dodStatus: "complete"`, `prStatus: "merged"`, `health: "green"`, `updatedAt: [now]`
- If all ACs are covered: set `releaseReady: true`
- If deviations or gaps exist: set `releaseReady: false`, `health: "amber"`, note deviation in `blocker`
- **Use the gate command for these story fields:** `node bin/skills gate-advance <dated feature slug> <story-id> definition-of-done <dod-artefact-path> dodStatus=complete prStatus=merged health=green releaseReady=true` (the dated feature slug is the artefact folder name, such as `2026-12-21-gate-advance-stage-bug`). The gate validates the artefact first and then writes the fields together with `stage: "definition-of-done"` in one write, so the stage needs no separate call; naming `stage=` yourself still works and is never replaced. It writes only the fields this section lists for the gate (`dodStatus`, `prStatus`, `releaseReady`, `acVerified`, `layoutGapsAtMerge`, `layoutGapsRiskAccepted` and the others the gate allows); the remaining bullets below go through `skills advance`.
- Update the epic `status`: if all stories in the epic are `dodStatus: "complete"`, set epic `status: "complete"`
- **Layout gap audit (from Step 4):** Set `layoutGapsAtMerge: true` if the test plan had any `CSS-layout-dependent` gaps at merge time; set `layoutGapsRiskAccepted: true` if a RISK-ACCEPT was recorded in /decisions before coding started
- **Metrics (from Step 6):** For each metric that was assessed, update the feature's `metrics` array:
  - `metrics[x].signal` ← determined signal value (`"on-track"` / `"at-risk"` / `"off-track"` / `"not-yet-measured"`)
  - `metrics[x].evidence` ← evidence string or `null`
  - `metrics[x].lastMeasured` ← ISO 8601 date string or `null`
- **Deferred-item self-registration (from Step 6, mandatory for every metric recorded `not-yet-measured`):** For each metric whose Step 6 signal was recorded as `not-yet-measured`, run `node scripts/register-deferral.js --hook unmeasured-benefit-metric --metric "[metric name]" --evidence "[the operator-supplied evidence note]" --feature [feature-slug] --story [story-slug]` from the project repository root. It writes one `deferred-item` record to `workspace/incidents.json` (source `unmeasured-benefit-metric`) whose `revisitCondition` carries the metric name and the evidence note. Do not invent a separate storage path. The command rejects a blank or "N/A" evidence note; if it exits non-zero, report the error in the closing message instead of silently skipping it.
- **Guardrails compliance update (from Step 5 — NFR check):** Update the feature-level `guardrails[]` array:
  - For each NFR that was verified in Step 5, update the matching `guardrails[]` entry (by `id`): set `"status": "met"` if verified successfully, `"status": "not-met"` if gaps found, with `"assessedBy": "/definition-of-done"`, `"assessedAt": "[now]"`, `"evidence": "[verification outcome]"`
  - For compliance NFRs with named regulatory clauses: if sign-off is confirmed, set `"status": "met"`; if missing, set `"status": "not-met"` with `"evidence"` noting the gap
  - Merge by `id` — do not remove existing entries from other skills
  - **Schema-valid guardrail values only.** When writing `status`, use only: `met`, `not-met`, `na`, `excepted`, `not-assessed`. Do not use informal synonyms (`pass`, `fail`, `deferred`, `no-breach`, `not-applicable`, `has-finding`). When writing `category`, use only: `mandatory-constraint`, `adr`, `nfr`, `compliance-framework`, `pattern`, `anti-pattern`. Subcategories (`performance`, `security`, `audit`) must be written as `nfr`. These values are validated by `validate-trace.sh --ci` — invalid values cause hard CI failures on agent PRs.
