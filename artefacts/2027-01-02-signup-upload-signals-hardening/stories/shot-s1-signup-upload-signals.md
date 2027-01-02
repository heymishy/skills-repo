## Story: Signup takes email addresses only, uploads stay in their own folder, signals are for the operator

**Track:** Short-track (security fix) | **Priority:** Urgent | **Status:** Signed off
**Epic, discovery and benefit-metric references:** None (short-track)
**Domain:** [web-ui]

## The defect

Three ways for one account to reach what belongs to another or to the platform, confirmed in code on master on 2027-01-02: email signup accepted any string and used it as the tenant ID, and sign-in by GitHub names tenants after logins and organisations; reference upload accepted file names that left the feature's own folder, and did not check whose journey it was; and the signals data, which includes recorded decisions, was readable without sign-in through `/api/signals` and by any account through `/signals`.

## User Story

As a **tenant**,
I want nobody outside my tenant to join it, write into it or read the platform's recorded decisions,
So that my work and credits stay mine.

## Benefit Linkage

**Metric moved:** None defined (short-track security fix). Supports goal 2 in `product/roadmap.md`.

## Architecture Constraints

ADR-025 (tenant isolation at the application layer). Use the existing `requireJourneyAccess` and `requireOperator` guards.

## Acceptance Criteria

**AC1:** Given a value that is not an email address, When it is used to sign up, Then the response is 400 and no user row, session or credits are created.
**AC2:** Given an existing password account whose name is not an email address, When it signs in, Then it is refused with the same 401 as a wrong password.
**AC3:** Given a normal email address, When it signs up and signs in, Then it works as before.
**AC4:** Given an upload name that is not a plain file name, When it is uploaded, Then the whole upload is refused with 400 and nothing is written.
**AC5:** Given another tenant's journey, When reference files are added by either route, Then the response is 404 and nothing is written.
**AC6:** Given anyone but the platform operator, When they call `/api/signals`, `/signals` or its dismiss routes, Then they are refused and get no signals.

## Out of Scope

Email verification. The other ownership checks and per-tenant file storage, which are separate work. Hiding the Signals navigation link from non-operators.

## NFRs

Security: refusals give away nothing about which accounts or journeys exist. Performance, accessibility: none identified. Audit: operator refusals are already logged by the guard.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable
