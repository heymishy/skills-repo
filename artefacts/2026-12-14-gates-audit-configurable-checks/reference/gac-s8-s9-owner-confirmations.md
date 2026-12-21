# Owner confirmations: gac-s8 and gac-s9 readiness (2026-12-22)

Each item has a recommendation. None is answered yet; nothing here is a sign-off.

## gac-s8a

- O2: results store as an append-only file in `governance/` (recommended) rather than a database table like gac-s4.
- O4: the pass mark 0.7 and 3 trials (recommended: accept; both are stored on every result so a later change is visible).
- O5: which model each skill is run on; the sweep script routes only five skills (discovery on sonnet, definition, review, test plan and definition of ready on haiku). Recommended: use those, and haiku for implementation plan and definition of done, until you say otherwise; it changes the estimate and what counts as the current model.

## gac-s8b

- O3: the runnable set. By the placeholder test the first real run covers discovery, definition and implementation plan only; review, test plan, definition of ready and definition of done cannot be run unattended until a later story supplies their inputs. Recommended: accept the narrower first run now, because the real run then costs less and tells you the real per-case cost, and decide the later widening story from its result.

## gac-s9b

- O1: where a person records labels. The smallest honest version is a terminal command that shows one output at a time without the judge verdict and saves pass or fail with the labeller's typed name and date (this story). It needs NO new input screen. A web screen would be a separate, larger story (new route, role rules, protected form, design system and 768 pixel rule). Recommended: the command, because 30 labels are given once by one or two named people and the file is the same if a screen is added later. The cost: the name is typed, not a sign-in; the pull request commit is the second record of who labelled.

## gac-s9a

- O6: the gate headline words `Measured`, `Uncovered` and `Not measured` (recommended: accept).
- O7: B2 classification: geometry assertions as the automated visual test, at 320 only the panel container (recommended: accept, as accepted for gac-s10c4b).
- The manual structural review of the markup against the 768 pixel rule of DESIGN.md is yours (verification script scenario 7).

## gac-s8c

- O8: when to run it, and who checks the price table (recommended: after gac-s8b is merged, you or a person you name checks the prices first).
