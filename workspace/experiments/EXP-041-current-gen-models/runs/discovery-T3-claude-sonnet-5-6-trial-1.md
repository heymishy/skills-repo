**Check the Q4 date first.** Today is 30 December 2026, so if you mean calendar Q4 2026, the review window closes tomorrow. That would change what the MVP needs to be.

I have enough for a working draft of most sections. I can't read files here, so none of this reflects your product context, reference materials or `context.yml`.

**Problem:** Compliance officers find £10,000 cash-equivalent threshold breaches through a manually checked morning report. Two near-misses in the last 90 days went undetected for 18+ hours.

**Who it affects**
- **Compliance officers:** learn of breaches late, from the daily report
- **MLRO:** responsible for SARs, so late detection delays their assessment
- **Risk team:** carries the exposure while breaches sit undetected

**Why now:** An FCA review is scheduled for Q4 (date to be confirmed), and you need to demonstrate near-real-time monitoring.

**MVP:** Real-time Slack and email alerts to the compliance team on a threshold breach, which an officer then clears or escalates.

**Success indicator**
- **Baseline:** 18+ hours (the near-miss cases)
- **Target:** under 15 minutes
- **Proposed measure:** time from transaction timestamp to alert delivery, taken from system logs

**Assumptions to resolve**
- [ASSUMPTION] The FCA expects near-real-time detection for this firm (source, such as prior feedback or a specific finding, not yet identified) — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] £10,000 is the right trigger, and single-transaction checks are enough without aggregating linked or split transactions — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Someone is available to act on alerts overnight and at weekends — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Slack and email are approved for this data. Alerts may need to carry only a reference ID, to limit data exposure and tipping-off risk — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The source system can emit transactions in real time, not only in batches — unconfirmed, requires /clarify before scope is locked.

A threshold alert alone won't show that suspicious activity is being caught, since SARs turn on suspicion rather than amount. Expect a reviewer to ask about structuring just below £10,000 and about the audit trail for clear or escalate decisions.

Out of scope, constraints and contributor names are still to come.

**When exactly is the FCA review, and what has to be live and evidenced by then?**