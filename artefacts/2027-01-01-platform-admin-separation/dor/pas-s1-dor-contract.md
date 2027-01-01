# Contract: pas-s1

**What will be built:**
- `src/web-ui/modules/platform-operator.js` (new): reads `PLATFORM_OPERATORS` and answers whether a session is the operator.
- `src/web-ui/middleware/require-operator.js` (new): the gate for platform routes.
- `src/web-ui/server.js`: the platform routes use it. Team, invite, bulk-add and repository-setting routes keep `requireAdmin`.
- `src/web-ui/middleware/credits-guard.js`: the bypass is for the operator, not for any admin.
- `src/web-ui/routes/settings.js`: platform controls and cross-tenant data only for the operator.
- `src/web-ui/routes/auth.js`, `auth-email.js`, `agency-provisioning.js`: every sign-in sets login and provider together; Google records whether the address is verified.
- `src/web-ui/config/validate-env.js` and `.env.example`: the new setting and its warning.
- `.github/workflows/e2e.yml` and `playwright.config.js`: configure the test operator.

**Must check during implementation:** the other `isEffectivelyAdmin` uses (`dashboard.js`, `gates.js`, `journey.js`, `products.js`). Each is expected to be tenant-level. Any that shows or changes another tenant's data moves to the operator check and is reported.

**What will NOT be built:** the story's Out of Scope items.

**schemaDepends:** none.

**Rollout steps for the owner:**
1. Set `PLATFORM_OPERATORS` as a secret on production and staging **before** deploying, or you are locked out of the platform pages.
2. Check balances first: removing the bypass means existing accounts at zero or below start getting 402.
3. After deploying, confirm your own sign-in works and a new email account gets 403.
4. Review the credit and impersonation audit tables for entries by other accounts.
