## Epic: An organisation can tighten its own checks and never weaken the minimum

**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Slicing strategy:** Walking skeleton
**Architecture guardrails:** `.github/architecture-guardrails.md` was available and checked.

## Goal

An organisation keeps its own rule files in its repository, edits them through an approval step, declares its CI checks, and every surface applies the same result without ever going below the platform floor.

## Out of Scope

- Weakening or removing a platform floor check.
- Reading CI settings from platforms other than GitHub.
- Automated agents editing any criteria.

## Benefit Metrics Addressed

| Metric | Current baseline | Target | How this epic moves it |
|--------|-----------------|--------|----------------------|
| Metric 2 (the diagram matches what actually runs) | No diagram | 0 mismatches (proposed) | gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10b2a, gac-s10b2b1, gac-s10b2b2, gac-s10c1a, gac-s10c1b, gac-s10c2, gac-s10c3a, gac-s10c3b, gac-s10c4a, gac-s10c4b, gac-s13, gac-s14, gac-s18 |
| Metric 5 (tenants use the configurability) | 0 | 1 other tenant in 8 weeks (proposed) | gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10b2a, gac-s10b2b1, gac-s10b2b2, gac-s10c1a, gac-s10c1b, gac-s10c2, gac-s10c3a, gac-s10c3b, gac-s10c4a, gac-s10c4b, gac-s11, gac-s12, gac-s13, gac-s18, gac-s19 |
| Meta Metric 3 (a tenant's edit can be scored fairly) | No tenant editing | 5 of 5 (proposed) | gac-s12 |
| Tier 3 metric (no edit takes effect below a platform floor) | 0 | 0 | gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10b2a, gac-s10b2b1, gac-s10b2b2, gac-s10c1a, gac-s10c1b, gac-s10c2, gac-s10c3a, gac-s10c3b, gac-s10c4a, gac-s10c4b, gac-s11 |
| Tier 3 metric (no model-judged edit takes effect without an approver and passing test cases) | 0 | 0 | gac-s12 |
| Tier 3 metric (no tenant CI credential outside the secrets store) | 0 | 0 | gac-s14 |

## Stories in This Epic

- [ ] gac-s10: superseded by the gac-s10 family below (`stories/gac-s10.md`)
- [ ] gac-s10a: Hold the platform floors as data and read an organisation's rule file text against them (`stories/gac-s10a.md`)
- [ ] gac-s10a: superseded by gac-s10a1 and gac-s10a2 (`stories/gac-s10a.md`)
- [ ] gac-s10a1: Read an organisation's rule file text against the platform floors with one pure function (`stories/gac-s10a1.md`)
- [ ] gac-s10a2: Hold the platform floors as data and let the definition validators take organisation settings, with unchanged verdicts proven (`stories/gac-s10a2.md`)
- [ ] gac-s10b: superseded by the gac-s10b1x and gac-s10b2x stories (`stories/gac-s10b.md`, `stories/gac-s10b1.md`, `stories/gac-s10b2.md`)
- [ ] gac-s10b1a: Resolve a product's repository for its own tenant and read its rule file through the repository connection (`stories/gac-s10b1a.md`)
- [ ] gac-s10b1b: Cache the organisation's rule file per organisation and repository, and let a person refresh it (`stories/gac-s10b1b.md`)
- [ ] gac-s10b1c: superseded by gac-s10b1c1 and gac-s10b1c2 (`stories/gac-s10b1c.md`)
- [ ] gac-s10b1c1: Refuse the move on, in the gate confirm and the stories route, when an organisation's rule file cannot be read or is malformed (`stories/gac-s10b1c1.md`)
- [ ] gac-s10b1c2: Deliver the refusal to the board and the journey page without a database pool, and wire the real reader for two tenants (`stories/gac-s10b1c2.md`)
- [ ] gac-s10-require-product (named only, not written): require a product for a new journey when the tenant has a connected product, closing the `no-product` gap (follow-on to this group, decisions.md 2026-12-18)
- [ ] gac-s10b2a: Record which rule file was in force with each check result (`stories/gac-s10b2a.md`)
- [ ] gac-s10b2b: superseded 2026-12-19 by gac-s10b2b1 and gac-s10b2b2 (`stories/gac-s10b2b.md`)
- [ ] gac-s10b2b1: Show the read state of the organisation's rule file on the gates view, with a product selector and a refresh control (`stories/gac-s10b2b1.md`)
- [ ] gac-s10b2b2: Point a refused move on at the refresh control, and bound the cost of the live read on the gates view (`stories/gac-s10b2b2.md`)
- [ ] gac-s20: placeholder, not ready: list recorded check results by feature, with the rule file labels for older rows (`stories/gac-s20.md`)
- [ ] gac-s21: placeholder, not ready: make runAndRecord throw when called without rules for a checked stage (`stories/gac-s21.md`)
- [ ] gac-s10c: superseded by the gac-s10c1x to gac-s10c4x stories (`stories/gac-s10c.md`, `stories/gac-s10c1.md`, `stories/gac-s10c4.md`)
- [ ] gac-s10c1a: Apply an organisation's raised thresholds to the definition checks on the web (`stories/gac-s10c1a.md`)
- [ ] gac-s10c1b: Apply an organisation's raised thresholds on the command line, advisory for its own rules (`stories/gac-s10c1b.md`)
- [ ] gac-s10c2: Apply an organisation's stricter stage modes on the web (`stories/gac-s10c2.md`)
- [ ] gac-s10c3: superseded 2026-12-19 by gac-s10c3a and gac-s10c3b (`stories/gac-s10c3.md`)
- [ ] gac-s10c3a: Read the rule file from the base branch for the continuous integration report (`stories/gac-s10c3a.md`)
- [ ] gac-s10c3b: Report, in continuous integration, how a story fares against the base branch's rule file (advisory) (`stories/gac-s10c3b.md`)
- [ ] gac-s10c4a: Show the organisation's settings beside the platform's, with rejections and the file's hash, on the gates view (`stories/gac-s10c4a.md`)
- [ ] gac-s10c4b: Show the gates view when there is no organisation column, when a platform file is faulty, and at four widths (`stories/gac-s10c4b.md`)
- [ ] gac-s11: Edit a code-rule threshold with a named approver (`stories/gac-s11.md`)
- [ ] gac-s12: Edit an AI check's criteria only with passing test cases and an approver (`stories/gac-s12.md`)
- [ ] gac-s13: Declare an organisation's CI checks and show them on the diagram (`stories/gac-s13.md`)
- [ ] gac-s14: Read CI checks from GitHub and flag differences from what was declared (`stories/gac-s14.md`)
- [ ] gac-s18 (placeholder, not ready, needs the version 2 format decision gac-s18-spike): Run a check an organisation has added, alongside the platform checks, labelled as the organisation's (`stories/gac-s18.md`)
- [ ] gac-s19 (defined 2026-12-21, definition of ready written and awaiting the owner's sign-off; people of the organisation only, outsider access is parked with gac-s15): Show an organisation's own rule file text inside the gates view (`stories/gac-s19.md`)

## Human Oversight Level

**Oversight:** High
**Rationale:** Touches how work is blocked, governance settings, credentials, evidence shown to sceptics or tenant isolation.

## Complexity Rating

**Rating:** 3

## Scope Stability

**Stability:** Unstable

## Where the old gac-s10 acceptance criteria went

The owner approved splitting gac-s10 (decisions.md, 2026-12-18; format in `reference/tenant-rules-format.md`). Each acceptance criterion (AC) of the old story now lives in exactly one new story.

| Old gac-s10 AC | Meaning | New story |
|----------------|---------|-----------|
| AC1 | A raised threshold is applied on any surface and the view shows default and tenant values | gac-s10c1a (web thresholds), gac-s10c1b (command line, advisory), gac-s10c2 (web modes), gac-s10c3 (CI, advisory), gac-s10c4a and gac-s10c4b (the side by side view) |
| AC2 | A value below the platform floor is rejected, the floor applied, the rejection recorded and shown | gac-s10a1 (AC3), recorded in gac-s10b2a (AC7), shown in gac-s10c4a (AC2) |
| AC3 | A malformed file is refused (changed 2026-12-18: it no longer falls back to platform defaults) and the view says it is malformed and why | gac-s10a1 (AC8), gac-s10b1c1 (AC3 to AC9), gac-s10b2b (AC4), gac-s10c1b (AC10), gac-s10c3 (AC3, AC4), gac-s10c4b (AC3) |
| AC4 | No file: the view says platform defaults apply | gac-s10b1a (AC7), gac-s10b2b (AC3); a repository the token cannot see is not "no file" (gac-s10b1a AC8, gac-s10b2b AC1) |
| AC5 | Two tenants each see only their own settings | gac-s10b1a (AC2), gac-s10b1b (AC6, AC7), gac-s10b1c2 (AC6), gac-s10c4a (AC11) |
| AC6 | A tenant rule file that adds a check runs with the platform checks, labelled as the tenant's | gac-s18 |
| AC7 | No connected repository: defaults and a link to the connection page | gac-s10b1a (AC4), gac-s10b2b (AC2) |
| AC8 | A tenant's own rule file text shown in the view with its version, only to people of that tenant (outsider access parked, gac-s15 and gac-s16) | gac-s19 |
