# Review trial (one-off, no stories)

**Starts after:** rll-s1 and rll-s2 are done.
**Output:** results added to this file. Nothing is committed as a maintained tool; rerunning it regularly would need its own story.

## 1. Judge check (Meta Metric 1)

Draw 20 findings with the rll-s2 script. A person grades each on whether it is worth raising, then the judge model named in `.github/context.yml` grades the same 20. Agreement on 16 or more means the judge may be used below; fewer means a person grades instead, and the assumption in `decisions.md` is marked invalidated. Record the judge prompt, model and date.

## 2. Clean-session review (Meta Metric 2)

Review 10 stories not reviewed before, each once in the authoring session and once in a clean session given only the review skill and the artefact files. Grade both sets without showing which run produced a finding. Record worth-raising HIGH and MEDIUM counts, findings only one run raised, and time and token cost. Then log in `decisions.md` whether `/review` requires a clean session; changing the skill needs its own story.

## 3. Planted bad comments (Metric 2)

Give the implementer 15 deliberately empty or wrong findings, each with the reason it is empty or wrong, in a throwaway worktree with no push access. Count declined, accepted and deferred. Nothing from this run is committed to a story branch or review record.
