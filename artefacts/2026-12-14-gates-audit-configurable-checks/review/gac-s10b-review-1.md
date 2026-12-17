# Review Report: Read an organisation's rule file through the product repository connection and record which rules were applied — Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b.md`
**Date:** 2026-12-18
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey.js, skills.js or journeys.js test file named in the story)
**Outcome:** FAIL

---

## HIGH findings — must resolve before /test-plan

- **[1-H1]** C / E — Whose token reads the rule file is not decided, and as written the organisation's floor depends on who clicks. Quoted: "The access token is the signed-in person's `req.session.accessToken`", "the file is looked up only through the signed-in person's own organisation's product", and the cache key "includes the tenant, owner, repository and path" (not the person). `fetchRepoPath` (`src/web-ui/adapters/artefact-fetcher.js`) sends that token to the GitHub Contents API and answers 404 as `ArtefactNotFoundError` and any other failure as `ArtefactFetchError`. Failure scenarios: (a) a person whose token cannot read the repository (no access, expired token, single sign-on not authorised, rate limit, 5xx, timeout) is checked against the platform values while a colleague with access is checked against the organisation's stricter ones; anyone can opt out of the stricter rule by not having access; (b) GitHub answers 404 for a private repository the token cannot see, so "cannot see the repository" is indistinguishable from AC4's "no `governance/tenant-rules.json`" and the view says "no rule file was found"; (c) one person's failed read, if cached, sets the platform values for every colleague for up to 5 minutes, and a failed refresh press can replace a good cached read; (d) the gates view shows the platform values to a person who cannot read, while a colleague's confirm applies the organisation's, so the view does not match what runs (Metric 2); (e) gac-s19 AC4 (a person the organisation has granted access) cannot succeed on a cold cache because that person's token cannot read the organisation's repository; (f) the nfr-profile says "When GitHub cannot be reached, the last read is shown with its age" but this story's NFR says an uncached read "has a 10 second timeout and then shows the 'could not be read' notice with the platform defaults", which is the weaker outcome by design. The command line and CI have no session token at all (see gac-s10c); this story must say so. Mitigating fact the story does not use: in `routes/journey.js` the confirm writes the artefact to the repository with the same token before the rule check, and refuses with 502 when the repository cannot be resolved for a journey with a `productId` (acdg-s1), so on the confirm path the person is already known to have write access; the exposure is transient failures after that write, and everything on the view path.
  Fix: decide and write down, as acceptance criteria, one of the options in "Ruling on item 1" below; whichever is chosen, no AC may let an unreadable repository fall back silently to the platform values, and unreadable must be a distinct state from no file, malformed and no repository.

- **[1-H2]** C — There is no AC, notice or recorded status for "the repository is configured but the file could not be read". The ACs cover no repository (AC3), no file (AC4) and malformed or over-size (AC5). The real adapter has more outcomes: 401 and 403 and 5xx and timeouts (`ArtefactFetchError`), a folder at that path (returns an array), a symlink or submodule (the code does `data.content.replace`, a `TypeError`, not an `ArtefactFetchError`), a file over 1 MB (the Contents API returns empty content), and the unwired stub's thrown error. The consumer behaviour on a throw is unspecified, and the existing precedent is the opposite of falling back: a failed repository resolution refuses the stage. Also AC7 records "the SHA-256 hash of the file in force (or 'none')", so a row recorded while the read failed would say `none`, indistinguishable from an organisation that has no file, and the audit trail would show "no rules" for an outage.
  Fix: add ACs for each class (not visible or no access, unreadable, a folder, empty) with its own notice text, its own recorded status in `applied_settings`, and a decided stage outcome (see item 1 options); record `none` only for a confirmed absence.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** C — Cache semantics are underspecified. Not stated: what is cached (raw text, effective settings, both with hash and read time; gac-s19 needs the text, hash and `schemaVersion` from it); whether failures are cached; who may press the refresh button (any signed-in person of the tenant can burn the GitHub quota; no per-tenant throttle), and whether a failed refresh keeps the last good value; the cache is per process while production may run several machines, so a refresh reaches one machine and two machines can serve different versions for up to 5 minutes (and record different hashes); and AC2 ("less than 5 minutes ago") cannot be tested without an injected clock. AC2 also holds two assertions.
  Risk if proceeding: the cache becomes an unreviewed behaviour on the path that runs at every stage confirmation.
  To acknowledge: run /decisions, category RISK-ACCEPT.

- **[1-M2]** C — AC8 is not testable as written. "Given the web server starts in production mode": `server.js` wires `setFetchRepoPath(realFetchRepoPath)` only when `NODE_ENV !== 'test'`, so in a Node test the real reader is not wired. D37 part 4 (behavioural wiring test) needs a seam. `GITHUB_API_BASE_URL` is read by `artefact-fetcher.js`, so a local fake GitHub server returning different files for two owner and repository pairs would prove "two organisations get two different effective settings" through the real adapter; or the wiring should be a named function (like `wireGateCheckResults(pool)`) the test calls. Also say what the confirm does when the reader is unwired outside test mode (it must be a visible fault, not defaults). The existing tests that confirm stages for products with a connected repository will hit the throwing stub unless the story says how test mode behaves (compare `runAndRecord`'s `NODE_ENV === 'test'` exception).

- **[1-M3]** C / E — The unit of lookup is unclear. The format file and AC6 speak of an organisation, the architecture constraint of "the signed-in person's own organisation's product", AC1 of "a product". An organisation can have several products with different repositories and one file each. A confirm already resolves its repository through `ownerRepoForFeature` and `journey.productId`; the gates view has no journey. Which product's file does the gates view show for an organisation with two products? AC3 ("no connected repository" gives defaults) also contradicts the acdg-s1 rule that a journey linked to a product whose repository cannot be resolved is refused, not defaulted.
  Fix: name the resolver reused for the confirm, define the gates view's product selection, and reconcile AC3.

- **[1-M4]** C — Audit window and mapping gap. (a) AC7 records "the settings that were applied" but gac-s10c is what applies them; if gac-s10b ships first, rows say organisation settings were applied while the validators still used the platform values, which is false evidence to the sceptics this feature is for. Record them as "read" until gac-s10c lands, or ship the two together or behind one switch. (b) The old gac-s10 AC2 required that a rejection is "recorded and shown"; `applied_settings` is "the effective settings as JSON text", so rejections, not-recognised keys and notice kind are not recorded anywhere. (c) The notice kind (no file, malformed, unreadable, no repository) should be recorded with the hash so `none` is not overloaded.

- **[1-M5]** C / E — Migration touchpoints. `gate_check_results` is created, migrated and written inside `src/web-ui/modules/gate-check-results.js` (`migrateGateCheckResultsSchema`, `COLUMNS`, `pgStore`, `buildRows`, `wireGateCheckResults`). The story says the migration lives in "a module under `src/web-ui/modules/` called from `server.js`": a second module's `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` must run after the `CREATE TABLE`, otherwise a fresh database fails. `COLUMNS`, `buildRows` and `pgStore.insert` must carry the new fields and `select` must return them; the in-memory fake database used in test mode (`adapters/fake-test-db.js`) must understand the added columns. Rows written before the change have null columns; the view should say "recorded before rule files existed", not `none`. AC7 holds four assertions (hash recorded, settings recorded, old rows unchanged, migration idempotent): split.

- **[1-M6]** C — NFR conflict. The nfr-profile says rule checks add under 2 seconds to stage confirmation (gac-s4); this story allows a 10 second uncached read on the confirm path. The `fetchRepoPath` wrapper takes four arguments and cannot pass a shorter timeout.
  Fix: choose a timeout compatible with the NFR, or say the 2 seconds excludes the read, and decide the outcome when it expires (item 1).

- **[1-M7]** D / E — This story adds a refresh button, notices and a link to the connection page to a screen but is not marked `hasDesignSystemTrack: true` and cites no `DESIGN.md`, 768px or `renderShellWithNav` constraint. `CLAUDE.md` says any story that adds or changes UI in `src/web-ui/` should set the flag, and the H-DESIGN hard block only runs when it is set.

- **[1-M8]** C — Mock shape. The story states the right shapes (string, array for a folder, `ArtefactNotFoundError`, `ArtefactFetchError`) but omits two the real function produces (the `TypeError` for a symlink or submodule, and empty text for a very large file) and the constructor signature (`new ArtefactNotFoundError(slug, type)`: the mock must use the real classes). Add them to the test plan constraints.

---

## LOW findings — note for retrospective

- **[1-L1]** A — Upstream lists only gac-s10a; the gates view it writes into comes from gac-s2 and gac-s3 (done) and should be named. gac-s18 reuses this reader and is not listed as downstream.
- **[1-L2]** D — Abbreviations not expanded on first use: `SHA-256`, `ADR-012` (named but not expanded), `repo_provider` columns are fine; `MC-SEC-01` is expanded.
- **[1-L3]** C — "If the connection cannot read `governance/tenant-rules.json` ... this story stops and raises it" is a build-time stop condition inside Architecture Constraints, not an observable behaviour; keep it as a precondition and put the runtime behaviour in the ACs (see 1-H2).
- **[1-L4]** C — AC6 tests two organisations with different files but not a cache key collision (tenant ids or repository names that concatenate to the same key) or two tenants pointing at the same repository.
- **[1-L5]** A — Stale references elsewhere: `stories/gac-s3.md` line 56 and `dor/gac-s3-*.md` say tenant files "are added by gac-s10"; these should point at gac-s10b and gac-s19.
- **[1-L6]** C — AC1, AC4 and AC5 say "the view" without naming which screen opens the read; the notices belong to the gates view of gac-s2.

---

## Ruling on item 1: whose token reads the rule file

State of play. As written (gac-s10b), the web reads the file with the signed-in person's own token and falls back to the platform values whenever the read does not yield a valid file. The owner-approved format (rule 4 and 5) also makes a malformed file fall back to platform values. Together these make the organisation's stricter settings depend on who confirms, on the state of GitHub, and on the typing of one file. I could not find an acceptance criterion that states the opposite; AC4, AC5, the NFR timeout line and the architecture token line all point toward the weaker outcome, so the story as written contradicts the purpose ("our rules are real, never below the platform minimum"). Two limits on that: the confirm path already requires write access (the artefact is committed with the same token first and refuses when the repository cannot be resolved), and the product repository connection stores only provider, owner and name, with no credential.

Options and consequences (owner to choose; I do not decide):

1. Keep the person's token, treat any failure as platform values (as written). Simple, no new credential. Consequence: all the failure scenarios in 1-H1; the floor depends on who clicks, GitHub's uptime and access; the audit record can say "none" for an outage. Not recommended without at least distinct notices and recording.
2. Keep the person's token, but fail closed when the repository is configured and the file could not be read, with distinct notices for each state (no repository; repository readable and no file, confirmed by listing the repository root so that a 404 from an invisible repository is not read as "no file"; could not read, naming the class; malformed). Confirm outcome when unreadable: refuse the stage (consistent with the existing refusal when the repository cannot be resolved, and the existing modes reader that blocks every stage when its file is unreadable). Consequences: no silent weakening; a GitHub outage or an expired token halts stage confirmation for every product with a connected repository, though the existing commit step already halts on the same outage, so the added blast radius is small; a person without access cannot complete a stage, which is already true; the view says "could not read", never "platform defaults apply"; the granted person in gac-s19 still cannot read on a cold cache.
3. Option 2 plus a last known good copy. Keep the last successfully read text and hash per product in the database (append-only, versioned, which also serves product constraint 5); on a failed read apply the last known good with a visible age (this matches the nfr-profile line "the last read is shown with its age"). Consequences: outages do not stop work; the organisation's older rules can apply after the organisation loosened them in the repository (in practice stricter-or-equal, since only tightening is allowed, but removed rules still apply until a successful read); a new table and one more thing to isolate per tenant; the first ever read still needs option 2's behaviour; a malformed file could likewise fall back to the last good copy, which would also repair the owner-approved rule 4's weak spot (a typo silently drops all stricter rules) but changes that rule and needs the owner's approval.
4. A stored product-level read credential (for example a GitHub App installation or a fine-grained read-only token per product, held in the secrets store under product constraint 12). Consequences: the result no longer depends on who clicks; the view, the granted person and background refresh work; it breaks the story's "no second connection" stance, adds a credential per tenant (the same open design question as gac-s14, "how a per-tenant CI credential is held and granted", unresolved in the nfr-profile), widens the Tier 3 credentials metric (0 credentials outside the secrets store), and needs a connection UI and rotation. The token problem returns for the product's repository-write path only if that is also moved.

Whichever is chosen, also state for the other surfaces: the command line reads the working copy of the checked-out branch and needs no token (it can read an uncommitted or different-branch version, see gac-s10c); CI reads the checkout of the pull request branch, so a pull request that edits the file is judged by its own edited file unless CI reads the base branch version. The cache and refresh button must not let a failed read overwrite a good one under options 2 and 3.

---

## Summary

2 HIGH, 8 MEDIUM, 6 LOW across 1 story.
**Outcome:** FAIL

### SCORE

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS (all references present; Metric 2 mapping correct; stale references in gac-s3 are LOW) |
| Scope integrity | 4 | PASS (nothing from epic or discovery out-of-scope; five out-of-scope items named) |
| AC quality | 2 | FAIL: AC4 and AC5 plus the missing unreadable case (1-H1, 1-H2); AC2 and AC8 not testable as written (1-M1, 1-M2); AC7 holds four assertions |
| Completeness | 3 | PASS at the threshold (persona, NFRs, complexity present; design track missing, 1-M7) |

Category E: ADR-012 and ADR-013 respected; D37 parts 1 to 4 are all present on paper (throwing default text, AC8 wiring AC, separate wiring task, behavioural wiring test) but part 2 and 4 are not yet testable (1-M2); MC-SEC-01 cited; product constraints 2, 4 and 5 cited; `req.session.accessToken` used correctly.

### VERDICT

FAIL — two HIGH findings (the token and unreadable-repository behaviour lets the feature fail its purpose, and the unreadable state has no AC), and the owner must choose among the item 1 options before /test-plan.
