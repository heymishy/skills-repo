# Story cgm-s1: run model evaluations on current models through the Claude subscription

**Track:** short-track (bounded tooling change)
**Complexity:** 2
**Scope stability:** Stable

As the platform operator,
I want the model sweep to run on current Claude models through my Claude Code sign-in with Opus 5.6 as judge,
So that I can refresh model routing evidence without API credits.

## Acceptance criteria

- AC1 (Acceptance Criterion 1): `run-model-sweep.js --provider claude-cli` makes generation and judge calls with `claude -p`, from an empty temporary directory, with no tools, no settings sources and no MCP servers, and with `ANTHROPIC_API_KEY` and `ANTHROPIC_AUTH_TOKEN` removed from the child environment.
- AC2: on that route the skill's `SKILL.md` is the system prompt and the corpus operator input is the user message.
- AC3: an error reply, a truncated reply, or a reply from a model other than the one requested is an error, never a scored result.
- AC4: a usage-limit reply stops the sweep with a non-zero exit, and `--resume` skips cells that already hold a score.
- AC5: the judge is `claude-opus-5-6` (sweep constant, `.github/context.yml`, `governance/eval-refresh-config.json`), and Opus 5.6, Sonnet 5.6 and Haiku 5.5 are priced.
- AC6: on that route every corpus case layout is readable, the model input holds no answer key or defect marker, and the judge template has no unfilled known placeholder.
- AC7: on that route the user message opens with a non-interactive instruction that asks the model to finish in one reply, still apply every check to the documents supplied, and ask only when the request is too vague to act on.
- AC8: on that route discovery cases that expect a question are skipped with a message, and finished discovery documents are not failed by the heading check.

## Out of scope

Changing the model routing table (needs the comparison results), the refresh command's transport, Claude Fable 5.2 (needs paid usage credits), changes to any SKILL.md or rubric.

## Non-functional requirements

No credential is read, logged or written. An email address the caller did not supply is redacted from model replies. Results are not directly comparable with earlier API runs, and each scorecard names the provider and judge.
