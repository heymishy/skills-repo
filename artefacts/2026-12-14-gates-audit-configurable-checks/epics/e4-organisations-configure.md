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
| Metric 2 (the diagram matches what actually runs) | No diagram | 0 mismatches (proposed) | gac-s10a, gac-s10b1, gac-s10b2, gac-s10c1, gac-s10c2, gac-s10c3, gac-s10c4, gac-s13, gac-s14, gac-s18 |
| Metric 5 (tenants use the configurability) | 0 | 1 other tenant in 8 weeks (proposed) | gac-s10a, gac-s10b1, gac-s10b2, gac-s10c1, gac-s10c2, gac-s10c3, gac-s10c4, gac-s11, gac-s12, gac-s13, gac-s18, gac-s19 |
| Meta Metric 3 (a tenant's edit can be scored fairly) | No tenant editing | 5 of 5 (proposed) | gac-s12 |
| Tier 3 metric (no edit takes effect below a platform floor) | 0 | 0 | gac-s10a, gac-s10b1, gac-s10b2, gac-s10c1, gac-s10c2, gac-s10c3, gac-s10c4, gac-s11 |
| Tier 3 metric (no model-judged edit takes effect without an approver and passing test cases) | 0 | 0 | gac-s12 |
| Tier 3 metric (no tenant CI credential outside the secrets store) | 0 | 0 | gac-s14 |

## Stories in This Epic

- [ ] gac-s10: superseded by the stories below (`stories/gac-s10.md`)
- [ ] gac-s10a: Hold the platform floors as data and read an organisation's rule file text against them (`stories/gac-s10a.md`)
- [ ] gac-s10b: superseded by gac-s10b1 and gac-s10b2 (`stories/gac-s10b.md`)
- [ ] gac-s10b1: Read an organisation's rule file through the product repository connection, cache it, and refuse the move on when it cannot be read or is malformed (`stories/gac-s10b1.md`)
- [ ] gac-s10b2: Record which rule file was in force with each check result, and show the four read states on the gates view (`stories/gac-s10b2.md`)
- [ ] gac-s10c: superseded by gac-s10c1 to gac-s10c4 (`stories/gac-s10c.md`)
- [ ] gac-s10c1: Apply an organisation's raised thresholds to the definition checks on the web and the command line (`stories/gac-s10c1.md`)
- [ ] gac-s10c2: Apply an organisation's stricter stage modes on the web (`stories/gac-s10c2.md`)
- [ ] gac-s10c3: Judge a pull request by its base branch's rule file in continuous integration, with a repair path (`stories/gac-s10c3.md`)
- [ ] gac-s10c4: Show the organisation's settings beside the platform's on the gates view (`stories/gac-s10c4.md`)
- [ ] gac-s11: Edit a code-rule threshold with a named approver (`stories/gac-s11.md`)
- [ ] gac-s12: Edit an AI check's criteria only with passing test cases and an approver (`stories/gac-s12.md`)
- [ ] gac-s13: Declare an organisation's CI checks and show them on the diagram (`stories/gac-s13.md`)
- [ ] gac-s14: Read CI checks from GitHub and flag differences from what was declared (`stories/gac-s14.md`)
- [ ] gac-s18 (placeholder, not ready, needs the version 2 format decision gac-s18-spike): Run a check an organisation has added, alongside the platform checks, labelled as the organisation's (`stories/gac-s18.md`)
- [ ] gac-s19 (placeholder, not ready, needs the access-grant decision shared with gac-s15): Show an organisation's own rule file text inside the gates view (`stories/gac-s19.md`)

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
| AC1 | A raised threshold is applied on any surface and the view shows default and tenant values | gac-s10c1 (thresholds on the web and command line), gac-s10c2 (modes on the web), gac-s10c3 (CI), gac-s10c4 (side by side view) |
| AC2 | A value below the platform floor is rejected, the floor applied, the rejection recorded and shown | gac-s10a (AC3, AC4); recorded in gac-s10b2 (AC7); shown in gac-s10c4 (AC3, AC4) |
| AC3 | A malformed file is refused (changed 2026-12-18: it no longer falls back to platform defaults) and the view says it is malformed and why | gac-s10a (AC7), gac-s10b1 (AC26, AC27, AC17), gac-s10b2 (AC19), gac-s10c1 (AC16), gac-s10c3 (AC4 to AC6, AC9) |
| AC4 | No file: the view says platform defaults apply | gac-s10b1 (AC6), gac-s10b2 (AC17); a repository the token cannot see is not "no file" (gac-s10b1 AC7, gac-s10b2 AC18) |
| AC5 | Two tenants each see only their own settings | gac-s10b1 (AC2, AC19, AC31), gac-s10c4 (AC16) |
| AC6 | A tenant rule file that adds a check runs with the platform checks, labelled as the tenant's | gac-s18 |
| AC7 | No connected repository: defaults and a link to the connection page | gac-s10b1 (AC4), gac-s10b2 (AC16) |
| AC8 | A tenant's own rule file text shown in the view with its version, only to that tenant and those granted access | gac-s19 |
