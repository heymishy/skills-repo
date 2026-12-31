# Verification cgm-s1

1. Run `node tests/check-cgm-s1-claude-cli-provider.js`. All tests pass.
2. With no `ANTHROPIC_API_KEY` set, run `node scripts/run-model-sweep.js --experiment <id> --provider claude-cli --trials 1 --skills review --cases T3 --models claude-haiku-5-5`. A score is printed and the scorecard names the judge and provider.
3. Run the same command with `--resume`. No model is called.
4. Open the run file under `workspace/experiments/<id>/runs/`. It contains no account email address.
