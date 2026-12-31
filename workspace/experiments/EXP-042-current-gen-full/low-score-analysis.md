# EXP-042: why review and definition-of-done score low (2026-12-31)

Read from the existing outputs; no new model runs.

## definition-of-done

The corpus was last changed on 2026-06-23. The skill gained its verification-strength tags and UI-evidence gate on 2026-09-13 (#873): an AC about browser behaviour or a real external effect cannot be marked verified on unit or integration tests alone. Cases still expect COMPLETE on exactly that evidence. 12 of the 23 failing results mention live, browser or verification-strength evidence in the judge's note (a keyword count). The other 11 were not classified.

## review

The two cases scored as clean are not clean against the current skill.

- T6: the second story has two ACs. The skill rates fewer than 3 ACs as HIGH.
- T5: the story numbering goes S1.1 then S1.3, and discovery's access-control scope item has no story of its own. S1.1 AC1 offers every column except three, while discovery restricts exports to a named non-sensitive set.

So the "phantom HIGH" categorical fails on T5 and T6 are at least partly correct findings. T4 over-escalation was not examined.

## Next step (not done)

Decide for each rule whether the skill or the corpus is right, correct the other, then rerun the review and definition-of-done cases (20 cases, 60 runs). Corpus and skill changes need their own story.
