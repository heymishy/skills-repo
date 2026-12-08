# Spike brief: What the web UI needs to run the design step well

**Date:** 2026-12-08
**Requested by:** the operator ("do that spike"), with the added aim of best-in-class customer experience (CX) and user experience (UX) for this feature
**Parent discovery:** `artefacts/2026-12-06-design-mockup-generation/discovery.md`

## Question

1. What must be built or changed for the web UI to run the design step (read the user's screen code, research the web, draw options, revise one, show them and save the approval)?
2. What would make that experience best in class for the two people the discovery names, a solo engineer without a designer and a small product team?

## Blocking

The test plans for dmg-s9 (sandboxed preview pane) and dmg-s13 (preview at real width), and possibly the scope of epic 3.

## Type and scope

Technical feasibility and design decision. Thorough: up to 10 steps.

## Done condition

- Each capability the design step needs is marked as already there, partly there or missing in the web UI, with the file that shows it.
- Where something is missing, at least two ways to provide it are compared and one is recommended.
- UX practice is drawn from named, cited sources, not from memory.
- A clickable mock-up of the recommended experience that the operator can open.
- A verdict of PROCEED, REDESIGN or DEFER, with the stories it adds or changes.

## Out of scope

- Building any of it.
- Calling a paid model API with the platform's key.
- Redesigning other web UI screens.
- Safari and Firefox testing of the sandbox.

## Discovery uncertainties this touches

Whether the full first pass is affordable in credits; whether reading code alone captures a screen; whether options differ in substance; single screens not closing a gap that is partly about flow.
