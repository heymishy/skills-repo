# Discovery: Community Event Registration Web Application

**Feature slug:** `2026-12-31-community-event-registration`
**Status:** Draft, pending approval
**Source:** Operator brief, 2026-12-31. No reference folder or `product/` context was available.

---

## Problem

Customers who want to attend the community banking team's financial literacy events (about 40 per year across New Zealand: workshops, webinars, in-branch seminars) register by emailing a generic inbox or phoning their branch. Each registration therefore depends on manual handling by staff, and the team has no single view of registrations or attendee lists.

The input does not describe the cost of this manual process (staff hours, lost registrations, drop-off, complaints), so the cost is unquantified.

---

## Personas

**P1: Customer (existing or prospective)**
- Role: Individual wanting to attend a financial literacy event.
- Encounters the problem: when they want to attend an event and must email or phone to register, and when they need to check or cancel a registration.
- Impact: Friction in registering. Uncertain whether a registration was received. No self-service cancellation.

**P2: Community banking events staff (event creator)**
- Role: Staff member who creates and publishes events.
- Encounters the problem: each event is currently set up and tracked outside any system.
- Impact: Cannot easily see or manage the events calendar.

**P3: Branch or events coordinator (registration reviewer)**
- Role: Staff member who views registrations and exports attendee lists for event delivery.
- Encounters the problem: builds attendee lists manually from emails and call notes.
- Impact: Time spent collating lists; risk of errors and missed registrations.

---

## Why now

Not stated in the input. **[UNKNOWN — requires clarification]** The trigger (volume growth, a privacy or compliance finding, a digital strategy commitment, or a staff capacity issue) should be confirmed, because it determines the urgency and priority of this work.

---

## MVP scope

The smallest version that lets a customer complete the core journey end to end:

1. Customers browse a list of upcoming events.
2. Customers register for an event by entering name, email, phone number, branch preference, and an existing-customer indicator.
3. Customers receive a confirmation email.
4. Customers view their own registrations and cancel them.
5. Staff create events (title, date, time, location or format, capacity).
6. Staff view registrations per event.
7. Staff export an attendee list per event (CSV).

**Deferred within MVP:**
- Waitlist: if an event reaches its 200-place capacity, registration closes. No waitlist in MVP.
- Event reminders: no automated reminders in MVP.

---

## Out of scope

1. **Core banking integration or any access to financial data.** Stated in the brief. The existing-customer flag is self-declared by the customer and is not verified against core systems.
2. **Payments or ticketing.** Assumed free events. [ASSUMPTION] Events are free of charge; no payment capability is needed. Confirm before scope lock.
3. **Marketing campaign management or CRM integration.** Registration data is not pushed to marketing platforms in MVP. Any onward use for marketing needs its own privacy assessment.
4. **Native mobile applications.** Responsive web only.
5. **SMS notifications.** Email confirmation only in MVP.
6. **Multi-language support.** English only in MVP.
7. **Waitlist and reminders.** Deferred, as above.

---

## Assumptions and risks

**Privacy and legal**

- [ASSUMPTION] The privacy team's confirmation covers this data collection for event registration. The brief says coverage is under the Privacy Statement "for marketing and customer engagement activities." Event registration, confirmation, attendance management, and staff export may be a distinct purpose from marketing. Confirm that the stated purposes match the Privacy Statement wording before scope lock. Requires /clarify.
- [ASSUMPTION] Collection and use comply with the Privacy Act 2020 (New Zealand), including collection purpose and notification to individuals, storage and security safeguards, and limits on use and disclosure of attendee lists. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] Hosting and data residency: Azure is hosted in an NZ region (for example, New Zealand North) so that personal information stays in New Zealand. If it is hosted elsewhere, a cross-border disclosure assessment under IPP 12 is required. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] Email confirmations are transactional and do not require marketing consent under the Unsolicited Electronic Messages Act 2007. Any follow-up marketing email requires consent and an unsubscribe mechanism, which are out of MVP scope. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] Phone number is necessary for this purpose, or can be made optional. Data minimisation review is not yet done. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] The existing-customer flag is a self-declared indicator and does not create a link to banking records. Its purpose and retention need to be defined. Unconfirmed; requires /clarify before scope is locked.

**Security and access**

- [ASSUMPTION] Staff access uses the bank's existing identity provider (for example, Entra ID) with role-based access. Export capability is restricted to authorised staff and logged. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] Customer self-service access (viewing and cancelling registrations) uses email verification or a one-time code. The authentication model is not defined. Unconfirmed; requires /clarify before scope is locked.
- [ASSUMPTION] Attendee exports are the main data-exposure risk. Retention and deletion rules for attendee data after an event are not defined. Unconfirmed; requires /clarify before scope is locked.

**Operational and delivery**

- [ASSUMPTION] Capacity is 200 per event, and registration closes at capacity. Overbooking and cancellation-after-capacity rules are not defined. Unconfirmed; requires /clarify.
- [ASSUMPTION] Existing tooling (generic inbox and branch phone process) can be retired once the app is live. Transition and parallel-running arrangements are not defined. Unconfirmed; requires /clarify.
- [ASSUMPTION] Volume estimates (40 events, about 200 registrations each, about 8,000 per year) are accurate. These are modest loads and do not drive architectural complexity. Unconfirmed; requires /clarify.
- Risk: A privacy or legal finding after build would force rework of data collection and retention. Resolving the privacy questions above before design is the main mitigation.
- Risk: Registration data is held without a retention rule, so it accumulates indefinitely.

---

## Success indicators

1. **Share of registrations completed through the app.**
   - Baseline: [UNKNOWN BASELINE]. Current volume through email and phone is not recorded.
   - Target: a majority of registrations through the app within three months of launch. The exact figure is for /benefit-metric to set.
   - Measured via: application registration records compared with inbox and branch logs.

2. **Staff time spent collating attendee lists per event.**
   - Baseline: [UNKNOWN BASELINE]. Operator estimate needed.
   - Target: a clear reduction, with the export replacing manual collation.
   - Measured via: staff time estimate per event before and after launch.

3. **Registration errors or missed registrations.**
   - Baseline: [UNKNOWN BASELINE].
   - Target: no registrations lost between the app and attendee lists.
   - Measured via: reconciliation of confirmation emails against exported lists per event.

4. **Customer cancellations completed without staff contact.**
   - Baseline: [UNKNOWN BASELINE].
   - Target: most cancellations self-served.
   - Measured via: cancellation records in the app compared with branch or inbox cancellation requests.

---

## Constraints

**Stated in the brief (confirmed):**
- React frontend.
- Azure-hosted backend and database.
- No linkage to core banking systems and no access to financial data.
- Greenfield build; no existing codebase.
- Fields collected: name, email, phone, branch preference, existing-customer indicator.
- Scale: about 40 events and 8,000 registrations per year, with up to 200 per event.
- Privacy team has confirmed coverage under the existing Privacy Statement (scope of that coverage flagged above).

**Assumed (unconfirmed):**
- [ASSUMPTION] NZ data residency for Azure resources. Requires /clarify.
- [ASSUMPTION] Privacy Act 2020 applies. Requires /clarify.
- [ASSUMPTION] Bank identity provider available for staff access. Requires /clarify.

**Not provided:**
- Budget, delivery timeline, and team capability: **[UNKNOWN — requires clarification]**.

---

## Architecture and technical context

- Frontend: React (single-page application or equivalent).
- Backend: Azure-hosted API. Choice of service (for example, App Service or Functions) is for /definition and the architecture phase.
- Database: Azure-hosted relational store. Suitable for this volume.
- Email: transactional email service. Provider choice is open.
- No EA registry integration needed. The brief names no existing system, so no blast-radius lookup was performed.

---

## Attribution

**Contributors:**
- Operator (community banking team) — name and role not provided — 2026-12-31

**Reviewers:**
- Pending

**Approved By:**
- Pending. A non-engineering approver is expected. Privacy team sign-off on the purpose and retention points is recommended before approval.

---

## /clarify recommendation

This discovery contains 9 unconfirmed assumptions that affect scope, data handling, and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- Privacy purpose: confirm that event registration and staff export fall within the Privacy Statement's stated purposes.
- Privacy Act 2020 applicability and IPP obligations.
- Azure hosting region and data residency.
- Email marketing consent under UEMA for any post-registration communication.
- Necessity of phone number, and whether it can be optional.
- Purpose, retention, and verification of the existing-customer indicator.
- Staff identity and role-based export control.
- Customer authentication for viewing and cancelling registrations.
- Retention and deletion rules for attendee data.
- Capacity, cancellation, and overbooking rules.

These must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with them unresolved will produce metrics that need revision.

---

## Approval gate

Recommended option (taken in this non-interactive run): **run /clarify before approval.** The privacy purpose question is the most important and should be settled first. Do not set Status to Approved until Attribution is populated and /clarify is complete.

---

## Closing notes

- Estimate prompt (E1): not run in this single-turn session. Recorded as skipped; `estimate.e1` set to `null`.
- Pipeline state, timing record, and incidents: not written. This session has no file-write tools. Run `/workflow` in the project repository to reconcile `pipeline-state.json`, and run `scripts/register-deferral.js` for the seven Out of Scope items above.
- Product context and reference-folder checks: no `product/` files or reference materials were supplied, so these were not applied.
- Evaluation mode: `.github/context.yml` was not provided, so I have not added the eval-mode marker.