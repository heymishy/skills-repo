# Implementation review: gac-s10c4a (organisation settings, rejections, note, notices and last recorded hash on the gates view)

**Reviewer:** an independent agent that did not write the code, at commit ce57e6657. **Date:** 2026-12-21. **Verdict:** PASS, no HIGH or MEDIUM finding.

## What was checked

The story's acceptance criteria (AC1 to AC14 including AC1b, AC3b, AC8b, AC8c, AC8d), the owner decisions D1 to D4, C2, B1, E2 and E3, the builder contract, escaping of all file-derived text, tenant isolation and exactly one resolver call per page, the hash line rules, the markup hooks, the CSS (design tokens only, 768 pixel behaviour, labels clipped not removed, no CSS content), ADR-013 (architecture decision record 13: the module computes no rule and no hash) and the two small edits to merged test files. Story test 47 of 47, `check-gac-s2-gates-view` 50 of 50, `check-gac-s10b2b1-gates-view-notices` 51 of 51, design token check passes on both changed files.

## Mutation checks

86 mutations of the production code, one at a time, each followed by the story test and a restore of that exact file with `git checkout -- <file>`; 73 were caught. 13 survived; none was a defect in the code. They were defensive or layout-only behaviours that no test pinned.

## Findings (all LOW) and how each was answered

| Finding | Answer |
|---|---|
| Escaping of the hash, the time, the platform fault text and the row values not pinned | Test R1 added |
| Lists, note and notices must not show outside the state `file` (defensive) | Test R2 added |
| Guards for a missing resolver hash, non-object rejections, a non-numeric minimum and an empty fault text not pinned | Test R3 added |
| The settings styles not asserted to be in the page; the 768 pixel and clip rules not asserted | Test R4 added (the clip rule is asserted inside the wide media block, after a re-run showed the first version of the assertion let a clip removal survive) |
| A hash seam answering `undefined` for a product not pinned | Test R5 added |
| The platform seam throwing not tested | Test R6 added |

## Re-run of the surviving mutations against the new tests

All 14 surviving mutation variants that were re-run (hash line escape, fault text escape, row value escapes for both columns, lists outside state `file`, the resolver hash guard, the rejection filter, the finite number guard, the empty fault text filter, the breakpoint, the clip-path removal, the style block omission, the `undefined` to `null` coercion, the platform seam fallback) are now caught (R1 to R6). The story test is 53 of 53.

## Notes

The two exact platform fault sentences belong to the sibling story gac-s10c4b; this story renders `Platform fault: <notice text>.`, which gives the two sentences the test plan quotes (T16). The layout (one row at 1024 pixels, stacked at 768 and below, no sideways overflow) is verified by gac-s10c4b's browser test, not here.
