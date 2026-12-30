# Test plan cgm-s1

**Story reference:** artefacts/2026-12-30-current-gen-model-eval/stories/cgm-s1.md

Unit tests in `tests/check-cgm-s1-claude-cli-provider.js`, with a fake process spawner. No test calls a model.

| Test | Covers |
|------|--------|
| T1 arguments, empty working directory, stripped credentials, prompt on stdin, system prompt from file | AC1, AC2 |
| T2 reply text and token counts including cache tokens | AC1 |
| T3 error, truncated and wrong-model replies are rejected | AC3 |
| T4 usage-limit reply is flagged as a usage limit | AC4 |
| T5 sweep accepts `claude-cli`, sends the skill, offers `--resume` | AC2, AC4 |
| T6 judge model and prices | AC5 |
| T7 every corpus case has input and no answer key; judge template filled | AC6 |
| T8 one-shot instruction is prefixed | AC7 |
| T9 question cases skipped; heading check off for discovery on this route | AC8 |
| T10 unsupplied email addresses redacted | NFR |

Gap: the real `claude` command is checked by a live pilot run, not by the automated tests.
