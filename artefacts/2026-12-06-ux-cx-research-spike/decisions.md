# Decisions: UX (user experience) and CX (customer experience) research spike

## DESIGN: primary web UI user
**Date:** 2026-12-06
**Context:** The spike asked who the web user interface is mainly for over the next two quarters.
**Decision:** A solo engineer or a small product team.
**Rationale:** Operator's choice. Design consequences (agent's interpretation): lead with the next action, use plain language over pipeline codes, show governance evidence on demand rather than up front.

## SCOPE: real-user testing before release
**Date:** 2026-12-06
**Context:** `standards/ux/POLICY.md` makes testing with a representative user a binary floor that no override may relax, and it is not being met.
**Decision:** Usually relax it, but aim for it.
**Rationale:** Operator's choice. The policy text still says MUST. Until it is changed to match through a pull request, this entry does not amend it.

## SCOPE: the platform may generate mock-ups
**Date:** 2026-12-06
**Context:** `product/constraints.md` item 10 said the platform does not generate design artefacts.
**Decision:** Change the rule. The platform helps generate a mock-up as a guide, from existing screens or an idea. Uploading or linking a design is optional.
**Rationale:** Operator's choice: the capability is needed now. Applied to `product/constraints.md`, `product/mission.md` and `product/roadmap.md`. The copies under `product/profiles/default/` were not changed. This supersedes the policy-conflict section and the upload-first suggested slice in `research/design-input-ingestion.md`.

**Suggested first slice (replaces the addendum's):** from a plain-language idea, optionally with a screenshot of an existing screen, `/design` produces a self-contained HTML mock-up using the design system tokens; the operator revises and approves it; stories cite its screen IDs. Not verified: whether the web app's model calls can send images.

## DESIGN: quality bar relative to the enterprise fork
**Date:** 2026-12-06
**Context:** The spike did not view the fork.
**Decision:** The gap is overall: it looks better, feels slicker, flows well and is better designed.
**Rationale:** Operator's judgement. Consequence (agent's interpretation): fixing broken screens and colour tokens alone will not close the gap; the core flow needs redesigning.
