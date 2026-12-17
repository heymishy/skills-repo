## Story: Apply the organisation's effective settings on the web and the command line and show them beside the platform's

**Story ID:** gac-s10c
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

## User Story

As a **sceptical lead engineer**,
I want to **see my organisation's raised thresholds and stricter modes change the verdict on every surface, beside the platform's own values**,
So that **our rules are real, never below the platform minimum, and visible to anyone checking**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It is the point where an organisation's file first changes what the platform does, and the view shows what was applied.

## Architecture Constraints

- ADR-013 (architecture decision record 13): both surfaces get their effective thresholds and modes only from the shared function (gac-s10a); neither reimplements a comparison with a floor.
- ADR-012: file access stays behind the gac-s10b adapter on the web; the command line reads only the local working copy.
- Design system: follows `DESIGN.md` including its 768px rule; this story sets `hasDesignSystemTrack: true`. Server-rendered through `renderShellWithNav`. The side by side display is a layout pattern, so structural compliance is checked by manual reviewer judgement against `DESIGN.md`, and any CSS-layout-dependent acceptance criterion (AC8) is classified at definition of ready as an automated visual test or a RISK-ACCEPT with a smoke test script.
- The web confirm step (`src/web-ui/modules/gate-check-results.js`) takes the stage's mode from the effective settings instead of reading only `governance/check-modes.json`; the platform mode remains the fallback and the fail-closed rule (an unreadable modes file makes every stage block) is kept.
- Warn then block (decisions.md): an organisation may only tighten a mode, from `warn` to `block`. A file cannot make a blocking stage warn; that is rejected by gac-s10a and re-tested here at the surface.
- The command line reads `governance/tenant-rules.json` from the working copy it is run in (the same file name, the same shared function). A missing file means the platform values. It does not use the network.
- Product constraints 2 (floors cannot be weakened) and 5 (files versioned and hashed). The view shows what was applied from the settings recorded with results (gac-s10b), not a separate reading.
- MC-SEC-01 (mandatory security constraint): the organisation's note and any rejection text are escaped plain text.
- Tenant isolation: the view shows only the signed-in person's own organisation's settings.

## Dependencies

- **Upstream:** gac-s10b
- **Downstream:** gac-s11, gac-s13, gac-s18, gac-s19

## Acceptance Criteria

**AC1:** Given an organisation file that raises the acceptance criteria minimum to 4, When a story with 3 acceptance criteria is confirmed at the definition stage on the web and checked at the same stage on the command line in a working copy holding the same file, Then both fail it for the same reason and the failure message names 4 as the minimum.

**AC2:** Given a raised Given/When/Then minimum, When the definition-of-ready check runs on the web and on the command line, Then both apply the raised value and an artefact that passed at 3 now fails on both.

**AC3:** Given an organisation file that sets the discovery stage to `block`, When a failing discovery is confirmed on the web, Then the stage is refused for that organisation only and other organisations' discovery stages still warn.

**AC4:** Given a file that sets definition-of-ready to `warn`, When a failing definition of ready is confirmed, Then it is still blocked and the view shows the rejection naming the setting and the platform mode.

**AC5:** Given the gates view, When it is opened for an organisation with a file, Then each setting shows the platform value and the organisation's value side by side, the rejections and the "not recognised" keys are listed, and the organisation's note appears as escaped plain text of at most 500 characters.

**AC6:** Given an organisation with no file, a malformed file or no connected repository, When the view is opened, Then it shows the platform values only with the notice from gac-s10b and no empty organisation column.

**AC7:** Given no organisation file anywhere, When the existing web and command line tests run, Then every verdict and mode is unchanged.

**AC8:** Given the view at a width under 768 pixels, When it is opened, Then the side by side values stack so that each pair of values stays together and no text is cut off.

## Out of Scope

- Reading the file from the repository (gac-s10b) and the floors and parsing (gac-s10a).
- Organisation-added checks (gac-s18) and the file's own text in the view (gac-s19).
- Editing from the web interface (gac-s11, gac-s12).
- Enforcement beyond the validators the web and command line already share.

## NFRs

- **Performance:** The settings are resolved once per stage confirmation and add under 100 milliseconds when cached.
- **Security:** Tenant isolation holds on the view; all file-derived text is escaped.
- **Accessibility:** The two columns have text headings, not colour alone, and are readable by a screen reader in order.
- **Audit:** The settings applied to a confirmation are the ones recorded with its results (gac-s10b).

## Complexity Rating

**Rating:** 3
**Reason:** It changes verdicts and modes on two surfaces and adds a new layout, and the equality of the two surfaces must be proven by test.
**Scope stability:** Unstable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
