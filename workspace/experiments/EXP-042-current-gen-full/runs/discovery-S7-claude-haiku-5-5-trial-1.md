# Discovery: Community Financial Literacy Event Registration

**Status:** Draft, not approved
**Feature slug:** `2026-12-31-community-event-registration`
**Artefact path:** `artefacts/2026-12-31-community-event-registration/discovery.md`

**Run notes:** No `product/` context files or reference folder were supplied for this run, so no constraints or personas were pre-populated. Contributor and approver names were not provided, so the Attribution section is left as Pending. Sections are written from the operator's input and every unconfirmed constraint is tagged `[ASSUMPTION]`.

---

## 1. Problem statement

Customers register for the bank's roughly 40 community financial literacy events a year (workshops, webinars, in-branch seminars) by emailing a generic inbox or calling their branch. This process has no self-service view or cancellation, so customers who change plans must contact the bank again. Staff manually record registrations and build attendee lists, which creates delays, risks lost or duplicated registrations, and makes capacity tracking unreliable.

The cost of the current process is not quantified. Staff hours and lost registrations are `[UNKNOWN BASELINE]`.

**Why now:** The operator did not state a trigger. `[UNKNOWN — operator to confirm the trigger, such as volume growth, a staffing change, or a strategic initiative.]`

## 2. Personas

**Persona 1: Customer (existing bank customer or member of the public)**
- **Goal:** Find an upcoming event that suits them, register quickly, receive confirmation, and cancel or view their registrations without calling a branch.
- **When they hit the problem:** When they want to attend a session and must email or phone, often outside branch hours.
- **Cost of the problem:** Delayed or uncertain confirmation, and friction that discourages attendance.

**Persona 2: Community events staff (branch or central team)**
- **Goal:** Create events, see who has registered against capacity, and export attendee lists for venue and facilitator use.
- **When they hit the problem:** When they must collate email and phone registrations manually before each event.
- **Cost of the problem:** Manual effort per event across roughly 40 events a year.

**Indirect stakeholder (not sized):** Event facilitators and venue hosts who receive attendee exports. Their data-handling obligations are unconfirmed (see assumptions).

## 3. Why now

`[UNKNOWN — not stated in input. Operator to confirm.]`

## 4. MVP scope

A single web application with two user journeys:

**Customer:**
- Browse upcoming events
- Register for an event with name, email, phone, branch preference, and an existing-customer indicator
- Receive a confirmation email
- Verify identity by email, then view and cancel their own registrations

**Staff:**
- Create and publish events with a capacity limit (approximately 200)
- View registrations per event
- Export attendee lists

**Deferred from MVP:**
- Waitlist (capacity is a hard cap in MVP)
- Event reminders
- Multi-attendee registration (one registrant per submission)
- Payments
- Calendar invitations

## 5. Out of scope

1. **Core banking or customer account integration.** Explicitly excluded by the operator. No customer account data is accessed or verified.
2. **Financial data access.** Explicitly excluded. The app collects only the fields listed in the input.
3. **Payments or fee collection.** Events are free, and adding payment would introduce a separate regulatory and security scope.
4. **Waitlist and reminder notifications.** Deferred to keep MVP bounded. Reconsider after measuring cancellation and no-show patterns.
5. **Marketing campaign tooling and consent management.** The app supports registration only. Follow-up marketing belongs to existing marketing systems, subject to their own consent rules.
6. **Group or multi-attendee registration.** Adds data-model and capacity complexity with unclear demand.

## 6. Assumptions and risks

**Confirmed inputs (no tag required):**
- Approximately 200 registrations per event, 40 events a year, and roughly 8,000 registrations a year
- No core banking integration and no financial data
- React frontend with Azure-hosted backend and database
- Greenfield build with no existing codebase
- The privacy team confirmed that collecting name, email, and phone for event registration is covered under the existing Privacy Statement for marketing and customer engagement activities

**Unconfirmed assumptions:**

- [ASSUMPTION] The Privacy Statement's coverage extends beyond marketing to transactional use: registration processing, confirmation and cancellation emails, and staff attendee exports. The privacy team's confirmation names marketing and customer engagement, which may not cover all processing. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Customer data must be stored and processed within New Zealand. If so, the Azure deployment should use the New Zealand North region. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Customers will verify identity for view and cancel actions by email one-time link, not bank login, since no core banking integration is in scope. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A retention period for registration and attendee data exists under current policy and has been defined. Under the NZ Privacy Act 2020, information must not be kept longer than necessary (IPP 9). Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The "existing customer" field is self-declared and not verified against any internal system. The input's wording ("existing the enterprise customer") is ambiguous and is read here as "existing bank customer". Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Confirmation emails are transactional and do not require separate marketing opt-in. Any follow-up marketing email must meet consent requirements under the Unsolicited Electronic Messages Act 2007. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Staff access to attendee exports is role-restricted and export actions are logged. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] No existing event, CRM, or registration tool already covers this need, so the app does not duplicate existing tooling. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Registration load concentrates at event opening, potentially several times the average rate. Peak design has not been specified. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The approximately 200 figure is a hard capacity cap enforced on first-come, first-served basis. Unconfirmed, requires /clarify before scope is locked.

**Risks:**
- **Privacy:** Processing beyond the confirmed Privacy Statement scope could produce a complaint or regulatory finding.
- **Data exposure:** Exported attendee lists containing personal information may be shared or stored insecurely.
- **Capacity race conditions:** Concurrent registrations could exceed the cap.
- **Email deliverability:** Confirmation emails landing in spam would undermine the registration experience.
- **Scope creep:** Pressure to add CRM, marketing, or account features could expand the build beyond MVP.

## 7. Directional success indicators

Baselines for the current manual process are not available in the input. Each indicator names a baseline, a target, and a measurement method. Targets are proposed and need confirmation.

- **Share of registrations made through the app:** Baseline `[UNKNOWN BASELINE]` (current channels are email and phone). Proposed target: at least 60% of approximately 8,000 annual registrations within 12 months. Measured by a registration-source field in the app database.
- **Confirmation email latency:** Baseline `[UNKNOWN BASELINE]` (manual today). Target: 95% of confirmations sent within 2 minutes of submission. Measured by application telemetry.
- **Staff time to produce an attendee list per event:** Baseline `[UNKNOWN BASELINE]`. Target: under 5 minutes per event. Measured by staff time sampling over the first 10 events.
- **Registration completion rate (started to submitted):** Baseline not applicable (new flow). Target: at least 80%. Measured by funnel analytics, subject to the privacy assessment for any tracking.
- **Self-service cancellation rate:** Baseline `[UNKNOWN BASELINE]`. Target: cancellations handled without staff contact. Measured by comparing cancellation records with staff contact logs.

## 8. Constraints

**Confirmed:**
- Greenfield build; React frontend; Azure-hosted backend and database
- No core banking integration; no financial data
- Volume: approximately 200 registrations per event, 40 events a year, roughly 8,000 registrations a year (low volume, not high-throughput)
- Privacy team confirmation for name, email, and phone under the existing Privacy Statement (scope to be verified, see assumptions)

**Unconfirmed:** Data residency, retention period, identity verification approach, staff access controls, and budget and timeline are not stated. Each is covered by an `[ASSUMPTION]` in section 6.

Relevant regulatory context to verify: NZ Privacy Act 2020 (collection notice, storage and security, retention, cross-border disclosure) and the Unsolicited Electronic Messages Act 2007.

---

## 8a. /clarify recommendation

This discovery contains **9 unconfirmed assumptions** that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] The Privacy Statement's coverage extends beyond marketing to transactional use: registration processing, confirmation and cancellation emails, and staff attendee exports. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Customer data must be stored and processed within New Zealand. If so, the Azure deployment should use the New Zealand North region. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Customers will verify identity for view and cancel actions by email one-time link, not bank login, since no core banking integration is in scope. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A retention period for registration and attendee data exists under current policy and has been defined. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The "existing customer" field is self-declared and not verified against any internal system. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Confirmation emails are transactional and do not require separate marketing opt-in. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Staff access to attendee exports is role-restricted and export actions are logged. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] No existing event, CRM, or registration tool already covers this need. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Registration load concentrates at event opening, potentially several times the average rate. Unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The approximately 200 figure is a hard capacity cap enforced first-come, first-served. Unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Attribution

**Contributors:**
- Pending: names and roles not provided in this run

**Reviewers:**
- Pending

**Approved By:**
- Pending. A non-engineering approver is expected (required for M3 measurement and for the H-GOV gate at Definition of Ready).

---

## Quality checks

- [x] Problem statement describes a problem, not a solution
- [x] MVP scope is bounded with explicit deferrals
- [x] Out of scope has 6 items with reasons
- [x] Success indicators are observable, with baselines marked where unknown
- [x] Assumptions are genuine uncertainties, not facts
- [x] No implementation detail has crept in (the Azure region and identity approach are flagged as assumptions for confirmation, not decisions)

---

## Pending actions (not completed in this non-interactive run)

1. **E1 estimate:** Not recorded. The operator could not reply to the prompt, so `estimate.e1` should be set to `null` in `workspace/state.json`. Run `/estimate` later if a focus-time forecast is wanted.
2. **Deferred-item registration:** The Out of Scope section lists items, so run `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-community-event-registration/discovery.md --feature 2026-12-31-community-event-registration` from the project root once the artefact is saved. This run had no tool access, so the command was not executed.
3. **Pipeline state:** Set `stage: "discovery"`, `health: "green"`, and `updatedAt` in `.github/pipeline-state.json`, and copy the compliance fields from `.github/context.yml`. This was not executed for the same reason.
4. **Timing record:** Append the discovery timing record via `appendTimingRecord`. This was not executed.