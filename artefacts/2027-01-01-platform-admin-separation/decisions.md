# Decisions: platform admin separation

## Identify the platform operator by a configured, provider-qualified list

- **Date:** 2027-01-01
- **Context:** Every new account is a tenant admin, and platform pages accept any admin.
- **Decision:** The owner chose their GitHub login or email address. A server setting `PLATFORM_OPERATORS` lists entries such as `github:heymishy,email:<owner address>`. `github:` matches only a GitHub sign-in. `email:` matches only a sign-in that proves the mailbox (Google with a verified address, or a magic link). An empty or unset list means nobody.
- **Rationale:** Email and password sign-up does not verify the address or even require one to look like an email address, so a bare name could be claimed by a stranger. The owner's address is set as a server secret and is not committed.

## Test accounts may use password sign-in on staging and test servers only

- **Date:** 2027-01-01
- **Context:** Staging browser tests top up credits and toggle the mock gateway as an email and password account.
- **Decision (accepted with sign-off, 2027-01-01):** `password:<address>` entries are honoured only when `E2E_STAGING_AUTH_STUB_SECRET` is set, which the code already treats as never set in production.
- **Rationale:** Keeps those tests working without opening password accounts as operators in production.

## Impersonating an admin no longer gives platform pages

- **Date:** 2027-01-01
- **Context:** Story `d2-banner-exit-permission-visibility` showed the Admin credits link, Credits tab and Impersonate tab while impersonating another admin.
- **Decision:** An impersonating session is never the platform operator, whoever the target is. Three assertions in the d2 test were inverted to match.
- **Rationale:** Those pages span every tenant, and every tenant owner is now an admin, so "the target is an admin" no longer says anything about platform rights.

## Test failures present before this change

- **Date:** 2027-01-01
- **Context:** The full suite was run in this worktree before any source change and failed eight files.
- **Decision:** They are treated as local-environment failures and left alone: `check-lccf-s1-fail-open-learnings-count`, `check-lcdf-s1-build-time-learnings-count`, `check-bkn-s1-bookkeeping-push-noise`, `check-ccrh-s1-real-instruction-hash`, `check-coha-s3-vulnerability-ci-step`, `check-cvt-s1-live-audit-shape`, `check-p4-enf-second-line`, `check-rtvap-s1-archived-test-plan-coverage`.
- **Rationale:** They failed identically without this change. `check-p4-enf-second-line`, for one, needs `python3`, which this machine does not have.

## Two timing tests failed in the run after the change

- **Date:** 2027-01-01
- **Context:** The final full run also failed `check-pcr-s1-test-runner` and `check-tfhc-s9-run-all-tests-parallelization`, with a load average near 14 on a 4-core machine shared with other work.
- **Decision:** Treated as load-related. `check-tfhc-s9` passed when run alone; `check-pcr-s1` still exceeded its time budget (1160ms per file against 750ms) with the load unchanged.
- **Rationale:** Both assert elapsed time only. The pull request's continuous-integration run is the independent check.

## The multi-user browser test no longer expects a tenant admin to open a platform page

- **Date:** 2027-01-02
- **Context:** The staging smoke run after merge failed: `bri-s3.3` expected the test user `e2e-alice` to open `/admin/credits`, and that user is not an operator on staging. It had been made one only in the local test setup.
- **Decision:** The test now expects 403 for the tenant admin, the engineer and the viewer alike. `check-sfx-s1` was updated to match.
- **Rationale:** `e2e-alice` is not a registered GitHub name, so listing it as a staging operator would let whoever registers it later run the platform there. No browser test now shows a tenant admin succeeding where an engineer is refused; that stays covered by the Node checks.
