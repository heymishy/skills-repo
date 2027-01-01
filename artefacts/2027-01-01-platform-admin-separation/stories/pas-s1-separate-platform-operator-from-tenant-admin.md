## Story: Separate the platform operator from a tenant admin

**Track:** Short-track (defect fix) | **Priority:** Urgent, security | **Status:** Signed off
**Epic, discovery and benefit-metric references:** None (short-track)
**Domain:** [web-ui, security]

## The defect

Every new account is made `admin` of its own tenant at first login (story tab-s1, pull request #925, 2026-09-29). Platform-wide pages and actions only check `role === 'admin'` (`src/web-ui/middleware/require-admin.js`), and so does the credit check bypass (`isEffectivelyAdmin` in `src/web-ui/middleware/credits-guard.js`).

Reproduced on 2027-01-01 on a local copy of `76a25e855` with a real Postgres and email sign-up: a brand-new account opened `/admin/credits` and saw another customer's email address, opened `/admin/impersonate` and `/admin/mock-gateway` (HTTP 200), and ran skill turns with zero credits. From reading the code, the same gate covers credit adjustment, plan changes and starting impersonation (impersonation also sits behind a PostHog feature flag). Those write actions were not exercised. Production was not tested.

## User Story

As the **platform operator**,
I want platform-wide pages and actions limited to named operator accounts,
So that a customer can never see or change another customer's data.

## Benefit Linkage

**Metric moved:** None defined (short-track security fix).
**How:** It is a precondition for letting any outside customer sign up.

## Architecture Constraints

- Platform operator and tenant admin are two different permissions. Tenant admin keeps its powers inside its own tenant.
- The operator list is explicit configuration. If it is empty or unset, nobody is an operator.
- While impersonating, no operator powers apply, including the credit bypass.
- Identity is provider-qualified. See `../decisions.md`.

## Dependencies

- **Upstream:** None. The owner chose GitHub login or email address on 2027-01-01.
- **Downstream:** crd-s1 (charge credits reliably).

## Acceptance Criteria

**AC1:** Given a new account that is admin of its own tenant and is not on the operator list, When it requests any platform page or action (`/admin/credits`, `/api/admin/credits/adjust`, `/api/admin/plan/set`, `/admin/mock-gateway` and its toggle, `/admin/impersonate` and its start and audit routes), Then the response is 403 and no data changes.

**AC2:** Given the same account, When it opens Settings, Then no other tenant's email, balance or plan appears anywhere on the page.

**AC3:** Given the same account with a zero balance, When it submits a skill turn (either endpoint), Then the response is 402 and no model call is made.

**AC4:** Given an account on the operator list, When it uses the platform pages, Then they work as they do today.

**AC5:** Given no operator list is configured, When any account requests a platform page, Then the response is 403 and a startup warning says no operator is configured.

**AC6:** Given a tenant admin, When it manages its own team, pods and settings, Then those still work.

**AC7:** Given the production wiring in `server.js`, When the server starts, Then the real operator check is wired, verified by a test in which an operator and a non-operator get different results.

**AC8:** Given an email and password account whose address text equals a `github:` or `email:` entry (for example `heymishy`), When it requests a platform page, Then the response is 403.

**AC9:** Given a session that signed in with GitHub and then signs in or signs up with email and password, When it requests a platform page, Then it is judged only on the latest sign-in and the response is 403.

**AC10:** Given a Google sign-in whose address is not reported as verified, When that address is on the list, Then the account is not an operator.

## Out of Scope

- Redesigning roles or the team membership tables.
- Removing tenant admin bootstrap.
- Credit charging behaviour (crd-s1).

## Follow-up action for the operator (not code)

Check `credit_audit_log` and the impersonation audit table in production for entries by accounts that should not be operators.

## NFRs

- **Performance:** None identified.
- **Security:** Fail closed. Every denial is logged as today.
- **Accessibility:** None identified.
- **Audit:** Unchanged.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable
