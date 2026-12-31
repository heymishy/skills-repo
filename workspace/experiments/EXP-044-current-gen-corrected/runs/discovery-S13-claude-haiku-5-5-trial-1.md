# Discovery: Trans-Tasman Enterprise Payments (NZ to AU)

**Run mode:** Non-interactive. Where the skill asks for a choice or confirmation, I took the recommended option and noted it below. Contributor names were not provided, so Attribution is left as Pending.

**Decisions taken:**
- Clarification gate: not triggered. The input names a specific customer segment, a metric, a corridor, and a mechanism, so I produced the artefact rather than stopping for a question. The unresolved regulatory question is carried as the top `[ASSUMPTION]` and the /clarify block below.
- Estimate prompt (E1): skipped, so `"e1": null`.
- Approval: not approved. Approval requires a named approver, and the regulatory position below must be resolved first.

**Status:** Draft. Not approved.
**Feature slug:** `2026-12-31-trans-tasman-payments`
**Artefact path:** `artefacts/2026-12-31-trans-tasman-payments/discovery.md`

---

## 1. Problem statement

Enterprise retail customers with family or business connections in Australia send money through Wise and other remittance providers because our SWIFT-based NZ-to-AU payment takes 1–2 business days and costs $18–25 per transaction. The operator estimates this leaks approximately NZD $4.2M in annual payment revenue.

The problem is the cost and speed of NZ-to-AU payments for this segment. The proposed mechanism is one possible solution, not the problem statement.

## 2. Personas

- **Enterprise retail customer, finance or treasury lead (NZ):** Initiates NZ-to-AU payments for supplier or family-related transfers. Currently uses SWIFT or a third-party remittance service. Cost and delay are the pain points.
- **Australian recipient (individual or business):** Receives funds into an Australian bank account. Expects the funds quickly and without fees.
- **Enterprise compliance officer (NZ):** Accountable for AML/CFT and sanctions controls on the new channel. Needs evidence that the controls cover the channel.
- **Australian counterpart operations (group entity):** Credits recipient accounts on the AU end and manages the netting position. Their regulatory obligations are not yet defined.

## 3. Why now

Operator-stated: the revenue leakage to alternative providers, and a competitive gap that is felt keenly. No dated trigger (regulatory deadline, contract renewal, volume threshold) has been named. **[UNKNOWN — requires clarification]**

## 4. MVP scope

- NZ-to-Australia payments only.
- Enterprise retail customers only, in a small pilot cohort (size **[UNKNOWN — requires clarification]**).
- Payments up to $10,000 per transaction via the new channel. Payments above $10,000 continue on the existing SWIFT channel.
- Target customer price under $5 per transaction for payments up to $10,000.
- Customer-facing settlement messaging of 2 hours (see Assumption A3: the mechanism as described does not support this).

**Deferred:** full rollout, AU-to-NZ direction, any non-enterprise segment.

## 5. Out of scope

- **AU-to-NZ payments.** Deferred to a later phase, contingent on pilot performance.
- **Payments above $10,000 on the new channel.** Remain on SWIFT. The threshold also raises structuring risk, addressed in the assumptions.
- **Non-enterprise (individual or SME) customers.** Different onboarding, KYC, and pricing; not assessed.
- **Currencies other than NZD→AUD.** Not assessed (assumed NZD source, AUD destination; confirm).
- **Real-time settlement of individual payments.** The mechanism nets positions end of day. Any real-time claim is out of scope until the mechanism is redesigned.

## 6. Assumptions and risks

**Blocking. Resolve before scope is locked.**

- **[ASSUMPTION] A1: The proposed channel does not require a new regulatory licence or registration in NZ or Australia (for example, an Australian remittance-service registration with AUSTRAC, or an NZ financial service provider obligation). The regulatory team's view is that "standard notifications" will suffice. This is unconfirmed and is the single largest risk to the 6-month timeline. Requires /clarify before scope is locked.**
- **[ASSUMPTION] A2: The existing SWIFT AML/CFT controls (sanctions screening and threshold reporting) cover the new channel. The compliance team's comfort is operator-reported, not evidenced. The new channel differs materially: the payment is credited by a related entity, not moved through a correspondent chain, and the reporting obligations for the AU leg (including any international funds transfer instruction reporting and travel-rule-equivalent data) are unassessed. Requires /clarify before scope is locked.**
- **[ASSUMPTION] A3: The 2-hour customer-facing settlement is achievable. As described, net positions settle end of day in treasury books. Either the 2-hour promise depends on the AU counterpart pre-funding recipient credits (creating credit exposure on the group entity), or the messaging overstates the mechanism. Requires /clarify before scope is locked.**
- **[ASSUMPTION] A4: The $10,000 cut-off does not create structuring or avoidance exposure, and aggregation across related payments is handled. Requires /clarify before scope is locked.**
- **[ASSUMPTION] A5: The sub-$5 unit cost is achievable at pilot volumes, given the netting model, AU-side operating costs, and compliance tooling. No cost model exists. Requires /clarify before scope is locked.**
- **[ASSUMPTION] A6: The reciprocal payment routing agreement, built for internal treasury flows, lawfully extends to third-party customer payments. It may not. Requires /clarify before scope is locked.**
- **[ASSUMPTION] A7: The Australian counterpart is willing and able to take on AU-side obligations (recipient KYC, reporting, complaints handling) and has agreed to these in writing. Requires /clarify before scope is locked.**
- **[ASSUMPTION] A8: Consumer and customer protections apply to the new channel (dispute handling, refunds for failed or misrouted payments, disclosure) and have been scoped. Requires /clarify before scope is locked.**
- **Risk R1: Mid-pilot regulatory action could halt the channel after customers have been onboarded.**
- **Risk R2: Settlement and credit risk, if the group entity pre-funds recipient credits (see A3).**
- **Risk R3: Revenue cannibalisation. Pricing below $5 reduces yield on the migrated volume even if it wins back leakage. Net revenue impact is unmodelled.**

## 7. Directional success indicators

- **Time to recipient credit:** Baseline: 1–2 business days (SWIFT, operator-stated). Target: ≤2 hours for pilot payments. Measured via: payment ops timestamps from initiation to recipient credit. Note: achievability depends on A3.
- **Cost per transaction (≤$10k):** Baseline: $18–25 (operator-stated). Target: under $5 fully loaded. Measured via: finance cost allocation including compliance and operations overhead, not only the headline fee. Note: A5 applies.
- **Recovered revenue:** Baseline: NZD $4.2M annual leakage (operator estimate, source unverified). Target: **[UNKNOWN BASELINE]** for the recaptured share. Measured via: payment volume and revenue reporting for pilot cohort versus leakage estimate.
- **Pilot compliance outcome:** Baseline: current SWIFT screening and reporting exception rate **[UNKNOWN BASELINE]**. Target: zero unresolved sanctions or reporting breaches on the new channel during pilot. Measured via: compliance exception log.
- **Pilot customer retention or adoption:** Baseline: **[UNKNOWN BASELINE]**. Target: **[UNKNOWN — requires clarification]**. Measured via: pilot cohort transaction data.

## 8. Constraints

**Confirmed (operator input):**
- Build horizon of approximately 6 months.
- Pilot to a small cohort before full rollout.
- NZ-to-AU direction only in this phase.
- Payments above $10,000 remain on SWIFT.

**Unconfirmed (carried as assumptions above):**
- All regulatory licensing, registration, notification, and reporting constraints (A1, A2).
- Settlement model and timing (A3).
- Contractual basis for the routing channel (A6, A7).

No `product/constraints.md` or reference materials were provided, so no further constraints were pre-populated.

## 9. Architecture and technical context

No EA registry entry was checked. `architecture.ea_registry_authoritative` was not confirmed in this run, so no blast-radius summary is included. The mechanism involves at least: the NZ payment processing system, the group treasury netting ledger, the Australian counterpart's crediting system, and the AML/CFT screening layer. A blast-radius check should be run before /definition.

---

## /clarify recommendation

This discovery contains **8 unconfirmed assumptions** that affect scope, timeline, and benefit measurement. Before proceeding to `/benefit-metric`, run `/clarify` to resolve:

- A1: No new licence or registration required in NZ or Australia.
- A2: Existing SWIFT AML/CFT controls cover the new channel, including the AU leg.
- A3: 2-hour settlement is achievable under an end-of-day netting model.
- A4: The $10,000 cut-off does not create structuring exposure.
- A5: Sub-$5 unit cost is achievable at pilot volume.
- A6: The internal routing agreement lawfully extends to third-party customer payments.
- A7: The Australian counterpart has agreed AU-side obligations in writing.
- A8: Consumer protections for the channel are scoped.

**Priority order:** A1 first. If a licence or registration is required, the timeline, cost, and pilot design all change, and A2 to A8 may become moot or differ. Do not run `/benefit-metric` until A1 and A2 are resolved, because metrics built on an unlicensed channel may need to be discarded.

---

## Attribution

**Contributors:**
- Pending (names and roles not provided in this run)

**Reviewers:**
- Pending

**Approved By:**
- Pending. A non-engineering approver is expected. The regulatory and compliance owners should review A1 and A2 before approval.

---

## Pipeline state (not written)

I have no file-write tools in this environment, so `.github/pipeline-state.json` and `workspace/incidents.json` were not updated. Apply these when you have write access:

```json
{
  "features": [{
    "slug": "2026-12-31-trans-tasman-payments",
    "stage": "discovery",
    "health": "amber",
    "updatedAt": "2026-12-31",
    "regulated": true,
    "complianceProfile": "regulated",
    "complianceFrameworks": [],
    "sensitiveDataCategories": []
  }],
  "estimate": { "e1": null }
}
```

Set `health` to `red` if A1 is confirmed as requiring a licence. Set `complianceFrameworks` from `context.yml`, which I could not read. Out-of-scope deferrals should be registered with `node scripts/register-deferral.js --hook discovery-out-of-scope --artefact artefacts/2026-12-31-trans-tasman-payments/discovery.md --feature 2026-12-31-trans-tasman-payments`.