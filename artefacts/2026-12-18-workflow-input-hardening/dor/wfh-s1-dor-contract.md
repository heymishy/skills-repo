# Contract Proposal: Workflow input hardening

**What will be built:** in `.github/workflows/trace-commit.yml` the push commit message, and in `.github/workflows/assurance-gate.yml` the pull request head branch name, reach their scripts through environment variables; a new `tests/check-wfh-s1-workflow-input-hardening.js` runs the extracted scripts with ordinary and awkward values and fails if a workflow pastes a free-text event value into `run:` script text.

**What will NOT be built:** no other workflow change; no permissions change; no branch protection or repository settings change; the `ref:` checkout inputs and derived step outputs stay as they are.

**schemaDepends:** []

**Estimated touch points:** Files: .github/workflows/trace-commit.yml, .github/workflows/assurance-gate.yml, tests/check-wfh-s1-workflow-input-hardening.js. Existing tests that read these workflows must still pass and are edited only if one needs it to keep passing: tests/check-assurance-gate.js, tests/check-bkn-s1-bookkeeping-push-noise.js, tests/check-caa2-adapter.js, tests/check-caa3-config.js, tests/check-gpa-sc04-test-output-format.js, tests/check-gpa-sc07-inline-js-extraction.js, tests/check-trw1-trace-writer.js. Services: none. APIs: none. Added 2026-12-18 with the owner's approval: governance/check-list.json (14 pinned line numbers for assurance-gate.yml move from 155 to 158 because three lines were added above them; no other change to the file).
