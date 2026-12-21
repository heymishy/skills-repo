## Story: List the work in a connected repository's state file and open it on the status page

**Story ID:** gac-s17b
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e2-see-what-was-applied.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true
**Supersedes (part of):** gac-s17 (split on 2026-12-21 into gac-s17a and gac-s17b)

## User Story

As a **sceptical lead engineer**,
I want to **see the work in my connected repository's pipeline state file listed in the web interface and open any story of it on the same status page**,
So that **I can verify what governed work I ran from the command line, without having used the web interface**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 4 (people open the view and come back)
**How:** It puts the sceptic's own work on the same page with only what the repository actually records, and reads nothing it cannot show evidence for.

## What changed since gac-s17 was written (re-read against master on 2026-12-21)

- **The reader already exists, so it is reused and not built:** `fetchPipelineState` in `src/web-ui/modules/product-rollup.js` reads a connected repository's `.github/pipeline-state.json` with the signed-in person's own token (ADR-020), through the adapters wired in `server.js` (`setPipelineStateFetchAdapter`, `setPipelineStateBlobFetchAdapter`), and falls back to the Git blobs interface when the contents interface returns a truncated file (psbf-s1; this platform's own file is 2.4 million bytes, which is why that fallback matters). The owner decided on 2026-12-21 to reuse "the connected repository token": there is no stored repository token in this platform, so this means the same access the rule file reader uses, the viewer's own sign-in token. A private repository and an organisation approval or single sign-on restriction are untested (stated in AC6).
- **What the reader lacks, which this story adds around it:** it has no time limit (a stalled request would hold the page), it parses whatever arrives, and its failures are plain error strings. The page puts its own time limit around it and sorts failures into named classes.
- **Corrected:** the old AC1 (record results) is gac-s17a; the old AC2 (list work) was written before the product page existed. The product page lists web journeys of the product from the database and rolls up counts from the state file, but nothing lists the state file's own features and stories, so this story is still needed.
- **Added from gac-s5a:** the short track criterion (a short-track piece of work reads Review as not applicable), because only the state file has a track.
- **Added from ADR-002 and the real file:** in this platform's own state file 324 of 419 features have no `discoveryStatus` and only 9 have `benefitMetricStatus`; `discoveryStatus` also holds `complete`, `not-required` and `clarified`. A stage cannot be called passed from the story's `stage` field, so each stage names the field that is its evidence (the table below), and a stage with no evidence field reads `Not recorded as passed`. This is an owner confirmation (C4).

## Evidence for each stage (the table the page uses; a stage passes only on its field)

| Stage | Evidence field and values that count | Level |
|-------|-------------------------------------|-------|
| Discovery | `feature.discoveryStatus` is `approved` or `complete` | feature |
| Benefit metric | `feature.benefitMetricStatus` is `active` | feature |
| Definition | `feature.storyCount` is an integer of at least 1 (the field `definition-complete` writes) | feature |
| Review | `story.reviewStatus` is `passed`; with `feature.track` `short` it is `Not applicable (short track)` | story |
| Test plan | `story.testPlan.status` is `written` or `all-passing` | story |
| Definition of ready | `story.dorStatus` is `signed-off` | story |
| Verify | `story.verifyStatus` is `passed` | story |
| Branch complete | `story.prStatus` is `draft`, `open` or `merged` | story |
| Definition of done | `story.dodStatus` is `complete` | story |
| Branch and plan, Build, Release, Measure and learn | none: `No code check at this stage` | |

A stage whose field is missing or holds another value reads `Not recorded as passed`. The current stage is `story.stage` (it is only a pointer, never evidence of passing), shown as `Current`. A stage with evidence and a recorded `gateChecks[<gate>]` entry (gac-s17a) lists its checks; with evidence and no entry it reads `Passed, checks not recorded`. The gate names accepted for an entry are the ones `gate-advance` takes (`discovery-approved`, `benefit-metric-active`, `definition-complete`, `test-plan-complete`, `dor-signed-off` or `definition-of-ready`, `branch-complete`, `definition-of-done`).

## Architecture Constraints

- Design system: `artefacts/2026-09-18-design-system-adoption/reference/DESIGN.md` including its 768 pixel rule; `hasDesignSystemTrack: true`; tokens only; through `renderShellWithNav` via `sendPage`.
- ADR-002: as the table. ADR-003 (schema first): this story adds no field (it reads `gateChecks`, added by gac-s17a). ADR-013: display only. ADR-020: the viewer's own token; never a colleague's. ADR-012 (platform-agnostic adapters): only GitHub products are read; a product on another provider says so (the class `provider-unsupported` of the rule file reader).
- Injectable adapter rule (CLAUDE.md D37): the story adds no adapter. The handler takes the state read and the product lookup as `deps`, defaulting to `fetchPipelineState` with the wired adapters and `listProductsWithRepoForTenant`. Mock-shape rule (CLAUDE.md, reusing an adapter for a new purpose): the tests' state-file payload must have the real shape the adapters return, a contents interface response with `content` (base64), `size`, `sha`, and the blob response with `content`; the builder reads `adapters/pipeline-state-fetch-adapter.js` and `product-rollup.js` `fetchPipelineState` and copies that shape, and one test goes through the real `fetchPipelineState` with doubles of the two adapters (the truncation path included), not around it.
- MC-SEC-01: the state file is the repository's content and is untrusted. Every string from it is escaped; each field is checked for the expected type before use (a number where a string is expected is treated as missing); names are cut to 200 characters; ids are used in an address only through `encodeURIComponent` and only after being found in the file by exact comparison; the keys `__proto__`, `constructor` and `prototype` are never read as story data.
- Tenant isolation (product constraint 2): the product must be one of the signed-in person's own organisation (as `chooseProduct` in `routes/gates.js` does), found by the database lookup, never by an owner and repository name from the address.
- Time limit: the page races the read against 8 seconds (the pattern of `readRulesForView`, gac-s10b2b2), and a late answer is ignored. The reader's own up to three attempts with waits (`_fetchWithRetry`) stay.
- Known limit, not hidden: reading and parsing a 2.4 million byte file for every page view may take more than the 2 second target on staging. This story does not add a cache; the verification script times it on staging and the owner decides on a short cache (owner confirmation C5).
- Touchpoints: `src/web-ui/modules/repo-work.js` (new: read a state file safely, list, and map a story to the stage states of gac-s5a), `src/web-ui/modules/work-status.js` (the shared vocabulary gains `Not recorded as passed` and `Not applicable (short track)`), `src/web-ui/routes/gates.js` (two new handlers; one link on the gates view), `src/web-ui/server.js` (two route lines behind `authGuard`), `tests/check-gac-s17b-repo-work.js` (new). No e2e spec is added (AC10 is classified as a recorded risk).

## Dependencies

- **Upstream:** gac-s5a, gac-s5b (the page, the marks); gac-s17a (the record read; the page works without it); product-rollup (merged).
- **Downstream:** none.

## Acceptance Criteria

**AC1:** Given a product of the person's organisation with a connected GitHub repository whose state file is readable, When they open `/gates/repo-work?product=<id>` (or `/gates/repo-work` for the first product with a repository, as the gates view does), Then (when no product of the organisation has a connected repository, the page says so in one `role="status"` block and lists nothing) every feature of the file is listed with its name, track and stage, and under it each story with its name and stage, each story linking to its status page; at most 200 stories are listed and a line says how many more exist.

**AC2:** Given a listed story, When the person opens its status page (`/gates/repo-work/status?product=<id>&feature=<slug>&story=<id>`), Then it shows the stages of the gates picture (the list and the marks of gac-s5a and gac-s5b, with the link back to the list) each with a state phrase decided only by the evidence table, `Current` for `story.stage`, and the checks recorded in `gateChecks` for each gate with evidence.

**AC3:** Given a stage whose evidence field is missing or holds another value, When the page is shown, Then the stage reads `Not recorded as passed` and never `Passed`, even if the story's `stage` is that stage or a later one; and given a stage with evidence and no `gateChecks` entry, Then it reads `Passed, checks not recorded`.

**AC4:** Given a feature whose `track` is `short`, When the page is shown, Then Review reads `Not applicable (short track)` and not as passed.

**AC5:** Given a state file that is missing, is not valid JSON, is not an object with a `features` array, has a `version` other than `"1"`, is over 20 million bytes by the size the repository reports (checked by the page's own wrapper of the wired fetch adapter, before the content is decoded; the shared reader is not edited), or cannot be reached, When the list or a status page is opened, Then the page loads, says in one `role="alert"` block that the state file could not be read and names the reason in words (not found or not visible to this sign-in; could not be fetched; did not answer in 8 seconds; not a pipeline state file; unknown schema version; too large), and shows no stage as passed.

**AC6:** Given a repository the person's sign-in cannot see (private, or behind an organisation approval or single sign-on restriction), When the page is opened, Then it reads `not found or not visible to this sign-in` (GitHub answers 404 for both), and the page states that private repositories and organisation restrictions have not been tested against a real organisation.

**AC7:** Given a product of another organisation, or a product id that is not a UUID, or a feature or story id not in the file, When the page is opened, Then the answer is a plain `Not found` with status 404, the state file is not read for a product that is not the person's organisation's, and nothing of another organisation is shown.

**AC8:** Given feature names, story names, ids, stage values or any text in the file containing markup, a very long name, a number where text is expected, or a story called `__proto__`, When the pages are shown, Then every text is plain escaped text cut to 200 characters, a value of the wrong type counts as missing, and the page does not fail.

**AC9:** Given the gates view of a product with a connected repository, When it is shown, Then it holds one link `Work in the connected repository` to `/gates/repo-work?product=<id>`, and a product with no repository has none; nothing else on the gates view changes.

**AC10:** Given a screen 390 pixels wide and 768 pixels wide, When the list is shown with 200 stories of long names, Then there is no sideways scroll and no phrase is clipped. This criterion depends on a browser's layout; it is classified as a recorded risk (RISK-ACCEPT) with a manual script step, because the list and the status page use the same list markup and styles that gac-s5a's automated test covers at these widths; the owner decides at sign-off (owner confirmation C6).

## Out of Scope

- Recording command line results (gac-s17a) and the picture's marks (gac-s5b).
- A cache of the state file, and reading any other repository file.
- Repositories that are not connected to a product, and non-GitHub products.
- Back-filling results for stages run before gac-s17a.
- Changing what any check tests.
- Listing results across features (gac-s20) and read-only access for outsiders (gac-s15, gac-s16: parked).

## NFRs

- **Performance:** the list opens in under 2 seconds on staging for up to 100 stories, measured with the real file size (see the known limit above); in process, listing a file of 500 stories takes under 1 second.
- **Security:** tenant isolation tested (AC7); all repository text escaped and type-checked (AC8); the viewer's own token only; no token or file text in logs (only class names).
- **Accessibility:** WCAG 2.1 AA; state in words; ordered list and real headings.
- **Audit:** the page shows the time and actor of each recorded check run (from the record) and the state file's own commit is not shown (out of scope).

## Complexity Rating

**Rating:** 3
**Scope stability:** Unstable (the evidence table and the cache question await the owner: confirmations C4 and C5)
