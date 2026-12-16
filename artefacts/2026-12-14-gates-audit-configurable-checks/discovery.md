# Discovery: Gates audit and tenant-configurable checks

**Status:** Approved
**Created:** 2026-12-14
**Approved by:** Hamish King (Platform Owner), 2026-12-16
**Author:** Claude Code (agent), confirmed section by section with Hamish King

---

## Problem Statement

Some engineers, and some people on delivery teams, do not believe AI should take part in either loop of software delivery (the outer loop, discovery through definition of ready, or the inner loop, the coding work), and others doubt that AI models can govern a delivery framework at all. Assertions do not convince them. Evidence might: governing rules that are named and inspectable, whose reliability has been measured, and that each tenant (an organisation or team using the platform) can set for itself.

Today the verdicts that gates act on come partly from model judgement inside skills, such as "no HIGH findings" at review, architecture compliance, and the hard blocks at definition of ready (DoR). Those judgements are written into pipeline state, but they are not visible as governing rules, their reliability is not shown anywhere a sceptic would look, and a tenant cannot set them. The deterministic checks (the gates in `.github/governance-gates.yml` and the seven gated stages in `src/enforcement/gate-map.js`) are inspectable only by reading files.

Any answer has to work within the platform's floors and its preference for structural checks (see Constraints), and it has to show prominently how the validation and checks work and how configurable they are. That last condition is the owner's: hiding the detail in files would defeat the purpose.

## Who It Affects

**The sceptical lead engineer.** A lead engineer who thinks AI models should not be anywhere near development. They meet the platform when a product manager or another team member uses it and needs their input or leadership. When they are not convinced, they pull the team away from the platform, silently stall progress, or find flaws in minor things to change the team's sentiment. They are trying to protect their team and codebase from something they do not trust, and the platform currently gives them no way to check it for themselves.

**The product manager or team member using the platform.** They lose momentum when a sceptic blocks them, and they have no evidence to hand them.

**The platform owner.** They need the platform to keep gaining traction with teams, and sceptics are where engagement is lost.

## Why Now

The platform is gaining traction with some teams while others lose engagement when sceptics are met. Showing transparently how the governance and the deterministic checks work, and how they can be configured, is also a point of difference from other AI delivery tools. An earlier evaluation programme (about 35 experiments, May to June 2026) already measured how reliably models perform gate-like tasks, so much of the reliability evidence exists but is about six months old and has not been put in front of the people who doubt it.

## MVP Scope

One release, with the work sliced at `/definition` (a suggested build order is in Assumptions and Risks):

- **The core is one end-to-end diagram of the live, configured process** (added 2026-12-16, see the clarification log). It shows the pipeline stages with every gate between them. Deterministic and model-judged gates are distinguished by shape and label as well as colour. Selecting a gate shows what it tests, how this tenant has configured it against the platform default, its measured reliability, and a link to its rule file. Only connections the rule files can prove are drawn. It collapses at scale and works on small screens. The research behind this is in `research/gates-visualisation-reference.md`.
- A prominent view in the existing web UI that shows every gate and check the platform applies, both deterministic and model-judged. For each check it shows what it tests, how it is configured, whether it is structural (enforced by CI, the continuous integration pipeline, regardless of what an agent says) or model-judged, and how reliable it has been.
- "Every check" has three layers: (1) the gate verdicts, meaning the seven gated stages, the expressions in `governance-gates.yml`, and the model judgements behind them; (2) every individual check inside every skill, such as each review category and each rubric dimension; and (3) the CI checks. The CI layer is different for each tenant and customer, so the view shows the tenant's own CI checks and not only this repository's. A tenant's CI checks get into the view two ways: the tenant declares them in its own rule file, and the platform reads what it can from the tenant's CI configuration, starting with GitHub as the one CI platform it can read today. The view flags any difference between the declared list and what actually runs. Other CI platforms are declared only in the first release.
- A tenant can edit its own checks and thresholds, within limits the platform sets and the tenant cannot lower. A change to a model-judged check's criteria needs a named human to approve it before it takes effect.
- Approval is tiered. A named approver inside the tenant, such as its lead engineer or delivery lead, approves edits to thresholds on deterministic checks. An edit to a model-judged check's criteria also has to pass the refreshed test cases before it takes effect, and an edit that fails them does not take effect. The pass mark is each check's existing threshold from its rubric, and an edited check must score at least as well as the platform's default version on the same test cases; a tenant can raise the pass mark but never lower it. For each model-judged check the view shows the detection rate, the threshold, and the date it was last measured. The platform floor is enforced automatically whoever approves.
- The sceptical lead engineer can reach the view three ways: a link from a colleague's own session (for example from a gate result they are looking at), a standing page any signed-in team member can open from the main navigation, and a read-only view for people who are not platform users yet.
- **A status view of one piece of work** (added 2026-12-17). Every stage links to the same diagram, showing the current stage, which checks were applied to the stages already passed and their results, and what is still to come. Stages passed before results were recorded show "passed, checks not recorded". The navigation entry and links to a particular gate are built before the read-only view.
- **Rule checks run and are recorded in the web UI as well as the command line** (added 2026-12-17). A check that newly runs in the web UI warns at first and is later switched to blocking by the platform owner for everyone; a tenant's approver can switch it to blocking sooner and cannot switch it back afterwards. The view labels a check that only warns. Definition of ready already blocks and stays blocking.
- The rules live in language-neutral files, so a different checker could replace the Node one later without redoing the rules.
- The existing evaluation experiments are re-run against the current models, skills and checks, and every check is mapped to an evaluation, so the view shows no check without coverage. A check with no current evaluation shows as uncovered.

## Out of Scope

- **Rewriting the platform in Rust, or moving the web UI to a JS framework.** The first release builds on the existing Node code and web UI. There is no measured speed problem to solve, a rewrite would stall delivery, and it would put the whole release at risk. The language-neutral rule files keep it possible later.
- **Tenants weakening the platform's floor checks.** Constraint 2 forbids it. Tenants can only tighten or add checks above the floor.
- **Changing what the existing gates test (their pass, warn and fail logic).** The first release shows and configures the gates. It does not redesign them. Running an existing rule check in the web UI and recording its result (above) changes where it runs, not what it tests.
- **Convincing individual sceptics (training, talks, change management).** The release supplies the evidence. Persuading people is a team activity outside the product.

## Assumptions and Risks

**Assumptions**

- [ASSUMPTION] Node is sufficient for the first release, and a Rust checker is only a later option — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The existing rubrics (`skills/*/EVAL.md`) and experiment results can serve as reliability evidence once re-run on current models — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] The second-model judge used in the evaluations is reliable enough to cite; the earlier calibration experiments (EXP-014, EXP-015) are the basis, and a sceptic will question it — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Every gate and check can be listed completely. The seven gated stages and `governance-gates.yml` are clear, but the model judgements inside skills are only partly mapped and have not been audited — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A tenant's own CI checks can be brought into the view, because the CI layer differs for each tenant and customer. The mechanism is a declared list plus a read of the tenant's GitHub CI configuration, with differences flagged. Reading a tenant's CI needs a credential per tenant, held in a secrets store under constraint 12, and that has not been designed — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A read-only view for people who are not platform users can be offered without exposing a tenant's rules or results to the wrong people. How access is granted (a sign-in, a signed link, or something else) has not been decided — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] A tenant-edited model-judged check can be measured by running the same test cases against its new criteria — unconfirmed, requires /clarify before scope is locked.
- [ASSUMPTION] Showing real reliability numbers will persuade sceptics. This is the core hypothesis. It is not yet tested with an actual sceptic, and it cannot be measured directly (see Directional Success Indicators) — unconfirmed, requires /clarify before scope is locked.

**Risks**

- **Size.** Everything in one release is large. Suggested build order for `/definition`: rule files, then the view, then the refreshed evaluations, then tenant editing.
- **Honest numbers cut both ways.** Some checks and models fail in the data (for example a cheaper model dropping compliance constraints), and showing that could give a sceptic a reason to reject the whole thing. It stays visible, because hiding it would defeat the point.
- **Stale or missing coverage.** A check with no current evaluation shows as uncovered, and the age of each result is shown.
- **Tenant editing weakening governance** if the floor is drawn in the wrong place. Constraints 2, 3 and 4 are the guard.
- **The existing pipeline visualiser.** The repository already has a visualiser (`dashboards/pipeline-viz.html`) that evaluates the governance gates, and its design record says it is a single file with no build step and no network use. The new diagram has to extend it or reconcile with it, and that choice is not made yet. It is decided at `/definition`, with the guardrails in `.github/architecture-guardrails.md` in view.
- **Research gaps for the diagram.** The research found nothing specific on "software factory" visualisation and nothing on showing run-to-run variance or confidence for model-judged checks, which is the hardest part to show honestly. Both need follow-up before the diagram is designed, and the research was read from search summaries, not full pages.
- **Refresh cost.** The earlier programme was cheap (about $15 to $20 in API cost in total), but current models and a larger set of checks may change that.

## Directional Success Indicators

| Indicator | Baseline | Target | How measured |
|---|---|---|---|
| Checks with a current evaluation, as a share of all checks | [UNKNOWN BASELINE]: seven skills have a rubric, but the full check list is not enumerated yet | 100% covered, or shown as uncovered | Count in the view itself |
| Age of the evaluation results | About six months (the May to June 2026 programme) | Every result re-run on current models and skills before release | The run date shown per check |
| Tenant edits that go below a platform floor | Not possible today | Zero | Rejected-edit count in the audit log |
| Tenants that have edited at least one check | Zero, because editing does not exist | To be set at `/benefit-metric` | Count of tenant rule files that differ from the defaults |
| Distinct people who open the gates view, and how many return | [UNKNOWN BASELINE]: the view does not exist | To be set at `/benefit-metric` | The platform's page-view tracking, if it covers this view |

The core hypothesis, that sceptics are persuaded by the evidence, was considered as an indicator and dropped because it cannot be measured. The last indicator is a proxy: it shows the evidence is being looked at, not that anyone was persuaded.

## Constraints

From `product/constraints.md`:

- **Constraint 2 (floors cannot be weakened).** A tenant can only tighten or add checks above the platform floor. The edit screen must reject anything below it.
- **Constraint 3 (specs and criteria are immutable to automated agents).** No automated agent may edit a check's criteria, floors, or the DoR and definition of done (DoD) criteria. The improvement agent can propose changes and cannot apply them.
- **Constraint 4 (human approval for instruction-set changes).** A tenant edit to a model-judged check's criteria needs a named human to approve it before it takes effect.
- **Constraint 5 (versioned, hash-verified, append-only).** Tenant rule files and evaluation results are governance artefacts. Results are append-only, and each tenant edit is versioned with a hash so the audit trail shows which version ran.
- **Constraint 12 (credentials are structural).** The refresh runs need model API keys. The keys come from a secrets store and never sit in the agent's environment or in any tracked file.
- **Constraint 13 (structural governance preferred).** The view labels each check as structural or model-judged, so it is clear what AI is trusted with and what CI enforces independently.
- **Constraints 8 and 9 (design system).** The new view follows `DESIGN.md`, and its story sets `hasDesignSystemTrack: true` so the design-token check applies at DoR.
- **Constraint 15 (outcome-oriented SKILL.md instructions).** Any criteria text a tenant edits is written as an outcome to achieve, not step-by-step instructions.

## Contributors

- Hamish King — Platform Owner (raised the idea, answered the discovery questions)
- Claude Code (AI assistant) — drafted this document

## Reviewers

- Hamish King — Platform Owner. No non-engineering reviewer has reviewed this discovery, which matters for measuring the non-engineering outer loop attribution rate (M3).

## Approved By

Hamish King — Platform Owner — 2026-12-16. The approval was given in conversation as "Yes I don" in reply to "Do you approve the discovery as it now reads, as Hamish King?", read as "Yes, I do".

Amendment of 2026-12-17 (status view and recorded rule checks) approved: Hamish King — Platform Owner — 2026-12-17. The approval was given in conversation as "Yes approved" in reply to "Do you approve the amended discovery, as Hamish King?"

## Related

- Visualisation research: `research/gates-visualisation-reference.md`
- Evaluation programme summary: `workspace/experiments/EXPERIMENTS-SUMMARY.md`
- Per-skill rubrics: `skills/*/EVAL.md`
- Gate definitions: `.github/governance-gates.yml`, `src/enforcement/gate-map.js`
- Product constraints: `product/constraints.md`

## Clarification log

2026-12-14 Clarified via /clarify:
- Q: Which things count as a "check" for the view?  A: Option C: the gate verdicts and the model judgements behind them, every individual check inside every skill, and the CI checks. The owner noted that CI checks differ for each tenant and customer, so the view shows the tenant's own.
- Q: How do a tenant's CI checks get into the view?  A: Option C: the tenant declares them and the platform reads what it can (GitHub first), and differences are flagged.
- Q: Who is the named human who approves a tenant's edit to a check?  A: Option C (tiered): a named approver inside the tenant for deterministic thresholds, and a model-judged edit must also pass the refreshed test cases.
- Q: What is the pass mark for an edited model-judged check, and what does "how reliable" mean in the view?  A: "Go with your option": each check's existing threshold, an edit must score at least as well as the platform default, tenants can raise but never lower the pass mark, and the view shows detection rate, threshold and last-measured date.
- Q: How does the sceptical lead engineer reach the view?  A: Option C: a link from a colleague's session, a standing page for signed-in team members, and a read-only view for people who are not platform users yet.

2026-12-16 Amended after approval, with the owner's agreement in conversation:
- Change: the end-to-end diagram of the live, configured process became the core of the MVP, and the research behind it was saved as a reference note.
- Reason: the owner asked that the feature prominently show the whole process, deterministic and non-deterministic, in a visual and easy-to-understand way, and asked for best-practice research from CI/CD visualisation and software factories.
- Q: Is the proposed diagram scope right?  A: Yes.

2026-12-17 Amended again during /design, with the owner's agreement in conversation:
- Change: added the status view of one piece of work, and running and recording the rule checks in the web UI with a warn-then-block rollout.
- Reason: the owner asked for a link from every stage to a status diagram showing what has been applied and what is to go. In the web UI the only call found to the code gate check is at Definition of ready, so the view could not truthfully show the others as applied.
- Q: Shall the status view and the recorded rule checks be added to the discovery scope, for re-approval?  A: Yes.

## /clarify recommendation

Five questions were asked and answered in `/clarify`. Eight assumptions are still unconfirmed. The ones most worth settling before scope is locked are the completeness of the check list, the reliability of the judge model, how access to the read-only view is granted, and how a per-tenant CI credential is held.

---

**Next step:** Human review and approval → /benefit-metric
