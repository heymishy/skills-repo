## Story: Another tenant is refused on every route that takes a journey or session ID

**Track:** Short-track (security fix) | **Priority:** Urgent | **Status:** Signed off
**Epic, discovery and benefit-metric references:** None (short-track)
**Domain:** [web-ui]

## The defect

Confirmed on master on 2027-01-02 with a local server and two test tenants. A number of routes that take a journey ID did not call the access guard, skill sessions recorded no owner or tenant, the guard let a matching login through from any tenant, and a journey with no owner was open to everyone.

## User Story

As a **tenant**,
I want nobody outside my tenant to read or change my work by knowing its ID,
So that my work is private.

## Benefit Linkage

**Metric moved:** None defined (short-track security fix). Supports goal 2 in `product/roadmap.md`.

## Architecture Constraints

ADR-025 (tenant isolation at the application layer). One guard, `requireJourneyAccess`; no second mechanism.

## Rules

1. Another tenant is always refused, even if the login matches. So is a signed-in session with no tenant.
2. A journey or session with neither owner nor tenant is open only to the platform operator's tenant (`PLATFORM_TENANT_ID`).
3. Journey routes allow any member of the same tenant; handlers that already require the owner still do.
4. Session routes that only read (`commit-preview`, `complete`, `result`, `state`) allow the same tenant. All others require the owner.

## Acceptance Criteria

**AC1:** Given tenant A's journey, When tenant B calls any journey route with its ID, Then the response is 404, contains nothing of A's and changes nothing.
**AC2:** Given tenant A's session, When tenant B calls any session route with its ID, Then the response is 404 (403 for `turn`, `state` and `commit`), no model call is made, no credit is taken and the session is unchanged.
**AC3:** Given the owner, When they use those routes, Then behaviour is as before. A same-tenant member who is not the owner is treated by rules 3 and 4.
**AC4:** Given the owner's login in another tenant, or a session with no tenant, Then it is refused.
**AC5:** Given a new skill session, including one started from the skills launcher, Then it records its owner and tenant, and keeps them through a restore from Redis.
**AC6:** Given a journey with no owner or tenant, When it is opened, resumed or deleted, Then rules 1 and 2 apply.
**AC7:** Given a journey or session route pattern added to `server.js` and not listed in the test, Then the test fails.
**AC8:** Refusals are logged with the route and both tenant IDs, without document content.

## Out of Scope

File storage locations. Routes that do not carry a journey or session ID. Customer-journey maps (`/journeys/...`), which already select by tenant.

## NFRs

Security is the subject of the story. Performance: no added database call. Audit: refusals are logged; for password accounts the tenant ID is an email address.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable
