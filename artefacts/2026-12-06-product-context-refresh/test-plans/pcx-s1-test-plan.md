# Test plan: pcx-s1

| Acceptance criterion (AC) | Test |
|---|---|
| AC1 no false claims of no hosting, no dependencies, no persistence; runtime wording says what it limits | `tests/check-pcx-s1-tech-stack.js` (four tests) |
| AC2 every runtime dependency listed with a reason; nothing listed that is not in `package.json` | same file (one test per dependency, plus a stray-entry test) |
| AC3 layout and skill count match the repository | same file (skill count read from `skills/*/SKILL.md`; no `skills/core`, no `.github/templates`, no "41 skills") |
| AC4 Web UI section covers the layers and names the authoritative route list | same file |
| AC5 dated header, changelog row, deployment shape named | same file |
| AC6 E2E section matches the repository | same file (config, folder, no stub list, blocking scenario jobs named) |

Before the rewrite the file gave 2 passed, 22 failed. After it, 24 passed.

## What the tests do not prove

They check that the claims the repository contradicts are gone and that dependencies and the skill count match. They do not check that every sentence in the new sections is true. Each factual statement was taken from a named file during the rewrite (`package.json`, `fly.toml`, `fly.staging.toml`, `playwright.config.js`, `.github/workflows/e2e.yml`, `.github/context.yml`, `src/web-ui/routes/`). The sections written in April and May that were not reviewed are listed at the top of the file.

## Verification script (manual)

1. Read `product/tech-stack.md` from the top. Confirm the "not reviewed" list is present.
2. Pick three statements in the Web UI and deployment sections and confirm each against the file it names.
3. Run `node tests/check-pcx-s1-tech-stack.js`. Expect 24 passed.
