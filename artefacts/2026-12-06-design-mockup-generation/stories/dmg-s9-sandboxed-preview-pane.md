## Story: Show the chosen option in a sandboxed preview beside the chat, and test it against a hostile mock-up

**Epic reference:** `artefacts/2026-12-06-design-mockup-generation/epics/dmg-e3-preview-in-the-web-ui.md`
**Discovery reference:** `artefacts/2026-12-06-design-mockup-generation/discovery.md` (items 5, 6 and 19)
**Domain:** [web-ui]
**Benefit-metric reference:** `artefacts/2026-12-06-design-mockup-generation/benefit-metric.md`
**Spike evidence:** `artefacts/2026-12-06-design-mockup-generation/spikes/safe-display-outcome.md`, `spikes/safe-display-evidence/`

## User Story

As a **small product team member using the web UI**,
I want **the options and the chosen mock-up to appear beside the chat, and to ask for changes in plain words**,
So that **I can approve a mock-up without leaving the product, while the generated page cannot reach my signed-in session, which keeps the Tier 3 safe-display metric met and Metric 1 within reach for web UI users**.

## Benefit Linkage

**Metric moved:** Tier 3: the safe-display controls hold, and Metric 1.
**How:** the spike showed a sandboxed frame with scripts allowed and no same-origin access, under a content security policy with no network sources, blocks every attack tried in Chromium. This story builds that recipe into the pane and adds the automated test that proves it on every release.

## Architecture Constraints

- ADR-027: the pane is a live feature, so it is application code under `src/web-ui/`, using the existing adapter and session conventions.
- ADR-028: the frame's sandbox attributes and the content security policy are built in exactly one place; the pane and the test both read from it, and neither re-types them.
- ADR-025: the pane returns a mock-up only for a feature the signed-in account can read. ADR-020: any write-back to the user's repository uses that user's own token, never a service account.
- ADR-029: the pane reads the saved files from the server working folder where the web UI session writes them (`decisions.md`, 2026-12-07, decision 2). Separate per-account folders are not configured on any known deployment, so the application's own account check is what keeps accounts apart.
- The recipe from the spike, exactly: `sandbox="allow-scripts"` and never `allow-same-origin`, `allow-top-navigation`, `allow-forms` or `allow-popups`; policy `default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'`; mock-ups carry their own fonts and images.
- Design system: `hasDesignSystemTrack: true`; the pane follows `artefacts/2026-09-18-design-system-adoption/reference/DESIGN.md` and the H-DESIGN check applies. The pane's own layout is checked by a person at review.
- Every web UI handler uses the shared shell through `renderShellWithNav`.
- Path-traversal rule for any file read at a path derived from request data.
- Layout-dependent ACs are classified at Definition of Ready: the keyboard reachability in AC5 is asserted in the automated browser test of AC3; "beside the chat" in AC1 is a RISK-ACCEPT with a manual smoke step and a post-deployment action item.

## Dependencies

- **Upstream:** dmg-s1 (saved mock-up files) and dmg-s3.
- **Downstream:** dmg-s13.

## Acceptance Criteria

**AC1:** Given a feature with saved options, When the signed-in owner opens the design step in the web UI, Then the options and the chosen option are shown in a preview beside the chat, and a change asked for in plain words is applied through the same saved-copy path as dmg-s1.

**AC2:** Given a saved mock-up, When the preview renders it, Then it appears in a frame with only `allow-scripts` in its sandbox, under the policy above, with no network source of any kind.

**AC3:** Given the hostile mock-up from the spike, When it is shown in the real pane in an automated browser test, Then every row of the spike's results table is blocked: it cannot read the parent page or its storage, cannot call the app with the session, cannot navigate the parent, and cannot send data out.

**AC4:** Given the test in AC3, When it runs in the release checks, Then a failure fails the pull request check, so the change cannot merge.

**AC5:** Given the chosen option's states, When the person views it, Then the main state and the empty, error and mobile states are each reachable, and full-width, half-width and phone-width views can be selected by keyboard.

**AC6:** Given a person who is not signed in, or who is signed in to an account that cannot read the feature, When they request that feature's mock-up, Then no mock-up content is returned and the response is the same whether or not the feature exists, proven by a test with two accounts.

**AC7:** Given a browser other than Chromium, When the pane is used, Then the documented condition applies: only Chromium is confirmed, and the documentation says so.

**AC8:** Given a request whose path resolves outside the feature's design folder, When it is made, Then it is rejected with status 400 and nothing is read.

## Out of Scope

- The preview at a screen's real width (dmg-s13).
- Safari and Firefox confirmation. The spike did not test them; this story records the condition.
- Editing by dragging on the mock-up.
- Sharing a mock-up with a person outside the account.

## NFRs

- **Performance:** the pane loads a saved file; it makes no model call to render it.
- **Security:** see Architecture Constraints; the platform owner signs off at Definition of Ready because the story carries a Tier 3 metric.
- **Accessibility:** WCAG 2.1 AA for the pane's own controls; the frame has a title; the width views are keyboard operable.
- **Audit:** the test result is recorded with the release.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable
