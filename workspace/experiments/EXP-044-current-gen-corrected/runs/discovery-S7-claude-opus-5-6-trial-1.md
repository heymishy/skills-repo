# Discovery: Community Banking Event Registration

I've drafted this in one pass because the brief names a current process, users, scope and volumes. **It is not saved or approved**: I have no file access here, so the full text is below. I also couldn't check `product/`, `context.yml`, the EA registry or any reference folder.

**Three points need attention first:**
1. **The privacy confirmation doesn't cover everything the app collects.** It names name, email and phone, but not branch preference or existing-customer status.
2. **The brief describes a solution more clearly than a problem.** It doesn't say what the inbox and phone process costs today, so there is no baseline.
3. **A custom build is assumed.** The brief doesn't say whether an existing or off-the-shelf events tool was considered.

**Defaults I chose:** the slug is `2026-12-31-community-event-registration`, and I recommend `/clarify` before approval. I read "the enterprise customer" as "customer of the bank".

---

**Save to:** `artefacts/2026-12-31-community-event-registration/discovery.md`

# Discovery: Community Event Registration

**Status:** Draft, awaiting approval
**Created:** 2026-12-31

## Problem Statement

The community banking team runs about 40 financial literacy events a year across New Zealand: workshops, webinars and in-branch seminars. At about 200 registrations per event, that is roughly 8,000 a year.

People can only register by emailing a generic inbox or calling their branch. The brief describes no self-service way to see upcoming events, register, or check or cancel a registration.

The likely consequences are manual handling for staff, attendee records split between inbox and branches, and unreliable attendance numbers. These are inferred from the process and have not been confirmed or measured.

## Who It Affects

| Persona | When they encounter the problem | Likely impact (to validate) |
|---|---|---|
| **Event attendee**: a member of the public, who may or may not be a bank customer | Finding, registering for or cancelling an event | Must email or call, then wait for a reply; may give up |
| **Community banking event coordinator** | Before each event, when compiling attendees and answering queries | Manual collation, with a risk of missed or duplicate registrations |
| **Branch staff member** | When a customer calls to register or cancel | Interrupted work and handoffs to the event team |

## Why Now

No trigger was stated. Current volume shows the scale of the process, but not why it needs to change now. The sponsor should confirm whether there is a deadline, programme expansion, service issue or strategic commitment.

## MVP Scope

The MVP tests whether attendees will self-register and whether coordinators can run an event from the resulting list without manual collation.

**Attendees can:**
- Browse upcoming events
- Register for an event, giving name, email, phone, branch preference and existing-customer status
- Receive a confirmation email
- View and cancel their own registrations

**Authorised staff can:**
- Create events
- View registrations for an event
- Export an attendee list

**Proposed rollout boundary:** pilot on a small set of events covering all three formats, then extend to the full programme. Email and phone registration stay available during the pilot.

**Explicitly deferred:** waitlists, reminders and attendance tracking.

## Out of Scope

- **Core banking integration or access to financial data**: excluded by the brief. Existing-customer status is self-declared and not verified.
- **Marketing campaigns or reuse of registrations for product promotion**: this is a different purpose from managing attendance and needs its own privacy and consent review.
- **Waitlists, automated reminders and attendance check-in**: not in the brief and not needed to test self-registration.
- **Webinar hosting or streaming**: the app registers attendees; it does not deliver the event.
- **Payments or ticketing**: no paid events are described.
- **Dietary, accessibility or health information**: not in the proposed data set and potentially sensitive. Attendees needing support should use a staffed channel for now.

## Assumptions and Risks

### Assumptions

[ASSUMPTION] Manual registration creates enough staff effort, errors or lost registrations to justify investment — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] No existing enterprise or off-the-shelf events tool meets the need, so a custom build is justified — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The Privacy Statement also covers branch preference and existing-customer status — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The Privacy Statement covers registrants who are not bank customers — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The bank's cloud, security and outsourcing policies permit this data to be held in Azure, in an approved region — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A retention and deletion period can be set for registration records and exported attendee lists — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Attendees can securely view and cancel registrations without a bank login — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Staff access can use the bank's existing identity service, with access to attendee data limited by role — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Email and phone registration will remain for people who cannot or prefer not to use the web app — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The figure of 200 registrations per event is an average, and per-event capacity limits are not needed in the MVP — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A named team will own and support the application after launch — unconfirmed, requires /clarify before scope is locked.

### Risks

| Risk | Why it matters |
|---|---|
| **Overbooking** | In-branch seminars may hold far fewer than 200 people. Without limits, easier registration could make overbooking worse. |
| **Personal data exposure** | The app is public-facing, and exported lists leave its access controls. Low volume does not remove this risk. |
| **Phishing and impersonation** | Bank-branded emails containing links could be imitated or could conflict with the bank's scam-prevention guidance. |
| **Digital exclusion** | Some people who benefit from financial literacy events may be less able to use a web-only channel. |
| **Split records** | If phone and email bookings aren't entered in the same system, staff will still have to reconcile lists. |

**What could make this not worth building:** low current handling effort, a suitable tool already licensed by the bank, or support and assurance costs that outweigh the benefit for 40 events a year.

## Directional Success Indicators

Targets are proposals for the sponsor to confirm, then for `/benefit-metric` to refine.

| Indicator | Baseline | Proposed target | Measurement |
|---|---|---|---|
| **Self-service share** | 0% through a web app, assuming no unmentioned online channel | At least 70% of pilot registrations | App registrations compared with logged email and phone registrations |
| **Staff handling time per event** | [UNKNOWN BASELINE] | At least 50% lower | Time log for sample events before and during the pilot |
| **Attendee list accuracy** | [UNKNOWN BASELINE] | At least 98% of sampled entries correct | Sample reconciliation of exported lists against registration records |
| **Registration completion** | [UNKNOWN BASELINE] | At least 80% of started registrations completed | Privacy-approved web analytics |

Baseline data needs to be captured before the pilot changes the process.

## Constraints

**Stated in the brief:**
- **Integration:** no links to core banking systems and no access to financial data.
- **Technology:** greenfield, with a *preference* for a React frontend and Azure-hosted backend and database. This is not recorded as a mandate.
- **Volume:** about 40 events and 8,000 registrations a year. Peak load after an event announcement is unknown.
- **Privacy:** the privacy team has confirmed coverage for name, email and phone for event registration. Written evidence should be attached.

**Not provided:** budget, deadline, delivery team, accessibility standard and security assurance requirements.

**For Privacy, Legal and Risk to assess:**
- Privacy Act 2020 obligations, including collection notices, retention and any overseas storage or disclosure
- Whether the Unsolicited Electronic Messages Act 2007 applies to any promotional content in emails
- Whether the bank's outsourcing obligations apply to the hosting arrangement

## Attribution

**Contributors:**
- Hamish — Role to be confirmed — 2026-12-31

**Reviewers:**
- None recorded. The privacy team's confirmation was reported in the brief, but it is not a review of this artefact.

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 11 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] Manual registration creates enough staff effort, errors or lost registrations to justify investment — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] No existing enterprise or off-the-shelf events tool meets the need, so a custom build is justified — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The Privacy Statement also covers branch preference and existing-customer status — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The Privacy Statement covers registrants who are not bank customers — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The bank's cloud, security and outsourcing policies permit this data to be held in Azure, in an approved region — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A retention and deletion period can be set for registration records and exported attendee lists — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Attendees can securely view and cancel registrations without a bank login — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Staff access can use the bank's existing identity service, with access to attendee data limited by role — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Email and phone registration will remain for people who cannot or prefer not to use the web app — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The figure of 200 registrations per event is an average, and per-event capacity limits are not needed in the MVP — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A named team will own and support the application after launch — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

# Gate result and next steps

**`/benefit-metric` remains blocked** until the discovery is approved by a named person. I haven't approved it on anyone's behalf.

1. Save the artefact and run `/clarify`, starting with the problem's cost, build versus existing tools, and the privacy gap.
2. Complete the contributor, reviewer and approver details. An empty or pending approver becomes a hard block at Definition of Ready.
3. Run `/estimate` to record the focus-time forecast. I haven't invented one.

**Pipeline state was not updated.** These steps are still outstanding:
- **After saving:** register the out-of-scope items from the repository root:
  ```bash
  node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-community-event-registration/discovery.md --feature 2026-12-31-community-event-registration
  ```
- **After approval:** add the feature to `.github/pipeline-state.json` with `stage: "discovery"` and `health: "green"`, plus the compliance and governance fields from `.github/context.yml`.
- **Timing:** no record was written to `.github/pipeline-timings.jsonl`, and I have no captured start time to supply.