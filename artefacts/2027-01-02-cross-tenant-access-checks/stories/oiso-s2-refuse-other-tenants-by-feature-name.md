## Story: Another tenant is refused on routes that take a feature name

**Track:** Short-track (security fix) | **Priority:** Urgent | **Status:** Signed off
**Epic, discovery and benefit-metric references:** None (short-track)
**Domain:** [web-ui]

## The defect

Confirmed on master on 2027-01-02 with a local server and two test tenants. The oiso-s1 check covers journey and session IDs only. Knowing a feature name, a second tenant could read and add comments on its documents and list them, and the lookup by name did not consider the viewer's tenant.

## User Story

As a **tenant**,
I want nobody outside my tenant to list or comment on my work by knowing its name,
So that my work is private.

## Benefit Linkage

**Metric moved:** None defined (short-track security fix). Supports goal 2 in `product/roadmap.md`.

## Architecture Constraints

ADR-025 (tenant isolation at the application layer). The oiso-s1 router check is extended; no second mechanism in handlers.

## Acceptance Criteria

**AC1:** Given tenant A's comment, When tenant B reads comments for the same resource ID, Then A's comment is absent. Comments are stored with the writer's tenant and read filtered by it.

**AC2:** Given tenant B posts a comment using A's resource ID, Then A never sees it.

**AC3:** Given a feature that only tenant A has a journey for, When tenant B requests `/features/:slug` or `/artefact/:slug/:type`, Then the response is 404, as for a name that does not exist. A story name that resolves to a parent feature is checked against the parent.

**AC4:** Given two tenants with journeys of one feature name, Then each gets its own journey's database documents and resume links.

**AC5:** Given a feature with no journey, or a journey with no tenant, Then `/features`, `/artefact` and `/playback` open it only to `PLATFORM_TENANT_ID`. The playback list is empty for other tenants, and media is refused.

**AC6:** Given a member of the owning tenant, Then these behave as before.

**AC7:** Given a new `server.js` route under a path prefix, or whose pattern mentions an artefact, feature, playback or export, When it is not classified in the test, Then the test fails.

**AC8:** Refusals are logged with the route and both tenant IDs, without document content.

## Out of Scope

- File storage location.
- Product, grant, sharing, export, annotation and sign-off routes.

## NFR

Security is the subject of the story. Performance: one in-memory lookup per request on these paths; the feature page repeats its product lookup once.

## Complexity and scope

Complexity 2. Scope stable.
