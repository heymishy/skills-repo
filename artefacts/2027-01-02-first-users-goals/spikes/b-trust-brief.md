# Spike brief: tenant isolation and unpaid model use

**Goal:** 2 (users can trust it with their work and money)
**Confirmed by owner:** 2027-01-02
**Type:** 1 (technical feasibility)
**Question:** Can one tenant see another tenant's data, or use the model without paying or without limit?
**Blocking:** Inviting outside users
**Scope:** Standard, up to 6 steps
**Done condition:** Each known risk is shown as open or closed, with test or code evidence.
**Out of scope:** Admin screens, enterprise governance features, the Effect rewrite, and building fixes.

## Method

Check the cross-tenant items the roadmap lists as open or unchecked (prompt-cache scoping, pipeline-state leak). Model calls, checked 2027-01-02 by reading master: only the two skill turn routes reserve a credit; `GET /journeys/:id/stages/:stageId/ai-suggestion` and `POST /products/new` call the model with no credit check and no rate limit.

## Outcomes

- **PROCEED:** Write short-track stories for what is open, then invite users.
- **REDESIGN:** Isolation needs an architectural change first.
- **DEFER:** The done condition was not met within the limit; what is unknown is listed.
