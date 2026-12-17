# Implementation review: workflow input hardening (wfh-s1)

**Date:** 2026-12-18
**Reviewer:** two separate AI agents from the builder, read only; this record is the orchestrating session's summary of their reports for story wfh-s1. It is not independent of the model.

## First review: PASS (narrower scope)

The change passes values from push and pull request events to the two workflows' scripts through environment variables. Ordinary values gave identical output before and after across the cases tried, special characters were handled as plain text, and the new test failed when the change was reverted. The reviewer recommended also covering values produced by earlier steps, a wider scan in the test and an end-of-options marker for one program argument. The owner agreed and signed off the widened scope.

## Second review: PASS (widened scope)

The widened change passes values from earlier steps to scripts through environment variables too, adds the end-of-options marker, and the test now scans more forms (script blocks of several styles, bracket expressions, flow-style steps, other action scripts) against an explicit allow-list with a stated reason per entry. The reviewer ran 69 ordinary cases old against new with no difference in output or exit code, tried special characters in every changed script, scanned every workflow, and made 22 deliberate reverts of single lines, each of which made the test fail (1 to 8 failures each). The test fails on 36 sample workflows that paste a value and passes on the repository. No HIGH or MEDIUM findings.

## Findings and what was done

- The artefacts named more detail than the wording rule allows: trimmed to generic wording (story, test plan, verification script, contract, decisions and this plan).
- 19 pinned line numbers in `governance/check-list.json` had moved (14 and 5 entries in the same workflow file); re-pointed after checking each, as an accuracy-only change under the owner's standing instruction on mechanical contract additions.
- The contract note and decisions entry gave an out-of-date line change and the state file an out-of-date test count (46; now 90): corrected.
- Small blind spots in the scan (quoted keys, an inline mapping form, other actions' script inputs, `env.*` allowed because maintainers set it): left as they are; none is reached by any workflow today.

## Left open

- Not run on a hosted runner: the behaviour was compared locally with bash. The first real run is the pull request's own checks.
- The test shells out to `bash`; on a Windows machine without Git Bash first on the path it may use another shell.
- The extended allow-list means a job-level `env` value set from event text would pass the scan; no workflow does this today.
