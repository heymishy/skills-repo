I have enough to draft most of this discovery. Before I write it up, I need to check one date and then get the scope boundary.

**1. The FCA review timing.** Today is 30 December 2026, so "Q4" is either the quarter ending today or Q4 2027. Which one is it? If the review is in the next few weeks, the MVP needs to be scoped for a much shorter window, and I'll note that in the Why now section.

**2. What's explicitly out of scope?** I need at least two items. For example, does this cover card payments and bank transfers, or only cash equivalents? Does it include automated blocking of transactions, or only alerting? Does it cover historical backfill or only live transactions? Naming these now also gives `/review` a clear boundary to check stories against.

Once you answer, I'll draft the artefact sections and then ask for:
- The data source for the 18-hour baseline. This is needed to measure the success indicator.
- The contributor names and roles for attribution.
- A feature slug, using the `YYYY-MM-DD-[slug]` convention.