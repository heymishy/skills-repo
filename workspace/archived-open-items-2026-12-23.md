# Open items recorded on archived features (2026-12-23)

When the active pipeline state file was reduced under 1 MB, 21 features that are green and at definition of done but whose stories still carry blocker notes were moved to `.github/pipeline-state-archive.json`. Their open items are listed below so they stay findable; the full text is also in each feature's definition of done follow-up section under `artefacts/<feature>/dod/`. Two features of the same class were deliberately kept active: 2026-10-20-production-playback-capture (recent, live behaviour unconfirmed) and 2026-09-18-design-system-adoption (keyboard accessibility and contrast gaps on live pages). The owner agreed this on 2026-12-23.


Read only. Tally of my reading: RESOLVED 2, OPEN 16, UNCLEAR 5 of 23 features. For each feature: what the blocker notes say in full (cut at 600 characters), my reading, and where else the item is recorded. "Reading" is mine and is a suggestion only: RESOLVED means the note says it is resolved or superseded; OPEN means it describes work or a check not yet done; UNCLEAR means I could not tell from the note.

## 2026-05-08-web-ui-copilot-chat-parity (UNCLEAR)

Stage released, stories 5, all at definition of done. Size 9105 bytes. Artefact folder: no. RISK-ACCEPT entries in its decisions.md: 0. Named in workspace/state.json pending actions: no.

- wucp.1 [UNCLEAR]: COMPLETE WITH DEVIATIONS: AC1 (context.yml label) and AC4 (learnings.md 50-line truncation) fail -- pre-existing, already tracked in tests/known-baseline-failures.json. 16/20 passing (test file has grown since the stale 19/19 count was last recorded).

## 2026-06-29-beta-entry-experience (OPEN)

Stage branch-complete, stories 3, all at definition of done. Size 10659 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 0. Named in workspace/state.json pending actions: no.

- ? [OPEN]: AC4 manual browser scenario (Scenario 4 in bee.3-verification.md) not yet executed. Risk: LOW. Typeof guard verified at code level.

## 2026-07-01-landing-auth-billing (OPEN)

Stage definition-of-ready, stories 11, all at definition of done. Size 15539 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 3. Named in workspace/state.json pending actions: no.

- ? [OPEN]: RISK-ACCEPT: AC4 CSS-layout manual smoke test pending pre-launch (320px + 1280px viewports on /welcome). See dod/lab-s2.3-dod.md.
- ? [OPEN]: RISK-ACCEPT: AC5 live Stripe end-to-end manual smoke test pending pre-launch (check-prelaunch-stripe.js + price-change verification). See dod/lab-s3.5-dod.md.

## 2026-07-09-team-identity-roles (OPEN)

Stage branch-complete, stories 9, all at definition of done. Size 21175 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 8. Named in workspace/state.json pending actions: no.

- ? [OPEN]: AC1/AC2/AC4 need a real DATABASE_URL-backed run to produce actual evidence (RISK-ACCEPT covers the gap, does not close it) -- see tir-s6-dod.md Follow-up actions

## 2026-07-23-ideate-canvas-turn2-render-fix (OPEN)

Stage branch-complete, stories 1, all at definition of done. Size 2530 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 1. Named in workspace/state.json pending actions: no.

- icv-s1 [OPEN]: AC3's second-turn-growth case needs one more operator-authorized real /ideate turn to confirm canvas grows 2->3 with exactly one more executor call. See dod/icv-s1-dod.md.

## 2026-07-24-chat-message-text-truncation-fix (OPEN)

Stage branch-complete, stories 1, all at definition of done. Size 3035 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 0. Named in workspace/state.json pending actions: no.

- cmtt-s1 [OPEN]: AC6 needs a real-staging re-run once an unrelated billing/credit account blocker resolves (documented in decisions.md). See dod/cmtt-s1-dod.md.

## 2026-07-25-code-shape-diagrams (UNCLEAR)

Stage definition-of-ready, stories 8, all at definition of done. Size 23689 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 2. Named in workspace/state.json pending actions: no.

- alrf-s9 [UNCLEAR]: Trace 2026-10-18: DoD exists but DoR is missing -- see trace/2026-10-18-trace.md.

## 2026-07-30-tenant-cap-remote-override (RESOLVED)

Stage discovery, stories 1, all at definition of done. Size 938 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 0. Named in workspace/state.json pending actions: no.

- tcro-s1 [RESOLVED]: AC2 (a page.fill/timeout in bri-s3.5's own AC2) not resolved by this story - correctly scoped out, later fixed by bcdm-s1

## 2026-08-07-cross-surface-state-sync (UNCLEAR)

Stage definition, stories 4, all at definition of done. Size 15382 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 4. Named in workspace/state.json pending actions: no.

- ? [UNCLEAR]: AC3 scope reinterpretation (repo-identity comparison vs DoR literal wording) -- pre-accepted in decisions.md, not a gap

## 2026-08-11-web-ui-guardrails-standards-surface (OPEN)

Stage definition-of-ready, stories 14, all at definition of done. Size 50890 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 27. Named in workspace/state.json pending actions: no.

- wugs-s2 [OPEN]: NFR gap: no fetch timeout in wugs-s1 adapter (RISK-ACCEPTed, revisit before/after wugs-3/wugs-4)

## 2026-08-14-wuce-self-serve-invites (RESOLVED)

Stage branch-setup, stories 6, all at definition of done. Size 23355 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 12. Named in workspace/state.json pending actions: no.

- ? [RESOLVED]: No invite-creation UI exists yet -- wsi-s1 shipped only the API handler. Epic benefit metrics stay not-yet-measured until wsi-s6 (invite-creation UI) reaches DoD. Missing NFR audit test closed 2026-08-16, no longer a blocker.

## 2026-09-04-artefact-lookup-archived-directory-fix (OPEN)

Stage test-plan, stories 1, all at definition of done. Size 2240 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 0. Named in workspace/state.json pending actions: no.

- aada-s1 [OPEN]: Production (skills-framework.fly.dev) not yet running this fix -- promote-to-prod requires a fresh manual approval for this specific merge commit (d33b76f9), verified via git-ancestor check against whatever commit is actually deployed. Non-urgent (read-path visibility fix, no data-loss risk).

## 2026-09-04-product-row-link-featureslug-fix (OPEN)

Stage test-plan, stories 1, all at definition of done. Size 2251 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 0. Named in workspace/state.json pending actions: no.

- prlf-s1 [OPEN]: Production (skills-framework.fly.dev) not yet running this fix -- promote-to-prod requires a fresh manual approval for this specific merge commit (03d0ae84), verified via git-ancestor check against whatever commit is actually deployed. Non-urgent (navigation fix, no data-loss risk).

## 2026-09-18-design-system-adoption (OPEN)

Stage definition-of-ready, stories 7, all at definition of done. Size 34714 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 71. Named in workspace/state.json pending actions: no.

- ? [OPEN]: DoD follow-ups: performance NFR not independently load-measured; keyboard-accessibility gap on Waiting-on-you/Recent-sessions list items (newly live, not a regression) -- see dod/dsa-s2-dod.md
- ? [OPEN]: DoD follow-ups: performance NFR not independently load-measured; elevated-priority WCAG contrast gap on .btn--primary (inherited from dsa-s1, now on a higher-stakes page) -- see dod/dsa-s3-dod.md

## 2026-09-23-team-roster-integration (OPEN)

Stage definition-of-ready, stories 4, all at definition of done. Size 22961 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 13. Named in workspace/state.json pending actions: no.

- ? [OPEN]: Performance/Accessibility NFR live-Chrome checks (designated measurement method in test plan) RISK-ACCEPTed -- see decisions.md 2026-09-25 and dod/rtri-s2-dod.md
- ? [OPEN]: Performance/Accessibility NFR live-Chrome checks (designated measurement method in test plan) RISK-ACCEPTed -- see decisions.md 2026-09-26 and dod/rtri-s3-dod.md

## 2026-09-28-weeb-ui-learnings-and-improvements (OPEN)

Stage definition-of-ready, stories 6, all at definition of done. Size 28730 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 5. Named in workspace/state.json pending actions: no.

- ep1-s1 [OPEN]: NFR performance RISK-ACCEPT: this repo own real workspace scale (307 features) exceeds the story own <2MB NFR precondition -- see decisions.md
- ep1-s2 [OPEN]: ep1-s1 signal id/timestamp non-determinism confirmed live end-to-end -- see decisions.md and ep1-s2-dod.md AC5 deviation; follow-up story needed
- ep1-s3 [UNCLEAR]: ep1-s3 DoD: NFR-perf-signals verification-method deviation (render-time vs navigation-timing) and NFR-a11y-launcher screen-reader-distinction not independently tested this story — both recorded, neither blocking, see dod/ep1-s3-dod.md

## 2026-10-20-production-playback-capture (OPEN)

Stage definition-of-ready, stories 10, all at definition of done. Size 42152 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 10. Named in workspace/state.json pending actions: yes.

- ? [UNCLEAR]: Follow-up actions open (see ppc-s1-dod.md): AC3/AC5 need a real end-to-end live check (real Playwright + real GitHub commit + real rendered screenshot) once a staging env with a connected test repo exists -- no implementation defect, just no live environment available this session.
- ? [UNCLEAR]: AC3/AC4: no live run against a real multi-AC tenant feature has occurred yet -- see ppc-s2-dod.md Follow-up Action 1
- ? [UNCLEAR]: AC7 CSS deviation from literal Architecture Constraint text (necessary fix, recorded not reverted); video-inclusive capture-all real-duration NFR not measured against live infra (5th consecutive story with this staging gap)
- ? [OPEN]: DoD COMPLETE WITH DEVIATIONS: test-plan coverage is narrower than planned (4 missing tests, retroactive RISK-ACCEPT logged 2026-10-27) -- all 6 ACs independently verified true, no failing AC
- ? [OPEN]: DoD COMPLETE WITH DEVIATIONS: AC4 not independently re-confirmed live (unit-tested only); nfr-profile.md Status line needs a follow-up edit to reflect ppc-s5/ppc-s6/ppc-s7 all now verified
- ? [RESOLVED]: AC3 never achieved by this story's own in-process approach (3 failed production attempts); resolved instead by ppc-s9's superseding GitHub Actions worker architecture -- see dod/ppc-s8-dod.md
- ? [UNCLEAR]: AC3/AC8 confirmed live in production 2026-10-27 (real workflow_dispatch run 40467256540, real artifact uploaded, real commit to master); the UI-visibility gap found during that same validation is tracked separately as ppc-s10 (test-plan written).
- ? [OPEN]: AC1/AC2 (ensureRepoFresh wiring) not yet confirmed live on a real production deploy -- see dod/ppc-s10-dod.md Follow-up Action 1

## 2026-11-08-deferred-decision-follow-through (OPEN)

Stage definition-of-ready, stories 5, all at definition of done. Size 27076 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 8. Named in workspace/state.json pending actions: yes.

- ddft-s2 [OPEN]: Nothing runs the scan periodically and 'resolved' is undefined; decide trigger and resolution mechanism (see DoD follow-ups)
- ddft-s3 [OPEN]: Never run against live PostHog (no POSTHOG_PERSONAL_API_KEY or POSTHOG_PROJECT_ID secret); --telemetry scan writes a record; see DoD follow-ups
- ddft-s4 [OPEN]: Hooks are SKILL.md instructions, not enforced; observe first real runs and decide discovery hook volume (see DoD follow-ups)
- ddft-s5 [OPEN]: Deferred items in a sibling section not one shared list; page not seen in a browser; see DoD follow-ups

## 2026-11-08-incident-triage-and-respond (OPEN)

Stage definition-of-ready, stories 4, all at definition of done. Size 25302 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 8. Named in workspace/state.json pending actions: yes.

- itar-s2 [OPEN]: Threshold INCIDENT_JACCARD_THRESHOLD (0.3) unpinned: needs a real incident record recorded via create-incident, then tuned
- itar-s3 [OPEN]: No real incident record exists to render, page not seen in a browser, and incidents.json fetch latency never measured; see DoD follow-ups
- itar-s4 [OPEN]: Handoff does not create a story; no real incident run through the chain; automated re-check registry empty; see DoD follow-ups

## 2026-11-08-programme-entry-points (OPEN)

Stage definition-of-ready, stories 3, all at definition of done. Size 26445 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 5. Named in workspace/state.json pending actions: no.

- pep-s1 [UNCLEAR]: Findings write-up names a Step 3 workstream-schema gap needing a human scope decision (fold into pep-s2 or track separately) before pep-s2 ships; also a cosmetic stale path in the "Generated by" line.
- pep-s2 [OPEN]: AC2/AC3 verified only via a JS mirror of the skill; needs a real /programme Step 0 run on both cases (see DoD follow-ups)

## 2026-11-08-unified-reactive-proactive-visibility (OPEN)

Stage definition-of-ready, stories 4, all at definition of done. Size 25922 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 11. Named in workspace/state.json pending actions: yes.

- urpv-s1 [OPEN]: AC4 live-verify gap: end-to-end data-appears-without-refresh claim needs a real GitHub OAuth session to confirm live; cannot be performed by an unsupervised agent.
- urpv-s2 [OPEN]: AC3/AC4 visual evidence rests on RISK-ACCEPT 2026-11-10; post-deploy visual smoke test unconfirmed
- urpv-s3 [OPEN]: decisions.md fetch latency never measured (DoR merge-blocking item bypassed) and page not seen in a browser; see DoD follow-ups
- urpv-s4 [OPEN]: By Pod tab not seen in a browser; per-feature pod query accepted by merge only (no RISK-ACCEPT); see DoD follow-ups

## 2026-11-15-posthog-env-separation (UNCLEAR)

Stage definition, stories 2, all at definition of done. Size 3172 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 1. Named in workspace/state.json pending actions: no.

- pes-s1 [UNCLEAR]: Superseded in part by pes-s2 (array fingerprint rejected by PostHog)

## new-feature-af17f555 (UNCLEAR)

Stage branch-setup, stories 6, all at definition of done. Size 17096 bytes. Artefact folder: yes. RISK-ACCEPT entries in its decisions.md: 1. Named in workspace/state.json pending actions: no.

- ? [UNCLEAR]: DoD deviation: session-header disclosure NFR not implemented -- see dod/ep1-s3-dod.md
- ? [UNCLEAR]: DoD deviation: operator-facing disclosure banner not implemented -- see dod/ep1-s5-dod.md


