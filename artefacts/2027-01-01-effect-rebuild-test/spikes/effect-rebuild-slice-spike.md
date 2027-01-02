# Spike: can agents rebuild a web UI slice in Effect from the artefacts?

**Status:** Draft, not yet agreed | **Type:** Technical feasibility | **Time box:** two weeks from start | **Outcome:** PROCEED, REDESIGN or DEFER

## Question

Can coding agents rebuild the sign-up-to-first-skill-turn slice of the web UI in TypeScript and Effect, working from the artefacts without reading the old source, to behaviour parity and with code that is clearly easier to change?

## The slice

1. Landing page with the email and password sign-up form, including its Cross-Site Request Forgery (CSRF) token.
2. Sign-up and log-in, then the `/welcome` onboarding gate (Stripe stays mocked).
3. Dashboard, including the empty state for a new user.
4. Create a first product.
5. Start a feature at discovery.
6. Take the first skill turn with no real model, both non-streaming (mock model gateway) and streaming (in test mode the current app uses a fixed stub in `server.js`, not the gateway).
7. Confirm the gate, which writes the artefact to disk, reads it back and advances the stage.
8. Across all of the above: tenant isolation, the free-tier credit grant, the per-turn deduction and the HTTP 402 block at zero balance.

**Out of scope:** Google and GitHub sign-in, real Stripe checkout and webhooks, later pipeline stages, canvas and diagrams, boards, admin, agencies, pods, visual redesign, Alchemy, any deployment change, and fixing the paywall (the rebuild copies current behaviour so the comparison stays fair).

## Rules for the test

- The new code lives in `spikes/effect-rebuild/`, not in `src/`, and is never deployed.
- The building agent gets the artefacts, the repo's architecture and design standards, a database of its own and the contract sheet described below. It does not get `src/`, `tests/`, any `artefacts/*/plans/` folder (252 of about 430 plan files contain JavaScript), this spike's own folder or the git history. This should be enforced with an exported copy that omits them, not only by instruction. Other artefacts also quote source paths and some code, so the test shows what agents can do from the artefacts as written, not from requirements alone.
- The contract sheet lists only what an outside caller depends on: routes, request and response shapes, redirects, required page markers and test-only endpoints. Every item on it that cannot be traced to an artefact is logged as an artefact gap.
- Pin one exact Effect 4 version.
- Log every human correction with its cause: artefact gap, Effect misuse, or other agent error.
- A separate agent or person writes the checks in criteria 2 to 4 before the build starts, and the builder does not see them.

## Starting sources

- `artefacts/2026-07-01-landing-auth-billing/` (sign-up, onboarding, credits)
- `artefacts/2026-07-25-free-tier-credit-grant/`
- The `bri-s3.1` to `bri-s3.4` stories (mock model gateway, sign-up journey, tenant isolation)

This list is incomplete. The first task is for the building agent to inventory the artefacts it needs for each of the eight steps and report the steps that have none.

## Step 0: baseline (before any build)

Run `bri-s3.2-signup-onboarding-journey.spec.js` and `bri-s3.4-cross-tenant-isolation-journey.spec.js` against the current app and record the results. Record the current time to first streamed text and the dashboard response time, with no real model.

These two browser test files are not enough on their own. They drive HTTP requests more than the page itself, they use the non-streaming turn endpoint, and the isolation test covers reads only. The parts of `bri-s3.2` that run the whole pipeline are outside this slice, so copy out the sign-up, product and first-turn checks into a slice-only test file that passes on the current app.

## Baseline results (2027-01-01, master at `76a25e855`)

Test mode on a 4-core Linux machine with Node 20.19.2, an in-memory fake database and no real model calls.

**Browser tests:** `bri-s3.2` and `bri-s3.4` passed 6 of 6 on three consecutive runs.

**Timings** (30 sequential samples after one warm-up, one user at a time):

| Measure | Median | 95th percentile | Maximum |
|---|---|---|---|
| Dashboard response, new user with no products | 43.5 ms | 103.2 ms | 116.2 ms |
| Streaming turn, first data | 4.0 ms | 7.3 ms | 8.5 ms |
| Streaming turn, complete | 793 ms | 819 ms | 840 ms |

**What these do not show:**

- In test mode `server.js` replaces the streaming model call with a fixed stub that returns the same definition artefact for every skill. The streaming path to the mock gateway and the real model is not exercised. The completion time is mostly the stub's own pacing, so do not compare it.
- The database is a fake that returns empty rows for queries it does not recognise, including at least one tenant-scoped journey query. The isolation test passing does not show that the real database queries are correct.
- These timings use the fake database. Compare a rebuild with the Postgres figures below.


### Rerun on real Postgres (same commit)

A temporary local Postgres (embedded-postgres 19 beta) with SSL on, not Neon. Other database processes were running on the same machine, so treat timings as approximate. CI uses Postgres 16.

**Complete schema** (one boot, the four `scripts/migrate-schema-*.js` scripts, then boots until no migration fails): 6 of 6 passed on three consecutive runs.

| Measure | Median | 95th percentile | Maximum |
|---|---|---|---|
| Dashboard response, new user with no products | 37 ms | 64.5 ms | 64.6 ms |
| Streaming turn, first data (stubbed model) | 5 ms | 12.3 ms | 12.6 ms |
| Streaming turn, complete (stubbed model) | 784 ms | 820 ms | 1127 ms |

Use these as the comparison baseline for criterion 11.

**Empty database, first boot:** 5 of 6 passed on three out of three fresh databases. The isolation test failed each time with HTTP 500 from a missing column or table (`repo_owner`, `health_counts`, `customer_journeys`), because startup migrations race and run out of order. This is already known and worked around in `.github/workflows/e2e.yml` (see `artefacts/2026-11-17-scenario-e2e-on-pr-build/decisions.md`). `session_turns` is created only by `scripts/migrate-schema-pg.js`, never at startup. The rebuild should create its whole schema in order before it accepts requests.

**Slice-only test file:** `tests/spikes/effect-rebuild/slice.spec.js`, with its own config so normal test runs and CI skip it. On commit `76a25e855` it passed 6 of 6 on three runs with the fake database and three with real Postgres, and it failed as expected when the app was altered to accept any password or to write the wrong artefact. It covers criterion 1 only, and it calls the turn endpoints without a CSRF token, as the current app allows (see criterion 4). It is run against the rebuild unchanged, and the building agent must not see it.


## Pass criteria

### Must pass (any failure means the outcome is not PROCEED)

| # | Criterion | How it is checked |
|---|-----------|-------------------|
| 1 | Behaviour parity on the slice | The slice-only test file and the `bri-s3.4` isolation test pass against the rebuild, with assertions unchanged |
| 2 | Tenant isolation, including writes | Tenant A cannot read, list, change, take a turn in or gate-confirm anything of tenant B's |
| 3 | Credits | New tenant gets the configured free grant once; each turn deducts once, including under two simultaneous turns and a dropped stream; zero balance returns 402 with `{"error":"Insufficient credits","topUpUrl":"/settings/billing"}` |
| 4 | Security basics | Missing or wrong CSRF token is rejected; user-typed names do not run as script; a crafted slug cannot write outside the repository folder |
| 5 | No real model or payment calls | The real-call counter does not move |

If current behaviour itself fails a check in 2, 3 or 4, record it as a defect in the current app. The rebuild must still meet the check.

Known defects on `76a25e855`: every new account is a tenant admin, which skips the credit check and opens the platform admin pages (reproduced, story pas-s1); credit deduction has no floor and ignores failures (story crd-s1); the turn endpoints have no CSRF check. In test mode the credit store always answers 9999, so the browser tests and the baseline never exercise credits.

### Proposed targets (agree or change these before starting)

| # | Question | Target |
|---|----------|--------|
| 6 | Were the artefacts enough? | No more than 10 artefact gaps, and none in tenant isolation or credits |
| 7 | Can agents write Effect 4? | No more than 1 in 4 human corrections caused by Effect misuse |
| 8 | Is it easier to change? | A small unseen change (for example a new per-product turn limit) is made by a fresh agent in both codebases; the Effect version needs no more corrections and touches no more files |
| 9 | Can you review it? | You can explain the turn and credit path after one read, and no function is over about 100 lines |
| 10 | Can you diagnose a failure? | Inject a model timeout and a database error; each is traceable to tenant, session and step from the logs or traces alone |
| 11 | Is performance no worse? | With both apps on the same real database, median time to first streamed data and median dashboard response are no more than 20 ms slower |

## Comparison worth adding

Criteria 8 to 10 compare the rebuild with code that has grown for months, so a clean rewrite in plain TypeScript might score just as well. If the budget allows, run a second agent on the same slice in TypeScript without Effect. Without this, a PROCEED shows that rebuilding works, not that Effect is the reason.

## Outcome rules

- **PROCEED:** criteria 1 to 5 pass and at least five of 6 to 11 meet target. Next step is a discovery for a staged rebuild, not a single cut-over.
- **REDESIGN:** criteria 1 to 5 pass but artefact gaps miss target (write a current-behaviour specification first) or Effect criteria miss target (rebuild in plain TypeScript).
- **DEFER:** any of criteria 1 to 5 still fails at the end of the time box. Record why and keep the current code.
