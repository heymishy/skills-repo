# Story pcx-s4: the constraints say what they mean and match how they are enforced

**Track:** Short-track (documentation)
**Complexity:** 2
**Scope stability:** Unstable (depends on decisions D1 and D3 in `decisions.md`)

As a reader checking a design against `product/constraints.md`,
I want each constraint to match how it is enforced,
So that a constraint cannot be read as stronger or weaker than it is.

## Problem

- Constraint 9 says design-system compliance is a hard block for stories with a design-system tag. `CLAUDE.md` says the flag (`hasDesignSystemTrack`) is opt-in per story and not automatic, so a story that changes a screen can avoid the block silently.
- Constraint 11 ("no persistent agent runtime dependency"), the roadmap's "does not host a persistent agent runtime" and the tech-stack's "no hosted service" read as contradicting the hosted web product, unless "agent runtime" is defined narrowly.
- Constraint 8 says design artefacts are referenced, not embedded, and does not say where a generated mock-up lives.
- Constraint 10 (changed 2026-12-06) has no companion limit on how generated HTML is shown, or what the generating step may do.
- Tenant isolation, a hard limit for the hosted product (ADR-025), is not a constraint.

## Acceptance criteria

- **AC1 (Acceptance Criterion 1):** Given decision D3, then constraint 9 states how a screen-changing story is brought under the design-system check (default on for UI work with a logged opt-out, or as decided), and `CLAUDE.md`'s description of the flag is consistent with it.
- **AC2:** Given decision D1, then constraint 11 says what "agent runtime" means and states that the hosted web product is a deliberate part of the platform, and the roadmap, tech-stack and mission wording match it.
- **AC3:** Given constraint 8, then it states that generated mock-ups are saved in the feature's own artefact folder, and that skill instruction files still embed no design content.
- **AC4:** Given constraint 10, then a new constraint states that generated HTML is shown only in a sandboxed frame under a no-network content security policy and that the generating step is read-only, citing `artefacts/2026-12-06-design-mockup-generation/spikes/`.
- **AC5:** Given decision D1, then tenant isolation is either added as a constraint citing ADR-025 or the story records why not.
- **AC6:** Given any changed constraint, then `.github/context.yml` and `CLAUDE.md` are checked for statements that no longer agree, and the differences are fixed or listed.

## Out of scope

Weakening any existing constraint. Changing how the design-system check is implemented (that is a code story, raised from D3 if needed).

## Benefit linkage

Accuracy of product context that `/discovery` and `/definition` read, and benefit metric 1 of `2026-12-06-design-mockup-generation` (the interface judged against comparable products).

## Architecture constraints

Documentation. Edits to `CLAUDE.md` are behavioural changes to a governed file, so they go through a pull request with this chain.

## Non-functional requirements

Do not hard-wrap prose.
