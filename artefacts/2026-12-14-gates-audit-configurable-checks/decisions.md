# Decisions: Gates audit and tenant-configurable checks

Feature: `2026-12-14-gates-audit-configurable-checks`. Entries are appended as decisions are made.

## 2026-12-14 — The first release includes model-judged checks and tenant editing

- **Context:** the first draft limited the first release to showing the deterministic checks and how they are configured, leaving model-judged checks and tenant editing for later.
- **Decision:** the first release covers all of it: deterministic and model-judged checks, tenant editing, and a refresh of the existing evaluation experiments against current models, skills and checks.
- **Rationale:** the cost of running the outer loop is high, so one discovery and one release is preferred. The work is sliced at `/definition` and not cut at discovery.

## 2026-12-14 — Node for the first release; Rust and a JS framework deferred

- **Context:** a Rust checker, a full Node-to-Rust move, and a JS framework for the web UI and API were all raised.
- **Decision:** the first release stays on the existing Node code and web UI. The rules live in language-neutral files so a different checker can replace the Node one later.
- **Rationale:** no measured speed problem exists, a rewrite would stall delivery and put the release at risk, and the language-neutral rule files keep the option open.

## 2026-12-14 — Every check means three layers, with the tenant's own CI checks included

- **Context:** the set of checks to show was undefined, and CI checks differ for each tenant and customer.
- **Decision:** the view covers the gate verdicts and the model judgements behind them, every individual check inside every skill, and the tenant's own CI checks. CI checks come from a tenant-declared list plus a read of the tenant's GitHub CI configuration, with differences flagged. Other CI platforms are declared only in the first release.
- **Rationale:** a declared list alone can drift from what really runs, and a platform read alone needs an adapter for each CI platform. The combination is honest about differences, which is useful evidence for a sceptic.

## 2026-12-14 — Tiered approval for tenant edits, with a pass mark taken from the existing rubrics

- **Context:** constraint 4 requires a named human to approve instruction-set changes, and a tenant edit to a model-judged check needs a measurable reliability bar.
- **Decision:** a named approver inside the tenant approves edits to thresholds on deterministic checks. An edit to a model-judged check's criteria must also score at least as well as the platform's default version on the same test cases, using each check's existing rubric threshold. A tenant can raise a pass mark but never lower it. The view shows the detection rate, the threshold and the last-measured date.
- **Rationale:** it reuses existing thresholds instead of inventing numbers, gives the sceptical lead engineer a real say over their own team's checks, and keeps constraint 2 (floors only tighten).

## 2026-12-14 — Three ways to reach the view, including a read-only view for non-users

- **Context:** the sceptical lead engineer meets the platform second-hand through a colleague's work and may not have an account.
- **Decision:** the view is reachable from a link in a colleague's own session, from a standing page for signed-in team members, and as a read-only view for people who are not platform users yet.
- **Rationale:** it matches how the sceptic actually meets the platform. How access to the read-only view is granted is not decided (see the assumption below).

## 2026-12-16 — The end-to-end diagram is the core of the first release

- **Context:** after approval, the owner asked that the feature prominently show the whole process, deterministic and non-deterministic, as a live, configured, easy-to-understand visual, and asked for research from CI/CD visualisation and software factories.
- **Decision:** the MVP scope was amended so the core is one end-to-end diagram: pipeline stages with every gate between them, deterministic and model-judged gates distinguished by shape and label as well as colour, per-gate detail (what it tests, tenant configuration against the platform default, measured reliability, link to its rule file), and only connections the rule files can prove. Whether it extends the existing pipeline visualiser or sits beside it is left to `/definition`.
- **Rationale:** the research (`research/gates-visualisation-reference.md`) shows mature pipeline tools converging on stage-and-job graphs with drill-down, and shows that drawing connections that cannot be proven misleads. The existing visualiser's single-file, no-build design record may constrain the choice.

## 2026-12-16 — The diagram is built in the web UI, not on the pipeline visualiser (category: DESIGN)

- **Context:** the discovery listed "extend or reconcile with the existing pipeline visualiser" as an open risk. The owner said the visualiser is early alpha and deprecated, and to build from or reuse it only if research shows it helps.
- **Decision:** do not extend the visualiser (`dashboards/pipeline-viz.html`). Build the diagram as part of the web UI. Reuse only the gate definitions it reads from `.github/governance-gates.yml`, as data. Do not reuse its code.
- **Rationale:** a read-only check of the repository found (1) the dashboards folder is marked deprecated in `dashboards/README.md` (2026-11-16), and ADR-001 (single file, no build step) is recorded as superseded on 2026-11-09, with the delivery-tracker role moved to the web UI's product-sync surface (`_renderConsolidatedFeaturesSection` in `src/web-ui/routes/products.js`); (2) the visualiser is a per-feature status board (about 4,700 lines), not a map of the process, and its `gateStatus` function hand-codes each gate's pass or fail logic in the page, which would be a second copy of the rules and works against keeping the rules in language-neutral files; (3) the constraint that it make no network calls does not fit a view that reads a tenant's CI configuration. What it does show that is useful is the list of gates, which comes from the rule file and is reused as data. The constraint "single file, no build step" no longer binds this feature. `DESIGN.md` and `hasDesignSystemTrack: true` apply instead, per constraints 8 and 9.
- **Revisit:** if the owner wants the visualiser retired, that is a separate decision (the dashboards README says removing the folder is separate). Hooks in this repository still check that the visualiser stays in sync with the gates file ("13 gate(s) in sync"); this feature leaves them as they are.

## 2026-12-16 — Tenant rule files live in the tenant's own repository, and every surface reads the same files (category: DESIGN)

- **Context:** `/design` Step 2, question 2 (data and state): where do a tenant's edits to its checks and thresholds live. Options were the tenant's connected repository, the platform's Postgres, or both.
- **Decision:** option A. Rule files sit in the tenant's own repository beside its `pipeline-state.json`. The web UI edits them through the existing GitHub connection, and an edit takes effect only after the named approver signs off. Refreshed evaluation results go in a new append-only Postgres table. The owner added that the Claude Code or IDE harness can read the same files, so every surface has parity.
- **Rationale:** git supplies versioning, hashing and history (constraint 5), the files stay readable by a sceptic, and the diagram can draw only what the files prove. Parity means the shared governance package (ADR-013) is the one place that reads tenant rule files, and no surface reimplements governance logic. This adds enforcement code that reads tenant thresholds; it does not change what a gate tests, so the out-of-scope line on gate logic stands.

## 2026-12-16 — The shared diagram renderer is not a constraint (category: DESIGN)

- **Context:** the guardrails (ADR-026) say to reuse the existing diagram renderer (`buildDiagramBodyHtml`). The diagram needs shapes and labels that tell deterministic from model-judged checks, drill-down and collapsing at scale, which a general-purpose renderer may not give.
- **Decision:** the owner confirmed that if a better renderer is needed, ADR-026 can be relaxed. The choice is made at the key-build-decisions question, with a record in the guardrails if it is relaxed.
- **Rationale:** the diagram is the core of the feature, so a constraint written for other diagrams should not limit it.

## 2026-12-16 — The diagram is a purpose-built SVG drawn on the server, with a swappable drawing step (category: DESIGN)

- **Context:** `/design` Step 2, question 4 (key build decisions): how the diagram is drawn. Options were Mermaid through the shared renderer, a purpose-built SVG drawn on the server, or a browser graph library.
- **Decision:** option B. The diagram is a purpose-built SVG drawn on the server from the rule data, with an HTML panel for the detail of a selected gate and collapsing of a stage's checks into a count until opened. The owner added that the choice can move to a graph library (option C) later if B does not look good enough. To keep that cheap, a renderer-neutral description of the picture (stages, gates, kind, settings, evidence, connections) is built first, and only the drawing step turns it into SVG.
- **Rationale:** the pipeline is a mostly linear line of about ten stages, so a hand layout is enough; B works for the read-only route with JavaScript off, makes every node real text that can be focused from the keyboard, and can only draw what the data says. The cost is that the layout is written and tested here. ADR-026 is relaxed for this feature; a note is added to the guardrails when the story is built.
- **Revisit:** if the first drawing does not pass the comprehension test (Metric 3 in the benefit-metric artefact), move to option C.

## 2026-12-14 — Unconfirmed assumptions logged (category: ASSUMPTION)

Eight assumptions are recorded in `discovery.md` and are unconfirmed:

- Node is sufficient for the first release, and a Rust checker is only a later option.
- The existing rubrics and experiment results can serve as reliability evidence once re-run on current models.
- The second-model judge used in the evaluations is reliable enough to cite (basis: EXP-014 and EXP-015).
- Every gate and check can be listed completely; the model judgements inside skills are only partly mapped.
- A tenant's own CI checks can be brought into the view, with a per-tenant credential held in a secrets store under constraint 12. That credential has not been designed.
- A read-only view for people who are not platform users can be offered without exposing a tenant's rules or results to the wrong people. How access is granted is not decided.
- A tenant-edited model-judged check can be measured by running the same test cases against its new criteria.
- Showing real reliability numbers will persuade sceptics. This is the core hypothesis and it cannot be measured directly.

**Revisit:** settle the completeness of the check list, the reliability of the judge model, how access to the read-only view is granted, and how a per-tenant CI credential is held before `/definition` locks the stories.

---

## 2026-12-17: The gates diagram is drawn as an outer loop with an inner loop (option G)

**Context:** Seven mock-up options were drawn. The owner asked for the big outer circle and small inner circle of the outer and inner loop.
**Decision:** Take option G forward. If it turns out to be hard to view, revert to option D (the winding track).
**Rationale:** In the owner's words: "Yes love it. If it ends up being a challenge to view we can revert to d later". It matches how the owner pictures the process. Its known cost is that the required-order lines curve across the picture. The renderer-neutral description of the picture, already decided, keeps a change to option D a change of drawing step only.
**Revisit if:** the loop view is hard to read in use, or it fails the five-question test (Metric 3 in the benefit-metric artefact).

---

## 2026-12-17: Entry points, and a status view of the diagram linked from every stage

**Context:** First question of the interaction design (how a person arrives at the diagram).
**Decision:** The owner agreed the order: the main navigation and links to a particular gate first, the read-only route second. The owner added a requirement: every stage links to the diagram as an overview or status view that highlights the current stage, what rules have been applied and what is still to come.
**In the owner's words:** "Those work and I think there should be a link from every stage to called overview or status diagram that highlights current stage with what rules have been applied and what's to go"
**Scope note:** The status view of one piece of work is an addition to the approved discovery, whose scope is the configured rules and their reliability. It is not listed there as out of scope. It needs to be carried into the discovery or its own stories at `/definition`.
**Finding that constrains it:** In the web interface, the only call found to the code gate check is at Definition of ready (`src/web-ui/routes/journey.js`, the gate-confirm handler). The command line `gate-advance` is where the other stage checks run. Per-check results were not found to be stored by `gate-advance`. The status view cannot claim a rule was applied where it did not run or was not recorded, and the approved diagram must not imply the code checks run at every stage in the web interface (Metric 2 in the benefit-metric artefact, the diagram matches what actually runs).

---

## 2026-12-17: Run the rule checks in the web interface and record each result

**Context:** The status view of a piece of work must show which rules were applied at stages already passed.
**Decision:** Option A. Rule checks run in the web interface as well as the command line, and each check's result is saved. Stages completed before this show "passed, checks not recorded".
**Rationale:** The owner chose "A". The other option, showing only that the stage passed beside today's rules, cannot show that the rules were applied.
**Cost accepted:** At least one extra story. A check that newly runs in the web interface could stop work that gets through today.
**Note:** The rules themselves (their pass, warn and fail logic) are not changed, which stays out of scope. Where they run and what is recorded changes.

---

## 2026-12-17: Newly run web checks warn first, then block

**Context:** A rule check that starts running in the web interface could stop work that gets through today.
**Decision:** It warns at first (the failure is shown and recorded, and the person can continue) and is switched to blocking later. Definition of ready already blocks and stays that way.
**In the owner's words:** "Warm then block" (read as "warn then block", the recommended option in the question it answered).
**Consequence:** The diagram and status view label such a check "warns only" until it blocks, so they do not claim more than is true. The approved mock-up does not show that label yet.

---

## 2026-12-17: The platform decides when a warning check blocks, and a tenant can block sooner

**Context:** Someone has to move a newly run web check from warning to blocking.
**Decision:** The platform owner switches each check to blocking for everyone. A tenant's named approver can turn blocking on earlier for their own organisation, and cannot turn it back to warning after the platform's switch.
**Rationale:** The owner chose the first option. It fits the rule that tenants may tighten and never weaken (product constraint 2).

---

## 2026-12-17: Definition - walking skeleton, five epics, sixteen stories

**Context:** The design was decomposed at /definition.
**Decision:** Walking skeleton slicing, five epics, sixteen stories (gac-s1 to gac-s16), one release. The owner answered "Yes" to the proposed slicing and to the proposed grouping. A split into two releases after epic 2 was mentioned as an option and was not chosen.
**Rationale:** Something a sceptic can look at exists early, and the loop layout is tested while falling back to the winding track is still cheap.
**Scope notes:** No story goes beyond the discovery scope as amended on 2026-12-17. The tenant's early switch to blocking sits in gac-s11 (epic 4) because it needs tenant rule files.
**Open before coding:** the check list's completeness is addressed by gac-s1; the CI credential design blocks gac-s14; the read-only access design blocks gac-s15.

---

## 2026-12-17: When a test result stops counting

**Context:** As first written, every gate would read "uncovered" 30 days after any refresh.
**Decision:** After release a result counts until the model, the test cases or the rule changes, and for at most 90 days. The release-day measure (Metric 1) still requires results no more than 30 days old.
**Rationale:** The owner chose "A". Keeping 30 days would mean a paid refresh every month; counting only changes could show a sceptic a year-old result.

---

## 2026-12-17: Rule file text is shown inside the view

**Context:** A sceptic may not be able to read the repository a rule file is in.
**Decision:** The view shows the file's text. Platform rule and skill text is visible to every signed-in person and to anyone later given read-only access. A tenant's own files are shown only to that tenant's people and those it grants.
**Rationale:** The owner chose "A", after being told this makes the platform's skill instructions readable by outsiders granted access.

---

## 2026-12-17: Command-line work gets a status view

**Context:** Work run only from the command line has no stage screen, so the sceptic's own repository work would be invisible.
**Decision:** The web interface lists work from the connected repository's pipeline state file and shows the same diagram, with only what is recorded. New story gac-s17.
**Correction recorded:** The earlier decision to record every check result named the web interface and the command line. gac-s4 covered only the web interface; command-line recording is now in gac-s17.
**Rationale:** The owner chose "A".

---

## 2026-12-17: A person may approve their own rule change, and it is flagged

**Context:** A small team may have one person who both proposes and approves.
**Decision:** Self-approval is allowed. The record and the view show "approved by the person who proposed it". A model-judged edit still has to pass its test cases.
**Rationale:** The owner chose "A". Forbidding it would stop an organisation with one approver from changing anything.

---

## 2026-12-17: Showing a tenant's own rule file moves from gac-s3 to gac-s10

**Context:** Definition of ready found that gac-s3's last criterion needed tenant rule files, which do not exist until gac-s10.
**Decision:** gac-s3 shows platform rule text only. The tenant-file criterion, with its isolation condition, is now in gac-s10.
**Rationale:** The owner approved the move. Review missed the dependency.

---

## 2026-12-17: RISK-ACCEPT: the gates view goes to staging before the Metric 3 baseline is taken

**Context:** The sign-off for gac-s2 said nobody sees the view until the five-question baseline (Metric 3, a person who did not build it can understand the view) is taken with three people on today's files. The owner cannot arrange the people now.
**Decision:** Merge gac-s2 (pull request 1199), which deploys `/gates` to staging, before the baseline. In the owner's words: "Merge and accept risk".
**Risk accepted:** Anyone who opens `/gates` on staging first can no longer give an untainted "before" score, so the baseline weakens. The view's text is honest but dense and has not been tested with a newcomer.
**Mitigation:** Take the baseline only with people who have not seen `/gates` on staging. Production promotion is not part of this decision and is still the owner's separate approval. The protocol and answer key are in `reference/metric-3-test-protocol.md` (a draft for the owner's review).
**Revisit when:** the owner can arrange three people, or someone sees the staging page.

---

## 2026-12-17: Findings from writing the test plans for gac-s4, gac-s7 and gac-s10

- **gac-s4:** the story named `evaluateGate` as the shared entry point; it only checks recorded statuses. The validators are in `validate()` in `cli-outer-loop.js` and stop at the first failure. The story now says so, adds an explicit production wiring criterion (AC8) as the injectable adapter rule requires, and names `governance/check-modes.json` for the warns-only mode. It also has to update the places that describe web enforcement, including the gates view.
- **gac-s4 results store:** the existing gate-confirm trace appears to write to the server's own disk in production, so a new table is proposed (reuse check under architecture decision record 26). Awaiting the owner's confirmation.
- **gac-s7:** the rubrics name a corpus folder that does not exist; the real one is `skills/<skill>/corpus/`.
- **gac-s10:** not ready for a test plan. Nothing defines the name, location or format of an organisation's rule file, and the validators hard-code the numbers an organisation would raise. A decision is needed before it can be planned.

---

## 2026-12-17: gac-s4 results are kept in a new database table (confirmed by Hamish King)

- **Context:** the existing gate-confirm trace writes a file on the server's own disk in production, which is not durable or shared.
- **Decision:** a new append-only table `gate_check_results` in the web application's own Postgres database (the one that holds journeys and products). Given in conversation as "OK" to the recommendation to confirm the new table.
- **Where it persists:** the table is created by an idempotent migration run when the server starts, in a module under `src/web-ui/modules/` called from `server.js` (the files under `scripts/` are not in the deployed image, so the migration cannot live there). Staging and production each have their own database, so their results are separate. Rows survive restarts and deploys; they are only as durable as the database's own backups.

## 2026-12-17: Decisions on the next wave (Hamish King)

- **gac-s10 is to be split** into three stories: the rule file format and floors (a file `governance/tenant-rules.json` in the organisation's own repository, numbers and switches only, each with a platform minimum), reading it through the existing product repository connection with the tenant isolation test, and moving the validators' hard-coded numbers into one table a tenant can raise. Tenant-added checks and the text view follow later. Given as "sounds good". The format is to be drafted for the owner's approval before the stories are written.
- **A workflow hardening fix** is to be written as a short-track story; the owner agreed ("OK as you suggest"). Its details are kept out of this public repository until it is fixed.
- **Production promotion of the gates view is held** by the owner for now ("I'll hold off").

---

## 2026-12-18: gac-s4 contract widened by four test files, and the first and second reviews (Hamish King)

- **Context:** the fix for the review's HIGH finding makes the web run the rule checks outside test mode even when no results store is wired, so four existing tests that use the real validators and never wire a store would receive notice pages when the full test runner (which does not set the test mode variable) runs them.
- **Decision:** the owner approved adding one line, setting the test mode variable if unset, to `tests/check-csgc-s1-story-extraction-and-gate-confirm.js`, `tests/check-css-s3-journey-correction.js`, `tests/check-dtra-s1-auto-start-review-after-definition.js` and `tests/check-ougl5-gate-confirm-feature-stages.js`. Given in conversation as "Yes" to "Do you approve adding those four test files to gac-s4's contract?"
- **Also recorded:** the first review failed the story because the web silently skipped every rule check when the store was unwired; the fix skips only in test mode and otherwise shows "Not recorded" and logs the unwired store. The same fix added a notice page reached by redirect, so refreshing the warning saves nothing more.

---

## 2026-12-18: gac-s4 contract widened to the board Advance path (Hamish King)

- **Context:** the second independent review found that the board's Advance button is a second web confirm path: it never shows the new warning or "Not recorded" notice, so a failed save would not be reported there, and for the last stage the board would report a false failure.
- **Decision:** the owner approved adding `src/web-ui/routes/products.js` (the board Advance relay) and `src/web-ui/views/kanban-view.js` (the board view) to the contract so the board shows the result notice. Given in conversation as "Yes" to "Do you approve adding src/web-ui/routes/products.js and src/web-ui/views/kanban-view.js to gac-s4's contract, so the board's Advance shows the warning and the 'Not recorded' notice?"

---

## 2026-12-18: The organisation rule file format and the three-way split of gac-s10 (Hamish King)

- **Context:** gac-s10 had no defined file name, location or format, and the validators hard-code the only numbers an organisation could raise.
- **Decision:** the owner approved the draft in `reference/tenant-rules-format.md` and the split, given in conversation as "Yes" to "Do you approve this format and the three-way split, with those four answers?" That fixes: one file per product repository named `governance/tenant-rules.json` on the default branch, read through the existing product repository connection; version 1 sets only `thresholds.acceptanceCriteriaMinimum`, `thresholds.givenWhenThenMinimum` and `modes.<stage>`, each only stricter than the platform floor, with the floors held as data in a new `governance/platform-floors.json`; the command line reads the same file from the working copy; an organisation-wide default is left for later. gac-s10 splits into gac-s10a (floors and the format), gac-s10b (reading it through an injectable adapter, cache, isolation, notices, hash recorded) and gac-s10c (applying it on the web and the command line, shown side by side). Tenant-added checks and the file's own text in the view are later stories.
- **Rationale:** version 1 changes no behaviour until an organisation writes a file, and each part can be built, reviewed and merged on its own.

---

## 2026-12-18: gac-s10 replaced by five stories (definition written)

- **Context:** the owner approved the rule file format and the split of gac-s10 on 2026-12-18; the stories are now written.
- **Decision:** gac-s10 is marked superseded by gac-s10a (floors and format), gac-s10b (reading through the product repository connection, recording the file hash), gac-s10c (applying on the web and command line, shown side by side), gac-s18 (organisation-added checks, needs a version 2 format decision first, Unstable) and gac-s19 (the file's own text in the view). Every old acceptance criterion maps to exactly one new story, listed in `epics/e4-organisations-configure.md`. gac-s11 and gac-s13 now depend on gac-s10c (gac-s11 also on gac-s18 for added checks).
- **Files changed:** new `stories/gac-s10a.md`, `gac-s10b.md`, `gac-s10c.md`, `gac-s18.md`, `gac-s19.md`; edited `stories/gac-s10.md`, `gac-s11.md`, `gac-s13.md`, `epics/e4-organisations-configure.md`, `benefit-metric.md` (coverage matrix), `nfr-profile.md` (story references), `decisions.md`.

---

## 2026-12-18: Whose credential reads the organisation rule file, and which version each surface judges (Hamish King)

- **Context:** review run 1 of gac-s10a to gac-s10c (all FAIL) found that reading `governance/tenant-rules.json` with the signed-in person's own GitHub token makes the organisation's floor depend on who clicks: a person who cannot read the repository would be checked against the weaker platform values, a 404 from a repository the token cannot see looks the same as "no file", and a cached failure would weaken everyone's checks.
- **Decision:** the owner approved option 2 of the four set out in `review/gac-s10b-review-1.md`: keep the signed-in person's token and fail closed when the repository is configured but unreadable. The notices are distinct for no connected repository, repository readable but no file, could not read, and malformed file; "repository readable" is confirmed by listing the repository root so an invisible repository is not mistaken for a missing file; a stage whose rules cannot be read is refused, as a stage whose repository cannot be resolved already is. A last known good copy and a stored product-level credential are not part of this decision and may come later. Given in conversation as "Yes please" to "Do you approve option 2 with those surface rules, and keeping gac-s18 and gac-s19 as placeholders?"
- **Which version each surface judges:** the web judges the file on the default branch, read through the product repository connection; the command line judges the file in the working copy; the continuous integration assurance gate judges the file on the base branch, so a pull request cannot weaken the rules it is judged by. Each story states which version it judges.
- **gac-s18 and gac-s19 stay placeholders** marked not ready: gac-s18 needs a recorded decision on a version 2 file format (no story owns it yet), and gac-s19 needs the access-grant question behind gac-s15 settled. Neither enters a test plan now. gac-s10a to gac-s10c are rewritten to answer the review findings.

---

## 2026-12-18: gac-s10a, gac-s10b and gac-s10c rewritten after review run 1; gac-s18 and gac-s19 marked placeholders

- **Context:** review run 1 failed all five stories; the owner approved option 2 for the reader (entry above), so the stories are revised to answer every HIGH and MEDIUM finding.
- **Decision:** gac-s10a now has a pure function plus a separate loader, fail closed last resort constants (3, 3, block), one combination rule, a hash defined over normalised bytes, a validator `context.settings` parameter, and a frozen old-verdict fixture. gac-s10b has the four distinct states, fail closed refusal (HTTP 502 before the stage is marked complete), the root listing, cache and refresh rules, the product as the unit of lookup, a 1500 millisecond budget, and recorded state and hash. gac-s10c names the four `validate()` call sites and the version each judges (web default branch, command line working copy, CI base branch), says modes apply on the web only, and fixes the view's source. Format clarifications added for the owner to confirm: `schemaVersion` is required, duplicate keys and prototype pollution keys at any depth reject the whole file, a Given/When/Then minimum above the criteria minimum is rejected, and notes with control characters are rejected. The per-process cache can serve two versions across machines for up to 5 minutes (accepted).
- **Files changed:** `stories/gac-s10a.md`, `stories/gac-s10b.md`, `stories/gac-s10c.md`, `stories/gac-s18.md` and `stories/gac-s19.md` (placeholder headers and what must be decided first), `stories/gac-s11.md` and `stories/gac-s13.md` (version 2 format dependency), `stories/gac-s3.md` (one sentence), `epics/e4-organisations-configure.md` (mapping rows and placeholder marks), `decisions.md`.

---

## 2026-12-18: Format clarifications accepted, and a malformed rule file is refused (Hamish King)

- **Context:** the rewrite of gac-s10a to gac-s10c clarified the approved format (a missing `schemaVersion` rejects the whole file although the format said all keys are optional; duplicate and prototype-pollution keys are rejected at any depth; a Given/When/Then minimum above the criteria minimum is rejected), and left the approved rule 4 (a malformed file falls back to the platform values) in place, which lets one typo silently drop every stricter rule.
- **Decision:** the owner accepted the three clarifications and changed rule 4: a malformed rule file, like an unreadable repository, makes the stage refuse with a clear message saying the file is malformed and why, and nothing falls back silently. Given in conversation as "Yes" to "Do you accept the three format clarifications, and do you want a malformed file refused as I recommend, instead of falling back to the platform values?" A file that is valid but has some settings below the floor still has only those settings rejected and the floor applied (rule 2 is unchanged), and an absent file (repository readable, no file) still means the platform values apply.
- **Rationale:** the same principle as the reader decision: a rule that cannot be read or understood must not silently become a weaker rule.

---

## 2026-12-18: Artefacts updated for the malformed-file decision

- **Context:** the owner's decision above (malformed rule file refused; format clarifications accepted) needs the stories to match.
- **Decision:** applied in artefacts only. A malformed file now returns no settings (gac-s10a), is refused with HTTP 502 `rule-file-malformed` and is cached until expiry or refresh (gac-s10b), and is refused on the command line and CI and shown as malformed in the view (gac-s10c).
- **Files changed:** `stories/gac-s10a.md`, `stories/gac-s10b.md`, `stories/gac-s10c.md`, `reference/tenant-rules-format.md` (rule 4 and the accepted clarifications), `epics/e4-organisations-configure.md` (old AC3 row), `nfr-profile.md` (availability line, no last known good copy), `decisions.md`.

---

## 2026-12-18: Review run 2 decisions: CI repair rule, where the web refusal sits, and the split of gac-s10b and gac-s10c (Hamish King)

- **Context:** review run 2 passed gac-s10a (three medium findings) and failed gac-s10b (the fail-closed read sits in the gate-confirm block that production never reaches, because `skills.js` has already completed the stage and committed the artefact) and gac-s10c (a malformed base-branch rule file makes every pull request fail CI, including the one that repairs it; the story is also too large).
- **CI repair rule:** the owner approved: when the base branch's rule file is malformed, the continuous integration gate judges by the head file if and only if the head file is valid; a head file that is also malformed fails; "base ref unavailable" is a separate re-run state, not a malformed file. No override that lets a stage pass under weaker rules is added; the recovery path is stated and tested instead (CI via the rule above, the web via a refusal message that says how to fix the file and that the cache can take up to 5 minutes, the command line is local). A future web editor must read the raw text so a malformed file cannot block its own repair.
- **Where the web refusal sits:** the owner approved stating plainly that by the time the rules are read the stage is already recorded complete and the artefact committed, and that the move on to the next stage is what is refused, as the existing repository-resolution refusal and gac-s4 already do. The read goes outside the not-yet-complete block in `journey.js`'s gate confirm; moving it into `skills.js` is not done.
- **Split:** gac-s10b becomes gac-s10b1 (reader, adapter wiring and test mode, cache, refresh, isolation, and the confirm-path refusal) and gac-s10b2 (recording, migration and the view notices); gac-s10c becomes gac-s10c1 (thresholds on the web and command line), gac-s10c2 (web modes, which may fold into gac-s10c1), gac-s10c3 (the CI base branch) and gac-s10c4 (the settings view). Given in conversation as "Yes" to "Do you approve those three recommendations?"

---

## 2026-12-18: Stories rewritten for review run 2 and the split applied

- **Context:** the owner's run 2 decisions (CI repair rule, where the web refusal sits, the split of gac-s10b and gac-s10c) needed the artefacts written.
- **Decision:** gac-s10a is amended (a separate `settings` parameter so `context` keeps its meaning, size measured after normalisation, a DoR-file keyed frozen fixture, rated 3). gac-s10b becomes gac-s10b1 and gac-s10b2; gac-s10c becomes gac-s10c1 to gac-s10c4; the old files are marked superseded and kept. Dependencies: s10a to s10b1 to s10b2; s10a and s10b1 to s10c1 to s10c2; s10c3 after s10a and s10b1; s10c4 after s10b2 and s10c1. Two choices made in the writing for the owner to see: an unreadable or malformed file refuses the move on with HTTP 502 on the web, and a non-GitHub repository provider is refused (class `provider-unsupported`) rather than defaulted.
- **Files changed:** new `stories/gac-s10b1.md`, `gac-s10b2.md`, `gac-s10c1.md`, `gac-s10c2.md`, `gac-s10c3.md`, `gac-s10c4.md`; edited `stories/gac-s10a.md`, `gac-s10b.md` and `gac-s10c.md` (superseded markers), `gac-s10.md`, `gac-s11.md`, `gac-s12.md`, `gac-s13.md`, `gac-s18.md`, `gac-s19.md`, `epics/e4-organisations-configure.md`, `benefit-metric.md`, `nfr-profile.md`, `reference/tenant-rules-format.md` (split section), `decisions.md`.

---

## 2026-12-18: Review run 3: continuous integration is advisory for organisation rules, and the final split (Hamish King)

- **Context:** review run 3 found that continuous integration cannot enforce an organisation's rules as gac-s10c3 is written: the CI step that runs the definition-of-ready checks has `continue-on-error: true`, the check skips any story already signed off (the normal state while a pull request is open), and the story forbids editing the workflow.
- **Decision:** the owner approved option (b): continuous integration is advisory for organisation rules, exactly as it already is for the platform's own rules, and the gates view and the check list say so plainly. Making the CI step blocking is a separate, larger governance decision that affects every pull request and is not part of this feature; it needs its own decision before any story. gac-s10c3 stays one story (about 15 criteria), reads the base branch file with the existing `scripts/read-base-flag.js` pattern, reports what it finds and does not edit the workflow. Given in conversation as "Yes approve b".
- **The final split:** as proposed in `review/` run 3: gac-s10a1 (pure function) and gac-s10a2 (loader, settings parameter, templated messages, frozen fixture, check list); gac-s10b1a (resolver and reader adapter), gac-s10b1b (cache and refresh), gac-s10b1c (confirm-path refusal and the two-tenant wiring test); gac-s10b2a (recording) and gac-s10b2b (read states on the view); gac-s10c1a (web thresholds), gac-s10c1b (command line), gac-s10c2 (web modes, after gac-s10c1a), gac-s10c3 (CI, advisory), gac-s10c4a (settings display and rejections) and gac-s10c4b (states with no organisation column, platform faults, test seam and the visual test). Build order: gac-s10a1, a2; b1a, b1b, b1c; c1a, c1b, c2; then b2a, b2b, c3, c4a, c4b. The first group is the thin slice that changes what an organisation can enforce.

---

## 2026-12-18: Stories rewritten for review run 3 and the final split applied

- **Context:** the owner's run 3 decisions (CI advisory for organisation rules, option b; the final split) needed the artefacts written, and run 3 found two high-severity defects (the board relay gives the resolver no pool; the "raise only the Given/When/Then minimum" scenario cannot occur under the function's own rule).
- **Decision:** the stories are split as approved: gac-s10a1, gac-s10a2; gac-s10b1a, gac-s10b1b, gac-s10b1c; gac-s10b2a, gac-s10b2b; gac-s10c1a, gac-s10c1b, gac-s10c2, gac-s10c3, gac-s10c4a, gac-s10c4b. Build order: gac-s10a1, a2; b1a, b1b, b1c; c1a, c1b, c2; then b2a, b2b, c3, c4a, c4b. Fixtures now raise both minimums together, with story shapes that exist (3 criteria; 4 criteria with 3 in Given/When/Then form). Choices made in the writing for the owner to see: (1) the board relay takes its pool from `getDbPool()` so `products.js` needs no change; (2) a per-person reachability check (60 seconds) so a colleague's warm cache never hides a person's lack of access; (3) the read and refusal apply to the five checked stages only; (4) product-less journeys (`handlePostJourney`) and `handlePostStories` stay uncovered, an accepted gap the owner should confirm; (5) a `repo_provider` of null with owner and name set is treated as GitHub and any other provider is refused; (6) a file over 1 MB is reported as malformed with its own reason, which needs the listing entry's `size` (a small change to `artefact-fetcher.js`); (7) the view makes at most one live GitHub read per person and product per 10 seconds for an unreadable state; (8) CI reads the base file with a new script that follows `scripts/read-base-flag.js` and the workflow is not edited.
- **Recorded risk:** for `definition-complete`, nothing outside the web enforces an organisation's minimum: the command line judges a working copy file and CI reports only the definition-of-ready checks and only advisorily. The owner is asked to confirm this is acceptable.
- **Files changed:** new `stories/gac-s10a1.md`, `gac-s10a2.md`, `gac-s10b1a.md`, `gac-s10b1b.md`, `gac-s10b1c.md`, `gac-s10b2a.md`, `gac-s10b2b.md`, `gac-s10c1a.md`, `gac-s10c1b.md`, `gac-s10c4a.md`, `gac-s10c4b.md`; rewritten `stories/gac-s10c2.md` and `gac-s10c3.md`; superseded markers on `stories/gac-s10a.md`, `gac-s10b1.md`, `gac-s10b2.md`, `gac-s10c1.md`, `gac-s10c4.md` and updated markers on `gac-s10.md`, `gac-s10b.md`, `gac-s10c.md`; dependency lines in `gac-s11.md`, `gac-s12.md`, `gac-s13.md`, `gac-s18.md`, `gac-s19.md`; `epics/e4-organisations-configure.md`, `benefit-metric.md`, `nfr-profile.md`, `reference/tenant-rules-format.md`, `decisions.md`.

---

## 2026-12-18: Review run 4 decisions: the relay files, the refusal statuses, and the two gaps (Hamish King)

- **Context:** review run 4 of the first build group passed seven stories (ready after edits) and failed gac-s10b1c on one HIGH: the board's Advance relay in `products.js` turns any status of 500 or above into a generic "Advance failed", so the recovery message cannot reach the person on the board, and the main journey form would show a refusal as raw JSON.
- **Files:** the owner approved adding `src/web-ui/routes/products.js` (the relay passes the refusal message through) and `src/web-ui/views/kanban-view.js` (the board shows it) to the gac-s10b1c contract, and a page for the main journey form's refusal. These were approved for gac-s4 only and are approved again here for gac-s10b1c.
- **Statuses:** a malformed rule file is refused with HTTP 422 and error `rule-file-malformed` (the repository answered; the content is invalid); upstream read failures (not visible, fetch failed) with 502 and a timeout with 504; platform faults (reader not wired, product not found, provider unsupported, database fault) with 503. Never 403 for a repository that is not visible, because the relay turns 403 into "the security token is missing or expired". The relay and the page must show the recovery sentence whatever the status.
- **Gaps:** journeys created without a product get a distinct recorded and shown `no-product` state in gac-s10b1a (not `no-repository`), and making a product required for a new journey when the tenant has a connected product is a follow-on story (to be written, not part of this group). The stories route (`handlePostStories`) gets a guard call to the same resolver and one criterion in gac-s10b1c, so a refused definition confirm cannot be bypassed by posting stories. The "more stories" branches inside the gate confirm are already covered by the read. Given in conversation as "Yes" to "Do you approve these three: the two files, the status codes, and closing the two gaps as recommended?"
- **For the owner to confirm at sign-off, not yet accepted:** the clarifications the rewrite added beyond the three the owner accepted (the note control-character rule, `4.0` and `1e1` accepted as integers, non-object sections rejected) and the stated limits (the web definition stage counts criteria across the consolidated definition file; the command line is advisory for definition-complete; the per-process cache can serve two versions across machines for up to 5 minutes).

---

## 2026-12-18: Stories edited for review run 4

- **Context:** review run 4 of the first build group passed seven stories after edits and failed gac-s10b1c on one high finding; the owner's run 4 decisions (the relay files, the refusal statuses, the `no-product` state, the stories-route guard) are the entry above.
- **Decision:** applied in artefacts only. gac-s10b1c names the relay and board files, the statuses (422 malformed; 502, 504 and 503 for unreadable), the journey page, the stories-route guard and the `no-product` case. gac-s10b1a adds the `no-product` state, the `lookup-failed` class, the fail-closed missing pool when `DATABASE_URL` is set, the test-mode order with the eight existing tests named, and tenant identity rules. gac-s10b1b fixes single flight, the reachability class, empty logins, failed refresh and viewer refresh. gac-s10a1 fixes reason texts, evaluation order and the owner-accepted versus proposed clarifications. gac-s10a2 anchors the platform files at the platform install, hashes normalised text in the fixture and adds the stage list. gac-s10c1a, gac-s10c1b and gac-s10c2 are aligned on the `rules` argument, one modes source, streams and the working copy definition. gac-s10b2a and gac-s10b2b record and show `no-product` and the `lookup-failed` sentence.
- **For the owner to confirm at sign-off (not yet accepted):** the author's clarifications and limits (note control characters, `4.0` and `1e1`, non-object sections; the consolidated definition count; header-less definition-of-ready artefacts skip H2 so an organisation's raised minimum is silently not applied for about 217 of 786 existing DoR files, with an `org_thresholds_not_applied` event logged; the command line advisory; the per-process cache). gac-s10b1a (19 acceptance criteria) and gac-s10b1c (20) remain large and may be cut at test-plan time as noted in their findings sections.
- **Files changed:** `stories/gac-s10a1.md`, `gac-s10a2.md`, `gac-s10b1a.md`, `gac-s10b1b.md`, `gac-s10b1c.md`, `gac-s10b2a.md`, `gac-s10b2b.md`, `gac-s10c1a.md`, `gac-s10c1b.md`, `gac-s10c2.md`, `epics/e4-organisations-configure.md`, `decisions.md`.

---

## 2026-12-18: Review run 5 decisions: header-less readiness files and the split of gac-s10b1c (Hamish King)

- **Context:** review run 5 (a narrow verification) passed all eight first-group stories with no HIGH findings. It found about eighteen mechanical interface gaps (to be fixed in one more pass) and asked for two decisions.
- **Header-less definition-of-ready files:** when a definition-of-ready artefact has no story header, checks H2 to H9 are skipped, so a raised minimum would silently not apply. The owner approved option (b): the H2 check fails, as a recorded check, only when the organisation's effective minimum is above the platform floor and the artefact has no story header; organisations with no file or no raised value see no change; an organisation with a raised file is refused at that stage until the readiness file carries the header. The "not applied" event fires only when the effective value exceeds the floor. The existing platform-floor behaviour for header-less files is not changed by this feature.
- **Split of gac-s10b1c:** the owner approved splitting it into gac-s10b1c1 (the handler: the read and the refusal logic in the gate confirm, the recorded reasons and statuses, the stories-route guard) and gac-s10b1c2 (delivery and wiring: the relay passing the refusal through without a database pool, the board message, the journey page for the refusal, the real wiring in the server and the two-tenant wiring test), with gac-s10b1c2 after gac-s10b1c1. Given in conversation as "Yes please" to "Do you approve (b) for the header-less case, and the b1c split?"

---

## 2026-12-18: Stories edited for review run 5 (the last pass before test plans)

- **Context:** run 5 passed all eight first-group stories with no high finding and found interface gaps between stories; the owner decided the header-less readiness files and the split of gac-s10b1c (entry above).
- **Decision:** applied in artefacts only. gac-s10b1c is split into gac-s10b1c1 (the handler, statuses, recovery sentences and stories guard) and gac-s10b1c2 (the relay, board, journey page and wiring), with `not-a-file` refused 422 and a new `tenant-mismatch` class refused 404. The interfaces are named once: `hashRuleText` (gac-s10a1), `setModesPath` owned by `platform-floors.js` and re-exported, `readModesFile(path, stageNames)`, `resolveTenantRules` with `journeyTenantId` and `sessionTenantId` and a `floors` field, `checkRepositoryReadable` as a second injectable, the refresh route's redirects, and `runAndRecord({ ..., rules })`. The header-less rule (option b) sits in the validator (gac-s10a2) and is exercised on the web in gac-s10c1a. The second 422 for definition of ready gains `mode: 'block'` (gac-s10c2). The command line stderr means the returned string (gac-s10c1b).
- **For the owner to confirm at sign-off, not yet accepted:** the author's proposals and limits listed in the run 4 entry, plus the choices made here: the 404 for `tenant-mismatch`, the 422 for `not-a-file`, an invalid `settings` value returning the loader's floor instead of the constant 3, and the truncation of a rejected note to 100 code points.
- **Files changed:** new `stories/gac-s10b1c1.md` and `gac-s10b1c2.md`; edited `stories/gac-s10a1.md`, `gac-s10a2.md`, `gac-s10b1a.md`, `gac-s10b1b.md`, `gac-s10b1c.md` (superseded), `gac-s10b2a.md`, `gac-s10b2b.md`, `gac-s10c1a.md`, `gac-s10c1b.md`, `gac-s10c2.md`, `gac-s10c3.md`, `gac-s10.md`, `gac-s10b.md`, `gac-s10b1.md`, `epics/e4-organisations-configure.md`, `benefit-metric.md`, `nfr-profile.md`, `reference/tenant-rules-format.md`, `decisions.md`.

---

## 2026-12-18: Stories edited for the first-group test plans (the last pass before the definition-of-ready step)

- **Context:** the nine first-group test plans each listed criteria whose wording could not be tested exactly as written, and names and values the plan had to pin by choice.
- **Decision:** applied in artefacts only, as minimal wording edits with no criteria added, removed or renumbered, except that the unreachable `tenant-mismatch` 404 row is dropped from gac-s10b1c2 AC3 (the relay refuses another tenant's journey itself before the handler runs). Names pinned: `realReadTenantRulesFile` and `realCheckRepositoryReadable`; an absolute epoch-millisecond `deadline`; an optional `log` argument as the logging seam; `handlePostRulesRefresh` and the form field `product`; `resetRulesCache()`; the `readModesFile` return shape `{ modes, failedClosed, problem }`. Values pinned: rejection `setting` and `floor` for every class, the empty or null values of non-interpreting states, the notice texts, the command line unreadable message and its two class names. Choices for the owner to confirm: a `settings` value below the platform floor is raised to the floor, the board's Advance notice does not carry the organisation sentence, and the stories guard does nothing outside the completed-definition case.
- **Files changed:** `stories/gac-s10a1.md`, `gac-s10a2.md`, `gac-s10b1a.md`, `gac-s10b1b.md`, `gac-s10b1c1.md`, `gac-s10b1c2.md`, `gac-s10c1a.md`, `gac-s10c1b.md`, `gac-s10c2.md`, `decisions.md`.

---

## 2026-12-18: Sign-off of the first gac-s10 group and confirmation of every item in the confirmations file (Hamish King)

- **Decision:** the owner signed off gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10c1a, gac-s10c1b and gac-s10c2 to be built, and confirmed every item in `reference/gac-s10-group-owner-confirmations.md` as recommended: A1 to A18 (the author's choices: the statuses 404, 422 and 503, the 100-character note cut, the floor rule for a below-floor value, the header-less wording, the command line's names and message, the board notice without the organisation sentence, the per-person 60-second reachability check, null provider treated as GitHub, a file over 1 MB reported as malformed, the time budgets, the 30-second refresh window, the fixture floors 40 and 5, the replay sampling rule, the size and length limits, the HTML refusal page, the stories-route guard); B1 to B3 (the clarifications beyond the three accepted: control characters in a note, `4.0` and `1e1` accepted as integers, non-object sections rejected); C1 to C4 (the stated limits); D1 to D3 (the accepted gaps; the follow-on story `gac-s10-require-product` is named, not written); and E1 to E10 (merge gac-s10b1c1 and gac-s10b1c2 before any production deploy that contains b1c1, ideally with gac-s10c1a; the five one-line test edits in gac-s10b1c1's contract are approved; gac-s10a2 edits `gate-check-results.js`; the command line loader is a new file `src/enforcement/working-copy-rules.js`; the design system flag on gac-s10b1c2; the two manual aids in gac-s10b1c2's test file; the c2 dependency on c1b; the wording pass; the b1c1 and b1c2 review accepted as is; the sign-off itself).
- **Release rule recorded:** gac-s10b1c1 must not be promoted to production without gac-s10b1c2.
- **Build order:** gac-s10a1, then gac-s10a2 (the frozen fixture generated and committed before any validator edit), then gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, then gac-s10c1a, gac-s10c1b, gac-s10c2. Each is built by its own pull request.

---

## 2026-12-18: Notes for the stories that use interpretTenantRules, from the gac-s10a1 review

- **Context:** the independent review of gac-s10a1 failed it on one HIGH (a deeply nested array in a rejected setting made the function throw a stack overflow; being fixed before merge) and recorded how later stories must use the function.
- **Callers must catch:** `interpretTenantRules` is written never to throw on tenant text, but it throws `TypeError` for a bad `text` type and for invalid floors or modes (a platform configuration error, not a tenant error). Every caller (the gac-s10a2 loader, the web confirm in gac-s10b1c1, the command line in gac-s10c1b) wraps the call: a throw means refuse the stage, never fall back to the platform values and never surface as a raw 500.
- **The loader checks its own data first:** gac-s10a2 validates the floors and modes it passes in; a bad platform file is the loader's fail-closed result, not a tenant refusal.
- **Unrecognised keys are tenant text:** the entries in `notRecognised` can be up to about 10 KB, can contain control characters and dots (a key `a.b` and a path `a` then `b` look the same). gac-s10b2a (recording) and gac-s10c4a (display) escape and truncate each entry and cap the count wherever it is stored or shown. The function itself does not cap them.
- **Cosmetic:** a threshold written `-0` or `1e999` can appear in a rejection's `given` as `-0` or `Infinity` (which serialises to null); recorders treat `given` as display text only.
- **Large input:** the function normalises, decodes and hashes the whole input before the size check; callers fetch through the contents API (bounded), and the story keeps the order.

---

## 2026-12-19: gac-s10b1b merged: three notes for the record

- **Context:** the independent review of gac-s10b1b passed with findings and no code defect; these three points belong in the record.
- **Test-isolation edit accepted:** `tests/check-gac-s10b1a-resolve-tenant-rules.js` gained four lines that reset the rule cache for tests that resolve twice for one key, because the cache is process wide. No assertion changed. It sits outside the contract and was accepted as a small mechanical addition under the owner's standing instruction that such additions are decided by a reviewer.
- **Public repositories:** the per-person reachability check passes when the root listing of the repository succeeds for the person's own token. On a public repository the listing succeeds for any signed-in token, so there "reachable" means "publicly readable", and the rule file is already public. Accepted as intended; no extra protection is needed for content that is already public.
- **Untested boundaries:** the exact edges at 5 minutes (entry life), 60 seconds (reachability record) and 30 seconds (refresh window) are not tested, because the story does not say whether an age equal to the limit counts as inside or outside it. Either choice is acceptable; if the owner wants one pinned, a later story should state it and add the test.

---

## 2026-12-19: gac-s10b1c1 merged: release rule and releaseReady

- **Context:** gac-s10b1c1 (PR 1209) added the refusals in the gate confirm and the stories route, but the real rule file reader is wired in gac-s10b1c2, so no refusal is reachable in the test-mode app or in production.
- **Decision:** the pipeline state records `releaseReady` as `false` for gac-s10b1c1 although all 14 acceptance criteria are covered and the definition of done is complete with deviations. It is to be set true only together with gac-s10b1c2.
- **Rationale:** once the reader is wired this story alone makes every checked confirmation depend on a GitHub read and refuse on an unreadable or malformed file, with no refusal page, relay message or two-tenant test yet. Marking it releasable on its own would contradict the story's release order. The owner can change this; the rule is stated at the top of `dod/gac-s10b1c1-dod.md`.

---

## 2026-12-19: gac-s10b1c2 merged: driven browser check, known flake repeat, real GitHub smoke still open

- **Context:** gac-s10b1c2 (PR 1210) delivered the refusal to the board and the journey page and wired the real rule file reader for each organisation.
- **Driven browser check:** a Chrome session drove the real application against a local fake GitHub server, seeded with a malformed rule file for one case and a valid rule file for another. The malformed file gave a titled "Rule file refused" page on the journey confirm and the full sentence in the board alert; the valid file advanced a card from discovery to benefit-metric. This is browser evidence against a fake server, not real GitHub.
- **Known flake repeated:** the pull request's first Scenario A end-to-end run failed on `dsh-s4-resume-conversation-survives-restart`, the known chat-panel timing flake, and passed on re-run with no code change. It is not a regression.
- **Still open:** the manual smoke step against real GitHub (an empty repository, an organisation approval or single sign-on restriction on the person's token, and rate limits) has not been done. `releaseReady` is recorded `false` for gac-s10b1c2 so that the pair with gac-s10b1c1 (the owner's pending decision, also `false`) is released together after that step or an explicit acceptance of the risk.

---

## 2026-12-19: gac-s10c1a merged: driven browser check, pcr-s1 timing failure on this machine, mutation re-run open

- **Context:** gac-s10c1a (PR 1211) made an organisation's raised acceptance criteria and Given/When/Then minimums change the web definition and definition of ready verdicts, at the recorded check and at the refusal.
- **Driven browser check:** a Chrome session drove the real application against a local fake GitHub server serving a rule file that raised both minimums to 4. It was seeded through the existing seed routes, with the story files pre-created under `artefacts/e2e-board-seed` because the gate confirm writes its stub only when the file does not exist. The real validator was swapped in because test mode stubs it. Definition with 3 acceptance criteria showed the "Stage confirmed" page with the warning and the sentence "Set by your organisation's rule file; the platform minimum is 3."; definition of ready with 3 criteria was refused 422 with the H2 text and the same sentence. The definition-of-ready page showed no confirm button for the seeded session, so that confirm was submitted from the page with the session's anti-forgery token. The control (rule file absent, both pass as before) was proven only with curl against a scratch fake server, not in the browser. This is browser evidence against a fake server, not real GitHub.
- **Timing test:** `check-pcr-s1-test-runner` failed when run alone on this machine at 769 to 810 ms against a 749.8 ms limit, and master's own code in the same clone failed identically at 769 to 817 ms. This is machine speed, not the change: the limit is tighter than this machine currently allows. Two other timing tests (`check-p3.5-validate-trace`, `check-rb-s3-harness-agnostic-instructions`) failed only under load and pass alone.
- **Still open:** the mutation checks have not been re-run against the two tests added after review (T53 and T54), so it is not confirmed that they catch the three surviving mutations; the manual smoke step against real GitHub is also still open. `releaseReady` is recorded `false` for gac-s10c1a because its effect depends on the rule file read and refusal held in gac-s10b1c1 and gac-s10b1c2, which are the owner's decision; none of those two stories' values was changed.

---

## 2026-12-19: gac-s10c1b merged: command line check, output order interpretation awaiting the owner, process deviation, timing test

- **Context:** gac-s10c1b (PR 1212) made the two command line entry points (`gate-advance` and `bin/skills validate`) apply an organisation's raised thresholds from the working copy file `governance/tenant-rules.json`, for `definition-complete` and `dor-signed-off` only, advisory for the organisation's own rules.
- **Command line check:** the orchestrator ran the command line in a clone against `tests/fixtures/gac-s10c1a/definition-one-story.md`. With no rule file: exit 0 and the line saying the platform values apply. With a valid file raising the minimum to 4: exit 11 with `minimum 4 ACs required, found 3` and the hash of the judged file. With a malformed file: exit 8 with `malformed and was not applied: not valid JSON.` and no platform value substituted. With a folder at the path: exit 8 with `could not be read: not-a-file.`. Another gate printed no organisation lines. This was a clone run, not real GitHub; the command line makes no network call.
- **Interpretation awaiting the owner's view (non-blocking, the owner was told):** AC9 says the returned `stderr` is exactly the unreadable-file message, and AC11 says the advisory sentence is also printed when failing closed. The build keeps both by printing the advisory sentence and then the message line, so the message is the last line rather than the only content. If the owner prefers the message alone, the change is to drop the advisory sentence from the refused runs and amend AC11.
- **Process deviation:** the code was written before the tests (no red-first step). The independent review's 12 mutation checks, all caught, stand in for it; they show the tests can fail, not that they failed first. The test builds its mini-repository in temporary folders at run time and only two rule file fixtures are committed.
- **Timing test again:** `check-pcr-s1-test-runner` fails on this machine at about 770 to 810 ms against a 749.8 ms limit, and master's own code fails identically in the same clone, so it is machine speed and not the change. `check-rb-s3-harness-agnostic-instructions` fails only under load and passes alone. The full suite in a clone: 952 files, 2 failed, both of these.
- **Release:** `releaseReady` is recorded `true` for gac-s10c1b because it is command line only and independent of the held web release pair; the owner may overrule. The `releaseReady` of gac-s10b1c1, gac-s10b1c2 and gac-s10c1a was not changed and they remain the owner's decision. Open risk carried from the story: nothing outside the web enforces an organisation's raised `definition-complete` minimum.

---

## 2026-12-19: gac-s10c2 merged: organisation stage modes on the web, driven browser check and its limits, first build group fully merged

- **Context:** gac-s10c2 (PR 1213, merge commit 69e680524) made the web act on an organisation's stricter stage modes: `effectiveModeFor` in `src/web-ui/modules/gate-check-results.js` takes the stricter of the platform mode and the organisation's `settings.modes`, never weaker than the platform; definition of ready always blocks and its 422 body now carries `mode: 'block'`; when the platform modes file is unreadable every stage blocks. Independent review PASS with no high or medium findings; 15 mutations, all counted ones caught (M5 was a no-op edit and is not counted).
- **Red-first:** the tests were run before the code: 27 passed, 26 failed. The full suite in a clone: 953 files, 1 failed, `check-pcr-s1-test-runner` at 799.6 ms against a 749.8 ms limit; master's own code fails it identically, so it is machine speed and not the change.
- **Driven browser check and its limits:** a Chrome session drove the real application against a fake GitHub serving `{"schemaVersion":1,"modes":{"discovery":"block"}}`. A failing discovery confirm from the real form returned 422 `validation-failed` with mode `block` and the recovery sentence. The control (no rule file: a warning and a 303 to the next stage) was proven only with curl by the build agent, not in the browser. The board's Advance refusal was covered only by tests T31 and T32 (the relay plus the board script under a script sandbox) and was not driven in a browser. This is browser evidence against a fake server, not real GitHub; the manual smoke step against real GitHub is still open.
- **First attempt failed from setup, not the story:** the first browser attempt failed because of the orchestrator's own seeding mistakes (a missed click, and a stray journey under the product id `new` that shadowed the real one). It was an orchestrator setup error and not a fault in the story; the check passed once the setup was corrected.
- **Mechanical edit outside the contract:** in `tests/check-gac-s4-web-check-results.js` the expression `/check-modes/` was changed to `/modes file could not be read/`, because the unreadable-modes text now arrives through the `modes-unreadable` notice. It is a mechanical addition accepted under the owner's standing instruction for such additions; that test still passes, 76 of 76.
- **Release decision:** `releaseReady` is recorded `false` for gac-s10c2, held with the pair gac-s10b1c1 and gac-s10b1c2, consistent with gac-s10c1a, because an organisation's modes only take effect once an organisation's rule file is read.
- **First build group fully merged:** the FIRST BUILD GROUP (gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10c1a, gac-s10c1b, gac-s10c2) is now fully merged. Release rule: gac-s10b1c1 must not reach production without gac-s10b1c2. Held `releaseReady` values awaiting the owner: gac-s10b1c1, gac-s10b1c2, gac-s10c1a and gac-s10c2 are `false`; gac-s10c1b is `true`.


---

## 2026-12-19: Second build group readiness: review run 6 of five stories, gac-s10b2a taken to a definition of ready record, four stories held

- **Context:** the second build group is gac-s10b2a, gac-s10b2b, gac-s10c3, gac-s10c4a and gac-s10c4b. Two independent reviewers checked all five against the merged first group code (categories A to E, no questions). Reports: `review/gac-s10b2a-review-6.md`, `gac-s10b2b-review-6.md`, `gac-s10c3-review-6.md`, `gac-s10c4a-review-6.md`, `gac-s10c4b-review-6.md`.
- **Outcome of run 6:** gac-s10b2a 2 HIGH, 6 MEDIUM; gac-s10b2b 3 HIGH, 8 MEDIUM; gac-s10c3 0 HIGH, 9 MEDIUM; gac-s10c4a 1 HIGH, 8 MEDIUM; gac-s10c4b 1 HIGH, 7 MEDIUM.
- **gac-s10b2a:** the two HIGH findings (no route for the product id into `runAndRecord`; `appliedToVerdict` described as the old plan had it) were repaired in the story to match the merged code, without changing any behaviour (the product id arrives as a new argument from `journey.js`; the flag is recorded as it is after the validator call). Run 7 (`review/gac-s10b2a-review-7.md`) PASS, 0 HIGH, 2 MEDIUM, both answered in the story. Review state advanced to passed with `highFindings=0` and the test plan gate advanced with `node bin/skills`. The definition of ready record is written unsigned.
- **Held for the owner:** gac-s10b2b, gac-s10c3, gac-s10c4a and gac-s10c4b were not edited, test-planned or taken to a definition of ready record, because their HIGH or MEDIUM findings need decisions that belong to the owner: splits of gac-s10b2b and gac-s10c3, moving acceptance criteria between stories, a conflict with merged refusal tests, and the test seam of the visual spec. The items and the recommended answers are in `reference/gac-s10-group2-owner-confirmations.md`. No sign-off was given or written and no `dor-signed-off` advance was run for any story.
- **Open for the owner on gac-s10b2a:** what `runAndRecord` does when called without `rules` (item A2 of the group 2 confirmations); acceptance of the stated gap that no runnable real PostgreSQL check covers the migration.
- **Contract additions for gac-s10b2a:** an independent reviewer (`review/gac-s10b2a-contract-additions-judgement.md`) judged additions (a), (b), (d) and (e) mechanical, which rests on the owner's standing instruction that mechanical contract additions are decided by a reviewer; they stay in the contract. Addition (c) is split: the control character reading is consistent with decisions.md; the first 20 keys with no dropped count is for the owner (item A4 of the group 2 confirmations).


## 2026-12-19 — Real GitHub smoke step on staging for the first build group

**Context:** the first build group (gac-s10a1 to gac-s10c2) had only been proven against doubles, a local fake server and a driven browser check against a fake GitHub server. The manual smoke step named in the definition of done records for gac-s10b1c1, gac-s10b1c2, gac-s10c1a and gac-s10c2 was run on staging (build for pull request 1213, the gac-s10c2 merge) against a real GitHub repository.

**What was done:** the owner created a throwaway repository (`heymishy/skills-framework-throwaway-1`, public, empty at the start) and signed in to staging in the browser; a new staging product named "gac smoke test (safe to delete)" was created, using staging's mock model gateway so no token cost, and the repository was connected to it. The owner agreed that stage artefact commits from the mock model may land in that repository. Only `governance/tenant-rules.json` was written to it by the smoke step itself, one variant at a time; the refresh route (`POST /gates/rules/refresh`) was used between variants so the five-minute cache did not hide a change.

**Results (all on real GitHub, with the signed-in person's own token):**
- **Empty repository (no commits):** the read answered `repository-not-visible`, as already accepted in owner confirmation D3 (an empty repository shows as `repository-not-visible`).
- **Malformed rule file (`{ not json`):** a discovery confirm from the real confirm form landed on the titled "Rule file refused" page with the full sentence (malformed: not valid JSON; fix it and commit it; read again within 5 minutes; the stage is already recorded complete and its artefact committed; the refusal stops the move on).
- **Valid rule file raising both minimums to 4 with discovery set to `block`:** after a refresh, a new feature's discovery confirm was refused with HTTP 422 `{"error":"validation-failed","mode":"block", ...}` and the sentence that the stage is already recorded complete; the failure shown was the mock artefact's missing "Who It Affects" section.

**Not covered by this smoke step:**
- The raised-threshold notice and refusal at the definition and definition of ready stages on real GitHub (needs journeys driven through those stages; covered locally and in the tests).
- An organisation approval or single sign-on restriction answering 403 on the person's token, and rate limits: not testable with a personal repository.
- The repository was public, so "reachable" meant publicly readable and the private-repository path with the person's token was not exercised.
- The absent-file control on real GitHub (no `governance/tenant-rules.json`) was not run separately.

**Decision still open (owner):** whether to treat the smoke step as sufficient and set `releaseReady` true together for gac-s10b1c1, gac-s10b1c2, gac-s10c1a and gac-s10c2 (all held at false), or to run the remaining cases first. Production promotion remains the owner's. Nothing was promoted and no `releaseReady` value was changed by this step.

**Cleanup left to the owner:** the staging product and its two features, and the throwaway repository with its rule file and the mock artefact commits, can be deleted; the smoke step deleted nothing.


## 2026-12-19 — Owner approved the second group decisions; gac-s10b2a signed off

**Context:** the second-group readiness run (review run 6) found problems in four stories that needed owner decisions, collected with recommendations in `reference/gac-s10-group2-owner-confirmations.md`.

**Decision:** Hamish King, as engineering lead, approved every recommendation (A1 to D6) and signed off gac-s10b2a to be built, given in conversation as "Yes" to "Do you approve the recommendations, and sign off gac-s10b2a to be built?". gac-s10b2b and gac-s10c3 are to be split, the criteria moved as recommended, and gac-s10c4a and gac-s10c4b repaired. Item A2 (`runAndRecord` throws without `rules` for a checked stage) is approved as a later behaviour change in its own small story, not part of gac-s10b2a.

**Rationale:** the recommendations keep each story to one build, move criteria to where their data exists, and keep the merged code safe. The split and repaired stories still need their own reviews, test plans, definition of ready and named sign-off; none is signed off yet.


## 2026-12-19 — Absent-file control on real GitHub; the four held release flags set to true

**Context:** the real GitHub smoke step (entry above) had left one control open: no rule file in the repository, which is the state most products will be in after release. The first build group's `releaseReady` was held at `false` for gac-s10b1c1, gac-s10b1c2, gac-s10c1a and gac-s10c2 pending that step or the owner's acceptance of the risk (gac-s10c1b was already `true`).

**What was done:** the rule file was deleted from the throwaway repository, the product's rule file was refreshed through the refresh route, and a new feature's discovery confirm was pressed on staging (build for pull request 1213). With no rule file, the same failing discovery that was refused under a `block` setting went on with the normal warning page ("Stage confirmed", the failed check listed, a Continue button, no organisation sentence), so the platform default applied. The page also said the result of each rule check was recorded, which is the first sign on the real database that the results table (gac-s4) saves rows; no row was read back directly.

**Decision:** Hamish King, as engineering lead, 2026-12-19, said "Yep happy with that" to the recommendation to set `releaseReady` to true together for gac-s10b1c1, gac-s10b1c2, gac-s10c1a and gac-s10c2. They were set with `node bin/skills advance`. The unproven remainder is accepted: private repositories and an organisation approval or single sign-on restriction on the person's token (the same token already does the product's artefact commits, which run first), the raised-threshold notice on real GitHub (the same code runs whether or not GitHub is real), and rate limits (named `fetch-failed` refusal, covered by tests).

**Notes:** `releaseReady` is a record only; no promotion was approved or requested, and promotion stays with the owner. After release every product with a connected repository does one GitHub read of up to 1.5 seconds at each checked stage confirm; nobody has measured that in production. The release rule stands: gac-s10b1c1 must not reach production without gac-s10b1c2.

## 2026-12-19 — Second group stories split and repaired after the owner's approval; review runs 7 and 8; mechanical additions

**Context:** On 2026-12-19 the owner (Hamish King, engineering lead) approved every recommendation in `reference/gac-s10-group2-owner-confirmations.md` (A1 to D6). This entry records how the approved decisions were applied and what independent reviewers decided inside the owner's standing instruction that mechanical contract additions are delegated to a reviewer.

**Decision:** (1) gac-s10b2b was split into gac-s10b2b1 (the view) and gac-s10b2b2 (the refusal link, the 1700 millisecond race and the 10 second memory); its criteria 11 and 15 moved to the placeholder story gac-s20 (list recorded results by feature), and gac-s10c4a shows `No result recorded for this product yet` meanwhile (B1 to B4). The refusal sentence and `refreshUrl` apply to eight classes, not to `tenant-mismatch` or `product-not-found`; merged test T46 of `tests/check-gac-s10b1c1-confirm-refusal.js` is reversed for the eight classes inside gac-s10b2b2 as a listed contract change, together with the key set assertion, the `expectedMessage` helpers of that file and of `tests/check-gac-s10b1c2-relay-wiring.js`; `tests/check-gac-s10c2-web-modes.js` is not changed. A refresh clears the 10 second memory (B4). (2) gac-s10c3 was split into gac-s10c3a (read the base branch file) and gac-s10c3b (the advisory report); the continuous integration note moved to gac-s10c4a, shown in every state (C2); a base file over 1 MB is judged malformed (C3); a fault in the report never changes the exit code (C4). (3) gac-s10c4a and gac-s10c4b were repaired (D1 to D6, option A for the test seam: no server change; layout-dependent criteria AC9 to AC12 of gac-s10c4b at widths 320, 767, 768 and 1024). (4) The follow-on for item A2 (`runAndRecord` throws without `rules` for a checked stage) is the placeholder gac-s21, named in the repo's `gac-sNN` convention (the owner's descriptive name is `gac-s10-runandrecord-requires-rules`); it changes merged code and tests and is not ready for test plan. gac-s10b2a was not touched (another agent builds it); its downstream line still names gac-s10b2b.

**Mechanical additions decided by independent reviewers on the owner's standing instruction (review run 7):** gac-s10c3a: exit codes 1, 3 and 4 are new to the script (`read-base-flag.js` uses 0 and 2 only), any internal fault exits 2 so it cannot be read as `absent`, the implementation lives in `src/enforcement/base-rules-reader.js` with `scripts/read-base-rules.js` a thin command line (the runtime image does not hold `scripts/`), and a folder, link or submodule is found from the tree entry (`ls-tree --full-tree`), because `git cat-file -e` fails for a submodule and would report it absent. gac-s10b2b1: `mayConfirm(req)` is exported from the viewer guard so the refresh control and the route use one role test. gac-s10c3b: the last report line comes from the validator's `checks` array (there is no `H2 PASS` text in the validator), a rejected value is printed as escaped JSON text, and the check list change selects its entries by evidence (14 entries today). Review 7 and 8 findings that go beyond the approved decisions are in `reference/gac-s10-group2b-owner-confirmations.md` (E1 to E8) for the owner at definition of ready.

**Rationale:** Each split keeps one reviewable build per story; each added behaviour was either required to make an approved decision testable or closes a way a failure could be read as a pass. Nothing was signed off: every new story is at review passed and awaits its own definition of ready sign-off.

**Bookkeeping:** `.github/pipeline-state.json`: initial entries created by a one-off script for gac-s10b2b1, gac-s10b2b2, gac-s10c3a and gac-s10c3b (the permitted exception), the superseded entries for gac-s10b2b and gac-s10c3 removed (the first group kept none for superseded stories), `hasDesignSystemTrack: true` and the real `acTotal` set on gac-s10c4a and gac-s10c4b through `node bin/skills advance` and then corrected from the text `"true"` the harness wrote to the boolean by a second one-off script (the harness coerces integers only); integrity check passes.


## 2026-12-19 — Six second-group stories signed off; items E1 to E8 accepted

**Context:** after the owner approved the group 2 decisions, the readiness run split and repaired the remaining stories (review runs 7 and 8, test plans, verification scripts and unsigned definition of ready records for gac-s10b2b1, gac-s10b2b2, gac-s10c3a, gac-s10c3b, gac-s10c4a and gac-s10c4b). Eight smaller items (E1 to E8) were collected in `reference/gac-s10-group2b-owner-confirmations.md`, each recommended "accept".

**Decision:** Hamish King, as engineering lead, signed off all six stories to be built, given in conversation as "Sign off all" to "As engineering lead, do you sign off gac-s10b2b1, gac-s10b2b2, gac-s10c3a, gac-s10c3b, gac-s10c4a and gac-s10c4b to be built?", asked together with whether E1 to E8 are accepted as recommended; E1 to E8 are recorded as accepted. The six stories were advanced with `node bin/skills gate-advance` to the definition of ready gate.

**Rationale and notes:** every item was recommended "accept" and none blocked a build. Merge order governs the builds: gac-s10b2b1 before gac-s10b2b2, gac-s10c3a before gac-s10c3b, gac-s10c4a after gac-s10b2a, gac-s10b2b1 and gac-s10b2b2, and gac-s10c4b after gac-s10c4a. Items listed in the test plans as criteria needing a story edit are not decided by this sign-off. Process note: the first write of the sign-off lines removed one blank line per record; it was restored before the commit.

## 2026-12-20: gac-s10b2a merged: each check result records the rule file in force; migration unproved until staging

- **Context:** gac-s10b2a (PR 1214, merge commit 09898eac2) makes each saved check result row record the product id, the rule file hash, the rule file state and the applied settings (four new nullable columns, a new index on tenant, product and time, a fifteen-column insert, and `latestRuleFileHash` on the store). Independent review PASS with no high or medium findings; 27 mutations, 25 caught outright, the two low survivors fixed by T55 and T56 (test numbers 55 and 56) and re-run.
- **Red-first and checks:** the tests were run before the code: 12 passed, 44 failed. All PR checks passed on GitHub, including the new Fake database differential check, Scenario A, Scenario B and the cross-tenant spec. The final test file prints 58 assertions, all passing on merged master.
- **Timing tests again:** the full suite in a clone: 954 files, 3 failed, all known load-related timing tests. `check-rb-s3-harness-agnostic-instructions` and `check-p3.5-validate-trace` pass when run alone; `check-pcr-s1-test-runner` measured 860.9 ms against a 749.8 ms limit and fails on master's own code on this machine too, so it is machine speed and not the change.
- **Migration unproved:** the migration was not run on a real PostgreSQL database; the fake database treats the column and index statements as no-ops, so criteria AC1 to AC3 (Acceptance Criteria 1 to 3) rest on SQL text and order. The merge's staging deployment is its first real run; the orchestrator checks that on staging after this bookkeeping.
- **Item A2 still open:** item A2 (calling `runAndRecord` without `rules`) was deliberately left alone and is owner-approved as the separate story gac-s21; it is still open.
- **Mechanical edit outside the contract:** `tests/check-gac-s4-web-check-results.js` line 240 now allows `ALTER` in its list of non-write statements; accepted under the owner's standing delegation for mechanical additions.
- **Release:** `releaseReady` is recorded `false` for gac-s10b2a, held until the orchestrator confirms the migration ran on staging; no other story's `releaseReady` was changed. The stored value is a real boolean.
- **Harness defect again:** `gate-advance` to `definition-of-done` did not move the story's stage; a separate `advance` with `stage=definition-of-done` was needed, as on every earlier story.


## 2026-12-20 — gac-s10b2a migration confirmed on staging; release flag set true

**Context:** gac-s10b2a (record which rule file was in force with each check result) added four nullable columns, an index and a fifteen-column insert to the check results table. The migration could not be proved on a real PostgreSQL database before merge, so its definition of done held `releaseReady` at `false` until the first real run.

**What was checked:** the merge of pull request 1214 deployed to staging (the deploy, the mocked smoke test and the real-staging end-to-end confirmation all passed; only the production promotion step is waiting, and it stays with the owner). A new feature was started on the staging smoke-test product and its discovery stage was confirmed from the real confirm form. The result page said "The result of each rule check was recorded." and did not show the "Not recorded" notice, which is what appears when the save fails. A failed migration or a failed fifteen-column insert would have produced that notice.

**Limit:** this is confirmed from the page, not by reading a row back from the database; there is no database or server log access from this session. The new columns' contents (product id, hash, state, applied settings) were therefore not inspected on the real database.

**Decision:** `releaseReady` for gac-s10b2a is set to `true` with `node bin/skills advance`, on the basis above. This is a record only; no promotion was approved or requested, and promotion stays with the owner.

## 2026-12-20: gac-s10b2b1 merged: the gates view shows the rule file read state, refresh outcome and control; staging check pending

- **Context:** gac-s10b2b1 (PR 1215, merge commit ae4c6456e) adds to the gates view the four rule file notices, the refresh outcomes and button, and a product selector, with the notice wording moved to one shared module. Independent review PASS WITH FINDINGS, no high findings; 26 mutations were tried and four test-gap survivors were fixed (tests T35, T32, T8a, T27 and T17) and re-run, all killed. The story test file prints 51 assertions, all passing on merged master; the red-first run before any source edit was 9 passed, 41 failed.
- **Checks:** all GitHub checks on the PR passed, including Scenario A, Scenario B and the fake database differential check.
- **Full suite in a clone: 5 failed, none from this story.** Three are known timing tests under load (`check-pcr-s1-test-runner`, `check-p3.5-validate-trace`, `check-rb-s3-harness-agnostic-instructions`). `check-bri-s3.1-mock-llm-gateway` passes alone in under a second. `check-gac-s10c1b-cli-thresholds` passes alone but takes about 99 seconds, close to the runner's 120 second per-file limit, so it timed out under load.
- **Two long-running test files near the 120 second limit:** the `gac-s10c1b` cli-thresholds file (99 seconds alone) and the `gac-s10c3a` file, which was sped up from 85 to 154 seconds down to about 21 seconds. Proposal only, not started and not approved: a small follow-up story to speed up the `gac-s10c1b` test file in the same way.
- **Local browser limit and pending staging check:** a driven browser check at the first implementation commit with a fake GitHub showed the `No repository:` notice, the `No rule file:` notice with its Refresh button, and the `Malformed:` notice. The refresh outcomes and the product selector were not seen, because local test product ids are not UUIDs and the story answers 404 for them by design. They need a check on staging after the merge deploys; the orchestrator does that.
- **Decision on resolver state `no-product`:** the story and the signed-off definition of ready disagreed (the DoR warning row pinned "no notice"). The build shows the fail-closed `Could not read` notice with the `fetch-failed` sentence, as the story says; test T35 pins it and the independent reviewer agreed. The state cannot arise from `/gates`, because a product is always chosen first. The DoR warning row for `no-product` and `not-read-test-mode` (a known state that shows no notice in this story) was corrected to match the build: a mechanical contract wording fix decided by the independent reviewer (its recommendation) under the owner's standing instruction; the sign-off lines were not changed.
- **Mechanical edit outside the contract:** two lines in `tests/check-gac-s2-gates-view.js` `fakePool` (a regex and two fixture products), test only, assertion text unchanged; accepted under the owner's standing delegation. 14 check list entries moved from `journey.js` line 2896 to 2887.
- **Release:** `releaseReady` is recorded `false` (a real boolean) for gac-s10b2b1: it is released as a pair with gac-s10b2b2 (and with gac-s10c4a and gac-s10c4b), and the staging check of the refresh button and selector is pending. No other story's `releaseReady` was changed.
- **Harness defect again:** `gate-advance` to `definition-of-done` did not move the story's stage; a separate `advance` with `stage=definition-of-done` was needed, as on every earlier story.

## 2026-12-21: gac-s10c3a merged: continuous integration can read the rule file from the base branch; released with gac-s10c3b

- **Context:** gac-s10c3a (PR 1216, merge commit fd6b98829) adds `src/enforcement/base-rules-reader.js` and `scripts/read-base-rules.js` (exit 0 file, 1 no such file, 2 unreadable or usage, 3 folder or submodule or link, 4 over 1 MB) and one wiring line in `bin/skills` in the `--ci` branch. No workflow file was edited. Nothing reads exits 1, 3 and 4 yet; that is gac-s10c3b.
- **Result and checks:** all GitHub checks passed, including Scenario A and Scenario B. Red-first run: 4 passed, 40 failed. Independent review PASS with no high or medium findings; 19 mutations were tried, 15 killed, two equivalent survivors, and two dash-leading-ref survivors killed by T15b added after the review. The story test file prints 45 assertions, all passing on merged master. Full suite in a clone: 955 files, 3 failed, all known timing tests (`check-pcr-s1-test-runner`, `check-rb-s3-harness-agnostic-instructions`, `check-p3.5-validate-trace`).
- **Lesson, now in every later build brief: the suite runner has a 120 second per-file limit.** The first version of the story test file took 85 seconds alone and 154 seconds under load, so it failed in the orchestrator's full suite as a timeout. The build agent sped it to about 21 seconds (verified by the orchestrator) and kept all 45 tests, with one deliberate reduction: T40 no longer nests a run of `tests/check-gac-s10c1b-cli-thresholds.js` by default, because the suite already runs that file; it asserts instead that three working-copy report lines in `bin/skills` appear once each, unchanged (`GAC_NESTED_CHECKS=1` restores the nested run). Every later brief must state the limit and require a measured per-file duration, alone and under load.
- **T36 scope change:** the layering check now asserts that nothing under `src/enforcement/` requires from `scripts/` (it was `src/`), because `src/modules/incident-recorder.js` on master already requires `scripts/lib/incident-store`. The reviewer accepted it; recorded as a mechanical test isolation change under the owner's standing instruction.
- **Proposed follow-up, not started and not approved:** the `gac-s10c1b` test file (99 seconds alone; 87 seconds in the re-run for this story) remains close to the 120 second limit; a small story to speed it up in the same way.
- **Release:** `releaseReady` is recorded `false` (a real boolean) for gac-s10c3a: the reader is inert without the report, so it is released with gac-s10c3b. No other story's `releaseReady` was changed. The harness again did not move the stage on `gate-advance` to `definition-of-done`; a separate `advance` was needed.

## 2026-12-21: gac-s10b2b2 merged: a refused move on points at the refresh control, and the gates view is bounded; released with gac-s10b2b1, gac-s10c4a and gac-s10c4b

- **Context:** gac-s10b2b2 (PR 1217, merge commit 6939c0512) makes a refused stage confirm point at the refresh control for eight of the ten refusal classes (a sentence, `refreshUrl` in the JSON body, a link on the Rule file refused page, `refreshUrl` carried by the board relay; not for `tenant-mismatch` and `product-not-found`; owner decision B3), makes the gates view race the resolver against a 1700 millisecond timer, and remembers an unreadable result for 10 seconds in a new memo module, cleared on refresh (owner decision B4).
- **Result and checks:** all GitHub checks passed, including Scenario A and Scenario B. Red-first run: 12 passed, 55 failed. The story test file prints 67 assertions, all passing on merged master (4.1 seconds alone). Independent review PASS WITH FINDINGS with no source defect: 48 mutations were tried one at a time with the tree clean at the end; the findings were fixed in the tests (two vacuous tests, one weak test, a runner that could exit 0 when a test never settled, relay prefix cases, the stored entry key set) and the four survivors were re-run and killed.
- **Suite:** full suite in a clone: 956 files, 3 failed, all three known timing tests (`check-pcr-s1-test-runner`, `check-rb-s3-harness-agnostic-instructions`, `check-p3.5-validate-trace`).
- **Merged-test changes:** three, none a surprise. Two were listed contract changes under owner decision B3: `tests/check-gac-s10b1c1-confirm-refusal.js` (sentence and key set expectations of T9 to T18; T46 reversed for the eight classes and kept for the two) and `tests/check-gac-s10b1c2-relay-wiring.js` (`expectedMessage` and the `refreshUrl` assertion in I4 to I8); `tests/check-gac-s10c2-web-modes.js` was unchanged. The third was one added line outside the list, `memo.reset()` at the top of `get()` in `tests/check-gac-s10b2b1-gates-view-notices.js`, for test isolation with no assertion changed (mechanical, under the owner's standing delegation). 14 check list entries moved from `journey.js` line 2887 to 2904.
- **Staging check pending:** nothing in this story has been seen in a browser; it needs a real UUID product. The orchestrator will check it on staging after the merge deploys (staging sign-in is pending). Evidence so far is unit and integration only.
- **Release:** `releaseReady` is recorded `false` (a real boolean) for gac-s10b2b2: it is released as a pair with gac-s10b2b1 and with gac-s10c4a and gac-s10c4b, and the staging check is pending. No other story's `releaseReady` was changed.
- **Harness defect again:** `gate-advance` to `definition-of-done` did not move the story's stage; a separate `advance` with `stage=definition-of-done` was needed. This is the sixth time.

## 2026-12-21: gac-s10c3b and gac-s10c4a merged: the CI report of the organisation rule file and the settings table on the gates view

- **Context:** gac-s10c3b (PR 1218, merge commit 9e9af6fd8) adds an advisory report to `skills validate --story --ci` that judges the organisation's rule file as found on the base branch, using the gac-s10c3a reader, and never changes the exit code. gac-s10c4a (PR 1219, merge commit 4194abc49) adds to the gates view one table with the platform value, the organisation value and which is in force for seven settings, plus rejections, not recognised keys, the note, the last recorded hash and a continuous integration (CI) note.
- **gac-s10c3b result and checks:** red-first run 12 passed, 63 failed; 78 assertions pass on merged master (about 5 seconds alone). Independent review PASS WITH FINDINGS, no high finding: 30 mutations, 26 killed, three survivors killed by T73 to T75 added after the review, one equivalent. Full suite in a clone: 957 files, 3 failed, the three known timing tests.
- **The CI failure, its cause and the lesson:** the first CI run of PR 1218 failed (`Lint, typecheck, test, build`) on a new regression in the story's own test file. T66 compared `governance/check-list.json` against a frozen copy of the file and drifted when master moved (gac-s10b2b2 re-pointed 14 `journey.js` citations from line 2887 to 2904). It was reproduced on Linux (WSL) by merging master into the branch and fixed (commit 73798a4ee) by making T66 and T65 ignore the line and text of citations on files the story does not change (those lines are guarded by `scripts/check-gate-list.js`) and T71 find the workflow step by content. The second CI run passed all checks. Lesson, now in every build brief: never freeze a copy of a file other stories also edit, and run the story's tests on a merge with current master (on Linux via WSL) before opening a PR.
- **Seen in a real CI job:** the real Assurance Gate log of PR 1218 showed the new report lines for each story (`ADVISORY (organisation rules): judged base origin/master hash none`, then `H2 PASS`). That proves in the real job that `GITHUB_BASE_REF` is set and `origin/<base>` resolves (verification scenario 13). The failure paths (`H2 FAIL` and the others) are proved by tests only.
- **AC10 position (not an approval):** the story says that if git cannot be started the report says `could not be produced`; the merged gac-s10c3a reader reports `ref-unavailable` for an unresolvable base instead, so the report prints `FAIL the base branch could not be read; re-run this job` with the exit code unchanged (T49 pins it; T50 and T35 prove the could-not-be-produced paths). The PR body stated this and recommended accepting it as built and editing the story wording. The owner merged the PR but gave no separate explicit answer: merged with the deviation stated in the PR body; the explicit decision on the story wording is still open. Other recorded points: the plan's below-floor example was wrong (the test uses 5 and 1); the no-definition-of-ready line has no `(local run)` suffix (T75); AC10b was built to T51; nested runs are off by default (`GAC_NESTED_CHECKS=1`).
- **gac-s10c4a result and checks:** red-first run 3 passed, 44 failed; 53 assertions pass (T1 to T43, N1 to N4, R1 to R6; 0.8 seconds alone). Independent review PASS, no high or medium finding: 86 mutations, 73 caught; the 13 survivors were unpinned defensive or layout behaviour, closed by R1 to R6 with 14 variants re-run and caught. Two mechanical edits to merged test files, no assertion weakened: `tests/check-gac-s2-gates-view.js` (the `topText` helper also stops at the settings block) and `tests/check-gac-s10b2b1-gates-view-notices.js` T36 (no-pool expectation, plus an assertion that the legend follows the block); one added test, T43, pins the default of `deps.latestRuleFileHash` to the real function. Run on Linux (WSL) merged with current master: all pass. Full suite in a clone merged with master: 958 files, 1 failed, the known timing test `check-pcr-s1-test-runner`.
- **Not driven in a browser:** local test ids such as `fake-product-N` are rejected by the view's UUID guard by design. It was proved in-process with the real artefact fetcher and resolver, a fake GitHub and the fake database (200 with the full table, the discovery row block `In force: your organisation`, rejection, not recognised, note, hash fallback, CI note); the hash states beyond the fallback are proved by tests only. The 768 pixel structural review (verification scenario 14) is the owner's manual step; layout at 320, 767, 768 and 1024 pixels is gac-s10c4b's. AC8 shows no time after `recorded before rule files existed`, as the DoR instructs: an open owner question.
- **releaseReady changes (a real boolean each):** set `true` for gac-s10c3b: the report is advisory only, never changes the exit code, and has now been seen in a real CI job. Set `true` for gac-s10c3a, which had been held `false` only because its reader is inert without gac-s10c3b; both are merged and proven in the real CI run. The owner can overrule both. Set `false` for gac-s10c4a: it is released as a pair with gac-s10b2b1, gac-s10b2b2 and gac-s10c4b, and the staging check of the gates view is still pending (staging sign-in is pending). No other story's `releaseReady` was changed. No promotion is approved by this entry.
- **Follow-ups, not started and not approved:** the `gac-s10c1b` test file (87 to 107 seconds alone) remains a proposed small story to speed up. The harness again did not move the stage on `gate-advance` to `definition-of-done` (the seventh and eighth time); a separate `advance` was needed.


## 2026-12-21 — Staging pass for the second build group's visible stories (gac-s10b2a, b2b1, b2b2, c3b, c4a)

**Context:** the stories gac-s10b2b1, gac-s10b2b2 and gac-s10c4a could not be shown in a local browser (the local test database names products `fake-product-N`, which the gates view and the refresh route reject as non-UUID ids by design). Their evidence was tests only. After the owner signed in to staging, the merged build (the later deploy, which includes pull requests 1214 to 1219) was checked in the real browser against the throwaway repository, using a real UUID product, with the signed-in person's own token.

**What was seen on staging:**
- **Product selector:** the gates view lists the ten products that have a connected repository, with the current one marked; the selector is a row of links above the notices.
- **No rule file:** the "No rule file" notice, the "Refresh the rule file now" button, a platform-only settings table, and "Last recorded hash: none, recorded 2026-12-20T08:01:08.208Z", a row read back from the real database, which is direct evidence that the gac-s10b2a migration ran and that the recording works on real PostgreSQL (the earlier confirmation had only shown the page text). The continuous integration note appears once.
- **Rich rule file** (criteria minimum 10, Given/When/Then minimum 4, discovery block, definition of ready warn, a note, an unknown key): after Refresh the page said "Refreshed." and showed the three-column table with "In force: your organisation" on the three changed rows and "In force: platform" on the others, the high-minimum alert ("Stories need 10 acceptance criteria to pass, and stories with fewer will fail"), the rejection ("modes.definition-of-ready: warn is weaker than the platform mode block", with the row falling back to the platform's block), the unknown key, the note, "The rule file changed since the last confirmation", and the hash now in force.
- **Refresh twice:** the second press within 30 seconds said "Refreshed less than 30 seconds ago."
- **Malformed rule file:** after Refresh, the "Malformed" notice with the full sentence; then a discovery confirm from the real form was refused on the "Rule file refused" page, which now ends "Or press refresh on the gates view for this product." and carries the link "Open the gates view for this product" before "Back to journeys" (gac-s10b2b2).

**Not covered:** the "Could not read" timeout notice and the ten second memory (no way to make the real GitHub slow, and the memory is only observable by request counts); the board's Advance alert on staging; a private repository and an organisation approval or single sign-on restriction; the owner's manual 768 pixel structural review of the selector and notice block; the first-time hash states other than "none" and "changed".

**Cleanup done:** the rule file was removed from the throwaway repository at the end, leaving it neutral. The staging product "gac smoke test (safe to delete)", its five features and the repository's mock artefact commits remain for the owner to delete.

**Release flags:** unchanged. gac-s10b2b1, gac-s10b2b2 and gac-s10c4a stay `false` because the stories release as a pair with gac-s10c4b (not yet merged); the recommendation is to set all four to `true` together once gac-s10c4b is merged and checked.

## 2026-12-21: gac-s10c4b merged: the gates view with no usable organisation file, and the second build group is complete

- **Context:** gac-s10c4b (PR 1220, merge commit 328738d4b) makes the gates view say clearly what is and is not in force when there is no usable organisation file: a platform-only Settings table with the lead line `These are the platform's own values.` for no file or no repository, plus `Your organisation's file is not in force.` for unreadable or malformed; odd resolver outcomes all show as unreadable with the page still 200; the test mode line `Rule files are not read in test mode` only when `NODE_ENV` is test; and a corrupt platform floors or modes file shows its exact `Platform fault` sentence once as a `role="alert"` block in every state. It adds the browser layout spec `tests/e2e/gac-s10c4b-gates-settings-view.spec.js` (cases E1 to E8; owner decisions D5 option A and D6 automated visual test).
- **Result and checks:** all GitHub checks on PR 1220 passed, including Scenario A and B, Core browser tests and Playwright E2E smoke tests. Red-first: the plain Node file ran 23 passed, 12 failed and the spec 7 of 8 (E7 was a flaw in the spec, fixed). The story file `tests/check-gac-s10c4b-gates-states.js` has 37 assertions (under 2 seconds alone). The spec ran in a real browser on Windows (8 of 8) and, after the merge, in the PR's real CI job `Playwright E2E smoke tests` on Linux with the repository's own configuration: all 8 passed (E1 to E8, inside 306 passing tests in that job). Independent review PASS WITH FINDINGS, no high finding: 49 mutations, 38 killed, 8 survived harmlessly, 3 real findings fixed (T7b, T3, and T18 with T24b) and re-run. One accepted gap: the hidden-label breakpoint (769 versus 770 pixels) cannot be told apart at the sampled widths. Tests on Linux (WSL) merged with current master: all passed. Full suite in a clone: 960 files, 2 failed: the known timing test `check-pcr-s1-test-runner` and `tests/check-lpw-s2-capability-matrix.js`.
- **The capability-matrix miss and its lesson:** the second failure was a real miss of this story. Every browser spec must be listed once, with a lane, in `tests/e2e/capability-matrix.json`, and the new spec was not. Found by the full suite and fixed in 696276eab (entry: capability diagrams, lane extended, copying the gac-s2 gates view spec). Lesson for later stories: a new browser spec must be added to the capability matrix. Two mechanical edits outside the contract, both accepted under the owner's standing delegation: `tests/check-gac-s10c4a-gates-settings.js` T14 (one assertion now checks `>Your organisation<` and `Your organisation:` instead of the bare text, because this story's own line contains `Your organisation's file`) and the capability-matrix entry.
- **The second build group is now fully merged:** gac-s10b2a (PR 1214), gac-s10b2b1 (PR 1215), gac-s10c3a (PR 1216), gac-s10b2b2 (PR 1217), gac-s10c3b (PR 1218), gac-s10c4a (PR 1219) and gac-s10c4b (PR 1220).
- **releaseReady approval (a real boolean `true` each):** set `true` for gac-s10b2b1, gac-s10b2b2, gac-s10c4a and gac-s10c4b. Approval: Hamish King, as engineering lead, 2026-12-21. Given in conversation as "Yes please" to "may I set releaseReady to true for the four paired stories together: gac-s10b2b1, gac-s10b2b2, gac-s10c4a and gac-s10c4b?". Basis: tests and independent reviews for all four; the staging pass covering gac-s10b2b1, gac-s10b2b2 and gac-s10c4a (entry "Staging pass for the second build group's visible stories", commit fadf80935); and, for gac-s10c4b, the layout spec passing in the real CI on Linux. Accepted remainder: the owner's own manual 768 pixel structural review (verification scenario 14) is still pending; the lines specific to gac-s10c4b (platform-only lead lines for malformed or unreadable, the test mode line, the platform fault block), the timeout notice and the ten second memory have not been seen on staging; a private repository and an organisation approval or single sign-on restriction are untested. The flag is a record only: no promotion was approved. No other story's `releaseReady` was changed.
- **Owner items still open:** AC10 story wording of gac-s10c3b (the explicit decision on the story text); AC8 of gac-s10c4a (whether a time should show after `recorded before rule files existed`); the manual 768 pixel review; cleanup of the staging product and the throwaway repository used for the staging pass.
- **Follow-ups, not started and not approved:** gac-s20 (list results by feature); gac-s21 (`runAndRecord` throws without rules); the harness stage bug (`gate-advance` to `definition-of-done` does not move the stage; seen nine times, a separate `advance` is needed); speeding up the `gac-s10c1b` test file (87 to 107 seconds alone, near the 120 second runner limit); gac-s10-require-product; and the older stories gac-s5, gac-s6, gac-s8, gac-s9 and gac-s11 to gac-s17.

## 2026-12-21: owner decisions on the unbuilt stories (walk-through of the waiting design questions)

- **Context:** after gac-s21, tsu-s1 and the ledger fix merged, 14 stories of this feature had no signed-off definition of ready. The engineering lead was taken through each waiting design question and answered all eight in conversation on 2026-12-21. Each answer below is recorded as given (a choice among the options put, the first of which was the recommended one in every case).
- **Version 2 of the organisation rule file (gac-s18, gac-s13, and the added-checks criterion AC6 of gac-s11):** Hamish King, as engineering lead, 2026-12-21. Given in conversation as "Yes, write the spike (Recommended)" to "Shall I write the decision spike for the version 2 format now, so those stories can be defined?". A short design spike proposes the version 2 keys for added checks and declared CI checks, keeps version 1 files working unchanged and keeps the rule that an organisation can only be stricter. The owner reviews and decides the format before any of those stories is built. The spike is the placeholder `gac-s18-spike` named in the stories.
- **Credential for reading CI configuration (gac-s14):** given as "Reuse the connected repository token (Recommended)". gac-s14 uses the same access the rule file reader already uses for the product's connected repository. No new secret or setup. Limits to state in the story: it can only see what that access can see; a private repository and an organisation approval restriction remain untested.
- **Read-only access for outsiders (gac-s15 and gac-s16):** given as "Park both (Recommended)". Neither is to be defined further until a real auditor needs it. The view stays visible to signed-in people of the organisation.
- **Platform-owner mode switch (gac-s6):** given as "Drop it for now (Recommended)". Modes continue to change by a reviewed pull request to the governed file `governance/check-modes.json`, and the gates view already shows each stage's mode. Revisit if switching becomes frequent. gac-s6 is recorded as dropped, not as built.
- **Approval for edits to an organisation's rules (gac-s11 and gac-s12):** given as "Pull request on their own repository (Recommended)". An edit is a change to `governance/tenant-rules.json` in the organisation's own repository; the approver is whoever that repository requires to review the pull request; there is no new approval system on the platform's side and the rule file stays the single source of truth. The view shows the proposed change and who approved it, read from GitHub. Both stories need re-defining on this basis, and AC6 of gac-s11 waits for the version 2 spike.
- **Evaluation line (gac-s8 and gac-s9):** given as "Make them ready, decide the real run later (Recommended)". Both stories go to a signed-off definition of ready with a stand-in model in tests. The one real model run (gac-s8 AC5) stays a separate step the owner approves, with a cost estimate shown first.
- **Status view (gac-s5 and gac-s17):** given as "Yes, refresh both (Recommended)". Both are re-read against the current gates view and recorded results, corrected, and taken through review, test plan and an unsigned definition of ready.
- **Old rows without a time (AC8 of gac-s10c4a):** given as "Leave as is (Recommended)". The line `recorded before rule files existed` stays without a time; the time is on the results list of gac-s20. The question is closed.
- **Also recorded this day:** the owner signed off gasb-s1 (given as "1 happy to sign off"; see its definition of ready) and said to move everything else forward. gac-s10 is recorded as superseded in the pipeline state. Still open for the owner: the story wording of AC10 of gac-s10c3b, the manual 768 pixel structural review, deleting the staging smoke product and the throwaway repository, and the production promotion queue.


## 2026-12-21: gac-s19 defined (the organisation's own rule file text in the gates view)

- **Context:** the owner parked gac-s15 and gac-s16 (read-only outsider access), which closed the access question that held gac-s19 as a placeholder.
- **Decision (proposed, awaiting the owner's sign-off):** gac-s19 shows the file text only to signed-in people of the organisation whose own sign-in can read the repository, as a closed disclosure at the bottom of the settings block of the gates view (no new route, no link from a gate); the resolver result gains a fourteenth field `text` (normalised as the hash is, at most 10240 bytes, only for states `file` and `malformed`); the "people it has granted access" wording is removed. Layout criterion AC9 is classified as an automated visual test (geometry assertions).
- **Rationale:** the cache already holds the text and the per person reachability check already withholds it from a person who cannot read the repository, so no new access mechanism, fetch or route is needed. Questions for the owner are in `dor/gac-s19-dor.md`.
## 2026-12-21: gac-s20 defined, reviewed, test planned and taken to an unsigned definition of ready

- **Context:** gac-s20 was a placeholder holding two criteria moved out of gac-s10b2b (item B1 of `reference/gac-s10-group2-owner-confirmations.md`). It was re-read against what is built on master and defined as one read only page, `GET /gates/results`, listing recorded results by feature (25 features or 50 rows a page, newest first), with the labels `recorded before rule files existed` and `No product linked: the platform's own values applied.` kept verbatim as AC5 and AC6.
- **Decisions made by the author, for the owner to accept at sign-off (none is an owner decision yet):** the route and screen; one new module plus two new store reads and no migration (both indexes exist); `limit + 1` paging with no count; five new fixed label sentences for the other rule file states; the fake test database gets branches placed before its existing by-feature prefix (which would otherwise answer the new query unpaged); the visual spec is classified as an automated visual test (B2) and added to the capability matrix; the page is read only and open to any signed-in person of the organisation.
- **Review:** run 1 PASS (0 HIGH, 3 MEDIUM applied), run 2 PASS (0 HIGH, 0 MEDIUM). Test plan 48 tests plus two manual scenarios. The definition of ready (`dor/gac-s20-dor.md`) says `Proceed: awaiting sign-off` and is NOT signed off. Open owner items 1 to 9 are listed in it.

## 2026-12-21: version 2 of the organisation rule file decided (gac-s18-spike accepted as recommended)

- **Context:** the spike `spikes/gac-s18-spike.md` proposed the version 2 format and put 11 questions to the owner, each with a recommended answer. It is the design behind gac-s18, gac-s13 and the added-checks criterion of gac-s11.
- **Decision:** Hamish King, as engineering lead, 2026-12-21. Given in conversation as "Accept all as recommended (Recommended)" to "Do you accept this recommendation and its 11 recommended answers (listed in the spike) as the version 2 format?". Recorded as accepting Option D of the spike and all 11 recommended answers as written in the spike: two separate mechanisms, `addedChecks` (at most 10; four platform-defined check types; literal text only; never code or patterns from the file; default mode `warn`; reads only the one artefact the stage confirms; recorded as `org-check:<name>` with a reserved prefix; an invalid entry is dropped alone with a visible reason) and `ciChecks` (at most 20; declared only; compared with GitHub later by gac-s14; one optional guarded stage; the workflow job identifier is compared); `schemaVersion` must be 2 before the new keys act; version 1 files read exactly as before; an older reader refuses a version 2 file (fails closed). The spike's wording is the authority for the details; where this entry and the spike differ, the spike governs.
- **What follows:** gac-s18 (to be split into a pure reader and evaluator, the web run and recording, and the view), gac-s13, the added-checks criterion of gac-s11 and the comparison wording of gac-s14 are to be defined on this format. Nothing is built from the spike directly.
- **Also recorded:** the owner signed off gac-s19 on its five recommended answers (see its definition of ready). gac-s20 was taken to an unsigned definition of ready (23 acceptance criteria, 48 planned tests) and awaits the owner's sign-off.


---

## 2026-12-22: gac-s8 and gac-s9 re-read, split and taken to an unsigned definition of ready

- **Context:** the owner's decision of 2026-12-21 ("Make them ready, decide the real run later") applied to the two oldest unbuilt stories of epic 3.
- **Decision (readiness work, not an owner sign-off):** gac-s8 is replaced by gac-s8a (refresh engine and append-only results store, stand-in runner), gac-s8b (the real model call and the command, tested with a stand-in transport, no key) and gac-s8c (the first real run, owner approved with the estimate shown first, nothing built). gac-s9 is replaced by gac-s9a (reliability on the gate panel) and gac-s9b (a command to label a 30 output sample and keep the agreement). Old criterion AC5 of gac-s8 is now gac-s8c.
- **Findings that moved the scope:** the existing sweep script cannot be required and skips cases without an operator input section; only discovery, definition and implementation plan pass the placeholder test, so the first real run will cover fewer than the 23 covered rubric checks (question O3); 7 of the 30 covered checks are not rubric dimensions and get no result; results are kept in an append-only file in governance/ (question O2).
- **Status:** definitions of ready are written and unsigned; open owner questions are in reference/gac-s8-s9-owner-confirmations.md.

## 2026-12-22: gac-s5 and gac-s17 refreshed and split; gac-s8a, gac-s8b, gac-s9a and gac-s9b signed off

- **Context:** on 2026-12-21 the owner asked for gac-s5 and gac-s17 to be refreshed against the built gates view, and for gac-s8 and gac-s9 to be made ready with a stand-in model.
- **gac-s5 and gac-s17 (refresh):** the old stories are superseded by gac-s5a (the status page of one piece of work), gac-s5b (marks on the diagram, gate selection and the link from every stage screen), gac-s17a (record each check's result when the command line passes a gate; schema first) and gac-s17b (list a connected repository's work from its state file). Corrections found against built code: a stage is shown as passed only from recorded results (ADR-002), because in the web the stage completes before its checks and a blocked definition of ready still leaves the stage complete; a failed `gate-advance` writes nothing, so only a passing gate can record; a working reader of a connected repository's state file already exists (`fetchPipelineState` in `product-rollup.js`) and gac-s17b reuses it; there is no stored repository token on this platform, so "reuse the connected repository token" means the viewer's own sign-in token, as the rule file reader uses; the journey access check lets any signed-in person open a journey with no owner, so gac-s5a adds its own tenant check. All four are at an unsigned definition of ready, with ten owner questions (C1 to C10) in `reference/gac-s5-s17-owner-confirmations.md`. Their reviews were written by the same AI session as the stories and are not independent (each review file says so).
- **gac-s8 and gac-s9 (sign-off):** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "Sign off all four as recommended" for gac-s8a, gac-s8b, gac-s9a and gac-s9b on the recommended answers O1 to O8 (see each definition of ready for the full list). gac-s8c (the owner's own one-time real model run, with the price checked first) is a record only: nothing is built, and the run happens after gac-s8b merges, with the owner's approval and a cost estimate shown first. The original gac-s8 and gac-s9 are recorded as superseded. Recommended build order: gac-s8a, then gac-s8b and gac-s9b, then gac-s9a.
- **Gate finding while recording:** the definition of ready gate refused gac-s9b once (check H9: its Architecture Constraints section named no ADR, guardrail or named constraint). The section now names product constraints 5 and 12 and ADR-013, which the story already relied on; no behaviour changed. The sign-off had not been recorded in state until the gate passed.
## 2026-12-22: stories defined on the accepted version 2 format (author decisions, none an owner decision yet)

- **Context:** after the owner accepted the spike on 2026-12-21, gac-s18 was split (as spike question 11 allows), gac-s13 was redefined on `ciChecks`, gac-s11 was redefined on the owner's decision that approval is a pull request on the organisation's own repository, and the approval and credential wording of gac-s12 and gac-s14 was updated.
- **Split of gac-s18 (author's choice, for the owner to accept at sign-off):** gac-s18a (read version 2), gac-s18b (the four check types and the reserved prefix), gac-s18c (web run, recording and refusal), gac-s18d (view), gac-s18e (command line and continuous integration advisory lines). The first three and gac-s13 are taken to unsigned definitions of ready; gac-s18d and gac-s18e are story text only.
- **Author decisions that differ from the spike's code sketch:** added checks run in `runAndRecord` after the platform validator, not inside `validate()` of `cli-outer-loop.js` (that file stays unedited, so the recorded rule version and the frozen verdict fixture do not change); an unjudged added check is saved as `not-run`, the platform's own result word; the check list is cited line by line for `src/web-ui/routes/journey.js`, so the edit there is minimal and refreshes those line numbers.
- **gac-s11 is superseded** by gac-s11a (check a proposed file before opening a pull request, read only) and gac-s11b (show proposed changes and who approved them, read from GitHub). The platform has no approve control; the audit record is GitHub's plus the hash recorded with every result.
- **Credential for gac-s14 and gac-s11b:** the signed-in person's own token through the repository path adapter (what the rule file reader uses today), which is what "reuse the connected repository token" resolves to in the code.
- **Open owner questions** are in the definitions of ready (`dor/gac-s18a-dor.md`, `gac-s18b-dor.md`, `gac-s18c-dor.md`, `gac-s13-dor.md`) and in the reports of the stories gac-s11a and gac-s11b. No definition of ready is signed off.


## 2026-12-22: version 2 stories signed off; pull request approval answers (gac-s11a, gac-s11b, gac-s12, gac-s14)

- **Sign-off:** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "Sign off all four as recommended" for gac-s18a, gac-s18b, gac-s18c and gac-s13 on the recommended answers to the author's questions (full list in each definition of ready). Their reviews were written by the same AI session as the stories and are not independent. Build order: gac-s18a with gac-s18b, then gac-s18c, then gac-s13. gac-s18d (organisation checks in the view) and gac-s18e (advisory lines on the command line and in CI) are story text only and not yet reviewed.
- **Writes to the organisation's repository, and the token for reading pull requests:** given as "Accept both as recommended". The platform does not write to an organisation's repository in this version (it does not open or approve a pull request or set a required status check); gac-s11a is a read-only check of a proposed file before a pull request is opened; gac-s11b only shows what GitHub records, including "merged by the person who proposed it, with no approval recorded". The pull requests and approvers are read with the signed-in person's own token, as the rule file reader reads, with a visible message when pull requests cannot be read. The platform displays approvers and enforces nothing; the organisation's own required-reviewer settings are the enforcement. A later story may add writing; whether a failing score may stop a merge through a required status check (gac-s12) stays open and needs write access, so it is not decided here.
- **What follows:** gac-s11a and gac-s11b may now be taken from reviewed stories to test plans and unsigned definitions of ready; gac-s11b's two open questions (writes and token) are answered by this entry. gac-s12 and gac-s14 keep their updated wording and stay at the definition stage.


## 2026-12-22: gac-s18a rejects whitespace-only added check text; carry-forward points from the independent reviews of gac-s18a and gac-s18b

- **Context:** the independent review of gac-s18a (finding L2) and of gac-s18b (finding L3) found that the reader accepted an added check whose `text` is only spaces, so `text-present` on such text passes almost anywhere and `text-absent` almost always fails. The judge in gac-s18b trusts the shape of an entry that the reader of gac-s18a has already filtered.
- **Decision:** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "Go with your recommendations", in reply to a question offering two options (the reader rejects whitespace-only text, or the judge trims it) with the recommendation to reject it in the reader so the rule is stated once. Recorded as: gac-s18a rejects an added check whose text is empty or whitespace-only, dropping that entry alone with a fixed reason that never echoes the value; text with real content is accepted and returned unchanged (the story says text is literal, so it is not trimmed). This is a small behaviour change to a story already signed off; the story text is not rewritten, and the change is recorded here, in the format document and in the plan.
- **Carry-forward, from the reviews, to the stories that use these modules:**
  - gac-s13 and gac-s18d (display): a rejection's `setting` can contain the file's own key text, cut to 100 characters, with control characters not removed, and `given` carries a cut value; both must be escaped wherever they are shown. `message` and `description` accept the empty string, so display code treats an empty string like `null`.
  - gac-s18c (web run): call the judge once per stage, not once per entry (a cold call over a 1 MB artefact with ten entries took about 74 ms); decide what `not-run` means for a block-mode entry, because a block entry with a mistyped type would not refuse as the judge stands; catch the `TypeError` that an invalid name makes `buildOrgCheckId` throw.


## 2026-12-22: gac-s18c behaviours confirmed by the owner (not-judged added checks, refusal text at definition of ready)

- **Context:** the build of gac-s18c followed AC7 of the story (signed off 2026-12-22), under which an organisation's added check that could not be judged never blocks (the artefact is over 1 MB, cannot be read, the judge failed, or the entry's name was skipped). The independent review of gac-s18b had flagged the consequence: a check set to block that cannot be judged does not refuse the move. The builder also reported that at definition of ready, when the platform's own checks fail and an added check also fails, the refusal text carries only the platform's failure, in line with the plan's T37.
- **Not judged never blocks:** Hamish King, as engineering lead. Given in conversation as "Keep as the story says (Recommended)" to the question whether a block-mode added check that could not be judged should keep never blocking or fail closed. The reasons put to the owner: not judging adds no strictness and so fits the rule that an organisation's checks can only add strictness; it cannot stop someone's work because of a fault on the platform's side; the platform's own checks still apply in full. The gap is visible but not enforced: the page says the check was not judged and the result row is saved as not-run. Showing not-judged checks on the gates view (gac-s18d) and on the command line and in CI (gac-s18e) is the follow-up that makes the gap visible to the organisation; both stories are still at the story stage.
- **Refusal text at definition of ready:** given as "Accept as built (Recommended)". When platform checks fail and an added check also fails, only the platform's failure is shown in the refusal; the added failure is saved and shows once the platform failures are fixed. Showing both was offered and not chosen because it would change the existing refusal body that other callers and tests rely on.
- **Date note:** both answers were given in the session on 2026-12-22.


## 2026-12-22: gac-s11a, gac-s11b, gac-s18d and gac-s18e taken to unsigned definitions of ready (author decisions, none an owner decision yet)

- **Context:** the owner's decisions of 2026-12-22 (approval is a pull request on the organisation's own repository; the platform does not write to it; pull requests and approvers are read with the signed-in person's own token; the platform displays approvers and enforces nothing) let gac-s11a and gac-s11b move from reviewed stories to test plans and definitions of ready, and gac-s18d and gac-s18e from story text to reviewed stories with the same.
- **gac-s11a:** one more route (`GET /gates/rules/check`) and a bounded body read in the new handler, because the shared `csrfGuard` reads a body with no size limit (the earlier review claimed a body parser limit that does not exist). New shared modules `gates-proposal.js` and `gates-check-rows.js`, reused by gac-s11b and gac-s18d.
- **gac-s11b:** the repository path adapter reads contents only and GitHub cannot filter pull requests by path, so the story uses a new adapter over GitHub's GraphQL endpoint (two requests, the person's own token), with shapes recorded from the real endpoint in `reference/gac-s11b-github-response-shapes.md`. The cache is per signed-in person and product, because a list cached for the organisation would show a private repository's titles to a person whose access has ended. Kept as one story (11 criteria); a split into gac-s11b1 and gac-s11b2 is named in its definition of ready if the build proves too large.
- **gac-s18d:** a rejected added check would have appeared twice (the existing `Rejected` list already shows every reader rejection); the existing list now leaves out `addedChecks` rejections. gac-s13 needs the same for `ciChecks` and does not yet say so.
- **gac-s18e:** an added check names a web stage and the command line takes gate names; the mapping is the web's own `STAGE_GATES`, held once and tested equal. The advisory lines are added in `bin/skills` so `cli-outer-loop.js` and `cli-gate-advance.js` (cited line by line by the check list) stay unedited. In CI only the `definition-of-ready` stage can appear (the report judges one file).
- **Status:** all four definitions of ready say `Proceed: awaiting sign-off` and `Signed off by: not signed off`. Reviews were written by the same AI session as the stories and are not independent. Open owner questions are in each definition of ready.

## 2026-12-22: the recorded actor is a generic value, not a login name (follow-up to gac-s17a)

- **Context:** gac-s17a (merged 2026-12-22) makes every passing `gate-advance` record the check results on the story's entry in `.github/pipeline-state.json`, including an `actor` field. The story's owner answer C3 was "the command-line actor is the operating system user name". The first real use showed it writes the login name of the machine that ran the command, into a file in a public repository. The consequence for a public repository had not been spelled out when C3 was answered.
- **Decision:** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "Replace the actor with a generic value now, and change the rule later" to the question how to handle the recorded name. Recorded as: the actor in the two entries recorded for gac-s17a is replaced with the generic value `operator`; a follow-up story makes the actor configurable, defaulting to a generic value, with the operating system user name only when asked for.
- **How it is applied until the follow-up merges:** every `gate-advance` that passes writes the operating system user name until the follow-up lands, so before any commit that includes `.github/pipeline-state.json` the orchestrator runs a named one-off repair (the CLAUDE.md exception for bulk repairs) that sets every recorded actor to `operator`, and then runs the integrity check. The scrub script is `scrub-actor.js` in the session scratchpad. No commit on master has contained a login name.
- **Follow-ups (not started, not approved):** (1) make the recorded actor configurable with a generic default; (2) add a `gateChecks` rule to `scripts/check-pipeline-state-integrity.js` before gac-s5b and gac-s17b read the field (finding M1 of the gac-s17a independent review: a bad hand-written record currently exits 0). Both are small stories that need the artefact chain.


## 2026-12-22: the recorded actor is "Hamish" (later answer, replaces the generic value)

- **Context:** the entry above this one recorded that the actor written by `gate-advance` was replaced with the generic value `operator`, so that the operating system login name would not be published in the public state file.
- **Decision:** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "my real name, Hamish King is all of public repo anyway so just make the name Hamish". Recorded as: the actor recorded for gac-s17a's two entries is `Hamish`, and until a follow-up story makes the actor configurable, every passing `gate-advance` that writes a login name is corrected to `Hamish` before it is committed, by the same named one-off repair (the CLAUDE.md exception for bulk repairs) followed by the integrity check. The operating system login name itself (a shortened form of the first name) is still not published. The first entry's follow-up stories remain optional and not started: a configurable actor (the generic value is no longer needed as the default), and a `gateChecks` rule in `scripts/check-pipeline-state-integrity.js` (finding M1 of the gac-s17a review).


## 2026-12-22: gac-s13 contract amended (mechanical addition, owner's standing delegation)

- **Context:** the readiness work for gac-s11a to gac-s18d noticed that gac-s13 shows rejected `ciChecks` entries under `Rejected entries` in its own block, while the settings block's existing `Rejected` list (`renderRejections` in `src/web-ui/modules/gates-settings.js`) lists every rejection the reader returns, so each rejected declared check would appear twice with different wording. gac-s18d's contract already leaves its own `addedChecks` rejections out of the old list and says gac-s13 needs the same for `ciChecks`; gac-s13's signed-off contract did not.
- **Decided by:** an independent reviewer subagent, resting on the owner's standing instruction that small mechanical additions to a definition of ready contract may be decided by an independent reviewer and recorded here. It is not an owner sign-off and not an owner decision.
- **Why it is mechanical:** the contract already lists `src/web-ui/modules/gates-settings.js` as an edit and the story's AC4 already says each rejected entry is listed under `Rejected entries` in the new block; the amendment only states how (the old list stops showing `ciChecks` rejections) and adds one test (T36). No behaviour is added beyond what AC4 and AC8 imply, and the same rule is already accepted for gac-s18d. Unlike gac-s18d, gac-s13's acceptance criteria are not reworded; if the owner prefers AC4 to say "once" in words, that is a story change for the owner.
- **What changed:** an Amendment paragraph and a test assertion T36 appended to `dor/gac-s13-dor-contract.md` (the rule above, the match `ciChecks` or `ciChecks[`, and what T36 asserts). The signed-off story, its acceptance criteria, the test plan, the definition of ready and its sign-off text are unchanged.

## 2026-12-22: gac-s18d gains one fixed sentence about checks that were not judged

- **Context:** the signed-off gac-s18d shows organisation checks on the gates view with one fixed sentence ("These checks are judged when a stage is confirmed on the web."). The owner had confirmed that an added check that could not be judged never blocks, even in block mode, and the independent reviews of gac-s18b and gac-s18c both asked for the view to say so; the story, contract and test plan carried no sentence for it, and the build agent stopped to ask rather than invent one.
- **Decision:** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "Add my proposed sentence (Recommended)" to the question which wording to add. The sentence is: `A check marked "not judged" did not run when the stage was confirmed, and it does not block, even if its mode is block.` It shows once in the block, under the existing fixed sentence. It covers every cause (the artefact is too large or unreadable, the judge failed) without listing them.
- **What changes:** one added fixed sentence in the story (AC1 and the fixed sentences of the definition of ready), the contract and the test plan, with one more test next to T9. The builder records the change as an owner amendment in the story's definition of ready and does not touch the sign-off lines.


## 2026-12-22: the gateChecks integrity rule is written and built before gac-s17b

- **Context:** the independent review of gac-s17a (finding M1) found that `scripts/check-pipeline-state-integrity.js` does not check the new `gateChecks` object on a story: a bad hand-written record (result `passed`, an extra key, a text time, a numeric rule version) exits 0, and only gac-s17a's own test enforces the shape. gac-s17b reads `gateChecks` from a connected repository's pipeline state file, which is untrusted repository content. The question put to the owner was whether to write a small integrity-rule story first (recommended) or to build gac-s17b first with its own strict reading of the field.
- **Decision:** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "for 17b go with 1 your recommendation". Recorded as: a small story (id gac-s22) adds the `gateChecks` rule to the integrity script, is taken through the usual chain (story, review, test plan, definition of ready with the owner's named sign-off, build, independent review, pull request), and gac-s17b is built after it merges. gac-s17b still reads the field defensively, since it handles repository content, whatever the script does.
- **Also noted:** the configurable-actor story stays optional and not started; the recorded actor is `Hamish` (decision above).


## 2026-12-22: gac-s22 defined (the gateChecks integrity rule), unsigned definition of ready

- **What:** the story that adds a rule for `gateChecks` to `scripts/check-pipeline-state-integrity.js` was written and taken through review, test plan and an unsigned definition of ready, following the owner's decision above. Nine acceptance criteria, complexity 1, in the epic that holds gac-s17a. One new rule `C30` (the last existing id is C29), added as `checkGateChecks` and called from `checkStory` for flat and epic-nested stories; a story with no `gateChecks` is untouched; it is a hard failure like C15 to C29. The reviews were written by the same AI session as the story and are not independent (each review file says so).
- **Author decisions put to the owner as questions with recommendations (not owner decisions):** Q1 hard failure; Q2 the bounds, which are this story's own (a record of at most 8 gate entries, gate names of 1 to 64 characters and not `__proto__`, `constructor` or `prototype`, a rule version of 1 to 64 characters, an actor of at most 100 characters (the only bound the schema states), a rule file hash of 1 to 128 characters, at most 50 checks each with a name of 1 to 100 characters and a result of `pass`, `fail` or `not-run`); Q3 any non-reserved gate name; Q4 leave the schema untouched and write a later small story that adds the bounds to the schema with a test that the script and the schema agree; Q5 control characters in the actor are not checked now; Q6 build before gac-s17b as a build order only.
- **Findings from reading the code:** the schema states only a length bound on `actor`, and says `ruleVersion` is plain text; `Date.parse` accepts 30 February (it rolls over), so the rule checks the date parts itself; an object literal cannot hold an own `__proto__` key, so the tests write the state as JSON text; the integrity script reads a fixed state path, so the tests copy it into a temporary folder as three merged tests already do; on master four story entries hold `gateChecks`, all with the actor `Hamish`, and all satisfy the rule.



## 2026-12-23: gac-s17b AC10 (layout at 390 and 768 pixels) accepted as a recorded risk (RISK-ACCEPT)

- **Context:** the list and status pages of gac-s17b have no automated layout test; the four browser cases of gac-s17b assert no layout.
- **Decision:** RISK-ACCEPT (a risk accepted on the record) for AC10. It is verified only by the manual step in verification scenario 8 of `verification-scripts/gac-s17b-verification.md`, with a post-deployment smoke action item in `workspace/state.json` pendingActions. The definition of done records AC10 as not verified (nine of ten criteria verified, health amber).
- **Rationale:** the pages reuse the list markup and styles that gac-s5a's automated test covers at 390, 768 and 769 pixels. The alternative, one more automated browser spec, was not chosen. The risk is a sideways scroll or a clipped phrase at 390 or 768 pixels with 200 stories of long names.
- **Basis:** owner confirmation C6 in `reference/gac-s5-s17-owner-confirmations.md` was a recommendation put to the owner; the owner signed off the gac-s17b definition of ready on the recommended answers ("Sign off all four as recommended", given in conversation, 2026-12-21 or 2026-12-22: the date was not recorded at the time and is uncertain). Not a separate answer to the evidence-table cells (C4): those remain unanswered.
- **Open owner item, unanswered:** whether the evidence table is right as built (discovery `complete` counts while `clarified` and `not-required` do not; branch complete counts `draft`; test plan `written` means written, not passing; the definition story count can be set by hand).
