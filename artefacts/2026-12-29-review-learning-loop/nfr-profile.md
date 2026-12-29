**Feature:** 2026-12-29-review-learning-loop
**Created:** 2026-12-29
**Last updated:** 2026-12-29
**Status:** Active

---

## Performance

The outcome coverage command finishes in under 30 seconds over the whole `artefacts/` folder (rll-s3). No other performance targets are defined.

## Security

No authentication or user input surface is added. Planted-finding runs have no push access (rll-s8). Finding text goes only to the model provider already configured (rll-s6).

**Data classification:** Public (the repository is public).

## Data residency

Not applicable.

## Availability

Not applicable: nothing here runs as a service.

## Compliance

No regulatory framework applies (non-regulated repository profile). No named sign-off required.

## Audit and cost

Declined HIGH findings and proposal decisions name a person and date (rll-s1, rll-s2, rll-s10). Runs that call a model state their token cost (rll-s5, rll-s9).

## Gaps and open questions

No NFR gaps identified at 2026-12-29.
