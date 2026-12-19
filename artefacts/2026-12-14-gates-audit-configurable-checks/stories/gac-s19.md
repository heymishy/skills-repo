## Story: Show an organisation's own rule file text inside the gates view

**Placeholder, not ready for a test plan (decision 2026-12-18).**

### What must be decided first

- The access grant question that gac-s15 also depends on: the existing mechanism is the agency-client relationship and cannot be used by an ordinary organisation, so who "an organisation has granted access" can be is undefined until that is settled.
- The source of the text: gac-s10b1b caches only what it needs (normalised text, hash, state, schema version); whether it serves the whole text to a grantee whose own token cannot read the repository, and what a cold cache means for that person, must be decided.
- A 404 not 403 convention: a person without access must not be able to tell that an organisation's file exists.
- The exposure metric: how showing the file's text to people outside the author's team is measured and bounded.

The acceptance criteria below are drafts and are not reviewed.

**Story ID:** gac-s19
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

## User Story

As a **sceptical lead engineer**,
I want to **open my organisation's own rule file from a gate and read its text inside the view**,
So that **I can see exactly what is in force without leaving the page**.

## Benefit Linkage

**Metric moved:** Metric 3 (a person who did not build it can understand the view); Metric 5 (tenants use the configurability)
**How:** It lets a reader check the settings against the file they came from.

## Architecture Constraints

- ADR-013 (architecture decision record 13): no rule is interpreted here; the story only displays text the gac-s10b1b reader and cache already hold.
- ADR-012: reads the file only through gac-s10b1b's reader and cache; it adds no new fetch path.
- The text is shown as escaped plain text in a read-only block, never rendered as markup (MC-SEC-01, the mandatory security constraint on unsanitised text), with the file's `schemaVersion` and its SHA-256 hash (product constraint 5, files versioned and hashed).
- Access: only people of the organisation that owns the product, and people it has granted access, can see the text; the existing access grant mechanism is reused. Tenant isolation is tested.
- Product constraint 2 is unaffected: nothing here changes a setting.
- Design system: follows `DESIGN.md` including its 768px rule; `hasDesignSystemTrack: true`. Server-rendered through `renderShellWithNav`. AC6 depends on CSS layout and is classified at definition of ready as an automated visual test or a RISK-ACCEPT with a smoke test script.
- Size: at most 10 KB, as the format requires.

## Dependencies

- **Upstream:** gac-s10b1b, gac-s10b2b1, gac-s10c4a (the gates view it appears in)
- **Downstream:** None

## Acceptance Criteria

**AC1:** Given a person of the organisation, When they open its rule file from a gate, Then the text appears inside the view as plain text with its version and hash.

**AC2:** Given text containing markup or script, When it is shown, Then it appears literally and nothing runs.

**AC3:** Given a person from another organisation with no access, When they try to open it, Then it is refused and no text is returned.

**AC4:** Given a person the organisation has granted access, When they open it, Then the text is shown.

**AC5:** Given no file, a malformed file or no connected repository, When the link is opened, Then the notice from gac-s10b2b1 is shown instead of text.

**AC6:** Given the view at a width under 768 pixels, When the text is shown, Then it scrolls inside its own block and the page does not scroll sideways.

## Out of Scope

- Editing the file (gac-s11, gac-s12).
- Sharing the text outside the organisation (epic 5).
- Highlighting or interpreting the text.

## NFRs

- **Performance:** Shown from the cache in under 50 milliseconds.
- **Security:** Escaped output and tenant isolation tested.
- **Accessibility:** The text block is keyboard focusable and readable by a screen reader.
- **Audit:** Not applicable: it only reads; the hash shown matches the one recorded with results.

## Complexity Rating

**Rating:** 2
**Reason:** Display only, but an access rule and escaping must be proven.
**Scope stability:** Stable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
