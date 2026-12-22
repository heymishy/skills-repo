# Manual 768 pixel structural review: one checklist for the gates audit pages

**Written:** 2026-12-22, for the engineering lead's own review. **Source:** the verification scripts of gac-s5a, gac-s5b, gac-s9a, gac-s11a, gac-s11b, gac-s13, gac-s18d and gac-s20, and `artefacts/2026-09-18-design-system-adoption/reference/DESIGN.md` (its 768 pixel rule: from 769 pixels up the pages use their wide layout; at 768 and below they stack). Each story's automated browser spec already checks geometry at 320, 767, 768 and 1024 pixels on Windows locally and in CI; this review is the human check of how the pages look and read, which the specs cannot judge.

## How to do it once for everything

1. Open the staging site (merges to master deploy to staging; production is never touched by this review) and sign in. Open the gates view for a product that has a connected repository (the product named "gac smoke test (safe to delete)" and its throwaway repository can be used).
2. Use the browser's responsive mode, or resize the window, and look at each page below at these widths: **390** (phone), **768**, **769**, **1024** and **1100 or wider**. Reload after each resize.
3. For every page ask the same four things: no sideways scrolling; no word or state phrase cut off; the stages, rows and labels stay in order and each value has its label when stacked; at 769 and wider the wide layout shows, at 768 and below the stacked one.
4. Record a pass, or what you saw, in the "Result" column of the story's own verification script (each has a `Result: [ ] Pass [ ] Fail` line and a Notes line), or tell me and I will record it.

## The pages

| Story | Where to look | Set up first | Look especially for |
|---|---|---|---|
| gac-s20 | `/gates/results` (link "Recorded check results" on the gates view) | Some recorded results; confirm a confirmed stage has been run on staging | Desktop: a table; at 768 and below each result is stacked with its label before the value, the header row hidden; the hash wraps. Scenario 10 of its script. |
| gac-s5a | `/gates/work/<journeyId>` for one of your journeys | A journey with a few confirmed stages | At 768 and 769: the stages in order, no state phrase cut off, no sideways scroll. Scenario 8. |
| gac-s5b | The same work page, plus `?gate=<gate name>` and the diagram | The same journey | At 1100 and wider the wide picture; below, the vertical track. **Known to check by eye (review finding L1):** in the dense wide inner loop a few marks sit across dashed connectors or box edges, for example "Passed, checks not recorded" under Verify and "Not part of the web journey" under Build. Each mark has its own filled box, so it stays readable; say whether you find it acceptable. Also the link in the stage screens' navigator bars. Scenario 5. |
| gac-s13 | The gates view settings area, block "Declared by your organisation" and a "Declared guard: <name>" line under a stage | In a throwaway repository add a version 2 rule file declaring two CI jobs, one with `guards`; refresh in the gates view; remove the file afterwards | A table at 768 and wider, stacked below; every row says `declared`; nothing overflows. Scenario 7. |
| gac-s18d | The same area, block of the organisation's added checks | A version 2 rule file with two added checks and one entry with a mistyped check type; refresh | The two checks listed as `org-check:<name>`; the mistyped entry shown once under "Rejected entries"; the two fixed sentences (the second: `A check marked "not judged" did not run when the stage was confirmed, and it does not block, even if its mode is block.`); nothing overflows. |
| gac-s11a | `/gates/rules/check` (link "Check a proposed rule file" in the settings block) | A valid rule file text to paste (one that raises a minimum) and one below a platform floor | The three columns and the sentence at wide widths; stacked at 768 and below; the textarea and the result do not overflow. Then check nothing appeared in the repository's pull requests or commits. |
| gac-s11b | The gates view block listing proposed pull requests | A product whose repository has an open pull request that changes `governance/tenant-rules.json` (or accept the "could not be read" message); **this also needs your real token against GitHub (verification scenario 9, once)** | Up to ten long rows at 768 and below; the owner's wording "merged by the person who proposed it, with no approval recorded" where it applies; the sentence that the platform enforces nothing. |
| gac-s9a | The gate panel for an AI gate (`review-ai`, `definition-of-ready-ai`) | None: **the live results and labels files are empty, so the panel still reads "Not measured" and the new table cannot appear on staging until a real evaluation run (gac-s8c) exists** | Today you can only check that the panel still looks right and reads "Not measured" at every width. The table's own geometry (a full-width block after the three columns, stacked blocks at 768 and below, long model names wrapping) is tested on a fixture page; it needs your eye once real results exist. Scenario 7. |

## What is not covered by this checklist

A screen reader pass (gac-s5b, gac-s9a and the other tables: caption or heading, `th scope`, `display: block` cells below 769 pixels drop table semantics for some screen readers), and a Linux or CI browser run beyond the pull request checks. Neither has been done.
