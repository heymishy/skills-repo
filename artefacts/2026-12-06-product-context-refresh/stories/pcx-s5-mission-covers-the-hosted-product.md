# Story pcx-s5: the mission covers the hosted product and the current reactive-work status

**Track:** Short-track (documentation)
**Complexity:** 1
**Scope stability:** Stable once decision D1 is taken

As `/discovery` and `/clarify`, which read the mission to frame the problem,
I want it to cover the hosted product and the current state of the reactive-work features,
So that features for the hosted product are framed against the real purpose.

## Problem

The five original success outcomes are about adopting the framework. None covers the hosted product, a team using it with real data, or tenant isolation. There is no persona for a hosted-product customer or tenant admin, and the solo engineer or small team (the audience set for the design work) is not named. The reactive-work section says its initiatives are "going into discovery" and lists four; five features are now at definition-of-ready, and `deferred-decision-follow-through` is not listed.

## Acceptance criteria

- **AC1 (Acceptance Criterion 1):** Given decision D1, then the mission states that the hosted product is part of what the platform is, and adds a success outcome for it that is observable (a team using the hosted product with its data isolated from other teams).
- **AC2:** Given the personas, then the solo engineer or small product team and the hosted-product customer or tenant admin are named, each with what they do.
- **AC3:** Given the reactive-work section, then each of its features is listed with its slug and current stage from `pipeline-state.json`, including `deferred-decision-follow-through`, and the "going into discovery" wording is corrected.
- **AC4:** Given outcome 6 (added 2026-12-06), then it is kept as written, unless the operator changes it.

## Out of scope

Changing the framework's purpose. Rewriting sections not named above.

## Benefit linkage

Accuracy of product context read by `/discovery`, `/clarify` and `/benefit-metric`.

## Architecture constraints

Documentation only.

## Non-functional requirements

Do not hard-wrap prose.
