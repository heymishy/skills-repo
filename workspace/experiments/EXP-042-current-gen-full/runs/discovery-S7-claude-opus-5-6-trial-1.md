# Discovery: Community Event Registration

I took the skill's recommended option at each prompt: slug `2026-12-31-community-event-registration`, and **run /clarify next** rather than skip to approval. The clarification gate didn't trigger because the brief names a process, users and scope.

**Three things to look at first:**
1. **The privacy confirmation has a gap.** It covers name, email and phone, but the app also collects branch preference and existing-customer status.
2. **The brief describes a solution more than a problem.** It gives the current process, but not what that process costs or who it fails.
3. **"View and cancel my registration" needs a way to verify the customer.** The brief doesn't say how, and this could change the size of the build.

I have no file access in this run, so nothing has been saved. I also couldn't check `product/`, reference materials, the EA registry or `.github/context.yml`.

---

**Save to:** `artefacts/2026-12-31-community-event-registration/discovery.md`

# Discovery: Community Event Registration

**Status:** Draft, awaiting /clarify
**Created:** 2026-12-31

## Problem Statement

The community banking team runs about 40 financial literacy events a year across New Zealand: workshops, webinars and in-branch seminars. Customers can register only by emailing a generic inbox or calling their branch.

From this process, we infer that:
- Customers have no single place to see upcoming events, and may not know whether their registration was received.
- Changing or cancelling a registration means contacting staff again.
- Staff handle up to about 8,000 registrations a year by hand and compile attendee lists from emails and calls.

**Evidence gap:** The brief doesn't state staff hours, lost registrations, no-show rates or complaints. These effects are inferred, not reported.

## Who It Affects

| Persona | When they hit the problem | Impact |
|---|---|---|
| **Event attendee:** a customer, or possibly a non-customer, wanting to improve their financial knowledge | Finding, booking or cancelling an event | Extra effort and uncertainty; may give up |
| **Community banking event coordinator** | Setting up events, tracking numbers, preparing attendee lists | Manual collation; attendance is hard to predict |
| **Branch staff member** | Taking registration calls and passing on details | Interrupted branch work; risk of transcription errors |

Some attendees may have low digital confidence or accessibility needs. An online-only process could exclude people the programme is meant to reach.

## Why Now

**No trigger was given.** Volume alone doesn't explain the timing, because the brief describes a steady programme. The sponsor should say what has changed, such as programme growth, a strategic commitment, staff capacity or a specific failure.

## MVP Scope

**What it should validate:** attendees will register themselves online, and this reduces manual handling for staff.

**Attendees can:**
- Browse upcoming events
- Register for an event
- Receive a confirmation email
- View and cancel their own registrations

**Authorised staff can:**
- Create events
- View registrations by event
- Export an attendee list

**Proposed additions, not in the brief:**
- **Event capacity limit:** prevents overbooking at physical venues.
- **Staff can correct or cancel an event and notify registrants:** without this, a cancelled event sends staff back to manual emails.
- **Staff can enter a registration for someone who phones:** keeps one attendee list while the phone channel stays open.

**Suggested validation approach:** pilot with a small set of events covering all three formats before retiring the shared inbox.

## Out of Scope

- **Core banking integration or access to financial data:** explicitly excluded in the brief.
- **Verifying existing-customer status:** it is self-declared, and checking it would require a link to bank systems.
- **Using registration data for marketing campaigns or lead generation:** this is a different purpose from running events and needs its own privacy and consent review.
- **Waitlists, automated reminders and calendar sync:** useful, but not needed to test online registration.
- **Payments or ticketing:** no paid events are mentioned.
- **Webinar hosting and attendance tracking:** the app handles registration, not event delivery.
- **Removing phone or branch registration:** deferred until the pilot shows who online registration doesn't serve.

## Assumptions and Risks

### Assumptions

[ASSUMPTION] Collecting branch preference and existing-customer status is covered by the existing Privacy Statement — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The Privacy Statement covers non-customers who register, if they are eligible to attend — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Attendees can view and cancel registrations without a full customer account or banking login — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] Personal information may be stored in Azure and handled by an email delivery provider, in regions acceptable to the bank — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A retention and deletion period can be agreed for registrations and exported attendee lists — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] No existing bank tool or approved event product already meets this need — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] The average of 200 registrations per event holds across formats, including in-branch seminars — unconfirmed, requires /clarify before scope is locked.

[ASSUMPTION] A named team will own and support the application after launch — unconfirmed, requires /clarify before scope is locked.

### Risks

| Risk | Why it matters | Question to resolve |
|---|---|---|
| **A custom build may not be justified** | 40 events a year is low volume, while a public bank application carries ongoing security and support costs | Has an off-the-shelf option been ruled out, and why? |
| **Registration data is exposed** | Weak access to "my registrations" could reveal contact details and a person's relationship with the bank | What level of identity check is proportionate? |
| **Exports become uncontrolled copies** | Downloaded lists sit outside the app's access and deletion controls | Who can export, and where may files be stored? |
| **Bank-branded emails are imitated** | Event emails could be used as a phishing template | What are the bank's rules for customer email links and sender domains? |
| **Online registration excludes people** | The programme may serve people who struggle with digital channels | Which assisted channels must remain? |
| **Traffic is uneven** | Annual volume is low, but a promotion could cause a short spike | What is the largest expected event or campaign? |

**What could make this not worth building:** a suitable tool already exists, manual effort turns out to be small, or most attendees still prefer to call.

## Directional Success Indicators

Targets are proposals for the sponsor to confirm. /benefit-metric will refine them.

| Indicator | Baseline | Proposed target | Measurement |
|---|---|---|---|
| **Online registration share** | 0% through a dedicated app | At least 70% of pilot registrations | Registrations by channel, including staff-entered ones |
| **Staff handling time per event** | [UNKNOWN BASELINE] | At least 50% lower | Time log for several events before and during the pilot |
| **Registration completion** | [UNKNOWN BASELINE]; no online flow today | At least 80% of started registrations completed | Privacy-approved web analytics |
| **No-show rate** | [UNKNOWN BASELINE] | Lower than baseline; set after measurement | Registrations compared with attendance counts |

**Do this before the pilot:** record handling time and no-shows under the current process. That baseline can't be recovered reliably once the process changes.

## Constraints

**Stated in the brief:**
- No link to core banking systems and no access to financial data.
- Greenfield application with no existing codebase.
- React frontend and Azure-hosted backend and database are **preferences**, not settled design decisions.
- Expected volume is about 8,000 registrations a year (40 events × 200).
- Data collected is limited to name, email, phone number, branch preference and existing-customer status.
- Privacy has confirmed coverage for **name, email and phone number only**, for event registration under the existing Privacy Statement.

**To confirm with the relevant teams:**
- **Privacy:** application of the Privacy Act 2020, including collection notice, retention, access and correction, and any overseas handling.
- **Legal or marketing:** where event emails become commercial messages under the Unsolicited Electronic Messages Act 2007.
- **Security and technology risk:** cloud or outsourcing approval, staff access, audit logging and testing before public launch.
- **Digital:** the bank's accessibility standard and brand requirements.

**Not provided:** budget, deadline, delivery team and support model.

## Architecture / Technical Context

No existing systems are named for integration. EA registry status wasn't checked. Staff sign-in and email delivery are likely dependencies even without a core banking link.

## Attribution

**Contributors:**
- Hamish — Role to be confirmed — 2026-12-31

**Reviewers:**
- None recorded

**Approved By:**
- Pending

---

## /clarify recommendation

This discovery contains 8 unconfirmed assumptions that affect scope and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- [ASSUMPTION] Collecting branch preference and existing-customer status is covered by the existing Privacy Statement — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The Privacy Statement covers non-customers who register, if they are eligible to attend — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Attendees can view and cancel registrations without a full customer account or banking login — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Personal information may be stored in Azure and handled by an email delivery provider, in regions acceptable to the bank — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A retention and deletion period can be agreed for registrations and exported attendee lists — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] No existing bank tool or approved event product already meets this need — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The average of 200 registrations per event holds across formats, including in-branch seminars — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A named team will own and support the application after launch — unconfirmed, requires /clarify before scope is locked.

These assumptions must be confirmed or refuted before scope can be locked. Running `/benefit-metric` with unresolved assumptions produces metrics that will require revision after clarification.

---

## Gate status and next steps

**Discovery is complete as a draft, but not approved.** /benefit-metric remains blocked.

1. **Run /clarify**, starting with the existing-tool question because it could remove the need for a custom build. Then settle the privacy gap and customer verification.
2. **Confirm the problem evidence and "why now"** with the sponsor.
3. **Complete attribution:** add Hamish's role, any other contributors and reviewers, and a named approver with role and date. A non-engineering approver is expected. An empty Approved By field is a hard block at Definition of Ready.
4. **Run `/estimate`** before /benefit-metric. I chose this over skipping, but it needs your team's focus-time forecast.

**Pipeline state has not been updated.** These steps are still outstanding:
- Save the artefact to the path above.
- Append the discovery timing record to `.github/pipeline-timings.jsonl`. I had no clock to capture a start time.
- Register the out-of-scope items:
  ```bash
  node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-community-event-registration/discovery.md --feature 2026-12-31-community-event-registration
  ```
- After approval, add the feature to `.github/pipeline-state.json` with `stage: "discovery"` and `health: "green"`. Copy the compliance and governance values from `.github/context.yml`.