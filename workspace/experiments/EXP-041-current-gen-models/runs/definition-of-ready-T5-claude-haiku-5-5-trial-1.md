❌ **Entry condition not met**

Missing: the AC verification script at `artefacts/hamilton-dr-failover/verification-scripts/ham-13-verification.md`. Only the test plan and review extracts were provided. I also can't read the file system in this session, so I've worked from the pasted extracts and couldn't confirm that the story and test plan files exist at their expected paths.

I haven't run the checklist or produced a Contract Proposal, and there is no DoR sign-off or coding agent instructions block.

---

**Preliminary observations from the pasted material** (not a DoR outcome, and nothing is signed off)

Likely hard blocks to resolve before re-running:

- **H4 (Out of scope):** The story has no Out-of-scope section.
- **H6 (Complexity):** No complexity rating is recorded.
- **H8-ext (Schema dependency):** The story depends on ham.7, so the DoR contract needs a `schemaDepends` declaration checked against `pipeline-state.schema.json`. None is shown.
- **H-ADAPTER (Adapter wiring):** `setNotificationSender` is an injectable adapter, but no AC scopes its production wiring in `src/server.js`. Add a wiring AC, and make sure the implementation plan names the wiring as a separate task from the handler task.

Contract concern to settle in the Contract Proposal:

- **AC2 and AC4 conflict.** AC2 says no exception propagates from `notifyFailover` (fire-and-forget). AC4 requires the unwired default sender to fail visibly. If `defaultSender` throws inside `notifyFailover`'s error-swallowing path, AC2 would hide the misconfiguration AC4 is meant to expose. UNIT-4 says "throws or rejects", which doesn't settle it. Decide whether the adapter-not-wired error is exempt from the swallow, and make UNIT-4 assert the exact behaviour.

Checks that look satisfied:

- H1, H2, H3, H5, H7, H8 and H-NFR pass on the extracts. H-GOV passes on the discovery artefact's `Approved By` entries.
- Warning W5 can't be assessed without the full test plan gap table.

---

**To proceed:**

1. Create the verification script at the path above.
2. Add the Out-of-scope section, complexity rating, `schemaDepends` declaration, and a `src/server.js` wiring AC to the story.
3. Resolve the AC2/AC4 behaviour in the test plan.
4. Re-run `/definition-of-ready`.

I can't write `pipeline-state.json`, the DoR artefact, or the timing record from this session, so those updates will need to happen in the next run.