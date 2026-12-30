**Choices made for this single-turn run:** slug `2026-12-31-community-event-registration`, and at the approval gate, option 1 (run `/clarify` first). The artefact is therefore a **Draft**.

**Resolve first:** the privacy confirmation you described covers name, email and phone. The app also collects **branch preference** and **existing-customer status**, which it does not mention.

---

# Discovery: Community Financial Literacy Event Registration

**Feature slug:** `2026-12-31-community-event-registration`
**Status:** Draft, pending `/clarify`
**Date:** 2026-12-31

## Problem statement

The community banking team runs about 40 financial literacy events a year across New Zealand (workshops, webinars and in-branch seminars). Customers register by emailing a generic inbox or calling their branch. There is no self-service way to see upcoming events, register, get a consistent confirmation or cancel.

The likely costs are manual handling by staff, attendee lists spread across the inbox and branches, and cancellations that go unrecorded. These are inferred from the current process and have not been measured or reported.

## Who it affects

| Persona | When they hit the problem | Cost or impact (inferred) |
|---|---|---|
| **Event attendee** (member of the public, existing customer or not) | Finding an event, registering, changing plans | Has to email or phone, may wait for confirmation, has no easy way to check or cancel |
| **Community banking event coordinator** | Setting up events, tracking numbers, preparing attendee lists | Manually collates registrations and has limited visibility of numbers |
| **Branch staff member** | Taking registration calls | Time taken from other customer work, and details must be passed on by hand |

## Why now

`[UNKNOWN — requires clarification]` No trigger was given.

## MVP scope

**Customers can:**
- Browse upcoming events
- Register for an event
- Receive a confirmation email
- View and cancel their own registrations

**Staff can:**
- Create events
- View registrations
- Export attendee lists

The data collected is limited to name, email, phone, branch preference and existing-customer status. The last two depend on privacy confirmation.

**Deferred from MVP:** waitlists, automated reminders and attendance check-in.

## Out of scope

| Item | Reason | Source |
|---|---|---|
| Core banking integration and financial data | Explicitly excluded; registration does not need them | Stated |
| Payments or ticketing | No paid events are mentioned | Proposed |
| Marketing campaigns and CRM integration | A separate purpose that would need its own consent and integration assessment | Proposed |
| Webinar hosting or streaming | The need is registration, not event delivery | Proposed |
| Waitlists, automated reminders and attendance check-in | Not needed to validate self-service registration | Proposed |

## Assumptions and risks

### Assumptions

- [ASSUMPTION] Branch preference and existing-customer status may be collected under the existing Privacy Statement — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Customer data must be hosted in a particular region (New Zealand or an approved offshore location) — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A retention and deletion period applies to registration data and exported lists — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] No existing approved tool (event, booking, webinar or marketing platform) already meets this need — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Customers can view and cancel registrations without creating a password-based account, with a suitable way to verify it is them — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Staff must sign in with enterprise identity, with limits on who can view and export attendee data — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Security review, accessibility standards and brand approval apply before a public launch — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Staff can enter registrations for people who still phone or cannot register online — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] 200 registrations per event is a typical figure, and events (especially in-branch ones) need their own capacity limits — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Low adoption:** customers may keep calling, leaving staff to run two processes.
- **Overbooking:** capacity limits are not in the requested features.
- **Event changes:** editing or cancelling an event, and telling registrants, is not in the requested features.
- **Export handling:** downloaded attendee lists take personal information outside the application's controls.
- **Build may not be justified:** an existing tool could meet the need at lower ongoing cost. Check this before committing to a custom application.

## Directional success indicators

Targets are proposed and need your agreement.

| Indicator | Baseline | Target | Measurement |
|---|---|---|---|
| Share of registrations completed by customers themselves | 0% (only email and phone today) | At least 80% | Application records, separating self-service from staff-entered, plus a count of any still handled outside it |
| Staff time on registration administration per event | `[UNKNOWN BASELINE]` | 50% lower than baseline | Timed sample of events before and after launch |
| Confirmation emails delivered within 5 minutes | `[UNKNOWN BASELINE]` | At least 99% | Email delivery logs |
| Time to produce an attendee list | `[UNKNOWN BASELINE]` | Under 5 minutes | Staff timing before and after launch |

Staff time and list preparation should be measured before launch, while the current process is still running.

## Constraints

**Stated:**
- Greenfield application, with no existing codebase
- Preference for a React frontend with an Azure-hosted backend and database
- No links to core banking systems and no access to financial data
- Privacy team confirmation that name, email and phone collection for event registration is covered by the existing Privacy Statement
- Expected volume of about 40 events and 8,000 registrations a year (low volume)

**Not yet known:** budget, timeline and team capacity.

## Architecture / technical context

React and Azure are recorded as a preference, not a design decision. No EA registry data was available or queried.

## Attribution

**Contributors:**
- Hamish — Role not provided — 2026-12-31

**Reviewers:**
- None yet

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] Branch preference and existing-customer status may be collected under the existing Privacy Statement — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Customer data must be hosted in a particular region (New Zealand or an approved offshore location) — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A retention and deletion period applies to registration data and exported lists — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] No existing approved tool (event, booking, webinar or marketing platform) already meets this need — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Customers can view and cancel registrations without creating a password-based account, with a suitable way to verify it is them — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Staff must sign in with enterprise identity, with limits on who can view and export attendee data — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Security review, accessibility standards and brand approval apply before a public launch — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Staff can enter registrations for people who still phone or cannot register online — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] 200 registrations per event is a typical figure, and events (especially in-branch ones) need their own capacity limits — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Not done in this run

I had no file or command tools, so **pipeline state has not been updated** and nothing has been saved.

- **Save the artefact:** `artefacts/2026-12-31-community-event-registration/discovery.md`
- **Register the deferred items after saving:** `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-community-event-registration/discovery.md --feature 2026-12-31-community-event-registration`
- **Update `.github/pipeline-state.json`:** set stage `discovery`, health `green`, plus the compliance fields from `.github/context.yml`.
- **Also outstanding:** the timing record in `.github/pipeline-timings.jsonl`, and the product context and reference material checks.
- **Before approval:** add contributor roles, reviewers and a named approver. An empty approver field will block at Definition of Ready.
- **Estimate:** run `/estimate` before moving to `/benefit-metric`.

**First question for `/clarify`:** can the privacy team confirm that branch preference and existing-customer status are also covered for this purpose?