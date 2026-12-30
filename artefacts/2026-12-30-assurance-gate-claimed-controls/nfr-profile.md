# NFR Profile: assurance gate claimed controls

**Feature:** 2026-12-30-assurance-gate-claimed-controls
**Created:** 2026-12-30
**Last updated:** 2026-12-30
**Status:** Active

## Performance

The three checks and story identification together add under 40 seconds to the gate job, which has a 10 minute timeout.

## Security

- Branch name, pull request description, file paths and file contents are untrusted input and are never executed or interpolated into a shell command.
- Check code and settings come from the base branch.
- Matched secrets are never printed or stored.
- The evaluating job keeps read-only repository permission.

**Data classification:** Internal.

## Data residency

Not applicable — no data leaves the repository and its CI.

## Availability

Not applicable. A check that crashes is reported as "not checked", never as passed; in blocking mode it fails the job.

## Compliance

No named framework. No regulatory sign-off required.

## Gaps and open questions

No NFR gaps identified at 2026-12-30.
