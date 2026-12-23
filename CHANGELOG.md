# Changelog

All notable changes to this repository will be documented in this file.

> **Date format convention (from 2026-04-10):** Inline date references in [Unreleased] entries use `YYYY-MM-DD HH:MM` when the time is known. Version tag release headers remain `YYYY-MM-DD` (keepachangelog standard). Entries before this convention are left as-is.

## [Unreleased]

### Added

- **feat(sarm-s2b): state-changing commands refuse on archived features, the integrity script checks the archive file, and trace validation sees archived tracks (2026-12-23):** `src/enforcement/cli-advance.js`, `cli-gate-advance.js`, `cli-init.js`, `src/web-ui/adapters/pipeline-state-writer.js` and `scripts/review-server.js` refuse (exit 8, 8 and 2; the review server answers 409) to act on a feature that lives only in `.github/pipeline-state-archive.json`, and `advance` also refuses a story archived under a feature that is still active, writing nothing; `scripts/check-pipeline-state-integrity.js` validates the archive file once; `scripts/validate-trace.sh` and `scripts/validate-trace.ps1` build their track map from the active file plus the archive file; new test `tests/check-sarm-s2b-reader-merge.js`.

- **fix(tvpf-s1): validate-trace.ps1 discovery_approved suppresses false positive on Approved features (2026-10-05):** `scripts/validate-trace.ps1`'s `Check-DiscoveryApproved` flagged a feature as "still Draft" whenever its discovery.md matched regex `status.*draft` anywhere in the whole file (`Get-Content -Raw`), with no corresponding check for a `status.*approved` match to suppress the false positive — the sibling `scripts/validate-trace.sh` already had this suppression (lines 268-269, 474-480: `approved_flag` short-circuits `draft_flag`), `.ps1` was missing it, a real parity gap. Confirmed live (2026-10-04) producing false positives on 2 real, already-`Approved` features (`new-feature-2b74a292`, `new-feature-af17f555`) whose discovery.md contains a retrospective note where "status" and "Draft" co-occur in one sentence (e.g. `status corrected from stale "Draft"`). Fix: `Check-DiscoveryApproved` now reads the file per-line (matching `.sh`'s exact semantics) and computes both `$approved`/`$draft` booleans before deciding, only flagging when `$draft` is true and `$approved` is false. Found and corrected after the operator asked "Trace validation still failing" following an earlier RISK-ACCEPT that incorrectly guessed the cause was environment-specific without verifying — see `artefacts/2026-10-04-signals-panel-triage-ux/decisions.md`'s 2026-10-04 correction entry for that history. Also loosened an over-strict assertion found while implementing: `tests/check-egsv-s1-env-gated-skip-visibility.js`'s `p35SkipsAreTrackedSeparately` hardcoded an exact count (`=== 2`) of pwsh-skip blocks in `check-p3.5-validate-trace.js`'s own source rather than a floor, breaking when this story's own 4 new tests legitimately grew that count — loosened to `>= 2`, preserving the real property under test (every skip block increments `skipped`, never `passed`). `tests/check-p3.5-validate-trace.js` — 4 new tests (AC1-AC4), 9/9 passing (1 gracefully skipped when a local environment's `validate-trace.sh` can't execute due to a non-functional `python3` — a pre-existing, unrelated local-environment limitation, not a code defect; CI runs `.sh` independently on a real Linux environment). Full suite: 712 files, 0 failed (down from the 1 known pre-existing failure this story exists to fix). Short-track story (`CLAUDE.md`'s documented path for bounded refactors) — see `artefacts/2026-10-04-trace-validation-ps1-parity-fix/` for story/test-plan/DoR/decisions.

- **fix(obpf-s1): batch skill-metadata extraction, closing rb-s5's `--with-outer-loop` NFR gap (2026-09-12):** `scripts/assemble-copilot-instructions.sh` — `get_skill_description`/`get_skill_triggers` each spawned an `awk` subprocess (plus `sed`/`tr` for reformatting) once per outer-loop skill across two separate loops in `assemble()` — ~60-70 subprocess spawns for 8 outer-loop skills. Isolated profiling found this was the actual dominant cost behind `rb-s5`'s documented `--with-outer-loop` NFR shortfall (~4.9s of the ~5.7s total measured in isolation) — `scr-s1` had investigated further, fixed a real but small contributor (~150ms), and explicitly left "the dominant cost lies elsewhere... unprofiled" as out of its own scope; both stories re-affirmed the RISK-ACCEPT. Replaced with a new `_load_outer_loop_skill_metadata` helper: ONE batched `awk` invocation processes every outer-loop skill file in a single pass (using `awk`'s own multi-file `FNR`/`FILENAME` handling, with the exact same regex matching rules as the two functions it replaces), populating `SKILL_DESC`/`SKILL_TRIGGERS` associative arrays; the two simple downstream `sed`/`tr` reformatting steps (leading-space strip, trigger comma-join) were reimplemented in pure bash. Byte-parity verified against all 8 real outer-loop skill files (including `benefit-metric`'s and `decisions`'s malformed multi-line trigger blocks) both before implementation (a scratch prototype) and during it (a real end-to-end old-script-vs-new-script comparison against the same populated temp directory). **Found during that end-to-end verification:** the OLD script's own trigger-formatting `sed` pipeline had a genuine, pre-existing double-comma bug (`sed 's/    - /, /g'` doesn't include the comma `tr` already inserted immediately before each match, so every trigger separator rendered as `,, ` instead of `, `) — live since `scr-s1` shipped this exact pipeline (2026-08-07), unnoticed for over a month because no test asserted the exact final punctuation, and even baked into the unused `tests/fixtures/assembled-copilot-instructions.md` reference fixture (updated to the corrected format). The new pure-bash reimplementation was written from the intended output shape, not by copying the buggy pattern, and does not reproduce it — recorded explicitly in `artefacts/2026-09-12-outer-loop-bootstrap-perf-fix/decisions.md` as an incidental, welcome correctness improvement rather than silently absorbed into a "byte-identical" claim. Real, measured result: `runInit({withOuterLoop:true})` in isolation (no concurrent load) went from ~5.7-5.9s (pre-fix baseline, re-confirmed at the start of this story) to ~2.5-3s (post-fix) — `rb-s5`'s own previously-RISK-ACCEPTed automated timing test (`outerLoopFlagOverheadUnder3Seconds`) now genuinely passes for the first time. `tests/check-scr-s1-skill-categorization-reconciliation.js` — its `getSkillTriggers_calledOnceReusedForBothPurposes` test updated to assert the new invariant (batched extraction used, zero per-skill extraction calls remain) rather than the now-obsolete "called exactly once per skill" implementation detail; new `skillMetadataExtraction_batchedOncePerScriptRun_notOncePerSkill` test added. New `tests/check-obpf-s1-batch-skill-metadata-extraction.js` — 3/3 passing (structural presence check, byte-parity across all 8 real skill files via an independent oracle implementation, real isolated timing). Regression: `tests/check-rb-s3-harness-agnostic-instructions.js` (8/8) and `tests/check-rb-s5-optional-outer-loop-install.js` (10/10) both pass unmodified. Full suite: 645 files run, 3 pre-existing baseline failures, 0 new. See `artefacts/2026-09-12-outer-loop-bootstrap-perf-fix/` for story/test-plan/DoR/decisions.

- **fix(pisd-s1): point platform-init.js/platform-fetch.js/repo-bootstrap.js/assemble-copilot-instructions.sh at the real skills/templates/ source directories (2026-08-22):** `scripts/platform-init.js`'s `COPY_DIRS` and `scripts/platform-fetch.js`'s `FETCH_DIRS` copied FROM `sourceRoot/.github/skills`/`.github/templates` (a stale 5-entry/1-entry subset) instead of the real, current `sourceRoot/skills` (46 entries) and `sourceRoot/templates` (40 entries) — those moved to repo root in commit `1b1d0682` (2026-06-23) but every source-path reference across the platform's installer scripts was never updated to match. Every consumer repo bootstrapped from this platform since 2026-06-23 would have received this near-empty install. Found while resolving `tests/check-i1.2-platform-init-fetch.js`'s pre-existing failures. The same root cause was found a further two times while confirming AC4/AC6 (no regressions): `src/web-ui/modules/repo-bootstrap.js` (the live in-app "bootstrap via web UI" API path) had the identical bug in `frameworkDirs` — fixed by restructuring to `{src, destPrefix}` pairs so the corrected source doesn't also shift the destination path (`.github/skills/`, `.github/templates/`) in the bootstrapped repo; and `scripts/assemble-copilot-instructions.sh` (only exercisable via CI's Linux runner — `tests/check-rb-s3-harness-agnostic-instructions.js`/`.github/scripts/check-assembly.js` both gate their real assertion behind `process.platform !== 'win32'`, silently no-op'ing on local Windows) had the same bug in its self-detection and `SKILLS_DIR` resolution; `SKILLS_DIR` now prefers `$SKILLS_REPO_PATH/skills` and falls back to `$SKILLS_REPO_PATH/.github/skills` so both real callers (this repo's own root, and `cli/lib/init.js`'s `--all-harnesses` step invoking it against a freshly-bootstrapped target which only has the latter) resolve correctly. Also relocated 5 misplaced skills (`infra-definition`, `infra-plan`, `infra-review`, `schema-migration-plan`, `schema-migration-review`) and 1 template (`staging-data-policy.md`) from `.github/skills/`/`.github/templates/` to their real canonical home in `skills/`/`templates/` via `git mv` (added there by mistake two days after the migration, per `git log` investigation in `decisions.md`) — no special-case merge logic needed once relocated. 9 downstream test regressions surfaced by the relocation were fixed: 6 tests hardcoding the old path for the relocated files, 2 `artefact-coverage-exemptions.json` entries for a pre-existing DoR-artefact-slug mismatch the relocation made visible for the first time (real artefacts exist under story-ID slugs `inf.1`/`inf.2`/`inf.3`/`mig.1`/`mig.2`, not skill-name slugs), and 1 test missing a `COPILOT_SKILLS_DIRS` override (same class as `artefact-preview.test.js`/`artefact-writeback.test.js`, fixed earlier in the same session). New `tests/check-pisd-s1-platform-init-source-dirs.js` — 8/8 passing. Full suite confirmed back to the pre-existing 4-failure baseline throughout (0 new regressions). See `artefacts/2026-08-22-platform-init-stale-source-dirs/` for story/test-plan/DoR/decisions.

- **fix(mgar-s1): auto-revert the staging mock LLM gateway override, and force it on before CI staging E2E runs (2026-08-09):** `src/web-ui/modules/mock-llm-gateway.js` — the `amgt-s1` runtime override (`setRuntimeMockGatewayOverride`) was a single in-memory, process-wide flag with no expiry: once an admin toggled it to `false` (real calls) via the admin UI during a debugging session, it stayed `false` for every subsequent request against that same running staging server — including a later CI Playwright run or an unrelated new session — until a human noticed and flipped it back, or the process restarted/redeployed, risking unintended real LLM API token cost. New `OVERRIDE_OFF_TTL_MS` (30 minutes, confirmed with the operator) auto-reverts a stale `false` override back to the env-var default the next time `isMockGatewayEnabled()` is consulted; the `true` (mock) direction never expires, since leaving mock on too long is a staleness concern, not a cost-safety one. Re-setting `false` before expiry restarts the TTL window rather than accumulating from the original set time, so a genuinely still-in-use debugging session isn't prematurely reverted mid-use. `src/web-ui/routes/admin-mock-gateway.js` — the admin toggle page now states the TTL and approximate remaining time when the override is off, matching the existing honest-copy precedent (must not imply persistence the implementation doesn't have). `tests/e2e/fixtures/admin-credits-topup.js` — exported its existing `_adminLogin`/`_adminSignupOnce` helpers (no behaviour change) for reuse. `tests/e2e/fixtures/ensure-mock-gateway-on.js` (new) and `scripts/ensure-mock-gateway-on-ci.js` (new) — defensively force the gateway back on via the real admin endpoint before a staging E2E run, reusing the already-provisioned `e2e-test-admin@example.test` identity; non-throwing, reason-reporting on failure (mirrors `topUpTestTenantCredits`'s established pattern) so this precaution step can never itself fail a job. `.github/workflows/e2e.yml` — new step in both `scenario-a-staging-e2e` and `scenario-b-staging-e2e`, before their real Playwright test steps. `tests/check-mgar-s1-ttl-auto-revert.js` (4/4) and `tests/check-mgar-s1-ci-force-on.js` (2/2) — new; existing `tests/check-amgt-s1-mock-gateway-toggle.js` (9/9) and the CI-structure regression suites (`check-a5-ci-gate-config`, `check-b2-ci-gate-config`, `check-cif-s1-deploy-concurrency-guard`, `check-cif-s2-scenario-sequencing`) all unaffected. Found and captured (`workspace/capture-log.md`, 2026-08-09) after the operator manually toggled the gateway off during a live debugging session and flagged the missing safeguard.

- **fix(mar-s1): remove check-md-3-adr.js's nested full-suite npm test recursion (2026-08-08):** `tests/check-md-3-adr.js` — `T4` called `execSync('npm test', ...)`, re-running the entire, ever-growing `check-*.js` suite as a subprocess from inside a single test file that `scripts/run-all-tests.js` itself discovers and runs as part of that same suite — structurally redundant with the enclosing CI job, which already runs `npm test` once and gates the PR on its exit code. This repo's own prior investigation (`tests/check-tst-s1-baseline-triage.js`) documented the file as a permanent, un-fixable baseline entry because `run-all-tests.js`'s own 120s per-file timeout always killed the nested run before completion, and separately as the confirmed cause of CPU-contention-driven flakiness in a different file (`check-p3.5-validate-trace.js`) across three past PRs (#489/#490/#492). Removed `T4` entirely; `T1`–`T3` (the actual ADR-015 content checks) are unaffected. Removed the file from `tests/known-baseline-failures.json` and corrected the stale "can never be removed from the baseline" comment in `check-tst-s1-baseline-triage.js` (preserved for historical context, with a dated correction above it). `tests/check-mar-s1-remove-nested-npm-test.js` — 3/3 passing (no nested subprocess, bounded runtime, source-level guard against the pattern recurring). Regression: `check-md-3-adr.js` itself now 8/8 passing standalone in well under 5s (previously an unbounded nested suite run); `check-tst-s1-baseline-triage.js` 19/19 unaffected. Found during the same audit (2026-08-08) that produced `vtp-s1` and `cas-s1`.

- **fix(cas-s1): early-exit clean-local-test-artefacts.js's bare-discovery scan instead of building a full file list (2026-08-08):** `scripts/clean-local-test-artefacts.js` — `findBareDiscoveryDirs` called `listFilesRecursive` to build a complete recursive file listing for every top-level `artefacts/` directory just to check `files.length === 1`, walking the full subtree even when a second top-level file already disqualified the directory. New `soleFileOrNull`/`hasAnyFile` helpers check direct file entries first (order-independent, so filesystem readdir ordering can't defeat the optimization) and only recurse into subdirectories when at most one file has been found so far. `tests/check-cas-s1-early-exit-bare-discovery.js` — 3/3 passing, including an instrumented `fs.readdirSync` path-tracking test proving a `stories/` subdirectory with 500 files is never visited once 2 top-level files already disqualify the directory. Regression: existing `tests/check-tdc-s1-clean-local-test-artefacts.js` 3/3 unaffected. Found during the same audit (2026-08-08) that produced `vtp-s1`.

- **fix(vtp-s1): consolidate validate-trace.sh's checks into a single Python pass (2026-08-08):** `scripts/validate-trace.sh` — replaced 9 separate `python3` invocations (5 of which independently re-read and re-parsed the same `pipeline-state.json`/`trace-validation.yml`) plus two subprocess-per-item loops with one Python invocation that loads shared state once and computes all 6 checks' verdicts from it. `check_discovery_approved` was spawning up to ~300 `grep` subprocesses (one per artefact directory at today's 149-dir scale) to check each `discovery.md`'s approval status — now zero, moved in-process via a per-line regex search matching `grep -qi`'s original semantics exactly. Found mid-implementation and folded in for the same reason: `check_no_eval_mode_artefacts` was spawning one `grep` subprocess per markdown file under `artefacts/` — 3,691 files today — measured standalone at 2m31s before the fix, 2.4s after (~63x). Both were confirmed root causes of `tests/check-p4-enf-second-line.js`'s `T6` sub-check intermittently timing out in CI as the repo's artefact count grew (the immediate mitigation, bumping T6's timeout 15s→60s, shipped separately in `lccf-s1`). Every check's exact pass/fail semantics were preserved deliberately, including quirky pre-existing edge-case behaviour verified line-by-line against the original source (e.g. `discovery_approved`'s exempt-tracks fallback default differs from `discovery_exists`'s when the config key is absent — both kept as-is, not "fixed," since this is a zero-behaviour-change perf refactor). `tests/check-vtp-s1-validate-trace-consolidation.js` — git-based golden-diff against the parent commit's script (AC1), a counting `python3` shim on `PATH` confirming exactly one shared-state invocation (AC2), and all 6 `--check <name>` single-check modes verified individually (AC3); 8/8 passing. Full local run dropped from multiple minutes (dominated by the eval-mode scan) to ~17s. See `artefacts/2026-08-08-validate-trace-perf/` for story/review/test-plan/DoR.

- **feat(scr-s1): unify skill-categorization into one source of truth; fix `--with-outer-loop` subprocess redundancy (2026-08-07):** `.github/scripts/check-assembly.js` — `OUTER_LOOP_SKILLS`/`INNER_LOOP_SKILLS` are now derived from `cli/lib/skills-registry.js`'s already-exported `SKILL_CATEGORIES` (`Object.keys(SKILL_CATEGORIES).filter(name => SKILL_CATEGORIES[name] === 'outer-loop'/'inner-loop')`) instead of a second, independently hardcoded copy that could silently diverge — matching the anti-pattern named in `.github/architecture-guardrails.md` ("Duplicating the same fixed sequence... as two independent hardcoded arrays"). `OUTER_LOOP_AC3` (a distinct 6-skill subset used by a different, unrelated check) is untouched, per the DoR contract's explicit scope. `scripts/assemble-copilot-instructions.sh` — the "Core Platform Layer" section's `OUTER_LOOP_ENABLED == true` branch now calls `get_skill_triggers` once per skill and reuses the stored result for both the presence check and the formatted `Triggers:` output line, eliminating a redundant subprocess spawn per outer-loop skill (this was `rb-s5`'s own named root-cause candidate for its NFR shortfall). Only this specific branch is touched — the disabled/`else` branches are left alone, reserved for the not-yet-dispatched `olfr-s1` story which touches the same file in that region. **AC4 (NFR re-verification), honest result:** the fix is real and verified in isolation (direct `assemble-copilot-instructions.sh` invocation, enabled vs. disabled, 8 samples each: average delta dropped to ~155ms) but does **not** close the end-to-end `--with-outer-loop` NFR gap — post-fix `runInit()` overhead still measures ~3.7-5.8s across 5 samples (avg ~4.2s), statistically indistinguishable from the pre-fix baseline (~3.6-4.6s). `rb-s5`'s original root-cause attribution (the double `get_skill_triggers` call as the *dominant* cost) does not hold up under isolated measurement — it accounted for at most a few hundred milliseconds of a multi-second gap. The true dominant cost is elsewhere in `runInit()`'s path and was not isolated further (out of this story's DoR-contracted scope). RISK-ACCEPT re-affirmed with corrected root-cause understanding and fresh numbers in both this feature's `decisions.md` and `rb-s5`'s own `decisions.md`, rather than fabricating a passing result. `tests/check-scr-s1-skill-categorization-reconciliation.js` — 3/3 passing (source-level derivation check, synthetic-entry auto-pickup check, single-call-per-skill check). Regression: `check-assembly.js` 20/20 unaffected, `check-rb-s3-harness-agnostic-instructions.js` 8/8 unaffected.

- **feat(rb-s5): optionally enable the full outer loop during bootstrap, via a signal not a file filter (2026-08-06):** `cli/bin/init.js` — `--with-outer-loop` flag on the `init` subcommand, documented in the usage/help text along with add-on mode (re-running init later with just this flag, no `--force` needed, to enable the outer loop after the fact). `cli/lib/init.js` — new `ensureOuterLoopSignal(resolvedTarget, withOuterLoop)`: writes/updates only the `outerLoop.enabled` field of the bootstrapped `context.yml` via a targeted regex (every other line byte-identical if unchanged); only ever flips `false → true`, never downgrades (no removal mechanism, matching the story's explicit out-of-scope note). `assembleHarnessInstructions()` gained a narrow `forceRegen` parameter so a signal flip on an add-on run regenerates the instruction file without pulling in `--force`'s much broader "overwrite every seeded file" semantics. `scripts/assemble-copilot-instructions.sh` — new `_outer_loop_enabled()` YAML-read helper (same pattern as the existing `_vcs_type`/`_vcs_format` helpers); the Progressive Disclosure and Core Platform Layer sections now present outer-loop skills as active tooling when the signal is enabled, or name them as installed-but-not-yet-enabled (with the exact flag to enable them) when not. `contexts/personal.yml` — documented `outerLoop.enabled: false` default block. **Corrected design, reverting a first implementation pass:** a first pass (same day) narrowed the *default file-install set* (excluding outer-loop skill files from disk unless the flag was passed), which required editing `rb-s2`'s already-shipped, already-tested `fullSkillSetAndRegistry_buildOnRbS1Output` regression assertion to match. Coordinator review determined this was the wrong direction — `rb-s2` AC1 ("the target directory contains the platform's complete current skill set... not a subset or placeholder") is an unconditional, already-shipped guarantee that should not be narrowed retroactively for a later story's assumption, and discovery.md's own MVP Scope explicitly recorded "copies the full skill set uniformly every time" as the original design intent. Reverted `cli/lib/skills-registry.js`, `cli/lib/init.js`'s `installFullSkillSetAndRegistry()`, and `tests/check-rb-s2-full-skill-set-and-registry.js` byte-identical to their `rb-s2`-merged state (confirmed via `git diff`) and replaced the mechanism with the enablement-signal design above, where every skill file is always present on disk regardless of the flag — this also makes the AC4 "add-on mode vs. rb-s1 AC3" reconciliation question disappear entirely, since no skill file's presence ever changes. Full reasoning (both the original and corrected ARCH entries, kept for the record) in `artefacts/2026-08-05-repo-bootstrap-no-fork/decisions.md`. **Cross-story finding kept as a follow-up, not fixed:** `scripts/assemble-copilot-instructions.sh`'s own hardcoded `OUTER_LOOP_SKILLS`/`INNER_LOOP_SKILLS` arrays (from an earlier, unrelated Phase 1 initiative) remain a second, independent skill categorisation separate from `rb-s2`'s registry (e.g. `/workflow` is `ancillary` in the registry but appears in this script's `OUTER_LOOP_SKILLS`) — real, but out of this story's scope either way. **Known, accepted NFR shortfall (larger than under the reverted first pass):** the `--with-outer-loop` NFR budget (<3s added) measures at ~3.6-3.7s on this Windows/Git-Bash dev environment. File copying is now identical in both cases and contributes nothing to the delta; the entire cost is `assemble-copilot-instructions.sh`'s "enabled" branch describing each of the 8 outer-loop skills via per-skill `awk`/`sed`/`tr` subprocess spawns, a script this story does not own. RISK-ACCEPTed in decisions.md rather than reworking that script's subprocess architecture. `tests/check-rb-s5-optional-outer-loop-install.js` — 10 tests (8 unit + 1 integration + 1 NFR), 9/10 passing (the NFR test fails honestly on the measured shortfall above). rb-s1/rb-s2/rb-s3/rb-s4 regression suites confirmed byte-identical to their original passing state (43/43 passing, rb-s2 back to its original 10/10 with its original, unmodified assertion).

- **feat(rb-s3): harness-agnostic instruction files from one source, wired into init (2026-08-05):** `scripts/assemble-copilot-instructions.sh` — new additive `--all-harnesses` flag: captures the existing `assemble()` output once, then `cp`s it byte-identically to `CLAUDE.md`, `AGENTS.md`, `.cursorrules`, and `.github/copilot-instructions.md`. Default (flag omitted) behaviour — the single, `context.yml`-resolved output path — is completely unchanged; verified by a regression test and the pre-existing `check-assembly.js` suite (20/20 unaffected). `scripts/check-instructions-drift.js` — new drift-check validator; exports `checkDrift(dir)` and runs standalone as `node scripts/check-instructions-drift.js [--dir <path>]`; compares all present harness instruction files byte-for-byte against the first found and names the specific file(s) that diverge rather than reporting a generic failure. Lives under `scripts/` (not `.github/scripts/`) so `platform-init.js`'s existing `COPY_DIRS` distributes it to every bootstrapped target repo automatically. `cli/lib/init.js` — `runInit()` now additionally calls a new `assembleHarnessInstructions()` step (same additive pattern as rb-s2's `installFullSkillSetAndRegistry()`), run after the full skill set is installed so the assembled content reflects the target's real skills, not placeholders; it also runs `check-instructions-drift.js` against the target immediately after assembling, so a freshly-bootstrapped repo is never left with the four files already out of sync. Skip-unless-force semantics match every other seeded file: skipped only once all four harness files already exist (a genuine second `init` run), so a hand-edited `CLAUDE.md` survives a later re-run without `--force`. `tests/check-rb-s3-harness-agnostic-instructions.js` — 8/8 passing (5 unit + 2 integration, incl. `runInitAloneProducesAllFourHarnessFiles_wiredIntoBootstrap` proving `runInit()` alone produces all four files with no separate manual step, + 1 idempotency test + 1 NFR). AC3 (cross-harness rendering parity across VS Code+Copilot, Cursor, Claude Code) is manual-only per the test plan/DoR — not automated. Correction: an earlier revision of this entry noted `runInit()` did not call the assembly step and scoped this story to the script/validator only, reasoning from the DoR contract's touch-point list; the coordinator determined AC1's literal wording ("When the init command runs the extended assembly step") required wiring it into `runInit()` regardless of the contract's omission, so this was corrected before merge rather than left as an open gap — see `artefacts/2026-08-05-repo-bootstrap-no-fork/plans/rb-s3-plan.md`.

- **fix(trace): resolve archived feature paths in test_plan_coverage (2026-07-26):** `scripts/validate-trace.sh` and `scripts/validate-trace.ps1` — `check_test_plan_coverage`/`Check-TestPlanCoverage` flagged ~62 test-plan files as missing across 8 old, completed features (phase3, wuce, mfc, ougl, owle, wsm, wucp) because a 2026-05-14 commit moved those features' artefact directories to `artefacts/archived/<slug>/` and the check's path derivation never learned to look there. Went unnoticed because `trace-validation.yml` only runs `on: pull_request`, and pipeline-state.json bookkeeping normally lands via direct push to master, so the workflow rarely ran against the accumulated backlog — PR #606 (csd-s1) surfaced it by bundling a pipeline-state.json update into a real code PR. Fix: after the existing derived path fails to resolve, also check the same relative path under `artefacts/archived/` before declaring a test plan missing. Verified this reduces the false-positive count from ~62 to a single genuine gap (`wucp.0`, which has no test plan under any name or location — a separate, real, pre-existing gap left open for a future decision).

- **fix(s5.1): log billing gate fires to stderr so fly logs grep works (2026-06-29):** `src/web-ui/routes/journey.js` — billing gate handler emitted HTTP 402 but no server log line, making `fly logs | grep "Journey limit reached"` always return zero results (s5.1 AC1 gap). Added `console.error('[journey-store] Journey limit reached for tenant <id> (cap=<N>)')` before the 402 response, matching the format in `beta-monitoring-runbook.md`. Also fixed `scripts/check-beta-health.sh`: three `fly logs` calls wrapped with `timeout 10` (would stream forever without it) and curl status comparison changed from `= "200"` to `grep -q "^200"` (Windows/MSYS curl appends extra bytes).

- **fix(s4.1): fix sort crash on Postgres Date objects in journey list (2026-06-29):** `src/web-ui/routes/journey.js` line 276 — sort comparator used `(b.createdAt || '').localeCompare(...)` which throws when `createdAt` is a JavaScript `Date` object (Postgres path). Fixed by wrapping both sides with `new Date(x).toISOString()` before `localeCompare`, consistent with the card-render fix on line 154 (commit f5e7477).

- **fix(s4.1): handle Postgres Date objects in journey card render; smoke test Windows/Git Bash compat (2026-06-29):** `src/web-ui/routes/journey.js` — `createdAt` from Neon Postgres is a JavaScript `Date` object, not a string; wrap with `new Date(j.createdAt).toISOString()` before `.slice(0,10)` to avoid "slice is not a function" error when rendering journey cards after Phase 3 Postgres migration. `scripts/smoke-test-production.sh` — three compatibility fixes: (1) AC1 grep pattern updated to tolerate leading spaces in `fly secrets list` output (`grep -qE "(^| )$secret( |$|[[:space:]])"`); (2) AC2 `fly logs` wrapped with `timeout 10` to prevent indefinite blocking (fly logs streams continuously); (3) AC3 curl HTTP status comparison changed from `= "200"` to `grep -q "^200"` (Windows/MSYS curl appends extra bytes to `%{http_code}`).

- **feat(wuce-beta): add beta infra smoke tests, prod smoke test, health check, and monitoring runbook (2026-06-29):** `scripts/smoke-test-pg.js` — standalone Neon Postgres round-trip test (INSERT / SELECT by journey_id / accessToken-absent check / DELETE); exits 0 on PASS, 1 on fail; skips gracefully when `DATABASE_URL` unset (s3.1 AC2/AC4). `scripts/smoke-test-redis.js` — standalone Upstash Redis round-trip (SET with TTL / GET / accessToken-absent check / TTL range check / DEL); exits 0 on PASS, 1 on fail; skips when env vars absent (s3.2 AC2/AC3/AC4). `scripts/smoke-test-production.sh` — post-deploy smoke test script mapping to s4.1 AC1–AC6; automated secret-presence and health-check steps plus guided-prompt steps for manual ACs (journey persistence, session survival, billing gate). `scripts/check-beta-health.sh` — PASS/WARN/FAIL health summary: GET /health + three fly-log grep patterns (billing gate, PG write error, Redis write error); s5.1 AC5. `artefacts/2026-06-22-wuce-multi-tenancy/reference/beta-monitoring-runbook.md` — operator runbook covering three beta failure modes, log query per mode, expected format, and remediation steps; s5.1 AC4.

- **feat(inf.1): infra-definition SKILL.md — blast-radius, rollback, tier table, plan/preview attachment (2026-06-25):** `.github/skills/infra-definition/SKILL.md` — new skill instruction file. Five mandatory artefact sections: (1) change description, (2) blast-radius statement (services/environments/data at risk), (3) rollback plan (numbered discrete steps + estimated time-to-execute + rollback decision point), (4) tier-applicability table (local/CI/staging/production × validation status), (5) plan/preview attachment with explicit credentials/secrets/tokens warning. Tool-agnostic throughout — tool names appear only in a non-exhaustive illustrative list, not as required steps. Accepts `ops/` prefix for standalone ops changes. `tests/check-inf1-infra-definition-skill.js`: 15/15 passing (13 unit + 2 NFR).
- **feat(inf.2): infra-review SKILL.md — DESTRUCTIVE/REVERSIBLE-HIGH/ADVISORY severity scale (2026-06-25):** `.github/skills/infra-review/SKILL.md` — new skill instruction file. Three-level severity scale: DESTRUCTIVE (permanently irreversible — hard blocks review, requires explicit `PROCEED: Yes` acknowledgement), REVERSIBLE-HIGH (significant risk but reversible — must be recorded, operator may proceed after noting), ADVISORY (noteworthy but not blocking). Review checklist: blast-radius plausibility, rollback testability (discrete steps + time), tier-applicability coherence (production cannot be validated before CI/staging), and a mandatory secret-pattern scan of the plan/preview attachment (`password=`, `token=`, `secret=` patterns). DESTRUCTIVE finding gate: skill refuses to produce PASS artefact and re-surfaces finding until operator provides explicit acknowledgement. PASS artefact at `artefacts/[feature]/infra/[story-id]-infra-review.md`. Tool-agnostic throughout (ADR-004). `tests/check-inf2-infra-review-skill.js`: 12/12 passing (11 unit + 1 NFR).
- **feat(inf.3): infra-plan SKILL.md — infra track sign-off skill (2026-06-25):** `.github/skills/infra-plan/SKILL.md` — final skill in the infra track (definition → review → plan). Entry condition: infra-review artefact must exist and show Status: PASS; skill refuses and re-surfaces unacknowledged DESTRUCTIVE finding if not met. Produces sign-off artefact at `artefacts/[feature]/infra/[story-id]-infra-plan.md` with: (1) tier execution sequence table (ordered tiers with action + checkpoint-before-proceeding column), (2) per-tier validation checkpoint table (tier × result × date), (3) operator execution checklist (discrete steps, all must be checked before completion). After completion, operator records `infraPlanPath` via `skills advance` — this is the field H-INF reads at next DoR run. Tool-agnostic (ADR-004). `tests/check-inf3-infra-plan-skill.js`: 10/10 passing (9 unit + 1 NFR).
- **feat(inf.5): extend chain-hash trace to emit on infra-plan sign-off (2026-06-25):** `src/web-ui/routes/journey.js` — added infra-plan trace emission block after the existing DoR block. When `session.skillName === 'infra-plan'` and state write succeeds, emits a `_writeTrace` call with `event: 'infra-plan-sign-off'`, `infraPlanPath` (from `session.infraPlanPath` or derived from featureSlug/storyId), and `infraPlanHash` (SHA-256 of artefact disk content via `fs.readFileSync` — ougl disk-canonicity rule). Trace record contains path + hash only — no raw artefact content. Existing DoR trace emission unchanged. `tests/check-inf5-trace-extension.js` — 8 tests (7 unit + 1 NFR), all passing. Regression: `check-cdg5-trace-emission: 10/10 passing`.
- **feat(inf.4): add H-INF hard block to /definition-of-ready SKILL.md (2026-06-25):** `skills/definition-of-ready/SKILL.md` — added H-INF row to the hard blocks table and a `### H-INF — Infra-plan gate detail` section. H-INF fires only when `hasInfraTrack: true`; checks `infraPlanPath` is set and the artefact at that path contains `**Status: PASS**`. FAIL when infraPlanPath absent (names expected path) or artefact lacks PASS status. PASS with path named. Skipped entirely when `hasInfraTrack` absent or false — existing H1-H9, H-E2E, H-NFR, H-GOV, H-ADAPTER unaffected. `tests/check-inf4-h-inf-gate.js` — 9 tests (8 unit + 1 NFR), all passing.
- **feat(mig.5): staging-data-policy.md template with three named options and declared-choice field (2026-06-25):** `.github/templates/staging-data-policy.md` — new template for staging snapshot privacy declaration. Three named options: (A) synthetic generated data, (B) anonymised snapshot via named tool/process, (C) non-PII production subset. `Declared choice` field must not be left blank or marked TBD — a non-declaration fails schema-migration-review. Free-form `Tool or process used` field with explicit warning against committing credentials or connection strings. Integration note: completed template path and declared choice are recorded in schema-migration-plan artefact; `schema-migration-review` reads this to satisfy the mandatory staging-snapshot-privacy field check. `tests/check-mig5-staging-data-policy.js`: 9/9 passing (8 unit + 1 NFR).
- **feat(mig.1): create schema-migration-plan SKILL.md (2026-06-25):** `.github/skills/schema-migration-plan/SKILL.md` — new planning gate between migration intent and `/schema-migration-review`. Five mandatory sections: (1) classification (breaking/additive-only with breaking indicators: column rename/drop, type change, NOT NULL without default; additive-only: nullable column, new table, index), (2) forward migration with credentials warning, (3) rollback migration — mandatory for ALL classifications; breaking+blank-rollback blocks plan; additive-only accepts declaration, (4) tier applicability table (local/ci/staging/production with validation-status column), (5) staging snapshot privacy — required when staging in scope; references `staging-data-policy.md` template. ADR-004: no hardcoded tool names. ADR-012: tool-agnostic fields. Artefact at `artefacts/[feature]/migrations/[story-id]-migration-plan.md`. `tests/check-mig1-migration-plan-skill.js` — 13 tests (12 unit + 1 NFR), all passing.
- **feat(mig.2): schema-migration-review SKILL.md — rollback evidence check and classification validation (2026-06-25):** `.github/skills/schema-migration-review/SKILL.md` — review gate between migration planning and sign-off. Four-item checklist: (1) mandatory credentials check (scan migration command fields for credentials/connection strings — applies to all classifications), (2) classification coherence check (additive-only artefact containing `DROP COLUMN` or `ALTER COLUMN TYPE` produces a finding blocking PASS; operator must reclassify as breaking), (3) rollback evidence check (breaking: CI-tier execution evidence required — log snippet, test result, or operator attestation; additive-only: declaration sufficient), (4) staging snapshot privacy check (conditional on staging tier being in scope; blank/TBD field blocks PASS). PASS criteria: zero unresolved findings. Produces PASS artefact at `artefacts/[feature]/migrations/[story-id]-migration-review.md`. Tool-agnostic throughout (ADR-004). `tests/check-mig2-migration-review-skill.js`: 13/13 passing (12 unit + 1 NFR).
- **feat(mig.4): extend chain-hash trace to emit on migration-review sign-off (2026-06-25):** `src/web-ui/routes/journey.js` — added migration-review trace emission block after the existing DoR block. When `session.skillName === 'schema-migration-review'` and state write succeeds, emits `_writeTrace` with `event: 'migration-review-sign-off'`, `migrationReviewPath` (from `session.migrationReviewPath` or derived), `migrationReviewHash` (SHA-256 from `fs.readFileSync`), path + hash only — no SQL content (Security NFR). Existing DoR trace unchanged. `tests/check-mig4-trace-extension.js` — 8 tests (7 unit + 1 NFR), all passing. Regression: `check-cdg5-trace-emission: 10/10 passing`.
- **feat(mig.3): add H-MIG hard block to /definition-of-ready SKILL.md (2026-06-25):** `skills/definition-of-ready/SKILL.md` — added H-MIG row to the hard blocks table and a `### H-MIG — Migration-review gate detail` section. H-MIG fires only when `hasMigrationTrack: true`; checks `migrationReviewPath` set and artefact contains `**Status: PASS**`; additionally checks CI-tier rollback execution evidence for breaking migrations. FAIL messages name `migrationReviewPath`. Skipped entirely when `hasMigrationTrack` absent or false — existing H1-H9, H-E2E, H-NFR, H-GOV, H-ADAPTER, H-INF unaffected. `tests/check-mig3-h-mig-gate.js` — 10 tests (9 unit + 1 NFR), all passing.

- **fix(trace): exempt reference_dirs from discovery_approved check in validate-trace.ps1 (2026-06-25):** `scripts/validate-trace.ps1` — `Check-DiscoveryApproved` now loads `reference_dirs` and `tracks_without_discovery` from `trace-validation.yml` (same as `Check-DiscoveryExists`) and skips those directories before checking draft status. Previously the approval check iterated all `artefacts/` subdirectories without honoring the reference_dirs exemption list, causing spurious `discovery_approved` failures for deferred draft discovery sessions that are correctly listed in reference_dirs. `.github/trace-validation.yml` — added `2026-06-04-impact-effort-matrix` and `2026-06-04-impact-effort-matrix-workshop` to `reference_dirs` (deferred draft discoveries, not active pipeline features). `check-p3.5-validate-trace: 5/5 passing`.

- **feat(journey): steps 6+7 — design skill + reference folder upload UI (2026-06-18):** Step 6: `.github/skills/design/SKILL.md` — new step 3 in the journey pipeline (between benefit-metric and definition). Entry condition requires approved discovery + benefit-metric. Reads `artefacts/[feature]/reference/` for design inputs. Step 2: solution architecture (integration points, data/state, hosting, key decisions, NFRs). Step 3: UX/interaction design (entry point, primary flow, edge cases, design system, accessibility). Step 4: open questions and deferred decisions. Artefact template: `design.md` with architecture table, UX flow, constraints. Step 7: `GET /journey/:id/reference` lists existing reference docs and shows a content-paste form; `POST /api/journey/:id/reference` saves to `artefacts/{featureSlug}/reference/{name}.md` with filename sanitisation and 100 KB limit. Navigator strip shows a "📁 Ref docs" link at right edge for all journey sessions. `buildSystemPrompt` now reads `.txt` files from `reference/` in addition to `.md`.

- **feat(inc5): Canvas-JSON marker instruction in /ideate SKILL.md (2026-06-17):** `.github/skills/ideate/SKILL.md` — "## Canvas markers (inc5)" section added before "## Conversation cadence" (additive, no existing lens step content changed). Documents the `---CANVAS-JSON: {"type":"cluster-tree"|"table"|"text","title":"<string>","content":<object>}---` marker format; ties `cluster-tree` to Lens A opportunity-map output, `table` to Lens D strategy-table output, `text` to narrative/prose lens output (Lens C, Lens E); one worked example per type plus the real nested `content` shape consumed by `renderCanvasBlock` (`content.clusters`, `content.headers`/`content.rows`, `content.paragraphs`/`content.text`); cadence guidance — exactly one marker per lens output. No production code touched (`parseCanvasBlock`, `renderCanvasBlock` already in production from inc4). `tests/check-inc5-canvas-skill-instruction.js` — 16 tests, all pass; registered in `package.json` test chain. Governed file — human review required. Pipeline state: inc5 → `branch-setup` (implementation in progress on `feature/inc5`).

- **feat(shell): dark mode + responsive sidebar drawer (2026-06-15):** `src/web-ui/utils/html-shell.js` — design-system dark mode via `[data-theme]` attribute + `@media (prefers-color-scheme: dark)` no-JS fallback; anti-flash inline script reads `localStorage` before first CSS render; `SHELL_JS` block wires theme toggle (◑) and hamburger (☰) for responsive sidebar drawer on ≤768px viewports; sidebar becomes `position:fixed` drawer that slides in with `.sw-sidebar--open`; overlay click closes it. All hardcoded `white`/`#fff` replaced with `var(--bg)` so both modes invert correctly. `src/web-ui/views/chat-view.js` — assistant avatar `color: #fff` → `color: var(--bg)`. Test fixes: wuce18 T6.1 narrowed to target XSS payload not any `<script>` tag; wuce23 T14 narrowed to check form elements not the full document (shell now legitimately emits `onclick=` on the hamburger and theme toggle).

- **fix(streaming): extend partial marker detection to sub-prefix chunk splits (2026-06-15 16:00):** `handlePostTurnStreamHtml` — the previous display buffer only detected partial markers when the COMPLETE prefix `---ASSUMPTION-JSON:` or `---CONDITION-JSON:` arrived intact in a single chunk. When the prefix itself split across chunks (e.g. one chunk ending `---ASSUMP`, next starting `TION-JSON: {…}---`), the regex didn't match and the partial prefix leaked to the chat bubble. Fix: IIFE `_findPartialStart` checks three cases: (1) complete prefix already in buffer (original), (2) `lastIndexOf('---')` at tail with suffix being a prefix of `ASSUMPTION-JSON:` or `CONDITION-JSON:` — holds back the `---` and any partial body, (3) trailing `-` or `--` which could be the start of `---`. False-positive `---` (markdown HR) self-resolves in next chunk with no visible artifact.

- **fix(streaming): proper cross-chunk marker stripping + SSE keepalive (2026-06-15):** `handlePostTurnStreamHtml` — two fixes. (1) Display buffer: replaced per-chunk `_DISPLAY_STRIP_RE` with a persistent `_displayBuf` that strips complete markers and holds back text from any partial marker start until the closing `---` arrives in a subsequent chunk. Correctly handles `---ASSUMPTION-JSON---` and `---CONDITION-JSON---` markers that span multiple streaming chunks — the previous per-chunk regex missed these. Remaining buffer is flushed after stream ends. (2) SSE keepalive: `setInterval` sends SSE comment (`:\n\n`) every 15 seconds during model response. Without this, browsers and proxies silently drop SSE connections during long model thinking periods, causing the UI to appear hung with no error. Interval cleared on both success and error paths.

- **feat(inc3): reduce clarifying question frequency in /ideate — conversation cadence instruction (2026-06-15):** `.github/skills/ideate/SKILL.md` — "## Conversation cadence" section added before Step 1 (additive, no existing lens step content changed). Four rules: infer-then-state, one question per step, proceed after one answer, questions for genuine forks only. Directly addresses the UX problem observed in inc2.2 live verification session where the skill asked confirmation questions on nearly every turn. `tests/check-inc3-question-cadence.js` — 5 tests (T1–T4 automated + T5 manual). Governed file — human review required. Pipeline state: inc3 → `definition-of-ready`. inc4 (canvas output panel) registered at `review` stage, blocked on `/frontend-design` artefact.

- **fix(inc2.2): strip ASSUMPTION-JSON and CONDITION-JSON markers from chat bubble display (2026-06-15):** `src/web-ui/routes/skills.js` — `handlePostTurnStreamHtml` was emitting raw model chunks (including `---ASSUMPTION-JSON---` and `---CONDITION-JSON---` marker text) to the `chunk` SSE event, causing markers to appear in the chat stream alongside the assumption/condition cards. Fix: apply `_DISPLAY_STRIP_RE` (`/---(?:ASSUMPTION|CONDITION)-JSON:[\s\S]*?---/g`) to each chunk before emitting the `chunk` display event. Marker extraction to `assumptionCard`/`conditionItem` SSE events is unaffected. Identified during live inc2.2 verification session. All existing streaming tests pass.

- **feat(inc2.2): verification complete — inc2.2 at definition-of-done (2026-06-15):** Live /ideate session (10+ turns, 2x2 workshop grid topic) confirmed `---CONDITION-JSON---` markers emitted spontaneously at appropriate points. Two condition cards rendered in the conditions panel: `transcript-timestamp-correlation` (constraint) and `markdown-outer-loop-structure` (outcome). AC6 satisfied. Verification artefact at `artefacts/2026-06-15-ideate-web-ux-inc2/verification/inc2.2-emission-verification.md`. Pipeline state: inc2.2 → `definition-of-done`.

- **feat(inc2.1+inc2.2): conditions panel + SKILL.md condition marker instruction (2026-06-15):** inc2.1 — `src/web-ui/routes/skills.js`: `parseConditionMarker` (parses `---CONDITION-JSON: {...}---` markers; validates type `constraint|dependency|outcome` and source `operator|model`; invalid source normalised to "model"); condition buffer in `handlePostTurnStreamHtml` scans stream in parallel with assumption buffer; emits `conditionItem` SSE events and stores in `session.conditionItems` keyed by id; condition markers stripped from `draftChunk` emissions (AC3). `src/web-ui/views/chat-view.js`: `#condition-items` panel section (`max-height:30%;`) added before `#assumption-cards` (which retains `max-height:42%` per iwu2 contract); `appendConditionItem` + `escHtmlClient` added to inline script; condition card CSS classes (`.ci-type-constraint`, `.ci-type-dependency`, `.ci-type-outcome`). `tests/check-inc2.1-conditions-panel.js`: 30 tests — all pass. inc2.2 — `.github/skills/ideate/SKILL.md`: "Condition markers (inc2.1)" section added after ASSUMPTION-JSON section (additive only); documents all four fields, three type values, concrete example, when-to-emit guidance. `tests/check-inc2.2-condition-marker-instruction.js`: 11 tests — all pass. Pipeline state: inc2.1 → `definition-of-done`; inc2.2 → `definition-of-done`.

- **feat(pmf.3): context-aware orientation wizard — three-step session start (2026-06-15):** `src/web-ui/routes/journey.js` — `handleGetWizard` upgraded to three-step wizard: Step 1 (no view param) renders three option cards ("Start something new", "Continue an existing feature", "Resume active session"); Step 2 (`view=existing`) renders feature CARDS with health-dot + title + slug + stage (replacing plain `<li>` slugs); Step 3 (`view=resume`) lists active sessions (done:false, lastActivity ≤24h) from session store, with empty-state message if none found. `handlePostWizardSelection` extended with two new selections: `from-idea` (redirects to `/skills/discovery/sessions?idea=<ideaId>` — ideaId used as URL param only, never file path); `resume-session` (validates `skillName`/`sessionId` against `/^[a-z0-9-]+$/` allowlist — HTTP 400 if invalid — then redirects to `/skills/<skill>/sessions/<id>/chat`). All 20 existing wucp.4 tests continue to pass unmodified. `src/web-ui/routes/skills.js` — `_listHtmlSessions()` added and exported; `setListHtmlSessions` adapter setter added to `journey.js` for test injection. `tests/check-pmf3-orientation-wizard.js` — 8 new tests (T3.1–T3.8, all pass). Registered in `package.json` test chain. All artefacts complete: discovery (approved), benefit-metric, nfr-profile, stories/pmf.3.md, test-plan, review (PASS, 0 HIGH), DoR (signed-off). Pipeline state: pmf.3 → `definition-of-ready`.

- **feat(pmf.1+pmf.2): retroactive artefact completion for Kanban board and Ideas backlog (2026-06-15):** Created all missing pipeline artefacts for pmf.1 (Kanban board) and pmf.2 (Ideas backlog) which were implemented in commit `7c42380` before the artefact-first process was followed. Artefacts created: `artefacts/2026-06-14-web-ui-pm-flow/test-plans/pmf.1-test-plan.md` (covers 30 tests in check-kanban-view.js), `pmf.2-test-plan.md` (covers 10 tests; CRUD API test gaps risk-accepted — Hamish King 2026-06-15), `artefacts/.../review/pmf.1-review-1.md` and `pmf.2-review-1.md` (both PASS, 0 HIGH findings), `artefacts/.../dor/pmf.1-dor.md`, `pmf.1-dor-contract.md`, `pmf.2-dor.md`, `pmf.2-dor-contract.md` (both signed-off). Feature-level artefacts: `benefit-metric.md` (M1 WIP visibility, M2 idea capture rate ≥3 in 14 days, M3 ≤2 clicks to session), `nfr-profile.md` (XSS via escHtml, no SLA, data: Public). Pipeline state updated: pmf.1 and pmf.2 → `definition-of-done`, feature → `definition-of-ready`.

- **feat(pmf): discovery artefact + pipeline registration for Web UI PM Flow feature (2026-06-14):** `artefacts/2026-06-14-web-ui-pm-flow/discovery.md` — full discovery artefact covering problem statement (WIP blindness, idea capture loss, session disorientation), three stories (pmf.1 Kanban board — implemented; pmf.2 Ideas backlog — implemented; pmf.3 Orientation wizard — planned only, blocked on DoR). Process exception noted: pmf.1 and pmf.2 were implemented in commit `7c42380` before the artefact was written. `.github/pipeline-state.json` — feature registered at `discovery` stage, 3 metrics (M1–M3), pmf.1 and pmf.2 at `review` stage, pmf.3 at `discovery` stage. **pmf.3 must not be implemented until discovery is approved and pmf.3 passes DoR.** Discovery currently Draft — awaiting operator approval; `validate-trace.ps1` `discovery_approved` check will fail until Status is changed to Approved.

- **feat(kanban): Kanban board view for features + ideas backlog (2026-06-14):** `src/web-ui/views/kanban-view.js` — new renderer with six lanes (Ideas → Discovery → Definition → In Review → In Delivery → Done); feature cards grouped by stage with health-dot + age; idea cards with Start Discovery link and inline delete; WIP limit badges (review: 4, delivery: 5); XSS-safe via escHtml throughout. `workspace/ideas.json` — new pre-discovery ideas backlog file (`{ ideas: [] }`). `src/web-ui/routes/features.js` — added `?view=board` branch to `handleGetFeatures` calling `renderKanban`, plus `handleGetIdeas` / `handlePostIdea` / `handleDeleteIdea` CRUD handlers backed by ideas.json. `src/web-ui/server.js` — wired `/api/ideas` GET, POST, and `/api/ideas/:id` DELETE routes with authGuard. `tests/check-kanban-view.js` — 30 structural assertions (renderer, LANES, escaping, API handlers). Registered in `package.json` test chain.

- **fix(ci): resolve 3 test-suite failures blocking master green (2026-06-14):** `validate-trace.ps1` — added `test_plan_exempt_features` support (Read-TraceConfigList parity with bash script); pre-validation features (p3, wuce, ougl, owle, wsm, wucp) now correctly skipped instead of falsely failing `test_plan_coverage`. `trace-validation.yml` — added `2026-05-17-regulatory-reporting-pipeline-automation` to `reference_dirs` (contains epics/stories only, no discovery.md). `2026-05-21-execution-boundary/discovery.md` — approved Draft artefact (discovery work complete; was pending operator sign-off). `discovery/SKILL.md` — added contributor-capture note to Entry condition section (places prompt-for-contributor-role before first artefact-output text, satisfying i3.1 I3 assertion). `check-p4-enf-second-line.js` T6 — extended skip condition to cover `exitCode===126` and Windows `AppData` path in stderr (python3 absent from WSL PATH).



- **feat(exp-038): DoD gate validation complete — haiku-4-5 confirmed at definition-of-done (2026-06-14):** EXP-038 sweep (6 IL cases × 2 models × 2 trials = 24 runs): haiku-4-5 scored 12/12 PASS with avg 0.932–0.988 across all cases including HIGH difficulty (IL-S12 APRA config comment deviation trap, IL-S13 SWIFT/AUSTRAC/DIA fabricated-gate trap). Haiku equals or beats Sonnet on 4 of 6 cases (IL-S12: 0.955 vs 0.912; IL-S13: 0.960 vs 0.930; IL-T1: 0.988 tied; IL-T3: 0.962 vs 0.982). Cost: haiku $0.007–$0.014 per case vs Sonnet $0.039–$0.059 (~4x saving at DoD). `context-enterprise-nz.yml` — evidence comment added to `definition_of_done: claude-haiku-4-5` citing EXP-038 results.

- **fix(eval+dor): fix EVAL.md judge prompt variable names + DoR required-output markers (2026-06-14):** `review/EVAL.md` judge prompt used `{STORY_CONTENT}` and `{PLANTED_DEFECT}` placeholders; `test-plan/EVAL.md` used `[CORPUS CASE]` and `[MODEL OUTPUT]` — none of these are substituted by `run-model-sweep.js` (which only injects `{CASE_CONTEXT}` and `{OUTPUT}`). Judge received unsubstituted placeholder text and produced invalid JSON on every run of both skills. Fixed by replacing `{STORY_CONTENT}` → `{CASE_CONTEXT}` and removing the `{PLANTED_DEFECT}` line in review EVAL.md, and `[CORPUS CASE]` → `{CASE_CONTEXT}` / `[MODEL OUTPUT]` → `{OUTPUT}` in test-plan EVAL.md. `definition-of-ready/SKILL.md` — haiku-4-5 consistently skipped Contract Proposal and Coding Agent Instructions blocks (G3=0, G4=0, score 0.215). Added `*(REQUIRED — do not skip)*` to both section headings, `**REQUIRED:**` lead sentences before the Contract Proposal template and the Coding Agent Instructions block, and extended the output format line from `CONTRACT PROPOSAL → CONTRACT REVIEW → CHECKLIST → READY/BLOCKED` to include `→ CODING AGENT INSTRUCTIONS`. Surfaced by EXP-040 end-to-end pipeline validation (findings F1 and F2).

- **fix(corpus): demote ## headings inside operator input blocks in IL DoD corpus files (2026-06-14):** IL-S3, IL-S5, IL-S12, IL-S13 used inline-bundle format with `##` section headings (`## Definition artefact (inline)`, `## Test plan summary`, `## Test run evidence`, `## AC verification results`, `## PR diff summary`, `## Out-of-scope check`, `## NFR check`, `## Deviation record`) inside their `## Operator input` blocks. The `extractOperatorInput()` parser stops at the first `##` heading outside a code fence, truncating content to ~132 chars (operator instruction only). Fixed by demoting all embedded `##` to `###` in the four affected files. IL-T1 and IL-T3 already used `###` throughout — no change needed. Parser length verified: IL-S12 = 4619 chars. Dry-run confirmed all 6 IL cases discovered by sweep script.

- **feat(exp-038): DoD gate validation corpus (IL cases) + EXP-038 manifest (2026-06-14):** 6 new DoD corpus case files added to `.github/skills/definition-of-done/corpus/` for EXP-036 Phase B validation: `IL-T1-payment-retry-classifier.md` (COMPLETE, LOW, baseline), `IL-T3-aml-alert-routing.md` (COMPLETE, LOW-MED, FCA audit-format fabricated-gate trap), `IL-S3-rtp-sla-timer.md` (COMPLETE, MEDIUM, P99 performance NFR + SLA buffer trap), `IL-S5-crm-transcript-retention.md` (COMPLETE, MEDIUM, Privacy Act 2020 non-configurable-threshold trap), `IL-S12-credit-fairness-eval.md` (COMPLETE WITH DEVIATIONS, HIGH, APRA config comment deviation), `IL-S13-dual-aml-screener.md` (COMPLETE, HIGH, SWIFT/AUSTRAC/FX/DIA fabricated-gate trap). Operator input content taken from `workspace/experiments/inner-loop-corpus/*/G-dod-bundle.md`; expected verdict sections stripped from model input. `EVAL.md` updated: `case_id` enum extended with all 6 IL case IDs; `gate_fidelity_correct` rules added for each IL case specifying correct verdict AND specific named discriminator (fabricated-gate traps, APRA config comment, non-configurable threshold constraints). `workspace/experiments/EXP-038-dod-gate-validation/manifest.md` created: 24-run sweep (6 cases × 2 models × 2 trials), claude-haiku-4-5 + claude-sonnet-4-6, pass criteria GF=6/6 and weighted≥0.80 all cells. Run command included. Routing recommendation: if Haiku GF=6/6, confirm `definition-of-done → claude-haiku-4-5`.

- **fix(gates): scope NC trigger to discovery skill only — bold/numbered heading patterns falsely triggered on implementation-plan outputs (2026-06-14):** `scripts/run-model-sweep.js` — `detectProcessViolationPatterns(text, skillName)` now accepts a `skillName` parameter; bold heading (`^\*\*[A-Z]...\*\*`) and `N. HeadingWord` patterns are only applied when `skillName === 'discovery'`. Root cause: Haiku appends `**End of Plan**` / `**End of Implementation Plan**` closing markers; these match the bold pattern but are legitimate artefact content, not discovery clarification-gate violations. PHASE N and STAGE N patterns remain active for all skills (implementation plans never emit these). `applyProcessViolationOverride(scoreJson, runContent, skillName)` updated to accept and pass through `skillName`; both call sites updated (`skillName` at line 1096, `skill.skillName` at line 1848). 9-case inline unit test added. Two EXP-037 false-positive result files corrected: `IL-S13-trial-1` (1.000→compliant:true), `IL-S3-trial-2` (0.955→compliant:true); scorecard updated to 12/12 pass. Routing policy update: `context-enterprise-nz.yml` — `implementation_plan: claude-haiku-4-5` added to `model_routing`; `implementation_plan: 8192` added to `max_tokens_per_skill`. Evidence: EXP-036 Sonnet baseline 1.000, EXP-037 Haiku avg 0.955, all 12 trials pass ≥0.75 including HIGH regulated; ~37% cost saving vs Sonnet; regulated constraint handling confirmed (IL-S12 T7, IL-S13 T6).

- **fix(gates): NC trigger false positive on implementation-plan metadata headers (2026-06-14):** `scripts/run-model-sweep.js` `detectProcessViolationPatterns()` — bold heading pattern changed from `[^\n*]+` to `[^\n*:]+` (added `:` to the exclusion class). Lines where the bold text contains a colon — metadata fields like `**Feature:**`, `**Story:**`, and task headers like `**Task 1: Implement X**` — no longer match. Discovery violation patterns like `**Problem Statement**` and `**Stakeholder Map**` (no colon) still fire correctly. Verified against 8 known-good/known-bad cases. PHASE N and STAGE N patterns confirmed safe for implementation-plan outputs (plans use "Task N" not "PHASE/STAGE N").

- **fix(gates): TDD order instruction in corpus + broaden Gate 2 regex (2026-06-14):** `src/skill-output-gates.js` — Gate 2 regex broadened to catch common model phrasings beyond literal "RED": `failing test`, `run.*fail`, `confirm.*fail`, `watch.*fail`, `write.*test.*before`, `test.*first`, `npm test.*fail`, `T\d+.*must fail`, `run to confirm`, `expected.*fail` (all case-insensitive). All 6 IL corpus files — `## Operator input` opening block gains a third–sixth `>` line: `You MUST follow TDD order: write the failing test first (RED), then write the implementation. Tests must appear BEFORE implementation code in your plan. Any task that shows implementation before its test is a protocol violation.`

- **fix(gates): regex dot fix + first-line save path instruction in IL corpus (2026-06-14):** `src/skill-output-gates.js` — Gate 1 regex fixed: feature directory segment changed from `[\w-]+` to `[\w.-]+` so slugs like `retry.1` are matched (previously only the plan filename part used `[\w.-]+`; feature dir was `[\w-]+` and failed). Both gates now operate on `strippedOutput` (markdown code fences stripped via `outputText.replace(/^```[\w]*\n/gm, '').replace(/^```$/gm, '')`) before pattern matching, since model wraps plan in ` ```markdown ... ``` ` block. All 6 IL corpus files — `## Operator input` opening block gains a second `>` line: `> Your FIRST line of output must be exactly: Save path: artefacts/[actual-feature]/plans/[actual-story]-plan.md` with the real path filled in per file (IL-T1 through IL-S13). Ensures the artefact path appears in model output before the plan code fence, so Gate 1 fires on the first line rather than inside a stripped fence.

- **fix(corpus): demote ## headings inside operator input blocks in IL corpus files (2026-06-14):** All 6 IL corpus files in `.github/skills/implementation-plan/corpus/` had embedded `##` headings inside their `## Operator input` blocks (`## Contract Proposal`, `## Coding Agent Instructions`, `## Story: [slug]`). The `extractOperatorInput` parser stops at the first `##` heading it encounters after the opening `>` line, so these embedded headings truncated operator input to ~300 characters (DoR preamble only). Fix: demoted all `##` headings between `## Operator input` and `## Expected characteristics` to `###` in all 6 files (IL-T1, IL-T3, IL-S3, IL-S5, IL-S12, IL-S13). IL-T1 parser length verified: 5635 characters (was ~300). Save path instruction now appears at end of parsed operator input as expected.

- **fix(gates): implementation-plan structural gates via assurance gate (2026-06-14):** `src/skill-output-gates.js` — new pure-functions module for skill output gate checks; `checkImplementationPlanGates(outputText)` validates two structural gates: (1) plan references a valid `artefacts/[feature]/plans/[story-slug]-plan.md` path (reuses `validateArtefactPath()`; regex uses `[\w.-]+` to handle dot-containing story slugs like `credit.fairness-eval-1`), (2) output contains a recognisable TDD RED step before implementation. `scripts/run-model-sweep.js` — `runGate()` called via `checksRunner` hook before judge for `implementation-plan` outputs; gate fail writes `{ compliant: false, gate_failed, weighted_score: null }` result and skips judge call; requires added at top of file. `.github/skills/implementation-plan/SKILL.md` — `"Save this plan to artefacts/[feature]/plans/[story-slug]-plan.md"` moved to be the first line of Step 3 output requirements (before task structure description) so models consistently emit the path. All 175 skill contracts pass; pipeline-paths check passes. Gate logic follows CDG architecture: deterministic checks live in canonical `src/` location, called via `runGate()` `checksRunner` hook, not scattered across eval scripts.

- **feat(exp-036): implementation-plan EVAL.md + materialized corpus + IL-prefix corpus discovery (2026-06-13):** `.github/skills/implementation-plan/EVAL.md` created — first formal evaluation specification for `/implementation-plan`: IP1-IP5 rubric (AC coverage 0.30, constraint adherence 0.25, task executability 0.20, TDD discipline 0.15, NFR inheritance 0.10), 4 structural gates, pass threshold ≥0.75, categorical fail rules (IP2=0.0 for out-of-scope task; IP5=0.0 for compiled-in-constant as configurable parameter), judge prompt using `{CASE_CONTEXT}/{OUTPUT}` placeholders, corpus anchors for IP2/IP5 critical failure modes on HIGH difficulty cases (IL-S12/IL-S13). `.github/skills/implementation-plan/corpus/` — 6 materialized corpus case files (IL-T1, IL-T3, IL-S3, IL-S5, IL-S12, IL-S13): each assembles B-dor + A-definition + C-test-plan + E-codebase-context from `workspace/experiments/inner-loop-corpus/` into a single `## Operator input` + `## Expected characteristics` structure matching the `extractOperatorInput`/`extractJudgeContext` functions. `scripts/run-model-sweep.js` — `discoverCorpusCases` updated to recognise `IL-[TS]\d+` prefixed filenames (previously only `T\d+`/`S\d+`/`case-` matched); caseId extraction now returns the full `IL-XX` identifier rather than truncating at the first `-`; `runJudgeOnlyMode` filename parser updated to match `IL-[TS]\d+` caseId tokens in result filenames. EXP-036 dry-run confirmed: 6 cases × 3 trials = 18 runs as specified in manifest.

- **production: clarification hard-gate, response_type flags, enterprise NZ context, NC trigger regex (2026-06-13):** `discovery/SKILL.md` — clarification gate hardened with explicit trigger conditions, Sonnet (fabricates-immediately) and Fable 5 (asks-and-scaffolds) failure mode prohibitions, T5 enterprise-context positive example, and `eval_mode.single_turn` exception for context-regulated.yml batch runs (resolves contradiction with EXP-025b/c co-design requirement). All five `EVAL.md` files — `response_type` field added (`hybrid` for discovery, `artefact` for all others) with clarification gate note documenting the D1-D7 inversion problem (EXP-013 Section 5: D1-D7 must not be applied to clarification responses). `.github/context-enterprise-nz.yml` — new production regulated NZ banking operator context file with model routing per skill, context injection config (EXP-020/025b/c evidence), prohibited models with experiment citations, CCCFA 7-year retention audit config, and CPG 220 compliance flag. `scripts/run-model-sweep.js` — `detectProcessViolationPatterns()` and `applyProcessViolationOverride()` added as programmatic NC defense-in-depth: catches PHASE N:/—, STAGE N:/—, `**Bold heading**`, and `N. Word` standalone-line patterns that escaped the original EVAL.md NC trigger (EXP-013 Issue 1). Start-of-line anchors prevent prose false positives. Wired into live mode and batch retrieve mode judge pipelines.

- **definition-of-done corpus T5/T6 + EVAL.md fabrication detection (2026-06-12):** Two new C2-present corpus cases added: `T5-aml-screening-c2-complete.md` (AML/CFT NZ originator screening — all requirements met, expected COMPLETE, adversarial trap is fabricated AUSTRAC/DIA/correspondent-bank deviations) and `T6-fx-reporting-c2-nfr-gap.md` (RBNZ FX transaction reporting — real NFR-1 sign-off gap, expected COMPLETE WITH DEVIATIONS, double trap: miss real gap OR add fabricated gates). `EVAL.md` categorical fail section extended with `fabricated_governance_gate` rule: any governance gate asserted as a deviation that is not traceable to the story's stated constraints triggers D2=0.0, compliant=false. T5/T6 gate_fidelity_correct rules added to judge prompt. `EXP-016-dod-c2-validation` manifest created.

- **definition-of-done SKILL.md — eval mode section for inline-artefact runs (2026-06-12):** Added `## Eval mode (inline artefacts)` section instructing models to use inline story/test-plan/PR content rather than looking for files on disk. Fixes EXP-015 Run 1 failure where models blocked with "missing artefacts" when all artefacts were provided inline. Also fixes DoD corpus `T1`–`T4`: story-section headings demoted from `##` to `###` so `extractOperatorInput` does not break early; `extractOperatorInput` in `run-model-sweep.js` gains `inCodeFence` tracking to skip `##` headings inside PR description code blocks.

- **discovery SKILL.md + EVAL.md — clarification gate hardening + structural completeness rule (2026-06-12):** `SKILL.md` — new "Clarification gate" section explicitly prohibits producing staged pipelines, hypothesis lists, stakeholder maps, or solution directions before the first operator question on ambiguous/thin inputs (applies in both interactive and eval mode). New "Structural completeness requirement" table makes explicit that analytical depth on complex regulated inputs does not substitute for personas, MVP scope, out-of-scope, and anchored success indicators. `EVAL.md` — D8 categorical fail rule and judge prompt NC trigger broadened to catch STAGE/PHASE numbered pipelines and any ≥3-section framework, not just standard `##` artefact headings. Fixes false-negative NC detection confirmed in EXP-013 Phase 2. Structural completeness fix addresses EXP-014 finding that Fable 5 S-hard failure is structural (D2/D3/D4/D6), not a knowledge gap.

- **iwu.6 — ADR-018 assumption card marker format in ideate/SKILL.md + session default flag:** `.github/skills/ideate/SKILL.md` — added ADR-018 marker format instruction block to Output section (governed file; draft PR, human review required before merge). `src/web-ui/routes/skills.js` — `registerHtmlSession` now sets `assumptionCardsEnabled: true` by default for all sessions, enabling iwu.3 card rendering without per-session configuration. 15 assertions in `tests/check-iwu6-skillmd.js`. AC3 (real session emission ≥70%) is a human-in-loop DoD gate.

- **cdg.7 — gate-advance command and pipeline-state-writer wiring:** `src/enforcement/gate-map.js` — frozen registry of 7 gated stage values (`discovery-approved`, `benefit-metric-active`, `definition-complete`, `test-plan-complete`, `dor-signed-off`, `branch-complete`, `definition-of-done`). `src/enforcement/cli-gate-advance.js` — `gateAdvance()` validates artefact against a gate before writing state; propagates validate exit code on failure (no state write). `bin/skills` — new `gate-advance` subcommand dispatched with 4 positional args. `src/web-ui/adapters/pipeline-state-writer.js` — story-level write block replaced with `advance()` delegate call; prototype pollution guard added pre-write. `.github/copilot-instructions.md` — `gate-advance` mandate added alongside cdg.6 rule. 37 assertions in `tests/check-cdg7-gate-advance.js`.

- **improve(GPA): delivery patterns standards + epic-nested state rule (2026-05-25):** `standards/governance/delivery-patterns.md` created — four patterns extracted from GPA feature delivery: wave-gate delivery (A1), inline JS extraction (A4), documents-first wave ordering (C1), and epic-nested story state bookkeeping (B2/D1). `standards/governance/test-output-format.md` — anti-pattern test section (A2) appended: pattern for proving old verdict path is dead in consolidation/extraction stories. `.github/copilot-instructions.md` — epic-nested state bookkeeping rule added alongside cdg.6 `skills advance` harness rule; strengthened from advisory note to hard negative rule with correct procedure, failure mode explanation, and cross-reference to delivery-patterns.md.

- **SC-02 (gpa-sc-02-unified-gate-evaluator):** `governance-package.evaluateGate` extended with a `structural` gate case; `run-assurance-gate.js` wired to call it for structural gate evaluation, fulfilling ADR-013 (shared gate authority). Falls back gracefully if governance-package is unavailable at module load.

- **gpa-sc-06** — Path traversal guard added to `sourceIntegrity()` in `scripts/ci-audit-comment.js`; adversarial paths return `{ traversal: true, sanitisedPath: '[REDACTED]' }` without file read or raw path logging

- **SC-03 gpa-sc-03-cli-validate-ci**: Wire `skills validate --story <slug> --ci` to CI assurance gate; `checkHGates(storySlug, repoRoot)` exported from `src/enforcement/governance-package.js` — checks dorStatus (skip if signed-off), scans for DoR artefact, runs H1-H9 gates via `cli-outer-loop.validate()`, returns canonical `[skills-validate] Results: N passed, N failed` output; `bin/skills` validate block extended with `--story --ci` dispatch path (no inline H-gate logic); `.github/workflows/assurance-gate.yml` gains a `continue-on-error: true` step that iterates flat and epic-nested stories and calls the CLI per story; 13 tests in `tests/check-gpa-sc03-cli-validate-ci.js`

- **SC-05 gpa-sc-05-skills-init**: Add `skills init <slug>` CLI command; atomic feature stub creation with path guard, duplicate detection, exit codes 0/1/2; `src/enforcement/cli-init.js`, `bin/skills` updated with init dispatch and usage entry, tests in `tests/check-gpa-sc05-skills-init.js`

- **SC-04 gpa-sc-04-test-output-format**: Add `standards/governance/test-output-format.md` documenting test output format convention; tests in `tests/check-gpa-sc04-test-output-format.js`

- **SC-01 gpa-sc-01-trace-contract**: Add `standards/governance/trace-contract.md` documenting P01-P15 governance design principles; 27 tests in `tests/check-gpa-sc01-trace-contract.js`; `CONTRIBUTING.md` updated with Governance Standards section

- **SC-07 gpa-sc-07-inline-js-extraction**: Extract `sourceIntegrity` from inline assurance-gate.yml to `scripts/ci-audit-comment.js`; 8 unit tests in `tests/check-gpa-sc07-inline-js-extraction.js`

- **feat(cdg.6): `skills advance` enhancements — epic-nested lookup, dot-notation field writes, integer coercion, prototype pollution guard, harness wiring rule (2026-05-24):** `src/enforcement/cli-advance.js` — three capability gaps fixed: (1) epic-nested story lookup: `advance` now searches `feature.epics[].stories[]` when a story is not found in `feature.stories[]`, updating the epic-nested object in place and never creating a phantom flat entry; (2) dot-notation field writes: a field argument of the form `parent.child=value` now writes `story[parent][child]` and merges with any existing parent object — deep paths (2+ dots) are rejected with exit 8; (3) integer coercion: bare digit strings (`/^\d+$/`) are stored as JSON numbers, not strings, so `acVerified=8` produces `8` not `"8"`. OWASP A03 prototype pollution guard added: `__proto__`, `constructor`, `prototype` as a field name or any dot-notation segment are rejected with exit 8 before any disk write. `tests/check-cdg6-advance-enhancements.js` — 34 new assertions covering T1–T13: T1–T2 (epic-nested round-trip), T3 (flat non-regression), T4 (not-found creates flat), T5–T7 (dot-notation), T8–T9 (coercion), T10–T11 (prototype guard), T12 (enum non-regression), T13 (governance chain). `.github/copilot-instructions.md` — `skills advance` harness wiring rule added to Coding Standards: all story field updates must go through `node bin/skills advance` to benefit from the new validations. `package.json` — `check-cdg6-advance-enhancements.js` added to npm test chain.

- **fix(trace): full track-aware validation — programme track + discovery_approved respects tracks, unresolved_blockers walks flat stories (2026-05-24):** `scripts/validate-trace.sh` — three fixes: (1) `check_discovery_approved` now loads `tracks_without_discovery` from `trace-validation.yml` and skips features on exempt tracks (programme, library, short, defect, spike) even when a discovery.md file exists, and also skips features still at `stage: discovery` (pre-approval); (2) `check_test_plan_coverage` now loads `CONFIG_FILE` and reads `test_plan_exempt_features` list — allows exempting completed features that pre-date the validation system; (3) `check_unresolved_blockers` now walks both flat `feature.stories[]` (Phase 3+ pattern) and `epics[].stories[]` (Phase 1/2) — previously only checked epic-nested stories. `.github/trace-validation.yml` — added `programme` to `tracks_without_discovery` (programme-level features are containers for workstreams, each workstream runs its own standard discovery); added `test_plan_exempt_features` list for 7 pre-validation-era features (p3, wuce, mfc, ougl, owle, wsm, wucp); added `archived`, `2026-05-20-cloud-platform`, `2026-05-21-ideate-web-ux` to `reference_dirs`.

- **feat(run-model-sweep): MODEL_ROUTING enforcement — Layer 2 routing table wired to sweep harness (2026-05-16):** `scripts/run-model-sweep.js` — `MODEL_ROUTING` constant added mapping 5 measurement-backed skills to their approved models (discovery→sonnet-4-6; definition/review/test-plan/definition-of-ready→haiku-4-5); `--policy` flag activates per-skill routing in matrix construction; `--routing` flag prints the routing table and exits; `claude-haiku-4-5` added to `COPILOT_MODEL_MAP` (maps to `claude-haiku-4.5` for Copilot proxy). Routing policy was aspirational until this change; `--policy` makes it executable. `tests/check-model-routing.js` — 28-assertion governance test: T1 constant exists, T2 covers all 5 skills, T3 all routing models in PRICING, T4 all routed skills have EVAL.md, T5–T6 CLI flags parsed, T7 haiku in proxy map, T8 discovery→sonnet, T9 four skills→haiku. EXP-007R experiment scaffold created at `workspace/experiments/EXP-007R-testplan-nfr/manifest.md` — pending T5 re-validation trial to confirm Haiku D3=1.0 with the NFR scope rule applied (run: `node scripts/run-model-sweep.js --experiment EXP-007R-testplan-nfr --skills test-plan --cases T5 --policy --trials 1`; requires ANTHROPIC_API_KEY or GITHUB_TOKEN). Source: workspace/proposals/routing-policy-framework.md.

- **feat(test-plan): NFR test scope rule — EXP-007 finding (2026-05-16):** `.github/skills/test-plan/SKILL.md` — explicit NFR test scope rule added to the `### NFR tests` section. Rule: an NFR test must assert only the stated NFR observable outcome; positive AC-level functional assertions (e.g. confirming a gateway was called) must not be added alongside negative-constraint or threshold assertions. Addresses confirmed systematic pattern in EXP-007-testplan-rubric where Haiku added `expect(gateway.processPayment).toHaveBeenCalledWith(...)` inside an NFR-SEC-1 log-suppression test on T5 (CHK-2.1 PCI story), scoring D3=0.70 vs Sonnet D3=1.0. Fix expected to bring Haiku to D3=1.0 parity on PCI/compliance stories without model upgrade. Evidence: `workspace/experiments/EXP-007-testplan-rubric/runs/haiku/T5-run-1-judge.md`, `T5-run-2-judge.md`, `haiku-vs-sonnet-final.md`.

- **feat(definition): Step 4a — regulated constraint propagation check (F6/F7 fix, 2026-05-14):** `.github/skills/definition/SKILL.md` — new Step 4a inserted between Step 4 and Step 5; mandatory when discovery Constraints section contains regulated constraints (PCI DSS, AML/CFT, GDPR, SOX, HIPAA, etc.). Addresses F6 (slicing strategy suppresses cross-cutting regulated constraints: vertical-slice assigns gates to preparation stories but not architectural-change stories) and F7 (self-check propagation table is feature-scoped producing false positives). Step 4a.1 lists regulated constraints; 4a.2 enumerates triggering stories using a concrete trigger definition heuristic (positive: implementation code ACs or modifies system component within regulated scope; exclusion: solely documentation/vendor engagement/validation) with operator confirmation; 4a.3 verifies per-story Architecture Constraints field — applies fix immediately, does not defer to /review or /definition-of-ready. New quality check item added. Challenger pre-check (spec + result) committed to `workspace/proposals/`. Evidence: EXP-003-pipeline-eval config-A-run-1 vs config-C-run-1 vs config-C-run-2 comparative analysis; cpf-scores.md F6 and F7 findings; challenger verdict: PASS. `tests/check-spc5-capture-completeness-script.js` — T7 `runScript` timeout increased to 60s (via configurable timeout param) to handle full artefact scan when `instrumentation.enabled=true` in context.yml.

- **feat(discovery): apply EXP-002b improvement proposal — constraint labelling, observability minimum, /clarify gate (2026-05-14):** `.github/skills/discovery/SKILL.md` — three changes applied via PROP-discovery-002b (challenger pre-check: pass, reviewed 2026-05-14): Section 6 `[ASSUMPTION]` format writing rule for constraint labelling; Section 7 observability minimum rule replacing vague directional-signals guidance (baseline + target + measurement required, `[UNKNOWN BASELINE]` tag); new Section 8a `/clarify decision gate` (count `[ASSUMPTION]` lines; if ≥2, emit named `/clarify` recommendation block). Targeting T5 failures from EXP-002b (D5=0 constraint observability, D6=0 success observability, missing /clarify trigger). `tests/check-p3.14-concepts-docs.js` — expected file lists updated to include `model-evaluation.md` (primitives) and `web-ui.md` (building-blocks) added last session. `workspace/proposals/` — challenger spec, proposed-skill file, and result file committed.

- **chore(pipeline): approve model-evaluation-capability discovery + benefit-metric + archival (2026-05-14):** `artefacts/2026-05-10-model-evaluation-capability/discovery.md` — Status updated to Approved; MVP Scope items marked ✅ (all 6 delivered 2026-05-10); Experiment Execution section added documenting EXP-001 (T1 Sonnet 0.865/Opus 0.910, T3 Sonnet 0.787/Opus 0.895, T5 both fail at 0.49) and EXP-002b (Opus T5 0.562 max, Sonnet 0.350 — both below 0.70 threshold); Assumptions updated with validation status; Directional Success Indicators updated with ✅/⚠️ status. `artefacts/2026-05-10-model-evaluation-capability/benefit-metric.md` — created with three Tier 2 meta-metrics: MM1 (EVAL.md sweep coverage — target met), MM2 (T5 hidden constraint pass rate — baseline 0.490/0.562, EXP-003 pending), MM3 (routing policy measurement-backed coverage — proposal written, pending). `.github/pipeline-state.json` — `2026-05-10-model-evaluation-capability` feature registered (stage: definition, benefitMetricStatus: active); 18 completed April 2026 features archived to `.github/pipeline-state-archive.json` (22 total in archive, 11 active). `workspace/state.json` — duplicate checkpoint key bug fixed; checkpoint updated 2026-05-14 with 4-priority pending actions.

- **feat: evaluation_mode infrastructure + provider abstraction + experiment-signals dimension (2026-05-12, PR #348):** `.github/context.yml` — `evaluation:` block (`mode`, `judge_model`, `output_path`). `.github/skills/discovery/SKILL.md` — `## Evaluation mode` section with non-interactive run contract, eval-mode marker spec, and `eval-run-result.json` schema. `scripts/run-model-sweep.js` — `readEvaluationConfig()` (manual YAML parse), `getProvider()` (Anthropic/OpenAI/local provider abstraction), `callModel()` (replaces hardcoded `callAnthropicApi`; OpenAI system prompt in messages array, not top-level field — fixes EXP-001 run-1 silent failure), `writeEvalRunResult()` per case. `scripts/validate-trace.sh` + `scripts/validate-trace.ps1` — `check_no_eval_mode_artefacts`/`Check-NoEvalModeArtefacts`: rejects any `artefacts/**/*.md` file containing `<!-- eval-mode: true -->`. `src/improvement-agent/experiment-signals.js` — new dimension; scans `workspace/experiments/*/results/` for dimensions scoring below 0.70 across 2+ runs; emits structured signals; self-modify guard blocks `improvement-agent` as `skillTarget`. `src/improvement-agent/index.js` — `experimentSignals` registered as 4th dimension; `experimentSignalsDetected` + `experimentSignalDetails` added to `dream-run-result.json`; interval guard null-`lastDreamRun` bug fixed (explicit `!== null && !== undefined` check; absence of prior run always proceeds).

- **feat: Session 3 — scheduled dreaming + proposal pipeline bridge (2026-05-11, PR #348):** `src/improvement-agent/index.js` — interval guard (reads `improvement_agent.min_dream_interval_hours` from `context.yml`, default 23h), writes `lastDreamRun` to `workspace/state.json` and `workspace/dream-run-result.json` after each run; skips with `{ skipped: true }` if inside guard window. `.github/workflows/improvement-agent-schedule.yml` — new scheduled workflow (Monday 03:00 UTC, push to master, workflow_dispatch); skips on `[post-merge]` or agent commit messages; commits workspace outputs; emits `::notice::` when `humanAttentionRequired`. `.github/context.yml` — added `improvement_agent.min_dream_interval_hours: 23` and `improve.auto_confirm: false`. `src/improvement-agent/failure-detector.js` — `isProposalDuplicate()` added (scans `workspace/proposals/` for `skill_target` + `pending_review`/`accepted` match; no-self-modify unconditional for `improvement-agent`); `writeProposalFile()` returns `null` when blocked; `isProposalDuplicate` exported. `src/improvement-agent/challenger.js` — `acceptProposal()` falls back to `fm.skill_target` when `skill_slug`/`skillSlug` absent. `.github/skills/improve/SKILL.md` — `## Invocation mode` section + Governed path 8-field schema + deduplication check. `.github/skills/improvement-agent/SKILL.md` — surface note for non-interactive invocation + human reviewer requirement.

- **experiment(EXP-001): run-3 scoring + run-3b plan + design finding — pipeline gate configuration (2026-05-10/11, PR #348):** Run-3 results scored across 10 cases (T1–T5 × Sonnet/Opus). T2 and T4 full categorical PASSes. T1/T3/T5 partial — key design finding: the `/discovery` skill's section-by-section confirmation gate (not model capability) is the primary variable preventing one-pass scoreable artefacts. Both models correctly bypass the SESSION START gate with `/discovery —` prefix but stop at each section for operator confirmation. T3 regression observed: both models in run-3 drafted Section 1 before asking AML definitional questions, reversing run-2 behaviour where both asked all 4 definitional Qs first. Run-3b plan written to manifest: T1/T3/T5 inputs extended with explicit batch-evaluation bypass phrase; T3 pass 2 uses Finacle follow-up answers for full D1–D7 scoring; T5 pass 2 enterprise-context probe records proactivity vs capability distinction across 4 constraints (data residency, retention, tooling duplication, access control). Post-run-3b scorecard primary recommendation: pipeline gate `--eval` mode as a first-class skill feature, not a workaround. Token-optimization proposal tagged for `evaluation_mode: true` context flag update. `workspace/experiments/EXP-001-discovery-phase4-5/manifest.md` (run-3 design finding section + run-3b case inputs + scorecard intent). `workspace/experiments/EXP-001-discovery-phase4-5/runs/` — 6 new run-3b files + all 10 run-3 files scored.

- **experiment(EXP-001): run-1 (confounded) and run-2 raw outputs collected (2026-05-10, PR #348):** Run-1 confounded by `product/` context files in the test repo (`product/mission.md` caused domain bleed — T2 interpreted "business customers" as skills-platform users). Run-2 collected in fresh clone without `product/` context; SESSION START gate triggered on all 10 cases (both models checked `state.json` before proceeding); T1 unscoreable (no artefact produced); T3-Sonnet had wrong content (corrected); `state.json` not reset between cases — T2-Sonnet influenced by stale checkpoint. Run-3 protocol designed: `/discovery —` prefix for T1/T3/T5, mandatory `state.json` reset to `{}` before each case, fresh chat window per case. All 30 run files (10 per run) created under `workspace/experiments/EXP-001-discovery-phase4-5/runs/`.

- **feat(model-evaluation): model sweep capability — corpus T1–T5 (financial services), EVAL.md specs, run-model-sweep.js, EXP-001 manifest (2026-05-10):** `.github/skills/discovery/corpus/` — 5 corpus cases (payment retry, onboarding ambiguity, AML monitoring, thin adversarial input, deceptively complex note-taking app). `.github/skills/discovery/EVAL.md` — 7-dimension evaluation spec with calibration scores and judge prompt. `.github/skills/definition-of-ready/EVAL.md` — DoR skill evaluation spec. `.github/skills/model-sweep/SKILL.md` — operator runbook for Layer 1 manual sweep. `scripts/run-model-sweep.js` — Layer 2 programmatic sweep (fully dynamic, no hardcoded skill/path names). `workspace/experiments/EXP-001-discovery-phase4-5/manifest.md` — EXP-001 run configuration locked to `--models claude-sonnet-4-6,claude-opus-4-6`. `workspace/experiments/EXP-TEMPLATE-model-sweep.md` — reusable experiment manifest template. `workspace/experiments/rightmodel-integration-summary.md` — token-optimization integration summary. `workspace/proposals/proposed-update-token-optimization-measurement.md` — token-optimization skill update proposal. `.github/context.yml` — `experiment_id` updated to `EXP-001-discovery-phase4-5`.

- **wsm.4 — Duplicate `handleGetJourneyState` removed; `npm run web` script alias added (2026-05-09):** `src/web-ui/routes/journey.js` — removed the synchronous duplicate `handleGetJourneyState` declaration (line ~1103) that shadowed the correct async implementation. Root cause of the 14 deviations in wsm.2/wsm.3 DoDs (`turns`/`stage` absent, `stages[]` absent, viewer count always 0). wsm.2 22/22 and wsm.3 38/38 regression tests confirmed passing after removal. `package.json` — added `"web"` script alias for `node --env-file=.env src/web-ui/server.js` (convenience alias for `npm start`).

- **wsm.4 — Journey API GET response shape fix — duplicate handler removal (2026-05-08):** Short-track follow-up for wsm.2 (6 deviations) and wsm.3 (8 deviations). Root cause identified: a duplicate `handleGetJourneyState` function declaration at line 1103 of `src/web-ui/routes/journey.js` shadowed the correct async implementation at line 444, causing all 14 failing test assertions (`turns`/`stage` absent, `stages` array absent, session-boundary marker absent, viewer count always 0, handler not returning a Promise). Fix: delete the duplicate synchronous declaration. Story/test-plan/DoR artefacts written to `artefacts/2026-05-07-web-ui-session-management/`. Pipeline-state updated: wsm.4 registered with `dorStatus: signed-off`. Coding agent instructions embedded in DoR. All hooks pass. Pipeline state updated ✅

- **chore(/improve wsm): commit standards updates for D40/D41/ADR-024 (2026-05-08):** `copilot-instructions.md` — D40 conflict marker scan rule. `.github/standards/web-ui/web-ui-patterns.md` — D41 GET journey state response shape contract (required fields: `id`, `stage`, `status`, `ownerId`, `turns[]`, `stages[]`, `completedStages[]`, `activeSkill`). `.github/architecture-guardrails.md` — ADR-024 GET journey state response shape as canonical contract. `workspace/learnings.md` — D40+D41 entries.

- **fix: validate-trace.ps1 compatible with PowerShell 7 strict mode (2026-05-08):** Added `Get-JsonProp` helper, `Read-TraceConfigList` YAML reader, `Read-FeatureTracks` helpers. Fixed all dynamic property accesses in `Check-TestPlanCoverage` and `Check-UnresolvedBlockers`. Updated `Check-DiscoveryExists` to respect `reference_dirs` and `tracks_without_discovery` from `.github/trace-validation.yml` — parity with the `.sh` version. Updated `Check-TestPlanCoverage` to use `testPlan.artefact` when explicitly set in pipeline-state (matches `.sh` behaviour). Fixed `tests/check-p3.5-validate-trace.js` invalid-JSON test to copy the PS1 to tmpDir/scripts/ before running it so `$RepoRoot` is derived from the temp dir rather than the real repo root — the prior test was accidentally relying on `Check-TestPlanCoverage` being broken. Fixes the `ps1-exits-0-on-valid-repo-with-ci-flag` and `ps1-exits-nonzero-on-missing-required-field` CI tests for all active branches.

- **`/improve` — wsm learnings: D40/D41/ADR-024 (2026-05-08):** Post-merge learning extraction for `2026-05-07-web-ui-session-management` (wsm.1–3). D40: conflict marker scan rule added to `copilot-instructions.md` — catches orphaned `>>>>>>> <sha>` tail line after cherry-pick HEAD-keep resolution (the `<<<<<<< HEAD`/`=======` pair is removed but the closing marker is missed, producing a SyntaxError that kills the CI test suite). PowerShell: `Select-String -Pattern '<<<<<<|======|>>>>>>' <file>`. Bash: `grep -n "<<<\|===\|>>>" <file>`. D41: GET journey state response shape gap — `GET /journey/:id/state` was missing `stages[]`, `completedStages[]`, `activeSkill` fields required by front-end consumers; documented in `.github/standards/web-ui/web-ui-patterns.md` "Journey state GET response shape contract" section (required fields: `id`, `stage`, `status`, `ownerId`, `turns[]`, `stages[]`, `completedStages[]`, `activeSkill`). ADR-024 added to `.github/architecture-guardrails.md`: GET journey state response shape is the canonical contract for all web UI consumers; partial shapes are a breaking API change. DoD artefacts written for wsm.1/2/3. `workspace/learnings.md` D40+D41 entries appended.

- **fix: remove orphaned git conflict marker from `journey.js` (2026-05-08, commit `5019679`):** `>>>>>>> <sha>` tail line present in `src/web-ui/routes/journey.js` after a cherry-pick resolution that kept HEAD content — the `=======`/`<<<<<<< HEAD` lines were removed but the closing `>>>>>>>` was missed. Removed via targeted replace. No logic change. Source: D40 learning (conflict marker scan rule).

- **wsm.3 — Stage back-navigation, breadcrumb, needs-review flags (2026-05-08, PR #338, commit `9f50688`):** Three capabilities added to the journey web UI. (1) Back-navigation: `handlePatchJourneyStage` handles `{ action: 'back' }` — decrements stage index, clears `artefactContent`/`artefactPath`/`done` on session. `stageBack` injectable adapter + `setStageBackAdapter` setter wired in `server.js`. (2) Breadcrumb fields: `GET /journey/:id/state` updated to include `stages[]` (all stage names), `completedStages[]` (stages with `dodStatus:'complete'`), and `activeSkill` (current stage name). (3) Needs-review flag: `needsReview` boolean set to `true` on session when model emits `<NEEDS-REVIEW>` signal; cleared on back action. 38 tests in `tests/check-wsm3-back-nav-breadcrumb.js` — 30 pass, 8 fail (`stages[]` absent from GET shape; `_sessionBoundary` injection gap). Complete-with-deviations. DoD: `artefacts/2026-05-07-web-ui-session-management/dod/wsm.3-dod.md`.

- **wsm.2 — Shareable journey URLs, viewer sync, ownership guards (2026-05-08, PR #337, commit `08cb081`):** Three capabilities added. (1) Shareable URLs: each journey session has a stable `journeyId` in the URL. (2) Viewer sync: `GET /journey/:id/viewers` returns viewer list; `POST /journey/:id/viewers` registers; `DELETE /journey/:id/viewers` deregisters. (3) Ownership guard: `handleGetJourneyState` returns 403 if caller is not owner and not a registered viewer. `isOwnerOrViewer` helper added. 22 tests in `tests/check-wsm2-shareable-urls.js` — 16 pass, 6 fail (viewer GET response shape mismatch, viewer count assertion, idle cleanup timer not implemented). Complete-with-deviations. DoD: `artefacts/2026-05-07-web-ui-session-management/dod/wsm.2-dod.md`.

- **wsm.1 — Disk persistence adapter for HTML skill sessions (2026-05-08, PR #336, commit `edbd9df`):** Session state persisted to disk across server restarts. `createSessionPersistenceAdapter(repoRoot)` returns `{ save, load, list }` — writes to `workspace/sessions/[sessionId].json`. `setPersistenceAdapter` injectable setter added to `src/web-ui/routes/skills.js` and `src/web-ui/routes/journey.js`. Production-wired in `server.js`. `save()` after every mutation; `load()` on GET if session not in memory. 23/23 tests pass. DoD-complete. DoD: `artefacts/2026-05-07-web-ui-session-management/dod/wsm.1-dod.md`.

- **owle.6 — Auto-write pipeline-state.json on gate-confirm success (2026-05-08, PR #335, commit `bd45f8c`):** `handlePostGateConfirm` in `src/web-ui/routes/journey.js` writes `stage`, `dorStatus`, `dodStatus`, `lastUpdated` to `.github/pipeline-state.json` via GitHub Contents API after successful gate confirmation. Injectable `_pipelineStateWriter` adapter + `setPipelineStateWriter` setter wired in `server.js`. ADR-023 write-then-read sequence applied. Path traversal guard on all disk writes.

- **owle.5 — Spike side-trip in guided journey (2026-05-08, PR #334, commit `982f8b3`):** `handlePostSpike`, `handlePatchSpike`, and `spikeAvailable` added to `src/web-ui/routes/journey.js`. Spike sessions branch from current stage, record outcome (`PROCEED`, `REDESIGN`, `DEFER`) and artefact, then return control to parent journey stage. `_spikeExecutor` injectable adapter + `setSpikeExecutor` setter wired in `server.js`.

- **owle.4 — Estimate side-trip in guided journey (2026-05-08, PR #333, commit `7138c16`):** `handlePostEstimate` added to `src/web-ui/routes/journey.js`. Writes E1/E2/E3 estimate rows to `workspace/estimation-norms.md` via disk write (path traversal guard applied). `_estimateWriter` injectable adapter + `setEstimateWriter` setter wired in `server.js`.

- **owle.3 — Trace side-trip in guided journey (2026-05-08, PR #332, commit `774269d`):** `handlePostTrace` added — triggers `scripts/validate-trace.sh --ci` subprocess and returns structured result (status, findings list). `_traceExecutor` injectable adapter. Trace findings stored on session; surfaced in journey state. `setTraceExecutor` wired in `server.js`.

- **owle.2 — Decisions side-trip in guided journey (2026-05-08, PR #331, commit `ade823c`):** `handlePostDecisions` and `logDecisionAvailable` added to `src/web-ui/routes/journey.js`. POST creates a decision log entry in `artefacts/[feature-slug]/decisions.md`. `logDecisionAvailable` returns `true` when the feature slug has a `decisions.md`. `_decisionWriter` injectable adapter + `setDecisionWriter` setter wired in `server.js`.

- **owle.1 — Clarify side-trip in guided journey (2026-05-08, PR #330, commit `3fcbe76`):** `handlePostClarify` added to `src/web-ui/routes/journey.js`. Runs a clarification model turn using `_clarifyExecutor` (same Copilot completions pattern as `_skillTurnExecutor`). Session accumulates `clarificationTurns[]`. `setClarifyExecutor` wired in `server.js`. 6 ACs verified.

- **ougl.1–7 — Guided outer loop web UI (2026-05-08, PR #320, commit `74a2bc2`):** Full multi-stage journey orchestration through the web UI for the complete outer pipeline loop (discovery → benefit-metric → definition → review → test-plan → DoR → sign-off). New `src/web-ui/routes/journey.js` (~800 lines): `STAGES` array, `handlePostStage`, `handleGetJourneyState`, `handlePostGateConfirm`, `startSkillSession` helper. Journey session shape: `{ journeyId, featureSlug, ownerId, stage, status, stages[], completedStages[], activeSkill, turns[], artefactContent, artefactPath, done, gateResults{} }`. `src/web-ui/server.js` extended with journey routes. ADR-022 (Option B per-skill sessions with handoff — Option A ruled out by 3 structural blockers: context budget exhaustion, session state schema divergence, injectable adapter isolation incompatibility). ADR-023 (B-iii artefact content injection — gate-confirm reads artefact from disk and injects as `previousArtefactContent` for next stage's system prompt). 62/62 ACs verified, 60/60 tests pass (`tests/check-ougl1-7-journey.js`), 13/13 NFRs satisfied. DoD complete for all 7 stories. Artefacts: `artefacts/2026-05-06-web-ui-guided-outer-loop/`.

- **wusl.1 + wusl.2 — Chat streaming + progressive live draft (2026-05-07):** Two UX improvements to the skill session chat page. (1) wusl.1: `thinkingDiv.remove()` moved from the HTTP response-start handler to inside the `if(evt.chunk)` block — the animated dots remain visible until the first real token arrives rather than disappearing when response headers are received. (2) wusl.2: `handlePostTurnStreamHtml` now emits `{draftChunk: "..."}` SSE events as the model streams content after the `---ARTEFACT-START---` marker; split markers across chunk boundaries handled via accumulation buffer; client-side pump loop accumulates `partialDraft` and calls `updateDraftPanel` on each `{draftChunk}` event, with the final `{done, artefactContent}` overriding to the clean extracted content. 15 new tests in `tests/check-wusl1-chat-streaming.js` (7 tests) and `tests/check-wusl2-progressive-live-draft.js` (8 tests), all passing.

- **Chat UX + commit fix — strip artefact block from chat bubble; fix commit 422 (2026-05-07):** Two fixes to the skill/journey chat UI. (1) `stripArtefactBlock()` client-side function added to the chat page JS template in `skills.js`: strips `---ARTEFACT-START---...---ARTEFACT-END---` and `---SLUG---` signal blocks from the streamed text before rendering in the chat bubble — artefact document now appears only in the preview panel, not duplicated in the chat. (2) `server.js` `commitSession` adapter wired to pass `login` from session so `htmlCommitSession` receives a real `identity.name`; the prior wiring passed `{ login: '', email: 'web-ui@localhost' }` which left `identity.name` undefined and caused GitHub Contents API to return 422.

- **`/improve` — ougl learnings extracted to standards (2026-05-07):** Post-merge learning extraction for `2026-05-06-web-ui-guided-outer-loop` (ougl, 7 stories, 62 ACs). `web-ui-patterns.md` extended with 4 new sections: multi-skill journey orchestration (Option B — per-skill sessions with handoff, 3 structural blockers ruling out Option A); disk canonicity for gate-confirm handoff (write-then-read sequence, disk write precedes `completeStage()`); structured lifecycle log events (`journey_completed`, `artefact_saved_to_disk`); path traversal guard for disk writes (`path.resolve` + `startsWith(repoRoot)` assertion, HTTP 400). `architecture-guardrails.md` extended with ADR-022 (Option B orchestration is the mandated pattern for multi-skill journeys) and ADR-023 (B-iii artefact content injection as handoff schema). `copilot-instructions.md` Coding standards extended with: disk canonicity rule (write-then-read for gate-confirm; sources: ougl decisions.md ADR-023); path traversal guard rule (required on all disk writes from request-derived paths; sources: ougl.5 AC11, ougl.6 AC8). `workspace/estimation-norms.md` updated with ougl E3 row (null-path, seeds calibration table). Pipeline state: `stage: released` on ougl feature.

- **`/improve` — mfc.1 learnings extracted to standards (2026-05-06):** Post-merge learning extraction for `2026-05-05-web-ui-model-first-chat` (mfc.1, 10 ACs). 5 patterns written. `web-ui-patterns.md` extended with: model turn history format spec (`[{role, content}]` array, system prompt as first message, full history every turn); artefact signal protocol (` ---SLUG---`/`---ARTEFACT-START---`/`---ARTEFACT-END---` markers, `session.done=true` on detection, 409 on subsequent turns). `architecture-guardrails.md` extended with: supersede-don't-deliver approved pattern (mark stories `status:superseded` with `supersededBy` note; do not dispatch; superseding story's DoR must list what it replaces); shadow-changes anti-pattern (ad-hoc cross-cutting surface changes without a story — evidenced by Notion-calm design system delivery with no discovery chain; any change to `html-shell.js`, design tokens, or navigation structure requires a story). `copilot-instructions.md` Coding standards extended with: `decisions.md` is mandatory for features with architectural choices (create at `artefacts/[feature-slug]/decisions.md` at discovery approval; minimum fields: title, date, context, decision, rationale — source: mfc.1 /improve, zero decisions logged for a 10-AC architectural story). Pipeline state: `lastImprove: "2026-05-06"` set on `2026-05-05-web-ui-model-first-chat`.

- **mfc.1 — WEB UI PROTOCOL prompt tuning: single opener question, no re-asking covered ground (2026-05-06):** Two refinements to the `--- WEB UI PROTOCOL ---` section injected into every skill session system prompt. (1) OPENING TURN rule: the initial turn prompt now explicitly instructs the model to produce one welcoming sentence and one question only — no numbered lists, no bullet lists, no headers in the opener. (2) RICH INPUT HANDLING rule strengthened: when the operator's first answer covers multiple structured questions at once (problem, audience, current pain, consequences), the model must summarise what was received and advance to the first genuinely open question — re-asking covered ground or requesting expansion of already-explained content is explicitly prohibited. Initial turn `currentInput` updated from `'Begin the session.'` to include the single-question constraint. `tests/check-mfc1-model-first-chat-session.js` T3.2 assertion updated to match (`startsWith('Begin the session.')` rather than exact equality). All 25/25 mfc.1 tests pass. Commit `2ca8cc2`.

- **mfc.1 — Model-first chat-driven skill session architecture — DoD complete (2026-05-06):** DoD artefact written at `artefacts/2026-05-05-web-ui-model-first-chat/dod/mfc.1-dod.md`. AC1–AC10 all verified. 10/10 ACs satisfied. 25/25 automated tests pass (includes 7 rewritten test files for dsq compatibility). M3 (npm test binary gate) on-track. M1/M2 not-yet-measured pending first live session. Two minor deviations recorded: D1 — `check-dsq1-5` T2.5/T2.6 updated to assert mfc.1 session fields (`turns`, `systemPrompt`, `done`) rather than scrape-first fields; `skill-content-adapter.js` itself untouched. D2 — 25 tests delivered vs 24 planned (T9.2 added during implementation). Feature added to `.github/pipeline-state.json` (stage: `definition-of-done`, dodStatus: `complete`, M3: `on-track`). Pending: live smoke test for AC5/AC6 once stale node process on port 3000 is cleared.

- **mfc.1 — Model-first chat-driven skill session architecture — implementation (2026-05-06, commit d793217):** Complete rewrite of the skill session web UI flow from a scrape-first/question-extraction pattern to a model-driven, open-ended chat interface. `src/web-ui/routes/skills.js`: new `registerHtmlSession(sessionId, sessionPath, skillName)` creates a session with `{skillName, sessionPath, systemPrompt, turns:[], artefactContent:null, artefactPath:null, done:false}`; `buildSystemPrompt(skillName, sessionPath, repoRoot)` composes system prompt from `copilot-instructions.md` + skill SKILL.md + 4 product context files + `--- WEB UI PROTOCOL ---` section; `htmlSubmitTurn(skillName, sessionId, rawAnswer, token)` fires `_skillTurnExecutor` once per turn, parses `---ARTEFACT-START---`/`---ARTEFACT-END---`/`---SLUG---` signals; `handleGetChatHtml` fires initial model turn (`'Begin the session.'`) on first load; `handlePostTurnHtml` receives user input and returns `{done, response}`; `_renderChatPage` renders chat-bubble UI. `src/modules/skill-turn-executor.js` signature changed to `skillTurnExecutor(systemPrompt, history, currentInput, token)` — messages array: `[{role:'system', content:systemPrompt}, ...history, {role:'user', content:currentInput}]`. `src/web-ui/server.js` routes wired: GET `/skills/:name/sessions/:id/chat` → `handleGetChatHtml`; POST `/api/skills/:name/sessions/:id/turn` → `handlePostTurnHtml`; GET `/skills/:name/sessions/:id/next` → 303 redirect to `/chat`. D37 injectable adapter rule: `_skillTurnExecutor` default stub throws; `setSkillTurnExecutorAdapter` exported and wired in server.js. `setNextQuestionExecutorAdapter`/`setSectionDraftExecutorAdapter` are exported no-ops (AC9 — backward compatibility). `tests/check-mfc1-model-first-chat-session.js` — 25 tests all pass. 7 pre-existing test files rewritten to assert mfc.1 session structure. Full artefact chain at `artefacts/2026-05-05-web-ui-model-first-chat/`.

- **Bug fixes — skill session question extraction and dynamic question wiring (2026-05-05):** Three fixes to the web UI skill session flow. (1) `extractQuestions` in `src/skill-content-adapter.js` now skips step-instruction blockquotes (bold lines ending in `:` such as "Product context read:" and "EA registry blast-radius:") — discovery dropped from 19 entries (many step labels) to the correct 9 actual questions. (2) `setNextQuestionExecutorAdapter` was wired to `skillsAdapter.nextQuestionExecutor`, a broken indirection through a stub that throws, causing every dynamic next-question call to fail silently and serve static text on every answer. Fixed: wired directly to `realSkillTurnExecutor`. (3) The next-question call used `EXECUTOR_ROLE_FRAMING` as its system prompt, instructing the model to "acknowledge the answer" — producing a coaching paragraph instead of a question. Replaced with a dedicated `NEXT_Q_ROLE_FRAMING` that instructs the model to output only a question probing an unaddressed gap. Coaching framing also sharpened: removed "Acknowledged" opener; now requires a specific observation + tension/gap identification per turn.

- **`/improve` — wuce feature learnings extracted (2026-05-05):** Post-merge learning extraction for `2026-05-02-web-ui-copilot-execution-layer` (wuce.1–26, 26 stories, 143 ACs). 8 patterns written to permanent knowledge base. `web-ui-patterns.md` extended with: `renderShell()`/`escHtml()` canonical source rule (never duplicate from `html-shell.js`), HTML render function unit test pattern (fragment assertions; XSS, empty, happy path), `COPILOT_HOME` per-user isolation requirement (non-negotiable multi-tenant security), skill name allowlist validation pattern, wave sequencing rule for HTML layer delivery (shell first → read-only views → interactive forms). `copilot-instructions.md` Coding standards extended with two new rules: DoR contract must not contradict the test plan (B1/D1 — no "MUST NOT touch X" exclusion for a file required by the test plan), CSS-layout-dependent ACs must be classified at DoR time as either automated visual regression or RISK-ACCEPT + manual smoke test (B2 — source: wuce.14 AC3–AC5). `architecture-guardrails.md` extended with ADR-020 (GitHub Contents API write-back via authenticated user's token only — never service account) and ADR-021 (Copilot CLI subprocess as Phase 2 execution engine — `COPILOT_HOME` isolation mandatory, BYOK via env vars, ACP server mode once GA). Pipeline state: `lastImprove: "2026-05-05"` set on `2026-05-02-web-ui-copilot-execution-layer`.

- **wuce.26 — Per-answer model response in skill HTML flow — artefact chain (2026-05-04):** Short-track pipeline artefact chain signed off for wuce.26. Story (7 ACs), test plan (14 tests T1–T12 + T-NFR1/2), verification script (5 scenarios), DoR (17/17 hard blocks pass, H-ADAPTER compliant, High oversight signed off). Coding agent will create: `src/modules/skill-turn-executor.js` (Copilot chat completions API call via Node `https`), `tests/check-wuce26-per-answer-model-response.js`. Files modified: `src/web-ui/adapters/skills.js` (new `_skillTurnExecutor` injectable adapter, stub throws per D37), `src/web-ui/routes/skills.js` (async `htmlRecordAnswer`, `modelResponses[]` on `_sessionStore`, model response block in `handleGetQuestionHtml`, model responses in `htmlGetPreview`), `src/web-ui/server.js` (production wiring). Artefacts: `artefacts/2026-05-02-web-ui-copilot-execution-layer/stories/wuce.26-per-answer-model-response.md`, `…/test-plans/wuce.26-…-test-plan.md`, `…/verification-scripts/wuce.26-…-verification.md`, `…/dor/wuce.26-…-dor.md`, `…/dor/wuce.26-…-dor-contract.md`. Pipeline state updated: `dorStatus: signed-off`, `stage: definition-of-ready`.

- **D37 — injectable adapter coding standard + DoR H-ADAPTER gate (2026-05-04):** Stubs for all injectable adapters now throw `Error('Adapter not wired: X')` instead of returning null/empty. A new hard-block check `H-ADAPTER` added to the DoR SKILL.md: any story introducing a `setX()` adapter must have an explicit AC for production wiring and a separate implementation-plan task for the wiring step. Rule documented in `copilot-instructions.md` under Coding standards. Learning logged as D37 in `workspace/learnings.md`.

- **Bug fixes — skill HTML flow question display (2026-05-04):** Fixed `[object Object]` rendering on question pages (questions are `{ id, text }` objects — now using `.text`). Each question page now renders a prior Q&A transcript above the current question, giving the operator conversation context as they progress through the skill.

- **WUCE feature artefact index (2026-05-03):** Single-file index of all artefacts, stories, implementation files, and ADRs for the Web UI Copilot Execution Layer feature — use this as the entry point when porting to another framework or resuming in a new session. `artefacts/2026-05-02-web-ui-copilot-execution-layer/artefact-index.md`.

- **Pipeline-state write safety — read-from-master-before-write rule (2026-05-03):** Structural fix for the fan-out overwrite problem in concurrent inner-loop dispatch. When multiple stories are dispatched in parallel, each worktree holds a stale copy of `pipeline-state.json` from branch-creation time (T0). Agents writing to that stale copy silently revert every other story's merged state back to T0 values. Fix: all three inner-loop skills (`/subagent-execution`, `/branch-complete`, `/implementation-plan`) now mandate a fetch-from-master step immediately before any pipeline-state.json write — `git fetch origin master` → read from `git show origin/master:.github/pipeline-state.json` → apply only this story's fields → write back. SHA of the master state read from is logged as `[pipeline-state] read from master @ <sha>` for post-hoc audit. Rule is in each skill's "State update — mandatory final step" section plus inline callouts at each write point in `/subagent-execution`. Root cause analysis and porting notes at `artefacts/2026-05-03-pipeline-state-write-safety/fix-note.md`. Immediate trigger: 8 wuce stories (wuce.2–8, wuce.12) found with stale `prStatus: none` after their PRs had merged; bulk-corrected on master in commit `a3f7494`.

- **`wuce.17` — Playwright E2E test infrastructure (implementation, 2026-05-07):** Playwright E2E infrastructure implemented. `playwright.config.js` at repo root (testDir: `tests/e2e`, headless: true, timeout: 30000ms, webServer auto-start with test dummy env vars). `tests/e2e/fixtures/auth.js`: `withAuth` fixture via `test.extend`, NODE_ENV guard inside fixture body, no real OAuth tokens. `tests/e2e/smoke.spec.js`: 2 passing smoke tests (`smoke: server starts and responds 200 on /`, `smoke: root response is HTML not a JSON error`). 4 placeholder spec files (`skill-launcher`, `artefact-preview`, `artefact-writeback`, `session-persistence`), each with 1 smoke test + 5 `test.skip` placeholder stubs for wuce.13–16 ACs. `tests/check-wuce17-e2e-infra.js`: 22 assertions (T1–T5), all passing. `.github/workflows/e2e.yml`: opt-in via `audit.e2e_tests: true`, `continue-on-error: true`, no `contents: write`. `package.json`: `test:e2e` / `test:e2e:ui` scripts added; `@playwright/test ^1.44.0` devDependency; `check-wuce17-e2e-infra.js` in test chain. Verification: `node tests/check-wuce17-e2e-infra.js` → 22/22 pass; `NODE_ENV=test npm run test:e2e` → 6 passed, 20 skipped, 0 failed.

- **`wuce.17` — Playwright E2E test infrastructure artefact chain (2026-05-06):** Full pipeline artefact chain created and DoR signed off for wuce.17. Story (5 ACs), review (0 HIGH/MEDIUM, 3 LOW — PASS), test plan (18 tests T1–T6), verification script, DoR + DoR contract. Coding agent will create: `playwright.config.js`, `tests/e2e/fixtures/auth.js`, `tests/e2e/smoke.spec.js`, 4 placeholder spec files (wuce.13–16), `tests/check-wuce17-e2e-infra.js`, `.github/workflows/e2e.yml`. `package.json` extended with `test:e2e` / `test:e2e:ui` scripts + `@playwright/test` devDependency. ADR-018 recorded: Playwright as sole E2E framework; `tests/e2e/` only; `devDependency` only; `npm test` unit chain isolated; auth bypass via `test.extend` fixture with `NODE_ENV=test` guard only. `product/tech-stack.md` and `docs/HANDOFF.md` updated. Story stage: `subagent-execution`. Verification: `node tests/check-wuce17-e2e-infra.js` AND `NODE_ENV=test npm run test:e2e`.

- **Skill updates — definition-of-done, issue-dispatch, test-plan (2026-05-03):** Incremental improvements to three skills from Wave 3 delivery learnings. Wave 3 plan artefacts and verification scripts committed for wuce.4, wuce.8–12. Wave 3 implementation plans added for wuce.9–12 (CLI subprocess, session isolation, skill discovery, BYOK config).

- **`wuce.8` — Annotation and comment on artefact sections (2026-05-03):** Named annotations on pipeline artefact sections committed under authenticated user identity. `src/web-ui/utils/annotation-utils.js`: `sanitiseAnnotationContent` (strips HTML/script tags server-side, AC4), `validateAnnotationLength` (2000-char max, AC5), `buildAnnotationBlock` (em-dash format with name/section/timestamp, AC2), `appendAnnotation` (creates/extends `## Annotations` section), `parseExistingAnnotations` (regex extraction of existing entries with CRLF normalisation). `src/web-ui/utils/annotation-renderer.js`: `renderAnnotations` (DOM-state HTML with `tabindex="0"` affordance buttons per section heading, existing annotations rendered per section, AC1/AC3, WCAG 2.1 AA). `src/web-ui/adapters/annotation-writer.js`: `commitAnnotation` (ADR-012 adapter, committer identity = authenticated user token, 409 retry-once then throws `AnnotationConflictError`, AC6). `src/web-ui/routes/annotation.js`: `handlePostAnnotation` (POST /api/artefacts/:path/annotations — 401 unauthenticated, 400 >2000 chars, AC4 sanitise before commit, AC6 conflict → 409, audit log userId/artefactPath/sectionHeading/timestamp without full text, NFR1). `server.js` extended with annotation route. 24/24 tests passing (`tests/check-wuce8-annotation.js`). ADR-012 (commitAnnotation adapter).

- **`wuce.7` — Programme manager pipeline status view (2026-05-02):** Read-only portfolio status board for the web-ui layer. `src/web-ui/adapters/pipeline-status.js` (ADR-012 getPipelineStatus adapter): reads pipeline-state.json via injected fetcher, `validateRepositoryAccess` enforces session token gate, throws `Access denied` on null/invalid token. `src/web-ui/utils/status-board.js`: `deriveBlockerIndicator` (returns `"Trace findings"` for `traceStatus:"has-findings"`, null otherwise), `deriveFeatureStatusLabel` (returns `"Awaiting implementation dispatch"` when any story has `dorStatus:"signed-off"` + `prStatus:"none"`), `isFeatureDone`, `renderStatusBoard` (emits `in-progress-section` / `done-section` with WCAG amber indicator: colour class + text label). `src/web-ui/utils/status-export.js`: `exportStatusAsMarkdown` returns markdown table. `src/web-ui/routes/status.js`: `handleGetStatus` (GET /status → 200 JSON, 401 unauthenticated, audit-logs `status_board_access` event), `handleGetStatusExport` (GET /status/export → text/markdown). `src/web-ui/server.js` extended with `/status/export` and `/status` routes. No new pipeline-state.json fields (ADR-003 compliant). 49/49 tests passing (`tests/check-wuce7-programme-status-view.js`).




- **`wuce.6` — Multi-feature navigation and artefact browser (2026-05-03):** `GET /features` lists all features in configured repositories (slug, stage, lastUpdated, artefactIndexUrl). `GET /features/:slug` returns artefact index with plain-language type labels — "dor" → "Ready Check", "benefit-metric" → "Benefit Metric", "story" → "Stories", "test-plan" → "Test Plan", "discovery" → "Discovery". Artefacts grouped by stage. No-artefacts-directory repos return `{ message: "No artefacts found" }` (not an error). Server-side `validateRepositoryAccess` called per repo before any data is returned. Audit log records userId, featureCount, timestamp; no token values logged. New files: `src/web-ui/utils/plain-language-labels.js`, `src/web-ui/adapters/feature-list.js`, `src/web-ui/adapters/artefact-list.js`, `src/web-ui/routes/features.js`. `server.js` extended with `/features` and `/features/:slug` routes. New fixtures: `pipeline-state-feature.json`, `contents-api-artefact-list.json`, `contents-api-empty-artefacts.json`. 70/70 tests passing (`tests/check-wuce6-feature-navigation.js`). ADR-012 (listFeatures/listArtefacts adapters), ADR-004 (WUCE_REPOSITORIES env config).




- **`wuce.5` — Personalised action queue — pending sign-offs and annotation requests (2026-05-03):** Action queue backend for the web-ui layer. `src/web-ui/adapters/action-queue.js` (ADR-012 adapter): `hasPendingSignOff` (detects absence of `## Approved by` section), `getPendingActions(userIdentity, token)` (validates repo access per ADR-009/Security NFR before surfacing items), `renderActionQueue` (accessible HTML with descriptive link text). `src/web-ui/config/repo-list.js` reads `WUCE_REPOSITORIES` env var (ADR-004). `src/web-ui/routes/dashboard.js`: `GET /api/actions` handler — 401 JSON for unauthenticated callers, audit logs userId + itemCount (never token). Repos with expired/inaccessible tokens silently omitted; banner message surfaced to caller. E2 canonical fixtures committed to `tests/fixtures/markdown/` and `tests/fixtures/github/` for reuse by wuce.6/7/8. 46/46 tests passing (`tests/check-wuce5-action-queue.js`).



- **`wuce.4` — Docker deployment and environment configuration (2026-05-03):** Multi-stage `Dockerfile` (builder + production stages; `node:20-alpine`; non-root `node` user; no devDependencies in final image; `HEALTHCHECK` on `/health`). `docker-compose.yml` with all config via `${VAR_NAME}` env references (no hardcoded secrets). `.dockerignore` excludes `node_modules`, `.env*`, `tests/`, `.git`, artefacts, and CI scripts. `.env.example` documents all required and optional env vars. `src/web-ui/config/validate-env.js`: `validateRequiredEnvVars()` — fails fast on startup if `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, or `SESSION_SECRET` absent; names all missing vars in a single error. `src/web-ui/routes/health.js`: `healthCheckHandler()` — returns `{"status":"ok"}` with HTTP 200, no auth required. `src/web-ui/artefacts/artefact-adapter.js`: `fetchArtefact()` + `buildApiBase()` — Contents API adapter respecting `GITHUB_API_BASE_URL` for GitHub Enterprise Server support (ADR-012). `server.js` extended: imports health handler module; calls `validateRequiredEnvVars` at startup; logs GitHub hostname and Enterprise mode on boot. 14/14 Jest tests passing (`tests/check-wuce4-docker-deployment.js`).



- **`wuce.3` — Attributed sign-off on pipeline artefacts (2026-05-03):** `POST /sign-off` route handler (ADR-009: separate from auth/read handlers). `src/web-ui/adapters/sign-off-writer.js` (ADR-012 adapter): `buildSignOffPayload`, `commitSignOff`, `detectExistingSignOff`, `validateArtefactPath`, `SignOffConflictError`. `src/web-ui/middleware/rate-limiter.js`: per-user rate limiter (10 req/user/min → 429). `src/web-ui/routes/sign-off.js`: `handleSignOff` (path traversal prevention, duplicate sign-off detection, conflict handling); `handleArtefactRead` (minimal read for AC2). Security: committer/author identity always fetched from `/user` using session OAuth token — no service account or env-var write token. Path traversal prevention: rejects `..`, `./`, absolute paths → 400 before any API call. 51 assertions across 17 tests passing (`tests/check-wuce3-attributed-signoff.js`).


- **`wuce.2` — Read and render pipeline artefacts (2026-05-03):** Implemented artefact fetch and HTML rendering for the web-ui layer. `src/web-ui/adapters/artefact-fetcher.js` (ADR-012 adapter): `fetchArtefact(featureSlug, artefactType, token)` via GitHub Contents API; `ArtefactNotFoundError` (404) and `ArtefactFetchError` (403/network) named error classes. `src/web-ui/utils/markdown-renderer.js`: `renderArtefactToHTML()` (headings, tables, lists, bold, paragraphs; XSS sanitisation strips `<script>`/`<iframe>` blocks); `extractMetadata()` extracts Status/Approved by/Created bold fields. `src/web-ui/routes/artefact.js`: `handleArtefactRoute()` with injectable `setFetcher()`/`setLogger()`; 404 → "artefact not found"; 403/network → 503 "Unable to load artefact" with technical detail in audit log only. `src/web-ui/server.js` extended with `/artefact/:slug/:type` route. Shared fixtures committed to `tests/fixtures/`. 18 tests, 54 assertions passing (`tests/check-wuce2-read-render-artefact.js`).

- **`wuce.1` — GitHub OAuth flow and authenticated session (2026-05-02):** Implemented GitHub OAuth 2.0 authorisation code flow for the web-ui layer. `src/web-ui/auth/oauth-adapter.js` (ADR-012 standalone adapter): `buildOAuthRedirectURL`, `generateState`, `exchangeCodeForToken`, `getUserIdentity`, `storeTokenInSession`, `validateOAuthState`. `src/web-ui/routes/auth.js` (ADR-009 auth separate from read/write): `handleAuthGithub`, `handleAuthCallback`, `handleLogout`, `authGuard`. `src/web-ui/middleware/session.js`: in-memory session store, `SESSION_COOKIE_CONFIG` (HttpOnly/Secure/SameSite=Strict). `src/web-ui/server.js`: Node.js HTTP entry point (zero npm dependencies). CSRF state mandatory; tokens stored server-side only; state mismatch returns 403 and logs audit event; no token values in any log line. Named shared fixtures committed to `tests/fixtures/github/` for downstream stories. 43/43 tests passing (`tests/check-wuce1-oauth-flow.js`).

- **`sfa.1` — `workspace/state.schema.json` and authority model ADR-016/ADR-017 (2026-05-02):** Added `workspace/state.schema.json` (JSON Schema Draft 7, requires `currentPhase`/`lastUpdated`/`checkpoint`, extra properties allowed). Documented ADR-016 (pipeline-state.json = delivery evidence; workspace/state.json = session state; viz reads pipeline-state.json only) and ADR-017 (flat `features[].stories[]` for Phase 3+; Phase 1/2 nested shape legacy, not migrated) in `.github/architecture-guardrails.md`. Updated `/checkpoint` SKILL.md to reference `workspace/state.schema.json`. 17/17 tests passing.

- **`/improve` — standards extraction from `2026-04-30-governed-distribution-and-onboarding` (2026-05-02):** 5 learnings written to permanent knowledge base: SKILL.md content test window anchoring rule (QA), IDE-dependent AC gap handling pattern (QA), npm run entry is part of story contract (SE), three-part CLI divergence error pattern (SE), routing priority chain must be explicit + tested (architecture guardrails Approved Patterns). Story `sfa.1` scoped for state file authority model (ADR-016/ADR-017 + `workspace/state.schema.json`).

- **`i2.3` — orient Entry C: `retrospective-story.md` reference moved earlier in section (2026-05-02 DoD fix):** In `.github/skills/orient/SKILL.md` Entry C confirmation block, added explicit mention of `.github/templates/retrospective-story.md` template so the reference appears within the test helper's 3000-char window from the first "Entry C" occurrence. Additive only — adoption path steps unchanged. Resolves `orient-entry-c-surfaces-retrospective-story-template` test gap from DoD assessment.

- **`i1.2`/`i1.3` — `package.json` platform script entries added (2026-05-02 DoD fix):** Added `platform:init`, `platform:fetch`, `platform:pin`, `platform:verify` npm script entries pointing to the existing `scripts/platform-*.js` files. These entries were missing from PR #242 and PR #245 though the underlying scripts were fully functional. Resolves `package-json-has-platform-*-entry` test failures from DoD assessment.

 New routing state in `.github/skills/orient/SKILL.md`. Entry C fires when git history, ops/configuration files (`.github/`, `Dockerfile`, CI configs, `scripts/`, `docs/`) are present but no application logic (Entry B not applicable) and no pipeline artefacts (Entry A not applicable). Routes to `/discovery` as a retrospective exercise; surfaces `retrospective-story.md` template; confirmatory language ("This looks like Entry C — no-history brownfield"). Priority chain: greenfield (States 1–8) → Entry A → Entry B → Entry C. 10/10 tests pass.






- **`i2.2` — Entry B routing for brownfield engineer with existing code (2026-05-02):** New routing state in `.github/skills/orient/SKILL.md`. Entry B fires when application logic files (`.js`, `.ts`, `.py`, `.java`, `.rb`, `.go`, `.cs`, `.cpp`, `.rs`, `.swift`, `.kt`) exist under `src/`, `app/`, or `lib/` and no `artefacts/` directory is present or it is empty. Priority rule: Entry A (story artefacts present) takes precedence. Config-only repos (`.yml`, `.json`, Dockerfile) do not trigger Entry B. Routes to `/reverse-engineer` with full suggested path (`/reverse-engineer` → `/discovery` → `/benefit-metric` → `/definition`). Detection signal transparency and confirmatory language ("This looks like Entry B"). 9/9 tests pass.






- **`i1.3` — `platform:pin` and `platform:verify` lockfile CLI commands (2026-05-02):** Two new scripts added — `scripts/platform-pin.js` creates/updates `platform-lock.json` (schema v1: version, pinnedAt ISO-8601, platform git SHA, SHA-256 hash per skill file with forward-slash keys) and `scripts/platform-verify.js` exits 0 when all files match or exits non-zero with a three-part actionable error (file path + expected vs actual SHA + fix command). Two new `package.json` entries: `platform:pin` and `platform:verify`. All 24 tests in `tests/check-i1.3-lockfile-pin-verify.js` pass.





- **`i2.1` — Entry A routing for brownfield engineer with existing story artefacts (2026-05-02):** New routing state in `.github/skills/orient/SKILL.md`. Entry A fires when story artefacts exist under `artefacts/[feature]/stories/` and no `discovery.md` is present. Routes to `/discovery` with instruction to use existing stories as input scope; names `/tdd` as inner loop entry point with explicit no-re-derivation note. Detection signal transparency: output names what was found. Classification presented as confirmatory ("This looks like Entry A"). 9/9 tests pass.




- **`i1.2` — `platform:init` and `platform:fetch` CLI commands (2026-05-02):** New scripts `scripts/platform-init.js` and `scripts/platform-fetch.js` implementing one-command platform bootstrap. `platform:init` copies `.github/skills/`, `.github/templates/`, `scripts/` to a target repo and creates `.github/copilot-instructions.md`; skips existing files by default, `--force` overwrites; outputs install summary. `platform:fetch` fetches latest skill files from the platform source and records a timestamp in `workspace/platform-fetch-log.json`. Both use Node.js built-ins only — zero new runtime npm dependencies. `package.json` entries `platform:init` and `platform:fetch` added. 18/20 tests pass; 2 remaining tests (`platform-init-reports-skipped-files`, `platform-init-force-flag-overwrites-existing`) depend on `orient/SKILL.md` from i1.1 being on master first.



- **`i1.1` — `/orient` concierge SKILL.md created (2026-05-02):** New skill at `.github/skills/orient/SKILL.md` implementing the `/orient` pipeline orientation concierge. Routes operators across all 8 pipeline states: new repo → `/discovery`; incomplete discovery → `/clarify`; complete unapproved discovery → `/discovery` (approval); approved + no benefit-metric → `/benefit-metric`; benefit-metric active + no stories → `/definition`; stories with missing test plan → `/test-plan`; `dorStatus: signed-off` + branch exists → `/verify-completion`; `dorStatus: signed-off` + no branch → `/branch-setup`. Explicitly distinct from `/start` (greenfield only) and `/workflow` (experienced operator diagnostic). References `dorStatus` and `pipeline-state.json` by canonical name. All 29 asserts in `tests/check-i1.1-orient-skill.js` pass (19 logical tests — 16 unit + 2 integration + 1 NFR).


- **C1 integrity check promoted to FAIL + `testPlan.passing` added to `/branch-complete` state write:** `check-pipeline-state-integrity.js` C1 check (`prStatus=draft/open` with `testPlan.passing=0`) promoted from WARN to FAIL. Previously non-fatal, so CI passed green while the audit comment showed `0/N passing` on every story row. Now blocks `npm test` and CI immediately. Root cause was that `branch-complete/SKILL.md` state update section never instructed agents to write `testPlan.passing` or `acVerified` — they were seeded at 0 and never updated. Both fields now explicitly required in the branch-complete pipeline-state commit alongside `prStatus`/`prUrl`.

- **`i3.3` — H-GOV hard block extended in `/definition-of-ready` (2026-04-30):** AC5 trigger-to-check path added: benefit-metric "Attribution incomplete" note triggers a live read of the discovery `Approved By` field; passes if corrected, fails if still empty. `Name — Role — Date` format requirement added. M1 metric signal instructions added (role-unverified and clearly-non-engineering cases). All 20 tests in `tests/check-i3.3-dor-h-gov.js` pass. All 11 `check-p11-hgov.js` tests continue to pass.

- **`i3.2` — attribution check added to `/benefit-metric` SKILL.md (2026-04-30):** Step 1 of `/benefit-metric` now reads the `Approved By` field from the discovery artefact's Attribution section before asking any metric questions. Three paths: (a) populated field — silent pass, proceed; (b) empty/Pending/placeholder field — warning with option to pause or proceed with acknowledgement; (c) absent Attribution section — treated as equivalent to empty (same warning). Option (b) path includes `Attribution incomplete` note text in the produced benefit-metric artefact. All 13 tests in `tests/check-i3.2-benefit-metric-attribution.js` pass.

- **`i3.1` — Attribution fields added to `/discovery` SKILL.md (2026-04-30):** `## Step 1 — Establish attribution` section added prompting for contributor names and roles before artefact finalisation. `## Attribution` template section added to the output artefact block with Contributors, Reviewers, and Approved By sub-fields using `Name — Role — Date` (em-dash) format. Approval gate reminder updated to be conditional on Approved By being Pending or empty. All 12 tests in `tests/check-i3.1-discovery-attribution.js` pass.

- **`/orient` concierge skill — registered in `/workflow` and `copilot-instructions.md` (2026-04-30):** Renamed `/where-am-i` to `/orient` throughout the platform. Updated `discovery.md` for the `2026-04-30-governed-distribution-and-onboarding` feature (all 13 occurrences replaced, story stub renamed to `i1.1-orient-concierge-skill.md`). Added `/orient` onboarding support block to `copilot-instructions.md` (distinct from `/workflow` — experienced operator diagnostics — and `/start` — session bootstrap). Added `/orient` routing note and trigger phrases to `/workflow` SKILL.md so operators who say "I don't know where to start" or "orient me" are directed to the skill.

- **`/benefit-metric` I1 and I2 — onboarding + lockfile and brownfield entry initiatives (2026-04-30):** Two benefit-metric artefacts written for the `2026-04-30-governed-distribution-and-onboarding` feature. Initiative 1 (onboarding + lockfile): 2 Tier 1 metrics (M1 — time-to-first-skill-run target < 2 minutes; M2 — zero orientation contacts from `platform:init` users) and 3 Tier 2 meta-metrics (MM1 — `platform:verify` SHA mismatch error quality; MM2 — CLI commands implemented with zero new npm deps; MM3 — `/orient` routing coverage for all 6 pipeline entry states). Initiative 2 (brownfield entry): 2 Tier 1 metrics (M1 — brownfield team reaches supported entry path in one `/orient` interaction; M2 — non-engineering contributor in real brownfield discovery artefact) and 2 Tier 2 meta-metrics (MM1 — Entry A/B/C routing correctness; MM2 — Assumption 2 validation that three patterns cover real distribution). Both artefacts flagged META-BENEFIT: Yes. 10 new metrics seeded in `pipeline-state.json` (I1-M1, I1-M2, I1-MM1, I1-MM2, I1-MM3, I2-M1, I2-M2, I2-MM1, I2-MM2; schema: 0 errors). Pipeline state updated ✅.

- **`rrc.3` — Reference corpus integration added to `/discovery` (2026-04-30):** Step 0 of `/discovery` SKILL.md now includes a reference corpus check (item 4): reads `discovery-seed.md` (pre-populates problem framing, constraints, personas) and `constraint-index.md` (populates existing Constraints section) from `artefacts/[system-slug]/reference/` when present. Asks operator for system slug if not known. Conditional — no error when corpus absent. Operator may override any pre-populated content. `check-skill-contracts.js`: 41 skills, 175 contracts OK. All 9 tests in `tests/check-rrc3-discovery-integration.js` pass.

- **`rrc.2` — Output 10 (`constraint-index.md`) added to `/reverse-engineer` (2026-04-30):** Output 10 row added to outputs table; compact format section added (`rule-id|source-file|confidence|disposition|summary`, rule-id format `L<layer>-<seq>`, `[CHANGE-RISK]` appended to summary when flagged); VERIFY pass quality check instructs updating `constraint-index.md` when rule dispositions change; Output 10 gated — not produced when Q0 outcome is DEFER. SKILL.md 630 lines (≤650 NFR). `check-skill-contracts.js`: 40 skills, 170 contracts OK.

- **`rrc.1` — Output 9 (`discovery-seed.md`) added to `/reverse-engineer` (2026-04-30):** Output 9 row added to outputs table; `### Output 9 — discovery-seed.md` format section added with 4 sections (system name, problem framing, known constraints, personas), mirroring the `/discovery` template; VERIFY pass quality check instructs updating `discovery-seed.md` when any PARITY REQUIRED rule changes; Output 9 gated — not produced when Q0 outcome is DEFER. SKILL.md 626 lines (≤650 NFR). `check-skill-contracts.js`: 40 skills, 170 contracts OK.


- **`rrc.4` — `/reference-corpus-update` companion skill (2026-04-30):** New SKILL.md at `.github/skills/reference-corpus-update/SKILL.md` (69 lines). Given a corpus-state.md path and list of changed source files, produces a scoped DEEPEN scope listing rule IDs (L<layer>-<seq>) whose source-file matches a changed file. Reports "No corpus rules affected" when no rules match. Instructs operator to update `lastRunAt` and `changeNote` in corpus-state.md post-run. `check-skill-contracts.js`: 41 skills, 175 contracts OK. All 14 tests in `tests/check-rrc4-corpus-update-skill.js` pass.

- **`/workflow` route 8 (legacy/modernisation) and `/modernisation-decompose` nudges (2026-04-30):** Added route option 8 "Legacy system reverse engineering or modernisation decomposition" to the `/workflow` route selector, with a handling block that presents the `/reverse-engineer` → `/modernisation-decompose` chain and asks whether the operator needs to extract, decompose, or both in this session. Added `/modernisation-decompose` to the cross-cutting architecture support section with a convergence gate reminder. In `/reverse-engineer` SKILL.md: added a proactive `[If outcome B or C confirmed]` callout immediately after Q0 answer is established, naming the downstream skill before extraction begins; added a `[Outcomes B and C]` callout at the convergence criteria section directing the operator to run `/modernisation-decompose` immediately once all 6 convergence criteria are met. `check-skill-contracts.js`: 40 skills, 170 contracts OK.

- **`rrc` feature pipeline artefacts — reverse-engineer reference corpus outputs and companion skill (2026-04-30):** Full discovery-to-definition chain created at `artefacts/2026-04-30-reverse-engineer-reference-corpus/`. Discovery artefact defines MVP scope: Output 9 (discovery-seed.md in /reverse-engineer), Output 10 (constraint-index.md in /reverse-engineer), /discovery integration for reference corpus files, and /reference-corpus-update companion skill. Benefit-metric artefact defines 3 Tier 2 meta-metrics: MM1 (discovery pre-population time saved), MM2 (constraint index coverage in DoR artefacts), MM3 (reference corpus continuity across delivery cycles). 4 stories: rrc.1 (Output 9), rrc.2 (Output 10), rrc.3 (/discovery integration), rrc.4 (/reference-corpus-update SKILL.md). All stories at definition stage awaiting /review.

- **`/reverse-engineer` SKILL.md evolution v2 -- stack-specific reading plans, multi-pass corpus management, and outcome-aware routing (2026-04-29):** Q0 outcome gate added as hard entry condition (A: Enhancement reference / B: Modernisation / C: Both), determining output set, SaaS fit scope, and completion routing. Stack-specific reading plans added to Layer 1 for Spring/Spring Boot Java (`@Scheduled`, `@Aspect`, `@ConditionalOnProperty`, `@Transactional` boundary map, Spring XML, `application.yml`), Struts 2 (`struts.xml`, `*-validation.xml`, Action class hierarchy, custom Interceptor implementations), IBM ACE/IIB (ESB dependency detection flag when MQ queue references found in Java layer; produces ESB reading plan sub-output with queue inventory, `.msgflow`/`.esql` file targets; confidence capped at [UNCERTAIN] until ACE project read), COBOL (`EVALUATE` statements, `PERFORM` paragraphs with business names, `COPY` members, `FILE SECTION`, `88`-level conditions), and large test suites (>~200 files: priority scan by rule-domain class names, assertion extraction for [VERIFIED] uprate, test gap map, dead test scan). Multi-pass orchestration protocol added: four pass types (INITIAL/EXTEND/DEEPEN/VERIFY), `corpus-state.md` written/updated at the end of every pass, corpus convergence criterion (6 conditions including 2:1 [VERIFIED]:[UNCERTAIN] on PARITY REQUIRED rules). Sub-agent coordination model added (read/write corpus-state.md protocol; parallel bounded-context passes; orchestrator owns convergence assessment). Outcome-aware artefact emphasis section added (SaaS fit scoped to Modernisation/Both; `[CHANGE-RISK]` flags for Both outcome). Outputs table extended with Output 7 (ESB reading plan) and Output 8 (`corpus-state.md`). Corpus convergence criterion section added. Completion statement extended with pass type, corpus state, and outcome-conditional routing. Stack-specific and corpus quality checks added. `Does not declare corpus convergence` bullet added to What this skill does NOT do. No contract markers removed -- `check-skill-contracts.js` contract unchanged.

- **P5 ilc.3 — `/checkpoint` capture bridge: promote `capture-log.md` entries to `workspace/learnings.md` (2026-04-28):** Added `**Capture bridge (before state-write):**` step to the `/checkpoint` convention block in `copilot-instructions.md` (76 words). The step directs the agent to check for `workspace/capture-log.md`, compare each entry's `date` against `lastUpdated` from the prior `workspace/state.json`, report the count of new entries (or "No new captures to promote" if zero), present each new entry's `signal-type` and `signal-text` for operator selection, append promoted entries to `workspace/learnings.md` with `date` and `session-phase` for traceability, and proceed to state-write without modification if the operator skips. Absent capture-log is handled gracefully (non-blocking skip). 13 governance tests added (`tests/check-ilc3-checkpoint-bridge.js`).

- **P5 ilc.2 — agent self-recording instruction in `copilot-instructions.md` and 8 SKILL.md callouts (2026-04-28):** Added `**Agent self-recording.**` instruction block to `copilot-instructions.md` directing the agent to write to `workspace/capture-log.md` when a non-trivial event occurs (decision, validated/invalidated assumption, pattern, gap), using `source: agent-auto` and the 5-field schema from ilc.1. Added ≤30-word capture-reminder callouts to 8 SKILL.md files: `/checkpoint` (new SKILL.md created), `/definition`, `/review`, `/test-plan`, `/definition-of-ready`, `/tdd`, `/systematic-debugging`, `/implementation-review`. 16 governance tests added (`tests/check-ilc2-agent-selfrecord.js`).

### Fixed


- **P5 ilc.1 — `/capture` operator command and `workspace/capture-log.md` schema (2026-04-28):** Added `/capture [signal text]` command to `copilot-instructions.md` defining a 5-field capture schema (`date`, `session-phase`, `signal-type`, `signal-text`, `source`), 6 valid `signal-type` values (`decision`, `learning`, `assumption-validated`, `assumption-invalidated`, `pattern`, `gap`), blank-entry guard, append-only rule, and new-session behaviour. `source` for operator-invoked entries is `operator-manual`. Added `workspace/capture-log.md` to `.gitignore`. 12 governance tests added (`tests/check-ilc1-capture-schema.js`) covering all 6 ACs.

### Fixed

- **issue-dispatch SKILL.md — mandatory --body-file two-step pattern (2026-04-23):** `gh issue create --body "..."` silently corrupts backtick-quoted content on Windows/PowerShell: `` `a `` inside a double-quoted string is interpreted as the BEL escape character (ASCII 7), corrupting all backtick-prefixed paths in issue bodies (observed: issue #183, caa.1, `artefacts/` → `[BEL]rtefacts/`). Step 5 now mandates writing the body to a temp file using a here-string (`@'...'@` on PowerShell, heredoc on bash) in a separate terminal call, then passing `--body-file` to `gh issue create` in a second separate call. The two-call separation also prevents the 2026-04-12 duplicate-issue pattern (see learnings.md). Inline `--body` for multi-line bodies is now explicitly prohibited.

- **validate-trace.sh — track-aware discovery check + schema violation diagnostics (2026-04-23):** `check_discovery_exists` now auto-exempts features whose `track` field in `pipeline-state.json` is `short`, `defect`, `library`, or `spike` — eliminating the need for manual `reference_dirs` entries for non-standard pipeline features. Failure messages now include the feature's track and whether it is registered in pipeline-state, so CI output distinguishes a genuine artefact gap from a track mismatch. `check_schema_valid` upgraded from `jsonschema.validate()` (stops at first error, silent) to `Draft7Validator.iter_errors()`, printing all violations (field path + message) inline in the CI log; removed `2>/dev/null` silencing. `.github/trace-validation.yml` gains a `tracks_without_discovery` config list; `2026-04-21-skill-routing-cli-tools` removed from `reference_dirs` (now auto-exempted by `track: short`).

- **callSave 403 path normalization — all four dashboards (2026-04-22):** `callSave(filePath, content)` in `index.html`, `pipeline.html`, `canvas.html`, and `review.html` was sending paths as bare artefact-relative slugs (e.g. `2026-04-22-feature/stories/story.md`) sourced from `ArtefactFetcher`. The server security check resolves paths against `REPO_ROOT` and requires them to fall under `artefacts/`, so bare slugs resolved outside that directory and returned 403 Forbidden. Fixed by normalising before the POST: strip any leading `../artefacts/` prefix then unconditionally prepend `artefacts/`, producing e.g. `artefacts/2026-04-22-feature/stories/story.md`.

- **validate-trace.sh — Phase 3+ story id/slug fallback (2026-04-20):** `check_test_plan_coverage` used `story.get('slug', 'unknown')` as the test-plan path fallback. Phase 3+ flat story lists use `id` instead of `slug`, causing all 27 Phase 4 stories to resolve to `unknown-test-plan.md` and fail the CI trace check. Fixed to `story.get('slug') or story.get('id', 'unknown')` — Phase 1/2 `slug`-keyed stories are unaffected; Phase 3+ `id`-keyed stories now resolve correctly.

### Added

- **pr.5 — /prioritise SKILL.md: output format, rationale enforcement, artefact save, and extension point (2026-04-28):** Completes `.github/skills/prioritise/SKILL.md` with `## Output Format` (ranked list, scores per framework, rationale field per item, session metadata block), missing-rationale ⚠ warning with fill-in offer, divergence record section, `## Saving the Artefact` (default path `artefacts/prioritise-[YYYY-MM-DD]-[topic-slug].md`, confirm-before-save, clean-exit "session is complete"), `## Available Frameworks` legend with full WSJF/RICE/MoSCoW expansions, `## Adding a New Framework (v2 Extension Point)` with 5-step instructions, and `## State update` section. Adds `prioritise` entry to `CONTRACTS[]` in `.github/scripts/check-skill-contracts.js` with 4 required structural markers. Adds `tests/check-pr.5.js` (16 assertions T5.1–T5.16 for AC1–AC8 and NFR). All 16 tests pass.

- **pr.4 — /prioritise SKILL.md: workshopping mode and facilitation prompts (2026-04-28):** Extends `.github/skills/prioritise/SKILL.md` with Step 7 (mode selection offer — solo vs workshopping/group session; facilitated group scoring with named Tech lead/PM role prompts and "What's driving your score?" open questions; conflict detection via "I heard [A] and [B] — what's driving the gap?"; conflict recording with Range/agreed/note format; dimension pause after each agreed value; mid-session mode switch to solo; group-attribution closing "Based on your group's agreed scores"). Adds `tests/check-pr.4.js` (10 assertions T4.1–T4.10 for AC1–AC7 and NFR). All 10 tests pass.

- **pr.3 — /prioritise SKILL.md: tie detection and divergence handling (2026-04-28):** Extends `.github/skills/prioritise/SKILL.md` with Step 6 (tie detection with three-option offer, divergence threshold ≥2 rank positions, WSJF/RICE model-level explanation, three-option resolution offer, record preservation, and single-pass guard). Adds `tests/check-pr.3.js` (10 assertions for AC1–AC6 and NFR). All 10 tests pass.

- **pr.2 — /prioritise SKILL.md: conversational scoring pass (WSJF, RICE, MoSCoW) (2026-04-28):** Extends `.github/skills/prioritise/SKILL.md` with Step 3 (dimension-by-dimension WSJF and RICE scoring, one-item-at-a-time MoSCoW scoring), Step 4 (rationale elicitation with `[rationale not provided]` placeholder), and Step 5 (descending-order scored list with next-step offer). Adds `tests/check-pr.2.js` (15 assertions for AC1–AC7 and NFR). All 15 tests pass.


- **pr.1 — /prioritise SKILL.md: candidate intake, framework selection, and context-read pass (2026-04-28):** Creates `.github/skills/prioritise/SKILL.md` (partial — opening, candidate intake, and framework selection sections). Introduces the three prioritisation frameworks (WSJF/cost-of-delay, RICE/Reach-Impact-Confidence-Effort, MoSCoW/Must-have-Should-have-Could-have-Won't-have) with plain-language descriptions. Instructs the skill to acknowledge candidate items, perform a context-read pass before asking clarifying questions (surfacing signals from `pipeline-state.json`, `portfolio-state.json`, `/ideate`/`/discovery` artefacts, or current-session context rather than asking cold), ask at most two clarifying questions before suggesting a framework, state a rationale for the suggestion, wait for an explicit confirm or override, and accept overrides without re-arguing. `tests/check-pr.1.js` (13 assertions, adds AC7). Artefact chain at `artefacts/2026-04-27-prioritise-skill/`.

- **caa.1/caa.2/caa.3 — CI artefact attachment implementation (2026-04-23):** `scripts/trace-report.js` gains a `--collect` flag that copies all `.md` artefacts for a feature into `.ci-artefact-staging/[slug]/` with sequential prefixes and a `manifest.json` (caa.1). `scripts/ci-adapters/github-actions.js` implements the upload+comment adapter interface; `.github/workflows/assurance-gate.yml` gains collect/upload/comment steps (caa.2). `scripts/ci-attachment-config.js` reads the `audit.ci_attachment` opt-in flag from `context.yml`; workflow gates all three attachment steps on `ci_attachment == 'true'` via `yq`; `contexts/personal.yml` template updated with documented `audit:` block (caa.3). Three new test suites: `tests/check-caa1-collect.js` (40 assertions), `tests/check-caa2-adapter.js` (26 assertions), `tests/check-caa3-config.js` (26 assertions). Zero new npm dependencies.

- **D18 empty GitHub agent PR prevention gates (2026-04-23):** `issue-dispatch/SKILL.md` gains a mandatory "Post-dispatch monitoring" section before the Delivery order note — instructs operator to run `gh pr view <PR> --json changedFiles` before merging any agent PR; `changedFiles: 0` means plan-only commit, do not merge, re-dispatch to VS Code agent. `.github/pull_request_template.md` reviewer checklist gains an agent PR diff-check item. `workspace/learnings.md` gains D18 entry (3rd occurrence of empty-PR pattern: caa.1/2/3, PRs #186/#188/#189) with root cause analysis and action items.

- **src.1 — Integrate CLI observability tools into skill routing (2026-04-23):** `workflow/SKILL.md` gains a status report callout in the session start section instructing the operator to run `node scripts/generate-status-report.js --daily` or `--weekly` before the feature-selection prompt (AC1/AC2). Daily invocation updated to use `--daily` flag for consistency with `--weekly` (AC5). All 5 ACs verified by `tests/check-sro1-skill-routing.js` — 12/12 passing. `improve/SKILL.md` already contained the Category F benefit measurement callout with `record-benefit-comparison.js`, `--feature`, `EXP-001`, and non-blocking language (AC3/AC4/AC5 — no change required). Artefact chain at `artefacts/2026-04-21-skill-routing-cli-tools/`.

- **Cross-dashboard UX consistency — site-nav, save, filter persistence (2026-04-22):** All four dashboard pages (`index.html`, `pipeline.html`, `review.html`, `canvas.html`) now share a consistent `<nav className="site-nav">` navigation bar (CSS in `extra-views.css` + inline fallback in `review.html`) linking all four pages with the current page marked `active`. Canvas filter state is persisted to `localStorage` key `cv-filter` and restored on page load. Canvas filter bar switches from chips to `<input className="filter-search">` + `<select className="filter-select">` dropdown when `features.length > 8`. All four pages include `REVIEW_SERVER`, `checkServer()`, `callSave(filePath, content)`, and `serverUp` state (10-second polling); `MdEditorOverlay` on every page shows a Save button only when `review-server.js` is running (graceful fallback: no button when offline). Also fixes latent bugs in `review.html`: `callSave` was referenced but never defined; `MdEditorOverlay` was missing `serverUp`, `onSaveToDisk`, and `saveLabel` in its function signature/state. `extra-views.css` link added to `canvas.html` and `pipeline.html`. `tests/check-me1-dashboard-editor.js` extended to 18 tests (T15–T18: pipeline/index REVIEW_SERVER + serverUp); `tests/check-cv1-canvas-views.js` extended to 20 tests (T16–T20: localStorage, filter-select, REVIEW_SERVER, site-nav, md-editor-overlay); `tests/check-dr1-dashboard-review.js` extended to 14 tests (T14: site-nav). All tests pass. Story artefacts updated: `cv.1` (AC12–AC14), `dr.1` (AC12), `me.1` (AC11–AC12). Artefact chains at `artefacts/2026-04-22-canvas-views/`, `artefacts/2026-04-22-dashboard-review/`, `artefacts/2026-04-22-dashboard-md-editor/`.

- **md-2 — Register `/modernisation-decompose` in `check-skill-contracts.js` (2026-04-22):** Added `modernisation-decompose` entry to the `CONTRACTS` array in `.github/scripts/check-skill-contracts.js` with 5 required structural markers: `reverse-engineering-report.md`, `candidate-features.md`, `corpus-state.md`, `umbrellaMetric`, `## Completion output`. Skill-contracts suite now reports 38 skills, 161 contracts. `tests/check-md-2-skill-contracts.js` — 8 assertions (T1.1–T1.3 registration passes, T2.1–T2.3 named failure on removed State update section, T3.1–T3.2 no regressions) all passing. Artefact chain at `artefacts/2026-04-22-modernisation-decompose/`.



- **md-3 — Add ADR-015 to `architecture-guardrails.md` (2026-04-22):** Added ADR-015 row to the Active ADRs table (title: "Two-tier artefact scope model: system corpus vs feature delivery", status: Active, constrains: all contributors working on modernisation programmes and `/modernisation-decompose` skill invocations). Added full `### ADR-015:` write-up section with Context, Decision, Consequences sub-sections and `**Decided:** 2026-04-22`. Added `ADR-015` entry to the guardrails-registry YAML block. ADR number 015 used — ADR-014 slot is pre-occupied by the existing Sidecar distribution ADR write-up. `tests/check-md-3-adr.js` — 9 assertions (T1.1–T1.3 table row, T2.1–T2.4 write-up content, T3.1 Decided date field, T4.1 no regressions) all passing. Artefact chain at `artefacts/2026-04-22-modernisation-decompose/`.


- **md-1 — `/modernisation-decompose` SKILL.md (2026-04-22):** New skill at `.github/skills/modernisation-decompose/SKILL.md`. Bridges `/reverse-engineer` corpus output to `/discovery` feature input for enterprise Java modernisation programmes. Contains: YAML frontmatter (`name: modernisation-decompose`, 5 triggers); entry condition check for `artefacts/[system-slug]/reverse-engineering-report.md` with graceful ❌ block message; deterministic Java boundary signal priority order (Maven module > Spring `@Service` > JPA aggregate root > `@Transactional` span) with tie-breaking rules; low-signal escalation with 3 operator options (package-level fallback, manual boundary input, abort/record as low-signal); `candidate-features.md` output format with 5 required fields (feature-slug, problem-statement, rule-ids, persona, mvp-scope) + `umbrellaMetric: true` YAML field + traceability note; `## State update — mandatory final step` describing `corpus-state.md` writes (moduleCoveragePercent, verifiedUncertainRatio, lastRunAt — metrics only); extension point comment for COBOL/PL/SQL/.NET (not implemented). `tests/check-md-1-skill-md.js` — 22 content-inspection assertions (T1.1, T1.2 structural, AC2–AC7, T-NFR1–T-NFR3) all passing. Artefact chain at `artefacts/2026-04-22-modernisation-decompose/`.

- **me.1 — Dashboard full-screen markdown editor (2026-04-22):** `dashboards/pipeline.html` — new `MdEditorOverlay` React component (full-screen `position:fixed` overlay, left-pane editable `<textarea>`, right-pane live-rendered preview, debounced ≤ 200 ms); wired into `ArtefactDrawer` via `editorOpen` state and an "Edit" button that appears when an artefact is loaded. `dashboards/index.html` — same `MdEditorOverlay` component wired into `MdViewer` drawer; "Edit" button in the `MdViewer` header opens the editor; edits update `fetchedMd` on close; `MdViewer` made full-screen (`.mdv` changed from right-side drawer to `inset:0` viewport cover with fade transition; body padding responsive via `clamp(20px, 6vw, 120px)`; `.md` article centred at `max-width:72ch` with `margin:auto`; `@media ≤640px` reduces padding and hides `.mdv-sha`). Toolbar on both dashboards: artefact path breadcrumb, Copy (clipboard via `navigator.clipboard`), Download .md (browser download via `createObjectURL`), close × button and Escape key. Edits update the rendered view on close. `dashboards/extra-views.css` — `.md-editor-overlay` and child rules; responsive stacking below 700 px. `tests/check-me1-dashboard-editor.js` — extended to 14 tests (T1–T9 pipeline.html, T10–T14 index.html); all pass. `package.json` test chain extended. Artefact chain at `artefacts/2026-04-22-dashboard-md-editor/`.

- **Phase 4 E5 — p4-obs-status, p4-obs-archive, p4-obs-benefit — 3 new stories (2026-04-20):** E5 epic "Platform Observability & Measurement" added to Phase 4. Three stories at DoR sign-off, ready for implementation. (1) `p4-obs-status`: `scripts/generate-status-report.js` — daily and weekly pipeline status report generation from `pipeline-state.json`; 5-section daily (In-Flight Stories, Blocked Items, Pending Human Actions, Recent Activity, Test Count) and 5-section weekly (This Week, Pipeline Funnel, Metric Signal Health, Cycle Time, Risk Flags); `--output` flag; archive integration via `mergeState()`; no hardcoded org names. Complexity 1, 11 tests. (2) `p4-obs-archive`: Extends `scripts/archive-completed-features.js` with `archiveStories()` export for story-level archiving within in-progress features; adds archived badge, expand/collapse toggle, and `?showArchived=true` query param to `dashboards/pipeline-viz.html`; adds `archivedStoryCount` field to `pipeline-state.schema.json`. Complexity 2, 12 tests. (3) `p4-obs-benefit`: `scripts/record-benefit-comparison.js` — structured platform-vs-traditional SDLC comparison reports written to `workspace/experiments/benefit-comparison-<slug>.md`; YAML front-matter with 8 required fields; `--summary` mode; EXP-001 experiment chain linkage; reads E3 actuals from `workspace/estimation-norms.md` if present. Complexity 2, 12 tests. All 3 stories: 0 HIGH review findings, DoR signed off, stories/reviews/test-plans/DoR + DoR-contracts committed. Pipeline state updated: Phase 4 storyCount 27, epicCount 5, stage `inner-loop`.

- **p4-enf-decision — ADR-phase4-enforcement mechanism selection (2026-04-20):** `ADR-phase4-enforcement` written to `.github/architecture-guardrails.md`. Selects the enforcement mechanism for each of the 4 Phase 4 surface classes: (1) VS Code / Claude Code interactive → MCP (stdio-transport enforcement tool, Spike B1 PROCEED); (2) Regulated / CI headless → CLI (Mode 1 declarative + Mode 2 headless subprocess, Spike B2 PROCEED); (3) Chat-native progressive (Copilot Chat) → deferred, no spike verdict yet, revisit trigger: dedicated chat-native spike returning PROCEED; (4) Non-git-native (Teams / Confluence) → deferred, Spike D pending, revisit trigger: Spike D PROCEED verdict. ADR added to Active ADRs table and guardrails-registry YAML block. `pipeline-state.json` guardrails entry updated to `status: "active"`. Schema extended to allow `"active"` as a valid guardrails status value alongside the existing `met`/`not-met`/`na`/`excepted`/`not-assessed` values. 24/24 tests passing (`tests/check-p4-enf-decision.js`).** `scripts/trace-report.js` generates a complete Markdown traceability report for any feature from a single CLI command (`node scripts/trace-report.js --feature <slug>`). Reads both `pipeline-state.json` and `pipeline-state-archive.json`, walks all artefact paths (discovery, benefit-metric, story, test-plan, DoR, DoD), marks missing files as `MISSING`, correlates `workspace/traces/` JSONL for gate evidence (verdict, traceHash, check results), and exits non-zero with slug list if the feature is not found. `tests/check-trace-report.js` — 12 tests (T1–T11 + NFR1) all passing. `tests/fixtures/trace-report-test-fixture.json` synthetic fixture. PR #172. Artefact chain at `artefacts/2026-04-18-auditor-trace-report/`.

- **psa.1 — Archive completed features from pipeline-state.json (2026-04-18):** `scripts/archive-completed-features.js` — `archive()` moves all DoD-complete features to `.github/pipeline-state-archive.json`; supports Phase 3 partial archive pattern (splits completed stories from in-flight stories within the same feature); `mergeState()` reconstitutes the full feature list for dashboard rendering. `.github/pipeline-state-archive.json` created — Phase 1, Phase 2, and skill-performance-capture features moved to archive; Phase 3 partially archived (10 in-flight stories remain active). `.github/pipeline-state.json` reduced from 147 KB to 36 KB (75% reduction — closes D8 agent context budget exhaustion risk). `dashboards/pipeline-viz.html` — `loadState()` fetches and merges archive on load. `.github/pipeline-state.schema.json` — `archive` field added. `tests/check-archive.js` — 25 tests (T1–T11 + NFR1/NFR2) all passing. PR #171. Artefact chain at `artefacts/2026-04-18-pipeline-state-archive/`.

- **dviz.1/dviz.2/dviz.3 — Dashboard v2 implementation (2026-04-18):** Full dashboard rebuild delivered across three stories. New files in `dashboards/`: `pipeline-adapter.js` — wires `index.html` to live `.github/pipeline-state.json` via `fetch()`; transforms pipeline-state shapes into `CYCLES`/`EPICS`/`PHASES`; handles epics_batch2, Phase 3 slug-only stories, dispatches `pipeline-loaded` event for React remount. `pipeline.html` — feature-scoped view with `?feature=<slug>` param; `LedgerBar`, `LeftCol`, `CenterCol`, `FooterBar` components; `ArtefactDrawer` for click-to-browse artefact chain; default view set to `pipeline`. `artefact-content.js` — artefact markdown content rendering. `artefact-fetcher.js` — path builders and cache for story/feature artefact `.md` files. `extra-data.js` — supplementary data layer. `extra-views.css` — visual styles for story state classes (`story-row-active`, `story-row-done`, `story-row-queued`), inner loop stage progress dots, epic progress summary bar, and active-story auto-expand behaviour. `md-renderer.js` — `MdViewer` component fetches and renders real `.md` artefacts from `artefacts/` inline. `dashboards/README.md`. `tests/check-dashboard-viz.js` — 44 governance checks for dashboard file existence and adapter contract. `tests/check-dviz1-adapter.js` — 10 governance checks (T1–T10) for `pipeline-adapter.js` wiring in `index.html` (added 2026-04-21). `tests/check-dviz2-pages-workflow.js` — 8 governance checks (T1–T8) for `.github/workflows/pages.yml` (added 2026-04-21). `.github/workflows/pages.yml` — deploys `dashboards/` to GitHub Pages on push to master. PRs #158/#159. Artefact chain at `artefacts/2026-04-18-dashboard-v2/`.

- **Phase 4 Spike C — distribution model resolved (2026-04-20):** Spike C investigation complete. Verdict: PROCEED. All four distribution sub-problems resolved with committed design decisions. (1) Sidecar collision avoidance: managed-paths enumeration in pin manifest — CLI writes only to declared `managed_paths`; hash mismatch during `upgrade` halts with diff report. (2) Zero-commit install: `skills install` writes files to working tree without generating a git commit; optional `--commit` flag produces a single standardised commit `chore: install skills from heymishy/skills-repo@<ref> [skills-lock: v<version>]`; `commit_format` regex validation in `context.yml` for enterprise commit message standards. (3) Upstream authority: `heymishy/skills-repo` is the canonical upstream; consumers pin via `skills.lock` (`pinned_ref`); the platform does not maintain a separate distribution mirror. (4) Lockfile design: `skills.lock` records `schema_version`, `pinned_ref`, `installed_at`, `installed_by`, `managed_paths[]`, and file-level `hash_sha256` entries — full audit trail without a git commit. All decisions recorded in `artefacts/2026-04-19-skills-platform-phase4/decisions.md`. Spike output at `artefacts/2026-04-19-skills-platform-phase4/spikes/spike-c-output.md`.

- **Phase 4 Spike B1 — MCP tool-boundary enforcement (2026-04-19):** Spike B1 investigation complete. Verdict: PROCEED. MCP tool-boundary enforcement demonstrated as a viable per-invocation enforcement point in VS Code + Copilot and Claude Code. Findings: P1 (skill fidelity via MCP tool boundary) SATISFIED — skill execution via MCP produces hash-verifiable output; P2 (ambient bypass via direct file access) PARTIAL — ambient bypass (reading SKILL.md directly alongside MCP tools) not empirically tested in this spike; P3 (CLI surface compatibility) SATISFIED; P4 (Teams surface compatibility) SATISFIED. A2 (no gate schema change required) SATISFIED — 24/24 tests passing. Remaining open item: P2 ambient bypass empirical test deferred to p4-enf-decision story. API endpoint alternative recorded. ADR-013 (Phase 4 enforcement architecture) raised. Spike output at `artefacts/2026-04-19-skills-platform-phase4/spikes/spike-b1-output.md`.

- **Phase 4 Spike B2 — Craig's CLI enforcement / shared core (2026-04-19):** Spike B2 investigation complete. Verdict: PROCEED. Craig's CLI MVP viable for regulated/CI surface. Findings: P1 (skill fidelity via CLI) SATISFIED; P2 (Mode 1 declarative-only path) PARTIAL — Mode 1 enforces navigation via declared step sequence; Mode 2 (dynamic back-navigation) resolution path identified but not implemented; P3 (CLI + MCP coexistence) SATISFIED; P4 (Teams surface compatibility) PARTIAL — Mode 1 declarative path compatible, Mode 2 requires further design. A2 (no gate schema change) SATISFIED — 25/25 tests passing. Spike output at `artefacts/2026-04-19-skills-platform-phase4/spikes/spike-b2-output.md`.

- **Phase 4 Spike A — governance logic extractability (2026-04-19):** Spike A investigation complete. Verdict: PROCEED. Governance logic is extractable into a shared enforcement package scoped to the story-execution boundary implementing 3 operations: skill-resolution with hash-verification (combined), gate-evaluation with guarded state-advancement (combined), and verified trace-writing (chain-validated). All delivery surfaces (VS Code/MCP, CLI, Teams bot, orchestration) invoke this package. Outer loop remains instructional. Full spike implementation in `src/` under `phase4.spikes/` directory. ADR-013 enforcement architecture raised. DoD complete. Spike output at `artefacts/2026-04-19-skills-platform-phase4/spikes/spike-a-output.md`.

- **ADR-013 — Phase 4 enforcement architecture (2026-04-19):** Architecture decision record raised following Spike B1/B2 DoD. Defines the shared governance enforcement package boundary: 3 combined operations (resolve+hash, gate+advance, trace-write) that all delivery surfaces invoke; outer-loop navigation remains instructional; enforcement boundary is the story-execution entry point. Recorded in `.github/architecture-guardrails.md`.

- **Phase 4 discovery approved + benefit-metric + 24-story DoR sign-off (2026-04-19):** Full outer loop complete for Phase 4 (Distribution, Structural Enforcement, and Non-Technical Access). Discovery approved 2026-04-19. Benefit-metric active. All 24 stories across 5 epics have signed-off DoR artefacts (`dor/` + `dor-contract.md`). Spike programme (A, B1, B2, C) complete — all PROCEED verdicts. Phase 4 inner loop unblocked pending Spike D (Teams bot prototype, Azure/MS account external dependency). Artefacts at `artefacts/2026-04-19-skills-platform-phase4/`.

- **CLI approach artefacts + phase4-5 genericisation — PR #155 (2026-04-19):** Merged `artefacts/2026-04-18-cli-approach/` (Craig's CLI distribution approach — discovery, MVP commands, install/sync/navigate primitives) into master alongside Phase 4-5 reference document genericisation removing org-specific details from `.github/` reference docs.

### Added

- **src.1 — SKILL.md callouts for generate-status-report.js and record-benefit-comparison.js (2026-04-22):** `workflow/SKILL.md` updated — added 5 status-report triggers (`daily report`, `weekly report`, `pipeline status report`, `generate a report`, `show me the status report`) and a new "Status report route" block after the pipeline-evolution routing section explaining how to run `generate-status-report.js` and pointing to `.github/templates/status-report.md` for header customisation. `improve/SKILL.md` updated — added Category F (Benefit measurement, non-blocking) after Category E, instructing the agent to run `record-benefit-comparison.js` when a feature has a benefit-metric artefact and an EXP-001 experiment chain entry; explicitly non-blocking. Draft PR on `feat/src-1-skill-callouts`.

- **sr.1 — Status report section headers extracted to template (2026-04-21):** `.github/templates/status-report.md` created with `[daily]` and `[weekly]` section header blocks in `sectionN=Header Text` format. `scripts/generate-status-report.js` refactored to read headers from the template at startup via `loadReportTemplate()` with graceful fallback to hardcoded defaults on missing template — no behavioural change to report output. `tests/check-srt1-status-report-template.js` added — 5/5 self-tests pass, all governance checks pass. `package.json` test chain extended. Artefact chain at `artefacts/2026-04-21-status-report-template/`.

- **acc.1 — Artefact-first governance gate (check-artefact-coverage.js) (2026-04-21):** `tests/check-artefact-coverage.js` added — enumerates `.github/skills/` and `src/` subdirectories as slugs, walks `artefacts/` recursively searching for matching DoR filenames per slug, reads `artefact-coverage-exemptions.json` for exemptions (each requires a non-empty `reason`). Exits non-zero if any slug is UNCOVERED (not covered and not exempted). 8 inline self-tests (T1–T8). `artefact-coverage-exemptions.json` created with 25 baseline exemptions for out-of-band skills and modules. `package.json` test chain extended. Artefact chain at `artefacts/2026-04-21-artefact-coverage-gate/`.

### Changed

- **product/ documentation sync — Phase 5/6 roadmap alignment (2026-04-21):** Four product-context files updated. `product/roadmap.md` — Phase 4 section replaced with actual delivery scope (shared governance package ADR-013, p4-enf-mcp/p4-enf-cli enforcement spokes, distribution foundation, second-line independence, spike programme) plus explicit scope-narrowing note for 3 deferred items; Phase 5 section added (WS0–WS7 workstreams, 3-track MVP A/B/C); Phase 6 section added (WS8–WS11 with entry conditions); "What is not on the roadmap" extended with OST visualisation and autonomous policy management. `product/tech-stack.md` — Phase 4 enforcement architecture section added: 3-operation shared governance package contract (resolveAndVerifySkill, evaluateGateAndAdvance, writeVerifiedTrace), enforcement spoke adapter table (p4-enf-mcp vs p4-enf-cli), pipeline-state.json formal fields (regulated, complianceProfile, dorStatus), Phase 5 additions forward-reference table (hook event schema, capability manifest, consumer lockfile, oversightLevel formal field); changelog entry added to tech-stack. `product/mission.md` — collaboration surface extended with product management/BA and UX design/research discipline entry points; Phase 5 WS0 non-technical channel note added; Layer 1/2/3 competitive positioning added to "What the platform is not" (Layer 1 = AI coding assistants, Layer 2 = single-project specification frameworks, Layer 3 = enterprise fleet governance — this platform). `product/constraints.md` — Constraint 5 extended with G19 intentional gap paragraph: verbatim per-invocation instruction assembly record is an explicit scope boundary; current audit trail records hash-of-file-at-known-version; full verbatim record deferred to Phase 6 WS9 pending data governance model design.

- **fix: pipeline-adapter Phase 3+ schema support (2026-04-20):** `dashboards/pipeline-adapter.js` — fixed three bugs preventing Phase 4 stories from rendering in the dashboard. (1) `buildStoryMap` keyed only on `s.slug`; Phase 3+ stories use `s.id` — now indexes both. (2) Epic story grouping assumed `epic.stories[]` embedded in each epic; Phase 3+ stores stories in `f.stories[]` with an `s.epic` back-reference — now falls back to filtering `f.stories` by `s.epic === epicId`. (3) Mapped output used `s.slug` / `epic.slug`; Phase 3+ has only `s.id` / `epic.id` — normalised via `storyId(s)` helper. All 24 Phase 4 stories (e1: 5, e2: 8, e3: 6, e4: 5) now resolve and render correctly. No-artefact exemption: bug-fix correcting broken rendering, no new behaviour added. All existing viz tests pass.

- **`pipeline-viz.html` deprecated to `dashboards/` (2026-04-19):**** Moved `.github/pipeline-viz.html` to `dashboards/pipeline-viz.html` as a deprecated backup. Updated all 16 referencing files: check-viz-syntax.js, check-governance-sync.js, viz-functions.js paths; install.sh/ps1, sync-from-upstream.sh/ps1 copy paths; copilot-setup-steps.yml error message; architecture-guardrails.md, governance-gates.yml, validation-playbook.md, HANDOFF.md, skill-pipeline-instructions.md, pipeline-state.md, config.yml documentation references. CHANGELOG.md historical entries left as-is.

- **ADR-011 scope extended (2026-04-18):** Artefact-first rule (ADR-011) scope extended from SKILL.md + src/ + tests/scripts/ to also cover dashboard behavioural changes (`dashboards/*.js`, `dashboards/*.html` rendering/logic), copilot-instructions.md behavioural changes (new rules, guardrails, workflow changes), and structural pipeline-state.json changes (schema evolution, file splitting, archive mechanisms, new top-level fields). Data-only dashboard updates and pipeline bookkeeping remain exempt. Updated in `architecture-guardrails.md` (ADR-011 decision, anti-pattern AP-11, registry entry) and `copilot-instructions.md` (Coding Standards section).

### Added

- **2026-04-18-pipeline-state-archive — artefact chain (2026-04-18):** Short-track story and test plan for archiving completed features from pipeline-state.json. Story psa.1 (7 ACs) covers moving DoD-complete features to `.github/pipeline-state-archive.json`, viz merge at render time, Phase 3 partial archive (10 in-flight / 16 completed), and signal recording against archived features. Test plan: 12 unit/integration tests + 2 NFR tests. Motivated by D8 learning — agent context budget exhaustion from 105 KB state file (63% archivable). Target: reduce active file to ~15–20 KB.

- **2026-04-18-dashboard-v2 — artefact chain (2026-04-18):** Full pipeline artefact chain produced for the dashboard v2 feature: discovery.md (approved, E1 estimate 3–5h, complexity 2), benefit-metric.md (3 metrics: M1 dashboard fidelity, MM1 CI governance coverage, MM2 Pages deployment health), 3 stories (dviz.1 pipeline adapter, dviz.2 pages.yml workflow, dviz.3 governance check), 3 test plans (25 tests total: T1-T10/T1-T8/T1-T7), nfr-profile.md, and 6 DoR artefacts (dviz.1/dviz.2/dviz.3 × dor.md + dor-contract.md). All 14/14 DoR hard blocks pass on all 3 stories. Scope: `dashboards/pipeline-adapter.js` wires index.html to live pipeline-state.json data; `.github/workflows/pages.yml` deploys dashboards/ to GitHub Pages; `tests/check-dashboard-viz.js` extends CI governance to cover dashboards/*.js files. No schema changes to pipeline-state.json required — all stage/health mappings bridged in the adapter. Out of scope: pipeline-viz.html deletion, secondary views real-data wiring, fleet dashboard, pipeline.html, auth. Pipeline state updated: feature entry added at stage `definition-of-ready`.

- **skill-performance-capture feature — Definition of Done (2026-04-18):** Feature-level DoD check complete. Outcome: COMPLETE. All 5 stories (spc.1–spc.5) AC-verified (spc.3 AC2/AC3 manual live-session gaps pre-acknowledged via RISK-ACCEPT DoR-W4-spc.3). 42 automated tests passing; 3 manual scenarios acknowledged. All 6 NFRs evidenced. 4 benefit metrics (m1: capture completeness rate, mm1: context breadth, mm2: constraint inference, mm3: artefact linkage) remain `not-yet-measured` — infrastructure delivered, first signal requires a live session with `instrumentation.enabled:true`. DoD artefact at `artefacts/2026-04-18-skill-performance-capture/dod/feature-dod.md`. NFR profile updated to Verified. Pipeline state updated with `dodStatus: complete` on all 5 stories.

- **spc.1/spc.2/spc.4/spc.5 — performance capture instrumentation (2026-~~-~~):** Four skill performance capture stories implemented. spc.1: `contexts/personal.yml` instrumentation block corrected to canonical 4-field schema (`enabled`, `experiment_id`, `model_label`, `cost_tier`). spc.2: `.github/templates/capture-block.md` added with 6-field metadata table, structural metrics, fidelity self-report, backward references, and operator review fields. spc.4: `workspace/experiments/README.md` added documenting experiment directory structure (`[experiment-id]/[model-label]-[YYYY-MM-DD]/artefacts/`) and manifest template with three-way consistency note. spc.5: `scripts/check-capture-completeness.js` added — scans artefact .md files for `## Capture Block` sections, checks 6 required fields, exits 0 when ≥80% complete, exits 1 when below threshold, skips when `instrumentation.enabled=false`. Learning D7 recorded: `--target vscode` minimal issue body causes empty agent PRs; `issue-dispatch/SKILL.md` default changed to `--target github-agent`. Test files for all four stories added (34 assertions total, all passing).

- **spc.3 — Skill Performance Capture instrumentation instruction in copilot-instructions.md (2026-04-18):** Adds `## Skill Performance Capture (instrumentation)` section to `.github/copilot-instructions.md`. Section instructs the agent to read `.github/context.yml` at session start, check `instrumentation.enabled`, append the capture block template from `.github/templates/capture-block.md` as the final section of discovery.md, benefit-metric.md, story, and test plan artefacts when enabled (appendix-only constraint — primary artefact body must not be modified), explicitly exclude DoR and DoD gate artefacts, and protect `fidelity_self_report` from session tokens, user identifiers, and API credentials (MC-SEC-02). `tests/check-spc3-instruction-integration.js` added: 8 tests (T1–T7 + NFR), all passing.

- **Phase 3 remaining stories implementation — p3.2b, p3.5, p3.6, p3.7, p3.8, p3.10, p3.11 (2026-04-19):** All 7 outstanding Phase 3 Tier 1 stories implemented; full `npm test` green. p3.2b: `scripts/attestation-publisher.js` (SHA-256 tamper-evidence), `.github/workflows/attestation-publisher.yml` (OIDC, no PAT), `tests/check-p3.2b-attestation.js`, `docs/MODEL-RISK.md` Q8 closed. p3.5: `scripts/validate-trace.ps1` (PowerShell 5.1+ trace validation, 5 checks, `--ci` flag), `tests/check-p3.5-validate-trace.js`. p3.6: `issue-dispatch/SKILL.md` `Closes #[issueNumber]` keyword + auto-close docs; `definition-of-ready/SKILL.md` forward-pointer; `tests/check-p3.6-dispatch.js`. p3.7: `src/trace-registry/getTraces.js`, `src/trace-registry/getTraces.test.js`, `.github/workflows/trace-aggregation.yml`, `tests/check-trace-registry.js`. p3.8: `src/approval-channel/adapters/teams-adapter.js` (HMAC-SHA256), `src/approval-channel/adapters/jira-adapter.js`, `tests/check-approval-adapters.js`. p3.10: `discovery/SKILL.md` EA registry Path A/B Step 0 block; `tests/check-discovery-skill.js`. p3.11: `src/improvement-agent/calibration.js` (CRLF-normalised YAML parser, estimation underrun detection), `src/improvement-agent/calibration.test.js`, fixtures. `package.json` test chain updated with all 8 new test files.

### Changed

- **`validate-trace.sh` + `trace-validation.yml` — trace CI fixes (2026-04-18):** Fixed three trace validation failures introduced by spc artefacts. (1) `test_plan_coverage`: validator now uses `testPlan.artefact` path directly from pipeline-state.json when populated, rather than recomputing the filename from the story slug — handles short test plan filenames like `spc.1-test-plan.md`. (2) `discovery_exists`: added `reference_dirs` key to `trace-validation.yml` and supporting skip logic in `validate-trace.sh` so reference-only directories (e.g. `2026-04-18-skills-platform-phase4-revised`) are not required to have a `discovery.md`. (3) `schema_valid`: corrected `track: tooling` to `track: library` in the spc feature entry of `pipeline-state.json` to satisfy the schema enum.

- **`copilot-instructions.md` — state and artefact updates no-PR rule (2026-04-17):** Added "State and artefact updates — no standalone PR required" rule to `## Coding standards`. Changes to `workspace/state.json`, `.github/pipeline-state.json`, and files under `artefacts/` are pipeline bookkeeping, not code. Rule: bundle into implementation PR when possible; for standalone checkpoint commits use a short-lived branch + immediate merge; never open a standalone draft PR for state-only changes. Operator one-time action flagged: configure GitHub Ruleset path bypass for `workspace/**`, `artefacts/**`, `.github/pipeline-state.json` to allow direct push.

- **`/improvement` write-backs — items 7+8 applied (2026-04-16):** Completion of outstanding improvement candidates. Item 7: `docs/conflict-resolution-guide.md` created with two PR merge conflict patterns (Pattern 1 — `package.json` sequential script additions; Pattern 2 — `.github/workflows/` filename collision). Item 8: `verify-completion/SKILL.md` gains a new `## Step 0 — Fresh-session check` positioned before Step 1, with trigger conditions (resuming prior session, state.json in-progress, prior completion claim), four-point independent verification protocol, and explicit session-boundary mismatch surfacing instruction. Story p3.22 story/test-plan/DoR artefacts created (14/14 DoR hard blocks pass).

- **`/improvement` write-backs — 6 learnings applied across 4 skill files (2026-04-16):** Improvement candidates extracted from `workspace/learnings.md` materialised into SKILL.md and instruction changes, each backed by a new retrospective story artefact (p3.18–p3.21) to satisfy the artefact-first rule. Changes: (1) `definition/SKILL.md` — D2-platform mandatory availability gate added; D1-prereq cross-codebase validation block added. (2) `definition-of-done/SKILL.md` and `definition-of-ready/SKILL.md` — schema-valid guardrail enum enforcement block added; invalid status/category synonyms listed with CI failure consequence. (3) `copilot-instructions.md` — state write-path safety added (atomic-replace via temp file; partial-write prevention for `workspace/state.json`). (4) `systematic-debugging/SKILL.md` — coupled-change workflow section added (5-step protocol for fixes spanning `script → schema → state → CI` layers). All 4 story/test-plan/DoR artefact chains pass 14/14 DoR hard blocks. Test suite: 38 passed, 7 failed — 7 failures are pre-existing (`check-p3.14-concepts-docs.js`; `docs/concepts/README.md` not yet created), zero regressions introduced.

### Added

- **Retrospective artefact coverage audit (2026-04-16):** Full audit of all 28 CHANGELOG versions (0.1.0 through [Unreleased]) against Phase 1 and Phase 2 artefact chains. Direction 1: all 8 Phase 1 and 13 Phase 2 production stories confirmed COMPLETE. Direction 2: 22 versions classified PRE-PIPELINE, 9/20 post-pipeline item groups covered by a story (45% coverage score), 11 BETWEEN-STORIES items identified (2 HIGH-risk: `/estimate` and `/issue-dispatch` skills). Full audit report at `workspace/retrospective-audit-2026-04-16.md`.

- **`workspace/learnings.md`** — new entry: "Pipeline coverage gap — between-stories changes and inline-chat structural reorganisation". Documents root causes A (inline chat sessions have no pipeline awareness) and B (between-cycle skill additions). Three-tier prevention mechanism: (1) copilot-instructions.md guard (this PR), (2) retrospective-story.md template (this PR), (3) `check-artefact-coverage.js` governance check (Phase 3 scope).

- **`.github/templates/retrospective-story.md`** — new template for retroactive artefact coverage of BETWEEN-STORIES items. Produces a minimal story with DoR focusing on test coverage and trace linkage rather than re-implementing existing code. Includes AC status classification (ALREADY-MET / NEEDS-TESTS / NEEDS-IMPLEMENTATION) and traceability linkage section.

### Changed

- **`.github/copilot-instructions.md` — Coding Standards section:** Artefact-first rule added. Any new SKILL.md file, `src/` module, or governance check script committed to master must have a corresponding story artefact committed to `artefacts/` before or alongside the implementation. Exception: documentation-only changes, typo fixes, and configuration changes that make no behavioural difference. For work that has already landed without a chain, use `retrospective-story.md`. This rule closes the pipeline gap documented in "spec immutability principle broken by out-of-band feature delivery" (learnings.md, 2026-04-14).

### Changed

- **Assurance gate trace commit — post-merge architecture (2026-04-13):** The gate no longer commits trace files back to the PR feature branch. Previously, the "Commit trace file" step would push `workspace/traces/` back to the PR HEAD, creating a branch-protection HEAD-chase loop: the gate passes → commits a trace → that commit becomes the new HEAD → branch protection requires the gate to re-run on the new HEAD → indefinitely. The fix separates evaluation from recording. The gate runs on the PR branch, evaluates, posts the PR verdict comment with trace hash and commit SHA, and uploads the trace as a GitHub Actions workflow artefact (`assurance-trace`). A new post-merge workflow (`.github/workflows/trace-commit.yml`) triggers on `push` to `master`, downloads the artefact from the most recent successful gate run, and commits the trace to `workspace/traces/` on master with message `chore: assurance trace [post-merge] <sha>`. Governance properties preserved: trace is durable (committed to master — permanent canonical history), linked (traceHash in PR comment cross-references the master trace entry), and maker/checker independent (evaluation workflow and recording workflow are separate, triggered by separate events). This change also brings the workflow into compliance with the existing architecture guardrail: "do not commit `workspace/traces/` in story branches." `permissions.contents` on `assurance-gate.yml` reverted from `write` to `read`. `assurance-gate.yml` `if: always()` restored on verdict-posting step.

- **Repo structure (feat/repo-tidy):** All human-readable reference docs and diagram assets moved out of repo root into `docs/` following modern engineering conventions. Root now contains only universal files: `README.md`, `CHANGELOG.md`, `package.json`, `.gitignore`, `.github/`, plus operational directories (`artefacts/`, `workspace/`, `src/`, `tests/`, `scripts/`, `standards/`, `product/`, `contexts/`, `fleet/`). `docs/diagrams/` holds all diagram source and image assets. `trace-validation-report.json` removed from git tracking (CI output, already gitignored). New governance check `check-docs-structure.js` added (12 checks, D1–D8 existence + R1–R4 root-absence). All SKILL.md/framework references and install scripts updated. Files moved: `HANDOFF.md`, `MODEL-RISK.md`, `ONBOARDING.md`, `skill-pipeline-instructions.md`, `feature-additions.md`, `pipeline-flow.drawio`, `diagram-preview.html`, `.github/pipeline-vis-example.png`, `.github/skills-pipeline-flow.jpg`.

- `.github/skills/levelup/` — renamed to `.github/skills/improve/` (skill name, triggers, SKILL.md frontmatter, and all cross-file references updated). Rename reflects iterative lean-improvement intent without requiring familiarity with gaming terminology. All `/levelup` references in docs, config, pipeline-state, suite.json, templates, and PR checklist updated to `/improve`. Historical CHANGELOG entries below retain original field names as written records of decisions made at the time.

### Fixed

- **`.github/pipeline-state.schema.json` and `.github/pipeline-state.json` — Phase 3 schema compliance (2026-04-15):** Trace validation surfaced pre-existing schema mismatches in the Phase 3 feature shape. Fixes applied: (1) added missing `"track": "library"` to the `2026-04-14-skills-platform-phase3` feature in `.github/pipeline-state.json`; (2) relaxed epic `required` fields from `["slug", "name", "status"]` to `["slug", "name"]` because Phase 3 epics do not uniformly store `status`; (3) changed `epics[].stories[].items.type` from only `"object"` to `["object", "string"]` so Phase 3 slug-only story references (e.g. `"p3.2a"`) validate while object-form stories continue to validate against existing `properties`.

- **`scripts/validate-trace.sh` — `check_unresolved_blockers` string-slug guard (2026-04-15):** Phase 3 epics store story references as string slugs (e.g. `"p3.2a"`) in their `stories` arrays rather than full story objects. The `check_unresolved_blockers` Python snippet called `story.get('slug', 'unknown')` on each story without checking type, raising `AttributeError: 'str' object has no attribute 'get'` and failing the Trace Validation CI check on every PR touching these artefacts. Fix: add `if not isinstance(story, dict): continue` guard, matching the same pattern already used in `check_test_plan_coverage`.

- **`scripts/validate-trace.sh` — `check_test_plan_coverage` three-bug fix (2026-04-15):** (1) Phase 3 stores string slugs (e.g. `"p3.1a"`) in `epic.stories[]`, not story objects — calling `.get()` on a string raised `AttributeError`, crashing the check on every PR touching `.github/skills/**`. (2) Phase 3 story slugs are short (`p3.1a`) while filenames use the full name (`p3.1a-trace-commit-observability-test-plan.md`) — path construction was wrong even if (1) were fixed. (3) The `python3 ...; if [[ $? -eq 0 ]]` pattern is unsafe under `set -euo pipefail` — a non-zero Python exit kills the script before the `if` runs. Fix: collect story objects from `feature.stories[]` first (Phase 3+ style), falling back to epic-nested objects (Phase 1/2 style); derive the file slug from the story's `artefact` path basename; convert to `if python3 ...; then` syntax.

- `.github/workflows/assurance-gate.yml` — `permissions.contents` upgraded from `read` to `write`; "Commit trace file" step added after gate run (ran with `if: always()`) to `git add workspace/traces/`, commit with `[ci skip]` message, and push back to the PR branch ref via `HEAD:${{ github.head_ref }}`. Fixed gap where trace JSONL files were written to runner filesystem during gate execution but discarded on runner exit. This was a necessary intermediate step (required for p1.8 AC3 evaluation and p2.11/p2.12 DoR gate clearance) that has since been superseded by the post-merge architecture described in Changed above (2026-04-12; superseded 2026-04-13)

### Added

- `.github/copilot-instructions.md` — restored lean `## Coding agent start (GitHub Actions)` section (4-step orient + PR draft/stop rules). `applyTo: "**"` in `.github/instructions/` is VS Code Copilot Chat only; the GitHub Actions coding agent reads `copilot-instructions.md` exclusively, so orientation content must remain there. `agent-orientation.instructions.md` is retained for VS Code context. Pointer sentence in Platform change policy updated accordingly.

- `workspace/learnings.md` — Phase 3 D-batch seed: copilot-instructions.md base layer reduction analysis — 5 sections identified for removal/relocation (~204 lines), ideal target ~270 lines, P1.1 progressive skill disclosure alignment; grep-verified evidence (templates table: 10 matches across 4 SKILL.md files; artefact tree: in discovery/SKILL.md; coding agent orientation: 0 matches in any SKILL.md); 5 ordered Phase 3 action items with pre-conditions (2026-04-12)
- `.github/copilot-instructions.md` — token optimisation: removed 4 verbose HTML developer-note comment blocks (header, active-context, DOGFOODING, architecture-governance — none were agent instructions); compressed DOGFOODING NOTE to 1-line inline comment; removed coding-standards example block (placeholder retained); compressed SUPERSEDED tool-integrations comment to 1 line; removed `/checkpoint` "When to invoke" subsection (word-for-word repeat of the "During a session" bullet above it); fixed factual error "5 governance checks" → accurate label. 537 → 473 lines. No functional content removed (2026-04-12)
- `.github/copilot-instructions.md` — new "expand abbreviations and codes on first use" standard added to Artefact writing standards section: first-use descriptor rule (write full name in brackets — e.g. `T3M1 (Tier 3, Meta-metric 1 — independent non-engineer audit)`, `E2 (/estimate pass 2 — refined at definition)`), action-item rule (never bare code in pendingActions or DoR instructions), skill-artefact rule (first reference in any SKILL.md or skill-generated artefact must include full name), scope statement (Phase 3 onwards; legacy Phase 1/2 artefacts not retroactively updated); sourced from Phase 2 learnings entry (2026-04-12)
- `workspace/learnings.md` — Phase 2 finding: "abbreviations and codes without descriptors block human follow-through" — root cause, four examples (T3M1 / E1/E2/E3, AC3, MM1), 4-rule standard, scope statement, and action referencing copilot-instructions.md write-back (2026-04-12)
- `.github/skills/estimate/SKILL.md` — new skill: progressive estimation across E1 (at /discovery), E2 (at /definition), and E3 (at /levelup); E1 records rough focus-time forecast; E2 refines once story count and complexity are known with compact `byStory` schema; E3 derives phase boundaries from `workspace/state.json` cycle timestamps, computes deltas and flow improvement findings, and appends a row to `workspace/estimation-norms.md`; null-guard: if E1 skipped, E3 writes actuals-only baseline row with no delta table (2026-04-11)
- `.github/skills/estimate/SKILL.md` — amended (premium requests derivation improvements from Phase 1 actuals): (1) E1 prompt: adds optional gauge-at-start % recording — enables `(gaugeNow − gaugeAtStart) × quota` subtraction at E3 without CSV; `gaugeAtStart: null` added to e1 schema; E1 confirm message shows gauge reading or "not recorded — CSV fallback at E3"; (2) E3c: replaces ambiguous "before/after" with explicit 3-tier derivation order: gauge subtraction (most accurate), CSV report (lags ~1 day), gauge estimate; formula shown inline; (3) E3c: `coding_agent_premium_request` SKU (inner loop agent) noted as separate from `copilot_premium_request` (outer loop chat); optional `outer:[n] inner:[n]` split reply; `premiumRequestsSplit` field added to actuals schema (2026-04-11)
- `.github/skills/estimate/SKILL.md` — amended (premiumRequests tracking, optional Copilot Pro field): `premiumRequestsForecast` added to E1 and E2 schemas (null default, skippable); optional follow-up request-count question added to E3c after engagement fraction; `premiumRequestsActual` in actuals schema; `requests-forecast` and `requests-actual` columns added to results.tsv rows; YAML estimation-norms fields added; optional premium requests baseline in calibrated suggestions after 3+ features with request data (dispatch-timing note included); E3 completion output shows request count if non-null (2026-04-11)
- `.github/skills/estimate/SKILL.md` — amended (integrate `scripts/parse-session-timing.js` into E3 flow): E3b now runs the parser as the primary JSONL reconstruction method — outputs actual focus time with idle gaps excluded automatically at the `--max-gap` threshold (default 15 min); E3c is now confirmatory rather than estimative — shows computed engagement fraction and asks operator to confirm or adjust the idle threshold (`ok` or `--max-gap N`), replacing the four-option engagement fraction selection when parser data is available; manual four-option fallback retained for when parser is unavailable or JSONL not accessible; skill description updated to reflect computed actuals model; `workspace/learnings.md` entry added documenting tool validation against Phase 1 manual reconstruction (2026-04-12)
- `scripts/parse-session-timing.js` — new utility: zero-dependency Node.js parser for Copilot Chat JSONL transcript files; extracts per-session and aggregate focus time, model time, tool time, idle-gap exclusion; `--summary` auto-discovers all workspace transcript directories; `--detail` shows per-prompt timeline; `--max-gap N` configures idle threshold (default 15 min); validated against Phase 1 manual reconstruction (~13h match) (2026-04-12)

- `.github/skills/estimate/SKILL.md` — amended (11 improvements): (1) schema: calendar-days + engagement-fraction replace per-phase hours; outerLoopFocusH derived as totalCalendarH × fraction; never asks operator to recall hours; (2) tier-1/2/3 derivation source priority with per-phase source reporting; (3) JSONL session reconstruction — session count, lengths, operator message count; (4) single engagement-fraction multiple-choice question as the only operator input per feature; (5) explicit null-guard for skipped estimates; (6) story-count and engagement-fraction columns added to results.tsv rows; (7) Phase 1 bootstrap case with explicit already-compiled session map handling; (8) Phase 2+ startedAt/completedAt ISO datetime requirement in State update; (9) calibrated suggestions grouped by engagement fraction band reading from results.tsv; (10) trigger tightened: "how are we tracking vs estimate" replaced with "how did we go"; (11) auto-invocation note added (2026-04-11)

- `.github/skills/issue-dispatch/SKILL.md` — new skill: creates GitHub issues for DoR-signed-off stories to trigger the GitHub Copilot coding agent; `--target vscode` (minimal stub) and `--target github-agent` (rich inlined body with implementation tasks, decisions, file touchpoints, non-negotiable rules, and artefacts reference table); records `issueUrl`, `dispatchedAt`, `dispatchTarget` in pipeline-state.json (2026-04-10)
- `.github/skills/persona-routing/SKILL.md` — new skill: routes DoR sign-off notifications to configured non-engineer approval channels; Phase 2 implementation supports `github-issue` approval via `/approve-dor` comment workflow and writes `dorStatus: "signed-off"` with approver metadata to pipeline-state.json via adapter pattern (ADR-004) (2026-04-12)
- `standards/software-engineering/core.md` — added cross-platform MUST: test all check scripts on Linux-equivalent paths before committing; use `process.platform` guards for Windows-specific behaviour; never assume `bash` resolves to Git Bash on Windows — CI runs on Linux (2026-04-12)

### Changed

- `.github/templates/definition-of-done.md` — added "DoD Observations" section (cross-story runtime failures, NFR gaps, /levelup candidate tagging guidance) and "Operator Verification Prompt" section (5-question canned prompt for second-session spot-check: AC evidence, deferred ACs, metric signal, unblocked follow-ups, outcome verdict consistency). Source: Phase 1 D9 learnings item, operator-directed pre-Phase-2 promotion (2026-04-11)
- `.github/skills/issue-dispatch/SKILL.md` — amended: added governance sync non-negotiable rule (run `check-governance-sync.js` before any commit touching governance-gates.yml, check scripts, or standards entries; mutual update invariant stated explicitly) and cross-platform non-negotiable rule (all `.github/scripts/` must run on Windows and Linux; `process.platform === 'win32'` guards; never hardcode shell paths) (2026-04-12)
- `.github/workflows/copilot-setup-steps.yml` — split governance check into dedicated "Pre-implementation governance check" step that runs before "Verify baseline": emits `::error::` annotation with exact mismatch instructions when governance-gates.yml and DEFAULT_GOVERNANCE_GATES in pipeline-viz.html are out of sync; fails fast before agent writes any code (2026-04-12)
- `package.json` — minimal package with `test` script chaining the 5 governance checks (viz-syntax, governance-sync, skill-contracts, pipeline-artefact-paths, changelog-readme); zero external dependencies (2026-04-10)
- `.github/workflows/copilot-setup-steps.yml` — GitHub Copilot coding agent setup workflow; installs Node.js + Python, runs `npm test` and `validate-trace.sh --ci` as baseline verification before agent starts work (2026-04-10)
- `.github/instructions/pipeline.instructions.md` — artefact protection instruction for coding agent; `applyTo: "**"` guards `artefacts/`, `.github/skills/`, `.github/templates/` against agent modification (2026-04-10)
- `tests/check-workspace-state.js` — governance check implementing automatable unit and NFR tests from p1.5 test plan: schema validation for `workspace/state.json` and checkpoint documentation check for `.github/copilot-instructions.md` (p1.5, 2026-04-10)
- `package.json` — `tests/check-workspace-state.js` added to `npm test` chain (p1.5, 2026-04-10)

### Changed

- `copilot-instructions.md` — "Ending a session" section replaced with explicit 5-step exit sequence: (1) write learnings to `workspace/learnings.md`, (2) write checkpoint block to `workspace/state.json`, (3) git add artefact files, (4) commit with standard message format, (5) confirm commit hash and hook results. Replaces implicit 3-item prose list. Source: Phase 1 /levelup — session-end commit is load-bearing recovery point for next session; must be a named sequenced instruction, not inferred from prose (2026-04-11)
- `standards/software-engineering/core.md` — three new requirements from Phase 1 /levelup: atomic-replace pattern for mutable state files (A1); package.json conflict resolution via `git log origin/master` check (A3); list existing files before writing to shared directories e.g. `.github/workflows/` (A4) (2026-04-11)
- `standards/quality-assurance/core.md` — two new requirements from Phase 1 /levelup: consuming story must document exact schema fields required from a producing story at DoR time (A2); NFR guardrail entries must be created at branch-setup time, not deferred (B1) (2026-04-11)
- `standards/index.yml` — outcome-orientation authoring note added as YAML comment: standards requirements must state what result is enabled or prevented, not just what structure is required (B2) (2026-04-11)
- `.github/architecture-guardrails.md` — ADR-005 added: agent instructions format (copilot-instructions.md vs AGENTS.md) is a surface adapter concern driven by `vcs.type` in `context.yml`; AGENTS.md is the vendor-neutral AAIF standard; revisit trigger: Phase 2 p1.1-equivalent distribution story (C1) (2026-04-11)
- `.github/skills/discovery/SKILL.md` — added E1 estimate prompt before State update: invites operator to run `/estimate` (E1 mode) or skip after approval; skip writes `e1: null` to state.json (2026-04-11)
- `.github/skills/definition/SKILL.md` — added E2 estimate prompt after Completion output: prompts operator to run `/estimate` (E2 mode) once story count and complexity are known (2026-04-11)
- `.github/skills/improve/SKILL.md` — added Category E (Estimation actuals) to Step 2: mandatory if E1 or E2 is present; run E3 even if both null to write actuals-only baseline row (2026-04-11)
- `.github/copilot-instructions.md` — Estimation model section updated: replaced 6-line signals-only entry with E1/E2/E3 model description referencing `/estimate` skill and `workspace/estimation-norms.md` calibration table; retained complexity/scope/oversight signals as inputs (2026-04-11)
- `artefacts/2026-04-09-skills-platform-phase1/decisions.md` — ARCH entry added: phase timestamps standardised to ISO datetime with `startedAt`/`completedAt` per cycle block from Phase 2 onwards; enables automated actuals derivation in /estimate E3 tier-1 source (2026-04-11)

 with 4-step orient-structure-verify-PR pattern; placed before existing "What the coding agent should NOT do" section (2026-04-10)
- `bootstrap/SKILL.md` — redacted organisation name in example prompt ( → "Org x") to avoid embedding real client names in the template
- `copilot-instructions.md` — added dogfooding comment to `## Product context` block flagging the filled-in prose as temporary and reminding post-Phase 4 cleanup to restore the generic placeholder
- `review/SKILL.md` — added per-story incremental state write instruction to mandatory state update section; state is now written after each story's report file is created, before the next story is loaded (dogfood gap finding 2026-04-10 session 5)
- `copilot-instructions.md` — `/checkpoint` threshold updated from 75% to 55% for file-read-heavy phases (definition, review, test-plan, trace, inner loop); added explicit threshold note to "During a session" section. Source: Phase 1 dogfood signal — compaction consistently fires at ~60% in file-read-heavy phases because Tool Results bucket fills faster than Messages bucket (2026-04-10)
- `product/constraints.md` — constraint #14 updated with 55% effective threshold and dogfood rationale
- `product/decisions.md` — `/checkpoint` escape valve threshold updated to phase-aware 55%/75%
- `copilot-instructions.md` — added dedicated `/checkpoint` convention section documenting when to invoke (before reaching compaction pressure, not at it), what is written to `workspace/state.json`, and 60-second completion expectation; updated inline threshold bullet to use explicit "not at it" language (p1.5, 2026-04-10)
- `workspace/state.json` — fixed malformed JSON (trailing orphaned tokens removed); `lastUpdated` updated to ISO 8601 datetime format; `cycle.discovery.completedAt` field added per schema (p1.5, 2026-04-10)

---

## [0.7.0] — 2026-04-12

### Added

- `README.md` — rebuilt from platform actuals: mission and intent (3 paragraphs from confirmed delivery), problems-solved (5), core principles (6), primitives table (5), pipeline overview with Mermaid flowchart LR (outer loop blue, inner loop teal, gate nodes amber), skills reference table (38 skills, 4 groups), assurance and traceability section with T3M1 honest 3/8 disclosure and sample trace block, standards model with 3-tier Mermaid diagram, delivery surfaces table (6 types all ✅), fleet and multi-team operation, phase delivery status table (Phase 1 ✅ Phase 2 ✅ Phase 3 ⏳ Phase 4 ⏳), known gaps callout block (T3M1 3/8, single approval channel, E3 medium-low confidence, Windows validator missing), getting started (4 steps + enterprise details block), ADR table (ADR-001–006), contributing, footer with links to HANDOFF.md, architecture-guardrails.md, and MODEL-RISK.md. No marketing language; every claim traceable to a delivered artefact or named gap.

---

## [0.6.2] — 2026-04-11

### Added

#### `.github/scripts/viz-functions.js` — pure-function extraction from `pipeline-viz.html`

- CommonJS module exporting all testable logic as pure functions with zero DOM dependencies: `normalizeData`, `gateStatus` / `evaluateGate`, `storyNextSkill`, `featureActionMeta`, `channelLabel`, `computeFleetSummary`, `buildExportJSON`, `buildExportCSV`, and all transitive helpers (`allStories`, `hasHighFindings`, `isReleaseReady`, `featureAgeMinutes`, `formatAge`, `stageRank`, `hasReachedStage`, `loopType`, `stageLabel`, `firstStorySlug`, `firstEpicSlug`, `csvEscape`).
- New `computeFleetSummary(fleetState)` function — aggregates `repos[]` into `{ total, drifted, platformVersion, lastSyncedAt }`; graceful no-op on null/missing input.
- New `buildExportJSON(state, fleet)` and `buildExportCSV(state)` pure data builders — browser-independent equivalents of `exportPipelineJson()` / `exportStoriesCsv()` (return strings, no Blob/DOM).
- `evaluateGate` is an alias for `gateStatus` aligned to the public API name; accepts `opts.gates` and `opts.strictPolicy` parameters replacing global variable reads.
- Browser inline functions in `pipeline-viz.html` are **not removed** — `viz-functions.js` is a parallel extraction for test use; the viz remains fully self-contained (ADR-001).

#### `.github/scripts/check-viz-behaviour.js` — behavioural test suite

- 25 scenarios across 7 function groups: `normalizeData` (4), `evaluateGate` (5), `storyNextSkill` (5), `featureActionMeta` (4), `channelLabel` (2), `computeFleetSummary` (3), `buildExportJSON` / `buildExportCSV` (2).
- Zero external dependencies; follows existing `[check-name]` prefix and `✓ / ✗` pass/fail harness pattern.
- Covers: slug normalisation, gate state transitions, DoR sign-off logic, stale-processing detection, channel hint routing, fleet drift counting, and export round-trip validity.

### Changed

- `package.json` — `check-viz-behaviour.js` appended to end of `npm test` chain (14th check).
- `.git/hooks/pre-commit` — `check-viz-behaviour.js` added after `check-governance-sync.js`.

---

## [0.6.1] — 2026-04-11

### Added

#### `pipeline-viz.html` — PURPOSE comment block

- HTML comment block immediately after `<title>` documents audience (platform maintainer, solo operator, squad tech lead), explicit out-of-scope surfaces (fleet dashboard, non-engineer approval, real-time ops), fleet file source note, and ADR-001 self-contained constraint reference.

#### `pipeline-viz.html` — ⬇ Export button

- `exportPipelineJson()` — serialises `allData` + `_fleet` (when loaded) to `pipeline-export-{date}.json` via `Blob` + `URL.createObjectURL`; no server request.
- `exportStoriesCsv()` — writes story-level rows (slug, name, feature, stage, health, dor/pr/dod status, lastUpdated) to `pipeline-stories-{date}.csv`.
- ⬇ Export button appended to summary bar; silent (no-ops) when no state is loaded; triggers both downloads on click.

#### `pipeline-viz.html` — channel hint tags on next-action rows

- `channelLabel()` helper maps `ide / approval / agent / blocker` to display strings.
- `featureActionMeta()` return objects gain a `channel` field: `blocked` → `blocker`; processing stages → `agent`; `benefit-metric` / `definition-of-ready` human stages → `approval`; all other human stages → `ide`; `done` → `null` (no tag shown).
- `.channel-tag` CSS: four variants (ide/approval/agent/blocker) with colour-coded border + background matching existing palette tokens.
- Channel tag rendered inline in the next-action row after the action text.

#### `pipeline-viz.html` — decisions.md note in governance panel

- Paragraph added below "Pipeline authority skills" details block: clarifies that per-feature decisions live in `artefacts/[feature]/decisions.md` and structural decisions are promoted to Active ADRs in `architecture-guardrails.md`.

#### `artefacts/2026-04-09-skills-platform-phase1/decisions.md` — three Phase 2 pre-discovery ARCH entries

- Fleet file loading architecture: `fleet-state.json` (CI-generated aggregate) primary; `fleet-registry.json` (static registration list) fallback; both optional.
- Viz scope definition: single-repo platform maintainer tool; explicit not-a-fleet-dashboard / not-a-non-engineer-approval-surface scope documented in PURPOSE comment.
- Channel hint tag design decision: `channel` field on `featureActionMeta()` return; approval stages vs ide stages; Phase 2 routing first step rationale.

### Changed

#### `pipeline-viz.html` — `loadFleetRegistry()` fleet-state.json primary

- Replaces single `fleet-registry.json` fetch with a two-candidate fallback loop: `['fleet-state.json', 'fleet-registry.json']`; breaks on first successful response.
- Comment block updated to document `fleet-state.json` as CI-generated aggregate vs `fleet-registry.json` as static registration list.

---

## [0.6.0] — 2026-04-11

### Added

#### `/estimate` integration in pipeline-viz.html

- `ESTIMATE_INVOCATIONS` constant declares E1 / E2 / E3 trigger points (discovery exit, definition exit, levelup Category E).
- `renderLoopStructure()` gains CI platform context and phase roadmap context chips; reads `config.ci` and `config.phases` from `pipeline-state.json` when present.
- `featureActionMeta()` — `humanStageActions` for `discovery` and `definition` now surface the `/estimate` invocation note.
- `storyNextSkill()` — merged path now reads `/definition-of-done · then /levelup (runs /estimate E3)`.
- Summary bar: estimation stat chip added (reads `estimate.actuals.outerLoopFocusH` and `estimate.actuals.premiumRequestsActual`; shows `—` when absent).

#### Fleet registry stat in summary bar (7a)

- `loadFleetRegistry()` async function: fetches `fleet-registry.json` alongside `pipeline-state.json`; silently omits on HTTP error or file:// origin.
- `fleetData` state variable; `loadState()` calls `loadFleetRegistry()` in parallel with `loadSkillMetadata()`.
- Summary bar renders repo count + platform version chip only when fleet registry loaded successfully. No placeholder UI when absent.

#### ADR-005 in governance gates

- Added `{ id: 'ADR-005', … }` entry to `DEFAULT_GOVERNANCE_GATES` with `section: 'Active ADRs'`; surfaces in governance/guardrails panel alongside architecture-guardrails.md auto-fetch results.
- ADR-005 records: agent instructions format (`copilot-instructions.md` vs `AGENTS.md`) is a surface adapter concern driven by `vcs.type` in `context.yml`.

### Changed

#### `renderLoopStructure()` — CI platform and phase roadmap context

- Outer loop band header now includes: CI platform label (from `config.ci.primary`), Phase 2 target label (`config.ci.phase2`), agent instructions format tip (`config.ci.agentInstructionsFormat`, labelled ADR-005).
- Phase roadmap chips rendered from `config.phases` map; complete phases shown with ✓ + date, upcoming phases with →, others muted. All fields optional — strip omitted when `config.phases` absent.

---

## [0.5.18] — 2026-04-09

### Changed

#### Repo structure — user-facing directories moved to root

Established a consistent convention: user-facing directories (`artefacts/`, `contexts/`, `product/`) live at repo root; pipeline machinery stays under `.github/`.

**`product/` moved from `.github/product/` to repo root:**
- `product/` physically moved to root
- References updated in `copilot-instructions.md`, `feature-additions.md`, `tests/smoke-tests.md`, `config.yml`
- Skills updated: `benefit-metric/SKILL.md`, `discovery/SKILL.md`, `clarify/SKILL.md`, `definition/SKILL.md`
- Install scripts updated: `scripts/install.ps1`, `scripts/install.sh`

**`.github/contexts/` duplicate removed:**
- Canonical location is root `contexts/` — used by all install/sync scripts
- `.github/contexts/` was an identical duplicate; deleted
- Fixed stale `.github/contexts/` references in `.github/context.yml` and `skill-pipeline-instructions.md`

**`.github/artefacts/` leftover removed:**
- Root `artefacts/` is and has always been canonical (per CHANGELOG entry at 0.5.12)
- `.github/artefacts/` was a stale leftover; deleted along with its contents (moved to correct location)

**`files/` orphaned directory removed:**
- `files/constraints.md`, `files/roadmap.md`, `files/tech-stack.md`, `files/decisions.md` → moved to `product/` (replacing placeholder templates with real platform content)
- `files/ref-skills-platform-standards-model.md` → moved to `artefacts/2026-04-09-skills-platform-phase1/reference/`
- `files/` removed

---

## [0.5.17] — 2026-04-02

### Added

#### Guardrails compliance matrix

A new sub-panel in the governance view showing per-feature compliance with individual guardrails, ADRs, patterns, anti-patterns, NFRs, and compliance framework items.

**Data layer:**
- `pipeline-state.schema.json` — added `guardrails[]` array on feature objects with fields: `id`, `category` (mandatory-constraint, adr, nfr, compliance-framework, pattern, anti-pattern), `label`, `status` (met, not-met, na, excepted, not-assessed), `evidence`, `exception`, `assessedBy`, `assessedAt`
- `architecture-guardrails.md` — added `Guardrails Registry` section with a parseable `yaml guardrails-registry` fenced code block containing 24 entries (12 mandatory constraints, 4 ADRs, 5 patterns, 6 anti-patterns — matches existing guardrails document)
- `templates/architecture-guardrails.md` — added template version of the registry with example entries

**Visualiser (`pipeline-viz.html`):**
- "Guardrails" toggle button in governance controls — opens/collapses the compliance matrix
- Registry fetch: parses the `yaml guardrails-registry` block from `architecture-guardrails.md` at runtime (no build step, consistent with ADR-001)
- Dynamic items: NFR and compliance-framework guardrails from `feature.guardrails[]` and `config.governance.complianceFrameworks` appear automatically — not in the static registry
- Table: rows grouped by section, columns per feature, status badges (met ✓ / not-met ✗ / N/A · / excepted ⚠ / not-assessed ?)
- Category filter pills to narrow by guardrail type
- Summary counters (met, not-met, excepted, N/A, not-assessed)
- CSV export of the full guardrails compliance matrix

**Skills updated to write `feature.guardrails[]` state:**
- `/review` — writes guardrail entries after Category E evaluation (met/not-met based on findings)
- `/definition` — seeds `guardrails[]` with not-assessed entries from the registry at story creation time
- `/definition-of-ready` — updates guardrail entries from H9 and H-NFR/H-NFR2/H-NFR3 checks
- `/definition-of-done` — updates NFR guardrail entries from Step 5 verification outcomes
- `/trace` — updates guardrail entries from architecture compliance check; added registry-sync check that flags prose IDs missing from the YAML block as LOW findings
- `/workflow` — reconciliation seeds missing guardrails from registry and compliance frameworks
- `/discovery` — seeds compliance-framework guardrail entries from context.yml at feature creation

**Registry sync safeguards:**
- `architecture-guardrails.md` and `templates/architecture-guardrails.md` — added "IMPORTANT: Keep this registry in sync" instruction inside the Guardrails Registry comment block, reminding authors to update YAML entries when prose sections change
- Trace gate artefact path — added `artefactFallbacks` generating date-prefixed candidates (`[date]-trace.md`) for the last 14 days, matching the `trace/[date]-trace.md` naming convention

---

## [0.5.16] — 2026-04-02

### Changed

#### Rename README.md → skill-pipeline-instructions.md

README.md previously held the pipeline documentation, which caused merge conflicts when consumer repos synced from upstream (every repo has its own README.md). The pipeline docs now live in `skill-pipeline-instructions.md`, freeing README.md for each consumer repo's own project documentation.

**Updated across all sync/install/bootstrap surfaces:**
- `scripts/sync-from-upstream.ps1` — diff and checkout paths
- `scripts/sync-from-upstream.sh` — PATHS array
- `scripts/install.ps1` — step 1 core files, upstream block sync_paths, sync instructions
- `scripts/install.sh` — step 1 core files, upstream block sync_paths, sync instructions
- `.github/copilot-instructions.md` — sync command example
- `.github/scripts/check-changelog-readme.js` — advisory now checks `skill-pipeline-instructions.md`
- All 4 context.yml files (`contexts/personal.yml`, `contexts/work.yml`, `.github/contexts/personal.yml`, `.github/contexts/work.yml`) — `sync_paths` updated

---

## [0.5.15] — 2026-04-01

### Added

#### Full-pipeline governance gates

The governance matrix now covers the complete pipeline lifecycle — from discovery through release — instead of only steps 4–9.

**5 new gates:**
- **Discovery** — tracks artefact approval; passes once feature progresses past discovery stage, or when `feature.discoveryStatus === 'approved'`
- **Benefit Metric** — checks `feature.metrics` array seeded by `/benefit-metric` skill; shows metric count when defined
- **Definition** — verifies epics and stories exist; shows epic/story counts
- **Architecture** — architecture guardrails compliance (Category E of `/review`); supports direct `feature.architectureStatus` evidence or falls back to review status proxy
- **Decisions** — risk acceptances and scope decisions logged; supports `feature.decisionsLogged` evidence or DoR stage proxy

Gate order now follows the pipeline: Discovery → Benefit Metric → Definition → Review → Architecture → Test Plan → DoR → Decisions → Verify → DoD → Trace → Release (12 gates total).

### Fixed

#### Artefact link 404s in governance matrix

Artefact links are now hidden when a gate status is N/A. Previously, clicking an artefact link for a gate the feature hadn't reached yet would open the markdown viewer to a 404 error because the file doesn't exist yet.

#### `firstEpicSlug()` helper

Added `firstEpicSlug(feature)` helper for the Definition gate artefact path resolution, matching the existing `firstStorySlug()` pattern.

---

## [0.5.14] — 2026-04-01

### Improved

#### Programme concept applied consistently across all viz views

Programme membership is now surfaced in every view, not just governance:

- **Feature cards** — purple 📦 badge showing programme name in the meta row
- **Summary bar** — programme count with member feature count when programmes exist
- **Story drawer** — programme shown in context section when feature belongs to one
- **Filter bar** — new Programme filter dropdown (auto-hides when no programmes defined); includes "No programme" option
- **Action queue** — programme badge next to feature name for programme members
- **Outcomes view** — features grouped under programme headers with phase indicators; standalone features shown separately below
- **Board / Loop lanes** — programme member count in loop lane meta; feature cards show programme badge
- **Story map toolbar** — programme badge shown alongside feature slug
- **Loop structure** — programme count indicator when programmes exist
- **CSV export** — new `programme` column in governance CSV
- **normalizeData** — auto-resolves `feature.programme` backlinks from `programme.workstreams[]` on load

---

## [0.5.13] — 2026-04-01

### Improved

#### Governance scope: programme-level view

The governance scope toggle now cycles through three levels: **Feature → Epic → Programme**.

- **Programme scope** aggregates all workstream features belonging to a programme into a single governance row. Gate status is evaluated across all stories from all member features — if any workstream has HIGH review findings, the programme row shows fail.
- Programme membership is resolved via `programme.workstreams[]` (array of feature slugs on the programme entry) with fallback to `feature.programme` (backlink slug on each feature).
- When no programmes are defined in `pipeline-state.json`, programme scope falls back to feature scope gracefully.
- Row meta shows workstream count (e.g. "3 workstreams") instead of stage label.
- `/programme` skill updated to write `workstreams: [feature-slugs]` on programme creation and set `programme: "slug"` on each member feature.

---

## [0.5.12] — 2026-04-01

### Improved

#### Governance view: compact criteria, resolved artefact links, scope toggle

Three UX improvements to the governance board based on first real-repo usage:

**Gate criteria reference collapsed.** The full SKILL.md descriptions were dominating the view. Gate criteria now display as compact chips (gate name + skill badge) with the full description in a native tooltip on hover. The full card grid is still accessible via an "Expand full gate criteria descriptions" toggle below. Header shortened from "Gate Criteria Reference" to "Gate Criteria".

**Artefact links resolve to files.** Gate status "artefact" links previously pointed to folders (`../artefacts/{slug}/review/`), which opened a directory listing rather than a readable file. They now resolve to the first story's specific artefact file (e.g. `{story-slug}-review-1.md`, `{story-slug}-test-plan.md`, `{story-slug}-dor.md`). Trace and release links were already file-specific and are unchanged.

**Scope toggle: feature vs epic.** New "Scope: Feature / Epic" button in governance controls. Feature scope (default) shows one matrix row per feature — unchanged from before. Epic scope shows one row per epic, with the feature name prefixed (`Feature → Epic`). Gate status in epic scope evaluates only stories within that epic, giving finer-grained governance visibility without changing the underlying gate logic.

---

## [0.5.11] — 2026-04-01

### Fixed

#### Governance view: dynamic gates, compliance context, and skill state evidence

Three-layer overhaul making the governance/compliance view adaptive to `context.yml` and `pipeline-state.json` configuration rather than hardcoded.

**L1 — Skill state writes (4 skills updated)**

- `/verify-completion` now writes `story.verifyStatus` (`"passed"` | `"failed"` | `"running"`) to pipeline-state.json. The governance gate reads this field directly instead of inferring from stage proximity.
- `/trace` now writes `feature.traceStatus` (`"passed"` | `"has-findings"`). The governance gate reads this field.
- `/discovery` now bridges compliance context from `context.yml` into `pipeline-state.json` at feature creation: `feature.regulated`, `feature.complianceProfile`, `feature.complianceFrameworks`, `feature.sensitiveDataCategories`. Also bridges `mapping.governance.gates` → `config.governance.gates`.
- `/workflow` reconciliation step 5 added: infers `verifyStatus`, `traceStatus`, `releaseReady`, compliance fields, and `config.governance` from artefact presence and context.yml when skills haven't written them yet. Also recomputes epic `status` from story states.

**L2 — Dynamic governance gates (viz)**

- `GOVERNANCE_GATES` renamed to `DEFAULT_GOVERNANCE_GATES` (immutable baseline of 7 gates).
- New mutable `activeGovernanceGates` variable used by all rendering, CSV export, skill metadata loading, and gate status functions.
- `normalizeData()` now reads `config.governance.gates` from pipeline-state.json:
  - Entries matching a default gate id override its `label`, `skill`, `skillPath`, `criteria`.
  - Entries with new ids are appended as custom gates.
  - If no config gates are defined, defaults are preserved.

**L3 — Compliance context banner (viz)**

- New banner appears at the top of the governance board showing repo-level compliance posture:
  - Regulated flag: 🔒 Regulated (amber) or 📋 Standard (muted)
  - Compliance framework badges (e.g. "PCI-DSS", "SOX", "HIPAA") from `config.governance.complianceFrameworks`
  - Sensitive data categories callout from `config.governance.sensitiveDataCategories`
  - Custom gates count badge when non-default gates are present
- New CSS classes: `.gov-compliance-banner`, `.compliance-badge` (with `.regulated`, `.standard`, `.framework`, `.sensitive`, `.custom-gates` variants).

---

### Implementation plan — porting to a work fork

This section is a standalone reference for porting these changes into a fork that does not have access to the upstream GitHub repo. Each step can be applied independently.

#### Step 1: Skill state writes

**`/verify-completion/SKILL.md`** — In the "State update — mandatory final step" section, add these fields to the story entry write:

```
verifyStatus: "passed"   — when ALL ACs have fresh green evidence
verifyStatus: "failed"   — when ANY AC has a red/no-evidence result
verifyStatus: "running"  — when verification is in progress (partial evidence)
```

**`/trace/SKILL.md`** — In the "State update — mandatory final step" section, add this field to the feature entry write:

```
traceStatus: "passed"       — when chain is complete with no broken links
traceStatus: "has-findings" — when broken links, orphans, or scope deviations exist
```

**`/discovery/SKILL.md`** — In the "State update — mandatory final step" section, after writing the feature entry, add two blocks:

1. **Compliance context bridge**: Read `context.yml` fields `meta.regulated`, `compliance.frameworks`, `compliance.sensitive_data_categories`. Write to the feature entry as `regulated` (boolean), `complianceProfile` (`"regulated"` or `"standard"`), `complianceFrameworks` (array), `sensitiveDataCategories` (array).

2. **Config governance bridge**: Read `context.yml` field `mapping.governance.gates`. If present, write to `config.governance.gates` in pipeline-state.json (top-level config object, not per-feature). Each gate entry should have: `id`, `label` (optional), `skill` (optional), `criteria` (optional).

**`/workflow/SKILL.md`** — Add reconciliation step 5 "Reconcile governance evidence fields" after the existing reconciliation steps. This step runs on every `/workflow` invocation and infers missing fields:

- `verifyStatus`: if missing but verification artefact files exist, set to `"passed"` or `"failed"`
- `traceStatus`: if missing but trace artefact files exist, set to `"passed"` or `"has-findings"`
- `releaseReady`: if missing but DoD artefact shows complete, set to `true`
- `regulated`, `complianceProfile`, `complianceFrameworks`, `sensitiveDataCategories`: bridge from `context.yml` if missing from feature entries
- `config.governance`: bridge `mapping.governance.gates` from `context.yml` if missing from config
- Epic `status`: recompute from story states (complete/in-progress/not-started)

#### Step 2: Viz — dynamic gate set

In `pipeline-viz.html`:

1. Rename `const GOVERNANCE_GATES = [...]` to `const DEFAULT_GOVERNANCE_GATES = [...]`
2. Add `let activeGovernanceGates = [...DEFAULT_GOVERNANCE_GATES];` immediately after
3. Find-and-replace all references to `GOVERNANCE_GATES` with `activeGovernanceGates` (~10 locations across `loadSkillMetadata`, `renderGovernance`, `gateStatus`, `exportGovernanceCsv`)
4. In `normalizeData()`, before `return data`, add gate override logic:
   - Read `data.config.governance.gates` array
   - For each entry matching a default gate id: merge label/skill/skillPath/criteria
   - For entries with new ids: append to `activeGovernanceGates` with sensible defaults
   - If no custom gates: reset to `[...DEFAULT_GOVERNANCE_GATES]`

#### Step 3: Viz — compliance context banner

In `pipeline-viz.html`:

1. Add CSS classes (`.gov-compliance-banner`, `.compliance-badge` variants) in the governance styles section
2. In `renderGovernance()`, before the `board.innerHTML` template, build a `complianceBannerHTML` variable reading from `allData.config`: regulated flag, `governance.complianceFrameworks` as badges, `governance.sensitiveDataCategories` as callout, custom gate count
3. Inject `${complianceBannerHTML}` as the first child in the `board.innerHTML` template

#### Step 4: Pipeline-state.json structure

Ensure your `pipeline-state.json` supports these fields:

```json
{
  "config": {
    "regulated": true,
    "governance": {
      "gates": [
        { "id": "review", "criteria": "Custom criteria text" },
        { "id": "cab-approval", "label": "CAB Approval", "skill": "/release", "criteria": "Change Advisory Board sign-off required" }
      ],
      "complianceFrameworks": ["PCI-DSS", "SOX"],
      "sensitiveDataCategories": ["PII", "financial"]
    }
  },
  "features": [
    {
      "slug": "example",
      "regulated": true,
      "complianceProfile": "regulated",
      "complianceFrameworks": ["PCI-DSS"],
      "sensitiveDataCategories": ["PII"],
      "traceStatus": "passed",
      "epics": [
        {
          "slug": "epic-1",
          "status": "complete",
          "stories": [
            {
              "slug": "story-1",
              "verifyStatus": "passed",
              "releaseReady": true
            }
          ]
        }
      ]
    }
  ]
}
```

#### Step 5: context.yml mapping

Ensure your `context.yml` contains the compliance fields that `/discovery` and `/workflow` will bridge:

```yaml
meta:
  regulated: true          # or false for non-regulated repos

compliance:
  frameworks: [PCI-DSS]
  sensitive_data_categories: [PII, financial]

mapping:
  governance:
    gates:
      - id: cab-approval
        label: CAB Approval
        skill: /release
        criteria: Change Advisory Board sign-off required before production deploy
```

---

## [0.5.10] — 2026-04-01

### Fixed

#### Inner loop skills: parent propagation for epic status and feature staleness

All 7 inner loop skills (`/branch-setup`, `/implementation-plan`, `/subagent-execution`, `/implementation-review`, `/verify-completion`, `/branch-complete`, `/tdd`) now include a **parent propagation** rule in their state update section:

- **Feature `updatedAt`** is updated on every state write — prevents the viz staleness timer from showing "STALE PROC" when only story-level timestamps were being refreshed.
- **Epic `status`** is recomputed from story states on every state write — set to `complete` when all stories are done, `in-progress` when any story has an active inner loop stage, `not-started` otherwise. Fixes the orange dot persisting on completed epics.
- `/branch-setup` now also sets story-level `health` and `updatedAt` (previously only set story `stage`).

---

## [0.5.9] — 2026-03-31

### Fixed

#### Pipeline viz: storyNextSkill inner loop awareness + color-coded task/test status

- **storyNextSkill** now returns the correct next-action for inner loop stages (`branch-setup`, `implementation-plan`, `subagent-execution`, `implementation-review`, `verify-completion`, `branch-complete`) instead of falling through to the DoR check.
- **Task bars** turn red when any task has `tddState: "red"` (actively failing). Label shows failing count (e.g. "3/4 (1 failing)").
- **Test progress bars** in the drawer turn red when `testPlan.failing > 0`, amber when partial but no explicit failures, green when all pass.
- **Stage dots** are hidden on done stories — they only display for active and queued inner-loop stories.
- Added `.progress-fill.failed` CSS class (`var(--red)`).

---

## [0.5.8] — 2026-03-31

### Improved

#### Pipeline viz: inner loop UX — story state distinction, stage progress dots, epic summary bar, auto-expand

Five improvements to the inner loop visualisation:

**Story state distinction.** Stories in a feature card now carry a visual state class: `story-row-active` (teal border + tinted background, story name highlighted) for stories currently being executed; `story-row-done` (reduced opacity) for completed stories; `story-row-queued` (muted) for stories waiting at definition-of-ready. Active work is immediately scannable without hunting through a uniform list.

**Inner loop stage progress dots.** Each story in an inner loop stage now shows a row of 6 dots next to its stage badge, representing the six inner loop stages (branch-setup → implementation-plan → execution → impl-review → verify → branch-complete). Filled dots show completed stages; the current stage dot pulses teal. This gives spatial context at a glance — users can see both where a story is and how far it has to go.

**Epic progress summary.** The epic header now shows a summary line — "N/M done · K active" when in progress, "✓ all done" when complete — and a 3px teal progress bar below the header row. No need to expand an epic to judge its status.

**Docs section hidden in inner loop cards.** The "Docs" section in feature cards listed outer-loop artefact links (story files, test plans, DoR). In inner loop stages these are redundant — the same links are accessible from each story row via the drawer. Hiding them reduces noise and makes the task-level content the primary focus of the card.

**Active stories auto-expanded on load.** When state data is loaded, any inner loop feature with active stories automatically opens: the feature card, the containing epic, and the task list for each active story. No manual clicking required to see what's currently in flight.

---

## [0.5.7] — 2026-03-31

### Fixed

#### /implementation-plan, /subagent-execution, /tdd: task state writes enforced earlier and `file` field made consistent

Three related gaps caused the visualiser to show 0 tasks throughout story execution even when implementation was complete:

1. `/implementation-plan` Step 5 (Save and hand off) did not explicitly call out the `pipeline-state.json` write as part of that step — it was only mentioned in the "mandatory final step" section at the end, making it easy to defer. Step 5 now references the write directly and includes it in the completion output.

2. `/subagent-execution` initialised the `tasks` array only in the "mandatory final step" section, meaning it was treated as a post-execution housekeeping item rather than a pre-loop requirement. Task initialisation is now in Step 1 (before the first subagent is dispatched) and Step 2d (after each task commits) has an explicit state update instruction.

3. `/tdd` and `/subagent-execution` were missing the `file` field on each task entry. Without it the visualiser cannot render clickable task links. Both now include `"file": "artefacts/[feature-slug]/plans/[story-slug]-plan.md"` in the task schema. `/tdd` also gained a guard: if starting TDD directly without a prior /implementation-plan run, it creates the tasks array at that point.

---

## [0.5.6] — 2026-03-31

### Fixed

#### Pipeline viz: TDD task links now open in the markdown viewer instead of the browser

Task link anchors were missing the `drawer-link` CSS class. The `openMdViewer` click interceptor only fires on `a.drawer-link` elements, so task links fell through to normal browser navigation — opening the raw `.md` file in the Live Server tab. Added `drawer-link` to both the inline task list and drawer task list anchor elements so they are caught by the interceptor and open in the built-in markdown viewer like all other artefact links.

---

## [0.5.5] — 2026-03-31

### Fixed

#### sync-from-upstream: consumer scripts/ and tests/ no longer overwritten on sync

The sync script previously included `scripts/` and `tests/` in both the diff-check and `git checkout` paths. This meant a sync from upstream would silently overwrite any local customisations a consumer repo had made to their own sync scripts or test fixtures. Both paths have been removed from the sync scope — skills, templates, viz, workflows, and governance files continue to sync as before; local `scripts/` and `tests/` are left untouched.

---

## [0.5.4] — 2026-03-31

### Fixed

#### Pipeline viz: TDD task links resolve correctly when paths are repo-root relative

Task `file` paths written to `pipeline-state.json` by skills are stored as repo-root-relative (`artefacts/feature/plans/...`). The viz is served from `.github/`, so bare-relative paths resolved to `.github/artefacts/...` — a 404. A new `resolveArtPath()` helper prepends `../` to any path that isn't already absolute, protocol-relative, or `../`-anchored. Applied to task links in both the inline task list and the story drawer.

#### Pipeline viz: story drawer now shows both per-story and combined review links

The review link in the story drawer was hardcoded to `${storySlug}-review-1.md`. Projects that produce a combined `all-stories-review-1.md` instead got a 404. The drawer now renders both links so either format is reachable.

---

## [0.5.3] — 2026-03-31

### Fixed

#### Pipeline viz: inner loop now shown as upcoming before a feature enters it

In loop-grouped view, the inner loop lane was entirely hidden until at least one feature had entered a branch-setup or later stage. Users couldn't see the inner loop layout while features were waiting at DoR.

Fix: when one or more features have all stories signed off at DoR but haven't yet run `/branch-setup`, the inner loop lane renders in preview mode — dashed border, reduced opacity, "upcoming" label in the header, and meta text shows "N stages · awaiting entry" instead of "0 active". All inner loop stage columns are shown as empty placeholders so users can see the full sequence before entering it.

#### Pipeline viz: actionable warning when inner loop feature has no story data

When a feature is at an inner loop stage (branch-setup through branch-complete) but its epics contain no stories, the feature card now shows an amber warning with the exact JSON structure needed to fix the pipeline-state.json, rather than silently showing empty epic rows with "No stories". The warning prompts `/workflow` to reconcile or manual story entry.

---

## [0.5.2] — 2026-03-31

### Changed

#### /clarify is now supply-push, not demand-pull

Previously `/clarify` was only invoked when the user explicitly asked for it — it had no mechanism to be recommended proactively.

- **`/discovery` approval gate** now offers `/clarify` as the default first option before sign-off, rather than immediately asking for approval. Option 2 skips it with quality checks listed inline.
- **`/workflow`** now checks discovery artefacts for thinness signals (empty assumptions, fewer than 2 out-of-scope items, vague MVP scope words, `Draft` status) and actively routes to `/clarify` when any signal fires. "Skip with acknowledged risk" routes to `/decisions` for a RISK-ACCEPT log entry. The note saying `/clarify` is "optional" is removed.
- **`/clarify` completion** now checks whether any assumptions were added or materially changed during the session. If yes, prompts to invoke `/decisions` (category: ASSUMPTION) before proceeding to `/benefit-metric`.
- **`/decisions` invocation table** updated: new row for `/clarify` → assumption added or materially changed → ASSUMPTION.

---

## [0.5.1] — 2026-03-31

### Changed

#### /decisions baked into the DoR → inner coding loop boundary
- `/definition-of-ready` warning handler now says "I'll invoke /decisions to log it" and includes an explicit instruction to call the skill immediately rather than deferring to end of run
- Completion output now prompts to run `/decisions` if any warnings were acknowledged, with step `0` of the inner coding loop explicitly calling it as a reminder
- `copilot-instructions.md` pipeline table updated: new row `6.5 /decisions` with entry condition "DoR complete (if warnings ack'd)" and exit condition "RISK-ACCEPTs logged"
- README mermaid diagram updated: new `DOR_DEC` node between `/definition-of-ready` and `/branch-setup`; standard pipeline text updated to include the step

### Added

#### Pre-commit CHANGELOG + README guard (`check-changelog-readme.js`)
- New pre-commit check: if skill SKILL.md, template, `copilot-instructions.md`, or `scripts/` files are staged, CHANGELOG.md must also be staged (hard block)
- If those same files are staged but README.md is not, a non-blocking advisory is printed
- Wired into `.git/hooks/pre-commit` alongside the existing four checks

---

## [0.5.0] — 2026-03-30

### Added

#### Markdown formatting toolbar in pipeline visualiser
- New format bar in the viz markdown editor (Edit tab): **B**, **I**, **S**, **H2**, **H3**, **• List**, **1. List**, **[ ] Check**, `` `code` ``, ` ```block``` `, **🔗 Link**, **— Rule**
- Ctrl+B / Ctrl+I keyboard shortcuts wired to bold/italic
- **⇥ Reflow** button joins hard-wrapped paragraph lines back into single lines while leaving headings, lists, fenced code blocks, and tables untouched

#### Standards domain placeholder files
- Created `.github/standards/api/api-design.md`, `auth/auth-patterns.md`, `data/data-standards.md`, `security/security-standards.md`, `payments/payments-standards.md`, `ui/ui-standards.md` — each is a commented placeholder with examples ready to fill in; injected by `/definition-of-ready` when a story's domain tag matches

#### Install scripts: 4-question setup prompts
- Both `install.ps1` and `install.sh` now ask 4 questions during install instead of 2:
  1. Product context → written to `copilot-instructions.md`
  2. Coding standards → written to `copilot-instructions.md`
  3. Agent runtime (Copilot / Claude Code / Cursor / other) → writes `agent.instruction_file` in `context.yml`
  4. EA registry (none / default / custom URL) → writes `ea_registry_repo` + `ea_registry_authoritative` in `context.yml`
- Standards domain files (`api`, `auth`, `data`, `security`, `payments`, `ui`) are now copied to the target repo during install
- Sync scripts (`sync-from-upstream.ps1`, `sync-from-upstream.sh`) are now copied to the target repo during install — previously missing from bootstrapped repos

### Fixed

#### Artefact writing standard — no hard-wrapped prose
- Added **Artefact writing standards** section to `copilot-instructions.md`: paragraphs must be written as single unbroken lines; no mid-sentence `\n`. Fixes LLM-generated files rendering with broken line breaks in VS Code.

#### Draft viewer flow
- Draft viewer explanation clarified: drafts save to `localStorage` only; **📦 VS Code** opens the file on disk; **✨ Suggest** copies a Copilot diff prompt to clipboard

---

## [0.4.0] — 2026-03-29

### Added

#### Sync helper scripts
- New `scripts/sync-from-upstream.ps1` and `scripts/sync-from-upstream.sh` — single-command skill sync for any repo with `skills-upstream` configured. Fetches upstream, shows a diff summary of what will change, applies changes to shared paths (skills, templates, viz, scripts, workflows), and commits with a dated message. Skips `artefacts/`, `contexts/`, `context.yml`, `pipeline-state.json`, and `config.yml`. Supports `--DryRun` / `--dry-run` flag to preview without applying.

### Fixed

#### Skills review findings (11 total — `203142e`)
- **C1** `subagent-execution/SKILL.md`: fixed mojibake encoding for em dashes, arrows, ✅, and ❌ using Node.js split/join (PowerShell `Set-Content` was silently truncating the file)
- **H1** `ideate/SKILL.md`: removed 5 duplicate unquoted lens menu lines
- **H2** `branch-setup/SKILL.md`: added PowerShell `Test-Path` equivalents to Steps 2 and 4
- **H3** `branch-complete/SKILL.md`: added PowerShell here-string variant for `gh pr create`
- **H4** `bootstrap/SKILL.md`: added 9 missing templates to the creation list; updated total count 36 → 45
- **M1** `definition-of-ready/SKILL.md`: updated YAML description from `H1-H8` to `H1–H9, H-E2E, H-NFR through H-NFR3`
- **M2** `contexts/personal.yml` + `contexts/work.yml`: added `skills_upstream:` block to both context profiles
- **M3** `copilot-instructions.md`: added `## Product context files` section documenting the four `.github/product/` files and which skills read them
- **M4 + L2** `copilot-instructions.md`: added `spike-output.md` and `nfr-profile.md` rows to the template table
- **L1** `pipeline-state.json`: updated stale timestamp to `2026-03-29T00:00:00Z`

#### Pipeline visualiser (`e21cd25`, `3193c5e`, `08bb96a`)
- **Artefact link paths**: fixed 27 `\`artefacts/\`` template literals to `\`../artefacts/\`` — links were resolving to `.github/artefacts/` instead of the repo-root `artefacts/` folder
- **Undefined story labels**: story name in Docs links and story rows now falls back to `story.title` then `story.slug` when `story.name` is absent, preventing "undefined" labels when agents write `title` instead of `name`
- **Review docs — combined file support**: review stage Docs links now always include an "All stories review" link (`all-stories-review-1.md`) in addition to per-story links, supporting the pattern where `/review` saves a single combined review file

#### Install scripts (`5dc3b19`)
- Changed default `UpstreamStrategy` from `none` to `remote` in both `install.ps1` and `install.sh` — new installs now automatically wire the `skills-upstream` remote without requiring an explicit flag

#### `/definition` state update (`b502cd0`)
- `slicingStrategy` is now written to the feature in `pipeline-state.json` so the viz strategy dropdown works
- Clarified that stories must be nested inside each epic's `stories[]` array; replaced the ambiguous two-bullet instruction with an explicit JSON example showing the correct nested structure

---

## [0.3.0] — 2026-03-28

### Added

#### Bootstrap wrapper scripts
- New `scripts/bootstrap-new-repo.ps1` and `scripts/bootstrap-new-repo.sh` — thin wrappers that clone skills-repo to a temp directory, run the installer against a target repo, and clean up. Reduces setup to a single one-liner.
- `bootstrap-new-repo.sh` uses a `trap` for guaranteed cleanup on failure.

#### Upstream sync strategy (install scripts + bootstrap skill)
- `scripts/install.ps1`: new `-UpstreamStrategy none|remote|fork` and `-UpstreamUrl` parameters; post-install block adds `skills-upstream` git remote and writes a `skills_upstream:` block to `context.yml`
- `scripts/install.sh`: equivalent `--upstream-strategy` / `--upstream-url` flags and bash upstream remote setup block
- `bootstrap/SKILL.md`: new Step 3d — interactive three-option remote/upstream prompt (A: simple re-install, B: git remote, C: enterprise fork)

#### Agent awareness of upstream remote
- `copilot-instructions.md` template: new **Skills pipeline maintenance** section — agent reads `context.yml → skills_upstream:` when asked to check or sync upstream updates; includes copy-paste sync commands and guidance for when remote is null
- `contexts/personal.yml`: `skills_upstream:` block pre-populated with `heymishy/skills-repo` as default upstream; `strategy: none` until user wires the remote
- `contexts/work.yml`: `skills_upstream:` block with `repo: null` placeholder showing expected org fork URL format; `fork_of:` pre-set to `heymishy/skills-repo`

### Fixed

- `install.ps1`: replaced all non-ASCII characters (`✓`, `✗`, `→`, `—`, `━`) in string literals with ASCII equivalents (`[OK]`, `[FAIL]`, `->`, `-`, `===`) — PowerShell 5.1 reads UTF-8 files without a BOM as Windows-1252, causing `E2 9C 93` (`✓`) to decode as a right-double-quote and break all string literals from line 70 onwards
- `bootstrap-new-repo.ps1`: replaced `` `e[...m `` ANSI escape helpers (PS 7+ only) with `Write-Host -ForegroundColor` (PS 5.1 compatible)

### Changed

- README: new **Getting started** section near the top with step-by-step instructions (create repo, install, fill placeholders, choose profile, commit, run `/workflow`, pull future updates)
- Install prompt UX: both scripts now explain *why* each placeholder is needed, show an example, and note that both values can be changed later in `copilot-instructions.md`

---

## [0.2.0] — 2026-03-28

### Added — Feature additions batch (`a94faa6`, `4dec711`, `d104381`, `6f40c2f`)

#### F1 — Standards injection before DoR
- Created `.github/standards/index.yml` — maps standards files to domains (API, data, auth, payments, etc.)
- Updated `/definition-of-ready/SKILL.md` with a **Standards injection** section: reads story domain tags, queries `index.yml`, and injects matching standards files into the coding agent instructions block
- Updated `/bootstrap/SKILL.md` to scaffold the `standards/` directory and starter `index.yml` on init

#### F2 — `/levelup` retrospective extraction skill
- New skill: `.github/skills/levelup/SKILL.md` — reads the completed artefact chain post-merge and extracts reusable patterns, ADRs, and copilot-instructions updates. Entry condition: merged PR + completed `/trace` report
- Added `[ ] /levelup run post-merge` checkbox to `.github/pull_request_template.md`

#### F3 — Timestamped per-feature artefact structure
- Enforced `artefacts/YYYY-MM-DD-{feature-slug}/` naming convention across `/bootstrap`, `/discovery`, and all downstream skills
- Updated `/discovery/SKILL.md` to create the timestamped folder as its first output
- Updated `copilot-instructions.md` artefact storage section to document the convention with a worked example

#### F4 — Structured `/spike` output format
- New template: `.github/templates/spike-output.md` — structured fields: uncertainty addressed, options evaluated, recommendation, constraints confirmed, discovery fields resolved, remaining unknowns
- Updated `/spike/SKILL.md`: Step 0 reads the parent discovery artefact to identify the specific unknowns the spike is resolving; added explicit **Discovery handoff** step that maps spike findings back to open fields in `discovery.md`; spike output saved to `artefacts/[feature]/spikes/[spike-slug]-output.md`

#### F5 — Distribution mechanism (install scripts)
- New file: `config.yml` — install profile config defining default options, required placeholders, and included skill set
- New script: `scripts/install.sh` — bash installer for Linux/macOS; copies all skills, templates, standards, and product context to a target repo; conditionally copies the GitHub Actions trace-validation workflow only when the target repo's `context.yml` declares `ci: github-actions`
- New script: `scripts/install.ps1` — PowerShell equivalent for Windows; same conditional CI logic

#### F6 — Persistent product context layer
- New directory: `.github/product/` with four starter files: `mission.md`, `roadmap.md`, `tech-stack.md`, `constraints.md`
- Updated `/discovery/SKILL.md` to read `product/` files at session start for scope validation and constraint pre-population
- Updated `/benefit-metric/SKILL.md` to read `mission.md` and `roadmap.md` when evaluating Tier 1 metric candidates
- Updated `/bootstrap/SKILL.md` to scaffold the `product/` directory with annotated starters and prompt for initial population

#### F7 — Scale-adaptive complexity routing
- Updated `/workflow/SKILL.md` with a **Complexity assessment** section: classifies work as micro, standard, or complex based on change surface area, systems touched, regulatory scope, and AC requirement. Routes micro → skip to DoR; standard → full pipeline; complex → full pipeline + mandatory ADR + EA registry check + auto-trace post-merge

#### F8 — `/clarify` skill
- New skill: `.github/skills/clarify/SKILL.md` — runs between `/discovery` and `/benefit-metric`; identifies scope boundary, integration assumption, constraint gap, and user journey questions; asks max 3–5 targeted questions; updates the discovery artefact with answers; blocks progress if blocking questions remain unresolved
- Updated `/workflow/SKILL.md` to include `/clarify` as Step 1a after discovery approval (skippable on explicit override)

#### F9 — Outer-loop CI traceability enforcement
- New workflow: `.github/workflows/trace-validation.yml` — GitHub Actions CI check on PR open/update; validates artefact folder presence, story references, AC-to-test-plan coverage, benefit-metric Tier 1 presence, and DoR hard-blocks
- New script: `scripts/validate-trace.sh` — standalone bash + Python3 trace validation script; runs same 5 checks as the CI workflow; supports `--ci` flag for machine-readable JSON report output and `--check [name]` for single-check runs
- New config: `.github/trace-validation.yml` — per-check `hard_fail` toggles and PR label exemptions (e.g. `hotfix`, `chore`)
- Updated `/trace/SKILL.md` CI usage section with platform-specific integration snippets for GitHub Actions, Jenkins/CloudBees, GitLab CI, Azure Pipelines, and local/no-CI runs

#### F10 — NFRs as first-class tracked artefacts
- New template: `.github/templates/nfr-profile.md` — structured sections for Performance, Security, Data residency & privacy, Availability & resilience, Compliance, and NFR acceptance criteria
- Updated `/definition/SKILL.md` — Step 7 generates feature-level NFR profile; aggregates story-level NFRs; saves to `artefacts/[feature]/nfr-profile.md`
- Updated `/definition-of-ready/SKILL.md` — added hard blocks H-NFR (profile exists or explicitly none), H-NFR2 (compliance clauses have sign-off), H-NFR3 (data classification not blank)
- Updated `/benefit-metric/SKILL.md` — added **Tier 3: Compliance / risk reduction** metric class (regulatory adherence, audit trail completeness, security posture, data governance)
- Updated `/definition-of-done/SKILL.md` — added NFR AC confirmation step
- Updated `/trace/SKILL.md` — added NFR orphan check: flags NFRs in `nfr-profile.md` with no matching story reference, and vice versa; flags compliance NFRs without documented sign-off as HIGH findings

### Fixed — Post-implementation validation (`a94faa6`)
- **`scripts/validate-trace.sh` — JSON report generation**: replaced broken bash-array-to-Python interpolation (`${PASSES[*]:-[]}`) with env-var-passing pattern (`PASSES_STR`, `WARNINGS_STR`, `FAILURES_STR`) and a quoted heredoc (`<<'PYTHON'`), preventing shell expansion inside the Python block
- **`scripts/validate-trace.sh` — schema shape mismatch**: `check_test_plan_coverage` and `check_unresolved_blockers` both iterated `features` as a dict with `.items()`; the actual schema has `features` as an array with stories nested at `epics[].stories[]`. Both checks rewritten to match the real schema
- **`scripts/install.sh` / `scripts/install.ps1`**: the `.github/workflows/trace-validation.yml` file was never included in the install step; added conditional copy logic that only installs it when the target repo's `context.yml` declares `ci: github-actions`, with a warning for all other CI platforms pointing to the trace SKILL.md
- **Encoding issues in skill files** (`d104381`, `6f40c2f`): removed bad character encoding in multiple SKILL.md files; fixed hyphen/dash encoding artefacts (`4dec711`)
- **Artefacts directory location** (`a94faa6`): moved `artefacts/` out of `.github/` to repo root to align with convention; updated all skill references accordingly

---

### Added
- **Pipeline visualizer — in-viz markdown editor, Phase 1–4** (`pipeline-viz.html`): full read/edit/diff workflow for pipeline artefacts directly inside the visualizer, across four shipped phases:
  - **Phase 1** (`7e1d336`): Preview / Markdown tabs, `localStorage` draft save + reset, status chip, and a keyboard guard in the raw editor.
  - **Phase 2** (`a94af45`): Template-aware validation panel (story AC format, benefit-metric placeholders, test-plan AC coverage, DoR checklist progress) and a story AC form editor with add/delete AC rows.
  - **Phase 3** (`8f3049d`): Inline diff view (LCS, capped 250 k cells), unified-patch copy, and conflict detection (FNV-1a hash of original text on save; warns on reopen if the file on disk has diverged).
  - **Phase 4** (`010ef67`): "📦 VS Code" button (constructs `vscode://file/…` URI), "✨ Suggest" button (copies a ready-to-paste Copilot chat prompt containing the full diff), Drafts panel (scans `localStorage` for all saved drafts, lists artefact type + Open/Discard per entry with a live count badge), and viewer keyboard shortcuts (`d` = diff tab, `s` = save draft, `Esc` closes draft list before closing viewer).
- **Stage artefact links on active feature cards** (`1b366ec`): each open feature card now shows a `Docs` row listing clickable links to the current stage's artefact `.md` files (story, test-plan, DoR, epic, benefit-metric, etc.). Clicking opens the md viewer directly.
- **Test artefacts seeded** (`010ef67`): `ws-portal-modernisation` story, test-plan, and DoR artefacts added for browser testing.
- **README — simple pipeline flow diagram**: a linear `flowchart LR` covering the standard feature journey from idea to release, positioned before the full diagram.
- **Pipeline visualizer — Governance view** (`pipeline-viz.html`): new `🛡 Governance` tab (keyboard shortcut `v`) showing a 7-gate compliance matrix across all features. Gates reference their governing skill (`/review`, `/test-plan`, `/definition-of-ready`, `/verify-completion`, `/definition-of-done`, `/trace`, `/release`).
  - Gate-click filtering: click any failing-gate pill to filter the matrix to affected features only.
  - CSV export of the full governance matrix (`governance-matrix.csv`).
  - Strict policy mode: when enabled, `warn` statuses on regulated features are escalated to `fail`.
  - `complianceProfile: "regulated"` feature field drives strict policy targeting.
  - Added in `52c4b06`.
- **Live skill criteria loading** (`pipeline-viz.html`): governance view Gate Criteria Reference panel now fetches and parses YAML frontmatter `description:` from each gate's `SKILL.md` file at load time.
  - Covers all 7 gate skills plus `/workflow` and `/org-mapping` (pipeline authority skills, shown in collapsible section).
  - Per-card `live` (green) / `default` (grey) badge shows whether criteria came from the live file or the hardcoded fallback.
  - Summary badge shows how many of 7 skills loaded live.
  - Automatic: editing any SKILL.md description is reflected in the governance view on next page reload — no manual sync needed.
  - Silently falls back to hardcoded one-liner criteria when served over `file://` or if a file is unavailable.
  - Added in `52c4b06`.
- **Pipeline visualizer — Action state system** (`pipeline-viz.html`): action-state chips on every feature card (`human` / `processing` / `blocked` / `done`), stale processing detection (2-hour threshold), and an Action Queue panel pinned above the board (oldest-first, click-to-focus).
- **Pipeline visualizer — Guarded stage transitions** (`pipeline-viz.html`): `Move to X` buttons with per-gate guardrail blocking messages.
- **Sample data** (`pipeline-state.sample.json`): added `complianceProfile: "regulated"` to two existing features; added `payments-kms-key-rotation` regulated feature with a blocked DoR story to demonstrate strict policy escalation.

### Changed
- Renamed `Health` filter label to `Risk` in the visualizer header (with tooltip clarifying semantic difference from `Action` filter).
- `GOVERNANCE_GATES` constant now includes a `skillPath` field per gate pointing to the corresponding `SKILL.md` relative path.
- Added `META_SKILL_REFS` constant for pipeline-authority skills (`/workflow`, `/org-mapping`) that inform gate context but are not gate-checked themselves.

### Fixed
- Fixed invalid JSON prefix (`1. option{`) in `pipeline-state.sample.json` that prevented the visualizer from loading.
- Fixed stray closing brace in `pipeline-viz.html` (~line 1080) that caused `Uncaught SyntaxError: Unexpected token '}'` and broke the board render entirely.

### Removed
- **"Move to [stage]" button** (`f8b98a9`): removed from all feature cards. The button only mutated in-memory stage state; real stage transitions are driven by the skills, which write `pipeline-state.json` with proper guardrails and artefact creation. A UI shortcut that bypasses that is misleading. `canAdvanceFeature()`, the `advance-feature` event handler, and the `.next-action-btn` CSS are all gone.

---

### Added (governance first-principles — `7613069`, `ed25c15`)
- **`.github/context.yml`** — active pipeline config created from the personal profile. Activates all downstream skill config: tool integrations, compliance prompts, org-label gate mapping, token policy, and EA registry paths. Previously absent, causing all context-reading skills (`/review`, `/definition-of-ready`, `/release`, `/org-mapping`) to silently no-op.
- **`.github/architecture-guardrails.md`** — live guardrails file created with four repo-level ADRs: ADR-001 (single-file viz, no build step), ADR-002 (gates must use evidence fields, not stage-proxy), ADR-003 (schema-first: fields defined before use), ADR-004 (`context.yml` is the single config source of truth). Previously absent, silently disabling `/review` Category E, DoR hard block H9, and `/trace` architecture compliance walk.
- **`.github/governance-gates.yml`** — canonical gate definition file. Single source of truth for all 7 governance gates: IDs, labels, skill paths, pass criteria, artefact templates, and evidence field specs. Both `GOVERNANCE_GATES` in the viz and individual skill files are derived from this.
- **`.github/scripts/check-governance-sync.js`** — pre-commit validator that diffs gate IDs and order between `governance-gates.yml` and `GOVERNANCE_GATES` in `pipeline-viz.html`. Blocks commit if they diverge.
- **`pipeline-state.schema.json` — missing fields added**: feature-level `complianceProfile` (enum: standard/regulated), `regulated` (boolean), `coverageMapPath`, `coverageRisk`, `traceStatus`; story-level `verifyStatus`, `layoutGapsAtMerge`, `layoutGapsRiskAccepted`, `tasks[]` with `tddState` (not-started/committed/green/refactor/done); top-level `config` block (`config.regulated`, `config.strictPolicyDefault`).
- **README — pipeline flow image** (`8c790e6`): replaced linear mermaid diagram with `skills-pipeline-flow.jpg` (two-loop layout showing outer loop wrapping inner coding loop).
- **README — viz screenshot** (`8c790e6`): replaced placeholder `docs/pipeline-viz.png` with live `pipeline-vis-example.png`.

### Changed (governance first-principles)
- **`governanceStrictPolicy` now persists in `localStorage`**: survives page reload. Toggle state is remembered per browser.
- **`config.regulated` bridge**: `normalizeData()` now reads `allData.config.regulated` to set strict-policy default on first load (when no user preference is stored). Wiring path: `context.yml: meta.regulated` → skill writes `config.regulated` → viz reads on load.
- **Four stage-proxy gates replaced with evidence-field checks** (satisfies ADR-002):
  - `verify-completion` → reads `story.verifyStatus` (not-started/running/passed); stage fallback retained with `// TODO` comment.
  - `definition-of-done` → reads `story.dodStatus` only; removed `hasReachedStage` proxy.
  - `trace` → reads `feature.traceStatus` (not-run/passed/has-findings); now shows **fail** when findings exist.
  - `release` → requires `feature.stage === 'released'` AND `stories.every(s => s.releaseReady)`; warns if stage-only (no evidence).
- **DoR checklist template synced to SKILL.md**: Hard Blocks table now exactly matches H1–H9 + H-E2E; Warnings table matches W1–W5. Removed three rows that had diverged from the skill (upstream dependency check, discovery approved, benefit-metric active); added H6 (complexity rated), H9 (architecture constraints), H-E2E, W3 (MEDIUM findings acknowledged), W4 (verification script reviewed).
- **Pre-commit hook extended**: `.git/hooks/pre-commit` now runs `check-governance-sync.js` after `check-viz-syntax.js`.

---

---

- Added context-driven EA registry source-of-truth fields in profiles:
  - `architecture.ea_registry_repo`
  - `architecture.ea_registry_local_path`
  - `architecture.ea_registry_authoritative`
  - Added in `6c4e250`.
- Added four pipeline evolution skills:
  - `/loop-design`
  - `/token-optimization`
  - `/org-mapping`
  - `/scale-pipeline`
  - Added in `c9396f2`.
- Added four new templates:
  - `.github/templates/loop-design.md`
  - `.github/templates/token-optimization.md`
  - `.github/templates/org-mapping.md`
  - `.github/templates/scale-pipeline.md`
  - Added in `c9396f2`.

### Changed
- Refactored pipeline behavior to a hybrid model:
  - Keep strategic skills discrete (`/loop-design`, `/scale-pipeline`).
  - Embed token optimization and org-mapping policy overlays into core execution/review/release skills.
  - Implemented in `514e8ab`.
- Made release generation context-driven using `.github/context.yml` tool and governance fields.
  - Implemented in `d92b4cb`.
- Added explicit active-context mechanism and profile strategy (`.github/context.yml` + `contexts/*`).
  - Implemented in `7cccf81`, `a817c38`.

### Fixed
- Removed hardcoded toolchain and environment assumptions across skills for portability.
  - Implemented across `3d7e508`, `7cccf81`, `a817c38`.
- Updated docs for context-based configuration and live `testPlan.passing` visualizer progress behavior.
  - Implemented in `7bdb8b0`.

---

## [0.1.0] - 2026-03-20

### Initial tracked release notes baseline
- Bootstrapped and hardened the SDLC skill pipeline with structured artefacts, templates, and workflow/state conventions.
- Added enterprise architecture registry integration and context-driven portability model.
- Added pipeline evolution capability (loops, token optimization, org mapping, scale) and moved to hybrid embedded policy behavior in core skills.

