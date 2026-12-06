# Story pcx-s1: the tech stack file describes the platform as it is

**Track:** Short-track (documentation)
**Complexity:** 2
**Scope stability:** Stable

As the next skill run that reads `product/tech-stack.md` (`/definition` does),
I want the file to describe the platform as it is,
So that story architecture and non-functional defaults start from true statements.

## Problem

`product/tech-stack.md` was last updated on 2026-05-14 and now states things the repository contradicts. It says "no hosted service", "zero new npm dependencies" and "no persistence, state lives in a `Map`". The repository has 11 runtime dependencies (including `pg`, `@upstash/redis`, `stripe`, `passport`, `bcrypt`, `posthog-node`, `resend`), Postgres pools wired in `src/web-ui/server.js`, and a hosted production and staging deployment. The file's layout shows `skills/core/*.md` and "41 skills", where the real layout is `skills/<name>/SKILL.md` with 52 folders, and templates are in `templates/`. The Web UI section lists about 6 routes where `src/web-ui/routes/` has 41 files.

## Acceptance criteria

- **AC1 (Acceptance Criterion 1):** Given the file, then it contains none of the claims "no hosted service", "zero new npm dependencies" or "no persistence" in their old sense, and where a limit still holds (for example "no persistent agent runtime") it says exactly what it limits.
- **AC2:** Given `package.json`, then every runtime dependency is listed in the file with the reason it exists, and a check script fails if a runtime dependency is missing from the file.
- **AC3:** Given the `skills/` folder, then the repository layout section matches the real layout (`skills/<name>/SKILL.md`, `templates/`), and the skill count equals the number of folders containing a `SKILL.md`. A check script fails if they differ.
- **AC4:** Given `src/web-ui/routes/`, then the Web UI section describes the layers that exist (authentication, billing, tenants and roles, products, journeys, playback capture, admin) without claiming to list every route, and names where the authoritative list is.
- **AC5:** Given the file, then its "Last updated" line carries today's date and a changelog row, and the deployment shape (hosted web service, Postgres, Redis, Stripe, PostHog, email) is described, with the source of each claim in `package.json` or the repository.
- **AC6:** Given the E2E section, then it matches `playwright.config.js` and the current continuous integration (CI) workflow, or is marked "not reviewed" with a reason. Do not guess.

## Out of scope

Rewriting the architectural framing for a new audience. Adding new architecture decisions (those go in the guardrails register). The decision on how "no persistent agent runtime" is worded (see `decisions.md`, D1), which this story applies once taken.

## Benefit linkage

Accuracy of product context that `/definition` reads (`CLAUDE.md`, "Product context files").

## Architecture constraints

Documentation and one check script under `tests/`. No change to `src/`. Statements must be traceable to a file in the repository.

## Non-functional requirements

Do not hard-wrap prose. Expand abbreviations on first use.
