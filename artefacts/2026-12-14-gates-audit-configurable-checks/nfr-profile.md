# NFR Profile: Gates audit and tenant-configurable checks

**Feature:** 2026-12-14-gates-audit-configurable-checks
**Created:** 2026-12-17
**Last updated:** 2026-12-17
**Status:** Draft

---

## Performance

| NFR | Target | Measurement method | Applies to story |
|-----|--------|--------------------|-----------------|
| Diagram and first panel | Under 2 seconds for up to 100 checks | Timed on staging | gac-s2, gac-s3, gac-s5, gac-s16 |
| Rule check time | Adds under 2 seconds to stage confirmation | Timed test | gac-s4 |
| Rule file cache | Up to 5 minutes, with refresh | Test | gac-s10b1b |
| Tenant CI reads | At most every 15 minutes per tenant | Test | gac-s14 |

**Source:** Design step 2, confirmed by the platform owner.

---

## Security

| NFR | Requirement | Standard or clause | Applies to story |
|-----|-------------|-------------------|-----------------|
| Authentication | Signed-in only, except the granted read-only route | Discovery | gac-s2, gac-s16 |
| Authorisation | Tenant isolation; only the named approver approves; only the platform owner changes check mode | Product constraints 2 and 4 | gac-s5, gac-s6, gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10b2a, gac-s10b2b1, gac-s10b2b2, gac-s10c1a, gac-s10c1b, gac-s10c2, gac-s10c3a, gac-s10c3b, gac-s10c4a, gac-s10c4b, gac-s11, gac-s12, gac-s15, gac-s16 |
| Input validation | Tenant and repository text is sanitised; malformed files are refused, never defaulted | MC-SEC-01 | gac-s2, gac-s10b1c1, gac-s13 |
| Secrets management | Model keys and CI credentials only from the secrets store | Product constraint 12, MC-SEC-02 | gac-s8, gac-s12, gac-s14, gac-s15 |
| Audit logging | Append-only results, approvals, mode changes and access grants | Product constraint 5 | gac-s4, gac-s6, gac-s11, gac-s12, gac-s15 |

**Data classification:**
- [ ] Public
- [ ] Internal
- [x] Confidential: a tenant's rules and results are commercially sensitive
- [ ] Restricted

**Source:** Product constraints and discovery.

---

## Data residency

Not applicable: no residency requirement was identified in discovery or `product/constraints.md`.

---

## Availability

No availability target is defined for this feature. When GitHub cannot be reached, or the organisation's rule file cannot be read or is malformed, the stage confirmation is refused and the view says so; there is no last known good copy (owner decision, 2026-12-18).

---

## Compliance

No external framework or regulation was identified. The accessibility target is WCAG 2.1 AA (Web Content Accessibility Guidelines) for every screen story.

**Named sign-off required?**
- [x] Not required
- [ ] Yes

---

## Gaps and open questions

| NFR area | Gap | Owner | Due |
|----------|-----|-------|-----|
| Security | How a per-tenant CI credential is held and granted | Hamish King | Before gac-s14 is coded |
| Security | How read-only access is granted | Hamish King | Before gac-s15 is coded |
| Cost | No ceiling for an evaluation refresh | Hamish King | After the first refresh |
