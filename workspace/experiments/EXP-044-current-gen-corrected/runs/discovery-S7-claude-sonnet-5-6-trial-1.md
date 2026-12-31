# /discovery: Community Banking Event Registration

**Resolve before approval:** the privacy confirmation covers name, email and phone, but the app also collects **branch preference** and **existing-customer status**. Don't treat those two fields as cleared until the privacy team confirms them.

I treated your description as detailed enough to draft in one pass. Product context and reference materials weren't available to me, so nothing below draws on them.

**Proposed feature slug:** `2026-12-31-community-event-registration`
**Proposed path:** `artefacts/2026-12-31-community-event-registration/discovery.md`

---

# Discovery: Community Banking Event Registration

**Status:** Draft, awaiting /clarify and approval
**Date:** 2026-12-31

## Problem Statement

The community banking team runs about 40 financial literacy events a year across New Zealand (workshops, webinars and in-branch seminars). Customers register by emailing a generic inbox or calling their branch. At about 200 registrations per event, that is roughly 8,000 registrations a year handled through these channels.

The likely costs are listed below. They are inferred from the process and have not been measured or reported:

- Staff spend time transcribing and confirming registrations.
- Attendee lists have to be assembled from several sources.
- Customers have no direct way to see upcoming events, check their registration or cancel it.
- Registrations may be missed or duplicated.

## Who It Affects

| Persona | When they hit the problem | What they're trying to do | Cost or impact (inferred) |
|---|---|---|---|
| **Customer attendee** (may or may not be an existing customer) | Finding, booking or cancelling an event | Secure a place and get the details | Effort to register, uncertainty that it worked, no easy way to cancel |
| **Community banking event coordinator** | Setting up events and preparing for them | Publish events, know who is coming, produce attendee lists | Manual collation and unreliable numbers |
| **Branch staff member** | A customer calls or visits to register | Register the customer and return to branch work | Interruption and manual hand-off to the event team |

## Why Now

`[UNKNOWN — requires clarification]` No trigger was given, such as growth in event volume, a missed-registration incident or a strategic commitment.

## MVP Scope

**Customers can:**
- Browse upcoming events
- Register for an event
- Receive a confirmation email
- View and cancel their own registrations

**Staff can:**
- Create events
- View registrations
- Export attendee lists

**Data collected:** name, email address, phone number, branch preference and existing-customer status. The last two are subject to privacy confirmation.

**Smallest useful validation:** one real event of each type (workshop, webinar, in-branch seminar) run through the full register, confirm, cancel and export path.

**Recommended for the MVP but not in your request (confirm before including):**
- **Edit or cancel an event, and notify registrants.** Without this, a venue or time change goes back to manual contact.
- **Event capacity limit.** This prevents overbooking of physical venues.
- **Staff registration on a customer's behalf.** This keeps phone and branch customers on the same attendee list.

## Out of Scope

These exclusions are proposed, apart from the first, which you stated.

1. **Core banking integration and financial data.** You stated that neither is needed. Existing-customer status is therefore self-declared and unverified.
2. **Payments or paid ticketing.** No event fees were mentioned.
3. **Webinar hosting.** The app handles registration only, and webinars run on a separate platform.
4. **Marketing campaigns and CRM integration.** Event registration can be validated without them.
5. **Customer accounts with passwords.** Deferred to keep registration simple. Customers still need a secure way to view and cancel their registrations.
6. **Waitlists, reminders and attendance check-in.** Deferred until the core registration path is proven.

## Assumptions and Risks

### Assumptions

- [ASSUMPTION] Branch preference and existing-customer status may be collected under the existing Privacy Statement — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Registration does not by itself opt a customer in to further marketing messages — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Customer data must be hosted in an approved Azure region, which may need to be in New Zealand — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Registration data has a defined retention and deletion period — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Staff will sign in with existing corporate identity, with access to attendee data limited by role — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A public-facing application must pass the organisation's security review and accessibility standard before launch — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] No existing approved tool already meets this need — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Phone and in-branch registration will remain available for customers who can't or won't register online — unconfirmed, requires /clarify before scope is locked.

### Risks

- **Digital exclusion:** some of the financial literacy audience may not be comfortable online.
- **Low adoption:** if customers keep emailing and calling, staff end up running two processes.
- **Exported lists:** downloaded files hold personal data outside the app's access controls.
- **Impersonation or misuse:** without accounts, someone could try to view or cancel another person's registration, or submit bulk fake registrations.
- **Build may not be justified:** an existing event tool could meet the need at lower ongoing cost. This is worth checking before build.

## Directional Success Indicators

All targets are proposed and need the team's agreement.

| Indicator | Baseline | Target | How measured |
|---|---|---|---|
| Share of registrations completed by customers online | 0% (email and phone only) | At least 70% within 6 months of launch | App records compared with staff-handled registrations |
| Staff time on registration administration per event | `[UNKNOWN BASELINE]` | 75% reduction from baseline | Time log over several events before and after launch |
| Confirmation email delivered within 5 minutes | `[UNKNOWN BASELINE]` | At least 95% of online registrations | Email delivery logs |
| Time to produce an attendee list | `[UNKNOWN BASELINE]` | Under 5 minutes | Timed coordinator task before and after launch |

## Constraints

**Stated:**
- Greenfield application with no existing codebase
- Preference for a React frontend with an Azure-hosted backend and database
- No core banking links and no access to financial data
- Low volume: about 40 events and 8,000 registrations a year
- The privacy team has confirmed that collecting name, email and phone for event registration is covered by the existing Privacy Statement (marketing and customer engagement)

**Not yet known:** budget, delivery date, team capability and who will support the app after launch.

**Unconfirmed:** see the `[ASSUMPTION]` lines above.

## Attribution

**Contributors:**
- Hamish (requester; full name and role to be confirmed), 2026-12-31

**Reviewers:**
- Pending

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 8 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] Branch preference and existing-customer status may be collected under the existing Privacy Statement — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Registration does not by itself opt a customer in to further marketing messages — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Customer data must be hosted in an approved Azure region, which may need to be in New Zealand — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Registration data has a defined retention and deletion period — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Staff will sign in with existing corporate identity, with access to attendee data limited by role — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A public-facing application must pass the organisation's security review and accessibility standard before launch — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] No existing approved tool already meets this need — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Phone and in-branch registration will remain available for customers who can't or won't register online — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Next steps

- **Recommended option:** run `/clarify` now (option 1) rather than approving as is. Start with the two uncovered data fields, then why now, then whether an existing tool would do.
- **Before approval:** add contributor roles, reviewers and a named approver. An empty Approved By field blocks Definition of Ready.
- **Estimate (E1):** skipped, so `estimate.e1` should be `null`. Run `/estimate` if you want a baseline.

**Not done:** I have no file or command tools here, so:
- The artefact is not saved.
- `pipeline-state.json` and `workspace/state.json` are not updated, including the compliance fields from `context.yml`.
- No timing record was added to `pipeline-timings.jsonl`.
- The out-of-scope deferrals are not registered.

After saving the artefact, run this from the repository root:

```
node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-community-event-registration/discovery.md --feature 2026-12-31-community-event-registration
```