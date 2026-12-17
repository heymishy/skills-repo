# Implementation plan: gac-s3, the gate detail panel

**Story:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s3.md`
**Test plan:** `artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s3-test-plan.md`
**Contract:** `artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s3-dor-contract.md`
**Branch:** `feature/gac-s3` (worktree `.worktrees/gac-s3`, from origin/master with gac-s1 and gac-s2 merged)

## File map

| File | Change | Responsibility |
|------|--------|----------------|
| `src/web-ui/modules/rule-file-reader.js` | new | Builds the list of files the check list cites; returns the text of one of them, with a version (hash), and refuses everything else |
| `src/web-ui/modules/gates-panel.js` | new | Gate ids, the data for one gate's panel (what it tests, platform default, reliability, old results, rule files) and its HTML |
| `src/web-ui/routes/gates.js` | edit | `?gate=` selects a gate; diagram gate links point at `/gates?gate=<id>`; the panel and "gate not found"; Escape handler; `GET /gates/rule-file` handler |
| `src/web-ui/routes/journey.js` | edit | The failed definition of ready result carries a link to its gate (JSON field; a link in the page when the browser asked for HTML) |
| `src/web-ui/server.js` | edit | Mounts `GET /gates/rule-file` behind `authGuard` |
| `Dockerfile` | edit | Copies `workspace/experiments/` into the image so old results can be read |
| `tests/e2e/capability-matrix.json` | edit | Registers the new spec |
| `tests/check-gac-s3-gate-panel.js` | new | Unit and integration tests |
| `tests/e2e/gac-s3-gate-panel.spec.js` | new | Browser tests |

`gates-svg.js` and `gates-picture.js` are not in the contract and are not changed. The gate links in the diagram are rewritten in `routes/gates.js` (a string replace on the two known attributes of `<a class="gv-gate">`); the gate id is `<stage key>-<kind>`, for example `definition-of-ready-rule` and `definition-of-ready-ai`, built from the picture.

## Honesty rules

- The panel shows only what `governance/check-list.json` says: the names and notes of the entries of the gate and of its stage's checks of the same kind, how each is enforced, and the files the entries cite. It invents no figure.
- Reliability: every gate says "Not measured" because the list records no evaluation. Old results are read from `workspace/experiments/*/manifest.md` (experiment id, models compared, created date, status as written) for the skill the gate belongs to, only where the manifest status is complete, and are always labelled "Old result, not current". No score is quoted.
- Platform default: the checks as listed and where code enforces them. The list records no adjustable setting, so the panel says editing is not built.
- Rule files: the allowlist is built from every file the list cites (`source.file`, `enforcedBy[].file`, `codeCheck.file`, `ci.workflow`, `ci.evidence[].file`). A request is served only when its path is exactly one of those strings and resolves inside the repository root. Everything else is 400. A listed file missing from the deployment gets a 404 page that says so.
- Organisation rule files are gac-s10, not here.

## Where a gate result is shown in the web interface (traced before adding a link)

1. `src/web-ui/routes/journey.js`, `handlePostGateConfirm`: definition of ready validation failure, 422 JSON `{error:'validation-failed', exitCode, detail}`. A person reaches this as raw JSON after the gate-confirm form post.
2. `src/web-ui/routes/products.js`, `handlePostBoardAdvance`: relays that same 422 body unchanged to the board.
3. `src/web-ui/views/kanban-view.js`: shows it as an alert "Advance failed: <detail> (exit code N)" and a card marked "Advance failed".
4. `src/web-ui/routes/skills.js` / `public/approval-modal.js`: the sign-off flow shows only the sign-off route's own error, not a gate result.
5. The guardrail and pipeline-state writers (`pipeline-state-writer.js`, `pipeline-state-github-writer.js`) call `advance`, which validates field values and is not a gate.

Only item 1 is in the contract's touch points. The link is added there: the 422 body carries `gateUrl` and `gateName`, and a browser that asks for HTML gets a page with the link. Items 2 and 3 pass the body through, so `gateUrl` reaches the board's response, but showing a clickable link in the board needs `products.js` and `kanban-view.js`, which are outside the contract: reported, not changed.

## Tasks (each: failing test, run, minimal code, run, commit)

1. **Rule file reader (AC7).** Tests: the allowlist holds exactly the files the list cites; a listed file returns its text, its relative path and a sha-256 version; an unlisted existing file, `..` paths, encoded `..`, double encoded, absolute paths, backslashes, NUL, a directory, a non-string and a missing parameter are all refused with 400 and nothing is read; a listed file that is not on disk gives 404; a symlink out of the root is refused. Code: `createRuleFileReader({ repoRoot, list })`.
2. **Panel data and HTML (AC1, AC5).** Tests: gate ids built from the picture; a rule gate and an AI gate each give what it tests, platform default, reliability and rule file links; with no experiment the reliability reads "Not measured"; an old result is labelled old with model and date from the manifest and not shown as current; only complete manifests for the gate's own skill are used; all text from the list and manifests is escaped; unknown gate is not found. Code: `gateIds`, `buildPanel`, `renderPanel`, `readExperiments`.
3. **The route (AC2, AC3, AC4, AC7).** Tests: `?gate=<id>` marks that gate selected (`aria-current`) and holds its panel; unknown and hostile ids give 200, nothing selected, "Gate not found" and no reflected markup; the panel is a labelled region with a heading; the diagram gate links carry the id; the rule file route shows escaped text and a version inside the shell, 400 for unlisted and traversal paths, 404 for missing. Code: edits to `routes/gates.js`.
4. **Wiring and image (AC7, NFR security).** Tests: `server.js` mounts `/gates/rule-file` behind `authGuard` (signed out is redirected); the Dockerfile copies `workspace/experiments/`; every file the list cites exists in the repository, and the ones the image leaves out (`scripts/`, `.github/scripts/` by `.dockerignore`) are listed by the test so a change is noticed. Code: `server.js`, `Dockerfile`.
5. **The link from a failed definition of ready (AC6).** Tests: the 422 body holds `gateUrl` for a gate that exists in the list and selecting it opens that gate; a browser asking for HTML gets a page with the link and the escaped detail. Code: `routes/journey.js`.
6. **Browser tests (AC4, AC6, NFR).** Spec: open `/gates?gate=...`, panel visible; keyboard Escape closes and focus returns to the gate; clicking a gate shows the panel in under 1 second; the rule file link shows text inside the view; the link from a gate result lands on the selected gate; widths 390 and 1100 without sideways scroll. Register the spec in `capability-matrix.json`.
7. **Checks.** `scripts/check-gate-list.js`, `scripts/check-pipeline-state-integrity.js`, `scripts/ci-lint.js`, `node scripts/check-design-tokens.js <file> --base origin/master` on each touched source file, and the existing tests that read what changed (`tests/check-gac-s2-gates-view.js`, the capability matrix check, the journey gate-confirm tests, the board advance tests).

## Not in this story

Editing settings, new evaluation runs, organisation rule files (gac-s10), read-only access for outsiders.
