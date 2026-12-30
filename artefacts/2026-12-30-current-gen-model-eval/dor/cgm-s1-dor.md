# Definition of ready cgm-s1

**Proceed:** Yes, on the operator's instruction of 2026-12-30 ("update to current Gen models, use opus 5.6 judge and compare current gen models").
**Oversight:** Medium

Touch: `src/enforcement/claude-cli-call.js` and `eval-case-input.js` (new), `scripts/run-model-sweep.js`, `governance/eval-refresh-config.json`, `.github/context.yml`, `tests/check-cgm-s1-claude-cli-provider.js`, `workspace/experiments/`.
Do not touch: `skills/`, `src/web-ui/`.
