#!/usr/bin/env bash
# cgm-s1 pilot: one hard case per skill, three current models, one trial. Stops if the usage limit is reached.
cd "$(dirname "$0")/../../.." || exit 1
X="${1:-EXP-041-current-gen-models}"
for pair in review:T3 discovery:T3 definition:T3 definition-of-ready:T5 test-plan:T5 definition-of-done:T6 implementation-plan:IL-S3; do
  node scripts/run-model-sweep.js --experiment "$X" --provider claude-cli --resume --trials 1 \
    --skills "${pair%%:*}" --cases "${pair##*:}" --models claude-haiku-5-5,claude-sonnet-5-6,claude-opus-5-6 || exit 1
done
