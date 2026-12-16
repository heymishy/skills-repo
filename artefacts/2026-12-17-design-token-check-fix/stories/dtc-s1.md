## Story: The design colour check fails only on colours a change adds

**Story ID:** dtc-s1
**Track:** short

## User Story

As a **platform owner**,
I want to **have the design colour check judge only the colours a change adds**,
So that **a user interface story is stopped for its own off-palette colours and not for ones already there**.

## Benefit Linkage

**Metric moved:** Metric: design token failures on a story that added no off-palette colour. Today it is every story that changes `html-shell.js`, `server.js` or `journey.js`; the target is none.
**How:** The check compares the file with its base version and skips issue numbers in comments.

## Architecture Constraints

- Plain Node.js with no new dependency.
- Git is called without a shell, and the base ref is validated (mandatory security constraint).
- ADR-011 (architecture decision record 11): the change to a governance script and a skill has this story.
- Platform change policy: `scripts/` and `skills/` change by pull request only.

## Dependencies

- **Upstream:** None
- **Downstream:** gac-s2 and gac-s3 definition of ready

## Acceptance Criteria

**AC1:** Given a file whose off-palette colour is already in the base version, When the check runs with `--base <ref>`, Then it exits 0 and states how many existing off-palette colours it did not count.

**AC2:** Given a change that adds an off-palette colour, either a new value or one more use of an existing one, When the check runs with `--base <ref>`, Then it exits 1 and names the value.

**AC3:** Given a file that does not exist in the base ref, When the check runs with `--base <ref>`, Then every off-palette colour in it fails.

**AC4:** Given a comment line holding an issue number such as `#1141`, When the check runs, Then it is not reported, and the same text used as a colour in code is still reported.

**AC5:** Given a base ref that does not exist or starts with a dash, When the check runs, Then it exits 1 with a message and never reports a pass.

**AC6:** Given no `--base`, When the check runs, Then it reports as it does today apart from AC4, and the existing tests for the check pass.

**AC7:** Given the definition of ready skill, When its design token block is read, Then it says to run the check with `--base origin/master` and to run it again before the pull request is opened.

## Out of Scope

- Fixing or recolouring any existing screen.
- Adding or changing a colour in `DESIGN.md`.
- Making the check run in CI (continuous integration).

## NFRs

- **Security:** No ref or file name reaches a shell.
- **Performance:** Under 5 seconds for one file.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable
