# Cross-model adversarial review: research and proposal

**Date:** 2026-12-30 | **Status:** proposal for operator decision

## Recommendation

Adopt an independent-review contract in the skills, not T3 Code. Keep T3 Code as one optional way for an operator to run the second reviewer. Test the cross-model hypothesis on this repo's own evaluation corpus before making it mandatory anywhere.

## Evidence quality

arXiv was blocked by the session's network, so every paper below is known only through search-tool summaries, not read in full. They are recent preprints, mostly small. Check the originals before quoting any figure. T3 Code claims come from its README and `docs/` on the main branch, read through a page-fetching agent; nothing was run.

## What T3 Code is

An MIT-licensed web, desktop and mobile front end that drives coding agents the user has already installed and signed in to (Claude Code, Codex, OpenCode, Copilot, any ACP (Agent Client Protocol) agent, and others). It gives threads, per-thread git worktrees, diff review and checkpoints.

- It can be scripted: `t3 thread start|send|show`, `--wait`, `--json`, `--worktree`, `t3 thread configure --provider --model`, and an MCP (Model Context Protocol) server. No stable public SDK or protocol was found.
- No named feature for one model reviewing another's work was found. Cross-thread messaging and delegation exist, so it can be assembled.
- It moves fast: releases are nightly-heavy, the npm `latest` tag is 0.1.18, and new feature pull requests from outsiders are not accepted. It was not checked whether the documented CLI (command-line interface) commands exist in 0.1.18 rather than only on main.
- Not checked: telemetry, SECURITY.md, and whether provider sessions load a project's own CLAUDE.md, AGENTS.md or skills.

Sources: [repository](https://github.com/pingdotgg/t3code), [outside agents](https://github.com/pingdotgg/t3code/blob/main/docs/user/outside-agents.md), [remote access](https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md), [ACP providers](https://github.com/pingdotgg/t3code/blob/main/docs/user/providers-acp.md).

## What the research says about the hypothesis

The hypothesis is partly supported. A second model finds somewhat different problems. It is not shown to be better than a fresh session in general, and the pairing matters.

| Finding | Source | Design consequence |
|---|---|---|
| Planted-error study (30 artefacts, 150 errors): a strong cross-model reviewer did not score significantly differently from a fresh same-model reviewer, but overlapped less (41% Jaccard). One of each caught 56.7% against 42.7% for two same-model reviews. A lightweight second model added nothing and a third reviewer added little. | [2610.01471](https://arxiv.org/abs/2610.01471) | Add a second reviewer, do not replace the first. Use a strong one. Stop at two. |
| 116 coding tasks: Claude reviewing Codex drafts raised pass rate 71.6% to 89.7%; Codex reviewing Claude drafts lowered it 91.4% to 82.8%. Harmful reviews rewrote code that was already right. Older model versions, no test execution. | [2607.21656](https://arxiv.org/abs/2607.21656) | Direction is not symmetric. The reviewer reports findings and does not rewrite. Measure each pairing. |
| Unguided debate between identical agents did not significantly beat self-correction and cost far more tokens. | [2605.00914](https://arxiv.org/abs/2605.00914) | No debate rounds. Independent blind passes, then adjudicate. |
| Structured, evidence-grounded disagreement and staged refutation help with precision. | [2608.18167](https://arxiv.org/abs/2608.18167), [2604.19049](https://arxiv.org/abs/2604.19049) | Every finding quotes its evidence. A HIGH finding must be verified before it blocks. |
| A fresh reviewer given the requirements conversation found more omitted decisions than one given only the document (94.8% against 62.4%, one model). | [2611.32668](https://arxiv.org/abs/2611.32668) | Give the reviewer the upstream source (discovery, clarification log), not only the artefact. |
| A reviewer process that failed, or saw truncated input, was counted as a completed review. | [2610.10961](https://arxiv.org/abs/2610.10961) | Fail closed: no review is recorded unless the run succeeded on the full input. |

## Proposed contract: independent review

1. The reviewer starts in a new context and never sees the author's transcript or self-assessment.
2. It receives the artefact, its upstream artefacts, the relevant standards and, for code, the diff and tests.
3. It is read-only and returns structured findings: severity, quoted evidence, the rule or acceptance criterion broken, and how to verify.
4. Two reviews are run blind to each other. Findings are combined as a union. Agreement raises confidence; a lone finding is not discarded.
5. The author agent adjudicates each HIGH by checking the evidence (a failing test where possible). A dismissed HIGH needs a written reason that the human sees.
6. One round. A second only to confirm fixes to HIGH findings.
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
| Final review, /implementation-review | L1 always, L2 when high risk | Whole diff against criteria and standards |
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
- Measure: planted defects found by severity, false positives judged by a human, unique finds, minutes and cost.
- Decide in advance. Proposed: adopt L2 for high-risk work if E finds at least 10 points more than D with no more than one extra false HIGH per ten artefacts. At this sample size the result is directional.
- Then shadow mode on 5 to 10 real stories: record the second review without blocking, and count findings the first review missed that led to a change.

## Next step if accepted

/discovery for an "independent review" feature. The script and any SKILL.md change need the normal artefact chain and a pull request.
