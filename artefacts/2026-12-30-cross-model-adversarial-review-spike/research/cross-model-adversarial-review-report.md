# Cross-model adversarial review: research and proposal

**Date:** 2026-12-30 | **Status:** proposal for operator decision

## Recommendation

Adopt an independent-review contract in the skills, not T3 Code. Keep T3 Code as one optional way for an operator to run the second reviewer. Test the cross-model hypothesis on this repo's own evaluation corpus before making it mandatory anywhere.

## Evidence quality

The eight papers below were downloaded from arXiv on 2026-12-30. The two that carry most weight (2610.01471, 2607.21656) were read in full; for the other six, the abstract, conclusion and limitations only. All are recent preprints and most are small. T3 Code claims come from its README and `docs/` on the main branch, read through a page-fetching agent; nothing was run.

## What T3 Code is

An MIT-licensed web, desktop and mobile front end that drives coding agents the user has already installed and signed in to (Claude Code, Codex, OpenCode, Copilot, any ACP (Agent Client Protocol) agent, and others). It gives threads, per-thread git worktrees, diff review and checkpoints.

- It can be scripted: `t3 thread start|send|show`, `--wait`, `--json`, `--worktree`, `t3 thread configure --provider --model`, and an MCP (Model Context Protocol) server. No stable public SDK or protocol was found.
- No named feature for one model reviewing another's work was found. Cross-thread messaging and delegation exist, so it can be assembled.
- It moves fast: releases are nightly-heavy, the npm `latest` tag is 0.1.18, and new feature pull requests from outsiders are not accepted. It was not checked whether the documented CLI (command-line interface) commands exist in 0.1.18 rather than only on main.
- Not checked: telemetry, SECURITY.md, and whether provider sessions load a project's own CLAUDE.md, AGENTS.md or skills.

Sources: [repository](https://github.com/pingdotgg/t3code), [outside agents](https://github.com/pingdotgg/t3code/blob/main/docs/user/outside-agents.md), [remote access](https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md), [ACP providers](https://github.com/pingdotgg/t3code/blob/main/docs/user/providers-acp.md).

## What the research says about the hypothesis

The hypothesis is plausible and weakly supported. A second vendor's model finds somewhat different problems, possibly more so in documents than in code. No paper here shows it reliably beats a fresh session of the same model.

| Finding | How much to trust it | Design consequence |
|---|---|---|
| [2610.01471](https://arxiv.org/abs/2610.01471), 30 artefacts, 150 planted errors: a strong cross-model reviewer did not differ significantly from a fresh same-model one (F1 32.3% against 28.6%). Overlap was 41%. One of each caught 56.7%, against 42.7% for two same-model reviews, but not significantly more than two strong cross-model reviews (+4.1 points). A weak second model added nothing; a third added 1.3 points. | Low. Single author. Artefacts in Korean and the keyword matcher may under-credit English reviews, which most of the fresh same-model reviews in the first run were. The same-model baseline records could not be checked against raw output. An external-data check found +0.5 points. | Treat the union gain as a hypothesis. Use a strong second model and stop at two. |
| Same study, by artefact type (not significance-tested): fresh same-model led on code (F1 40.7% against 37.2%); cross-model led on documents (42.1% against 24.5%). | Low, same caveats. | If cross-model helps, look first at outer-loop documents, not code. |
| [2607.21656](https://arxiv.org/abs/2607.21656), 116 competitive programming tasks: Claude reviewing Codex raised pass rate 71.6% to 89.7%; Codex reviewing Claude lowered it 91.4% to 82.8%; Claude reviewing itself changed nothing. | Moderate for this narrow setting. The reviewer rewrote the program and could not run tests. One model pair, not repository work. | Direction matters. The reviewer reports and does not rewrite. Measure each pairing. |
| [2611.32668](https://arxiv.org/abs/2611.32668), 47 design documents: a fresh reviewer given the drafting conversation found 94.8% of omitted decisions against 62.4% from the document alone. Defects visible in the document were found equally either way (87.5% and 88.4%). Its five-stage review took five times as long with no recall gain. | Moderate. One author, one model, scripted conversations. | Run two different checks: a cold read of the artefact, and a check against the recorded decisions and requirements. |
| [2608.18167](https://arxiv.org/abs/2608.18167): a reviewer plus one critic that audits the review with evidence scored highest on three coding benchmarks. Without an explicit instruction to disagree, the two converged without evidence. | Moderate for code. | One critic pass over the findings is worth testing. |
| [2605.00914](https://arxiv.org/abs/2605.00914): unguided debate among identical agents cost 2.1 to 3.4 times more tokens for equal or lower accuracy. | Weak relevance: 7B to 8B models on maths and knowledge questions. | No open-ended debate. |
| [2604.19049](https://arxiv.org/abs/2604.19049): reviewers told to disprove, then an empirical test, filtered about 79% of candidate defects. Ten agents agreed on a defect that did not exist until a test refuted it. | Case study by one operator, no ablation. | Agreement is not proof. Verify HIGH findings by execution where possible. |
| [2607.23002](https://arxiv.org/abs/2607.23002): an apparent large cross-model effect was caused by an output limit silently truncating one model. The pre-registered cross-model test returned null. | Small study, useful warning. | Give each arm identical input and limits, and check for truncation. |
| [2610.10961](https://arxiv.org/abs/2610.10961): failed or partial-input review runs had been counted as successful. | Pilot by the developer of the tool studied. | Fail closed. |

## Proposed contract: independent review

1. The reviewer starts in a new context and never sees the author's reasoning or self-assessment.
2. It receives the artefact, relevant standards and, for code, the diff and tests, and it does two checks: a cold read, then a comparison against upstream artefacts and recorded decisions (discovery, clarification answers, `decisions.md`). A decision that was only said in chat must be recorded first, or no reviewer can see that it is missing.
3. It is read-only and returns structured findings: severity, quoted evidence, the rule or acceptance criterion broken, and how to verify.
4. Two reviews are run blind to each other. Findings are combined as a union. Agreement raises confidence; a lone finding is not discarded.
5. The author agent adjudicates each HIGH by checking the evidence (a failing test where possible). A dismissed HIGH needs a written reason that the human sees.
6. No open-ended debate. One optional critic pass may challenge findings with evidence; a second round only confirms fixes to HIGH findings.
7. The human gate is unchanged.
8. A non-zero exit, truncated input or unparseable output means the review did not happen.
9. Sending repository content to a second vendor is opt-in in `.github/context.yml`.

Levels, so teams can choose: L0 same session (avoid for any gate), L1 fresh context with the same model, L2 adds a different vendor's strong model, L3 adds verification by execution.

## Where it applies

Levels below are a starting hypothesis, to be changed by the experiment.

| Skill | Level | What the second reviewer is asked to do |
|---|---|---|
| /discovery, /clarify | Optional L1 | Challenge assumptions and find what is missing |
| /benefit-metric | None | Human judgement is the check |
| /definition | None at authoring | Covered by /review |
| /review | L1 always, L2 when high risk | Find broken traceability, scope and criteria |
| /test-plan | L2 when high risk | Describe an implementation that passes the tests and still misses a criterion |
| /definition-of-ready | L1 | Mostly a checklist; second model not justified |
| /subagent-execution, per task | L1 (already in place) | Unchanged |
| Final review, /implementation-review | L1; L2 only if the experiment supports it for code | Whole diff against criteria and standards |
| /verify-completion | L3 | Run the checks; no opinion needed |
| /definition-of-done, /trace | None | Evidence and scripts |
| /improve proposals to SKILL.md | L2 | Find ways the change weakens a gate or overfits one incident |

High risk means any of: complexity 3, unstable scope, authentication, authorisation, tenant isolation, data migration, money, or a change to a SKILL.md or gate.

## How to run the second reviewer

1. **Manual trial, no build:** in T3 Code or a second terminal, open a read-only thread on the other provider in the story's worktree and paste the /review evaluator instructions.
2. **Scripted (preferred):** a small script behind one interface, first adapter `codex exec` with its read-only default and `--output-schema` ([documentation](https://developers.openai.com/codex/noninteractive)), or `claude -p` in the other direction. It enforces rules 3 and 8.
3. **T3 Code adapter, later if wanted:** `t3 thread start ... --wait --json` behind the same interface, after confirming the commands on the pinned version.

This keeps enterprise forks and users without T3 Code on the same skills.

## Testing the hypothesis first

This repo already has `skills/review/corpus/`, `skills/review/EVAL.md` and `scripts/run-model-sweep.js`. One catch: in EXP-006 Haiku and Sonnet both scored 1.00 on planted HIGH findings on the five cases then used, so the existing cases are too easy to separate reviewers.

- Add 8 to 12 harder cases built from real misses recorded in this repo, for example the mock that did not match the real response shape (tir-s5), the wiring test that passed while behaviour was wrong (tir-s1), cross-artefact contradictions and omitted decisions.
- Arms: (A) same session, (B) fresh same model, (C) fresh other vendor, (D) B plus B, (E) B plus C. Run C in both directions if both authors are in use. At least three trials each.
- Include both document cases (stories, test plans) and code diffs, scored separately.
- Give every arm the same input, language and output limit; fail a truncated run; judge matches blind to which model wrote them.
- Measure: planted defects found by severity, false positives judged by a human, unique finds, minutes and cost.
- Decide in advance. Proposed: adopt L2 for high-risk work if E finds at least 10 points more than D with no more than one extra false HIGH per ten artefacts. At this sample size the result is directional.
- Then shadow mode on 5 to 10 real stories: record the second review without blocking, and count findings the first review missed that led to a change.

## Next step if accepted

/discovery for an "independent review" feature. The script and any SKILL.md change need the normal artefact chain and a pull request.
