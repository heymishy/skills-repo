`/definition` isn't installed as a slash command here, so it didn't run. I do have the definition instructions and am following them. They require you to choose a slicing strategy before I write any epics or stories.

## Entry check
✅ Discovery is Approved, and the benefit metrics are Active with targets. This is based on your pasted text. I can't read or write files here, so I haven't checked `reference/` or `.github/architecture-guardrails.md`. Please paste any constraints from them.

**Loaded:** Cross-Border Payment Corridor Expansion, with 4 MVP scope items, 2 metrics (M1 settlement latency, M2 SME volume) and 3 personas (from discovery, as the metric artefact lists none).

## Issues that affect the stories

1. **FastPay certification is a go-live gate, but it's listed under Background, not Constraints.** Clause 7.3 bars live volume until certified, and certification takes 4–8 weeks from application. I'll treat it as a regulated constraint on every story that builds or changes the FastPay integration. The certification work also isn't in the 4 MVP items, so I propose adding it.

2. **Fallback could pay a supplier twice.** If FastPay times out after accepting a payment, rerouting it to the correspondent within 30 seconds may send it again. Idempotent retries to FastPay wouldn't prevent this. The fallback stories need a rule for payments whose status is unknown.

3. **Metric coverage is thin.**
   - Status tracking (MVP item 2) has no direct metric.
   - Fallback has a success indicator ("zero failures due to FastPay outage") but no matching metric. I suggest adding it as M3.
   - M1 should also say whether payments sent through fallback count towards p95.

4. **The assumptions may be out of date.** Discovery was approved on 12 April, more than eight months ago. I need to know where these stand:
   - FastPay idempotency support
   - DMZ connectivity to FastPay
   - The orchestration layer spike
   - Whether the certification application has been submitted
   - Whether a FastPay sandbox is available for testing

   Acceptance criteria that can't be tested yet will be deferred and logged.

## Choose a slicing strategy

1. **Vertical slice:** each story is a thin, demonstrable slice through all layers.
2. **Walking skeleton:** the first story proves the thinnest end-to-end path, and later stories build it out.
3. **User journey:** stories follow the user's path through a payment.
4. **Risk-first:** the biggest unknowns come first.

I recommend **2, walking skeleton**, because this is a new integration with unproven connectivity and an existing orchestration layer to extend. The first story would send one NZD/PHP payment through the routing engine to a FastPay test endpoint and record its status. If there's no sandbox and the unknowns are still open, 4 would be the better choice.

**Please reply with:**
- **Strategy:** 1, 2, 3 or 4
- **Certification:** add to MVP scope (yes/no)
- **M3:** add the fallback metric (yes/no)
- **Current status:** whatever you know about the items in point 4

No files or pipeline state have been updated.