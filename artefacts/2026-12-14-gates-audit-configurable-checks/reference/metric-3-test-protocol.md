# Metric 3 test protocol and answer key (draft for the owner's review)

**Status:** Draft, written 2026-12-17 by Claude Code. Nobody has been tested. The key was drafted from the repository's files and has not been checked by a second person; the owner should read it, correct it and date it before the first test.

**What it measures:** whether a person who did not build or specify the gates view can answer five fixed questions unaided (Metric 3 in `benefit-metric.md`). Target: at least 4 of 5 correct for at least 4 of 5 people. Minimum: 3 of 5 for at least 3 of 5, with at least one person from outside engineering.

## Two runs, not one

1. **Baseline (before anyone sees the diagram).** Each person gets only today's files (`.github/governance-gates.yml`, `src/enforcement/gate-map.js`, `skills/*/EVAL.md`, `workspace/experiments/EXPERIMENTS-SUMMARY.md`) and 20 minutes. Use at least three people. This is the "before" score and cannot be recovered once they have seen the view.
2. **With the view.** Same questions, shown the page cold. The page built so far (gac-s2) shows the loops, which gates are code or AI, and where enforcement stops. It does not yet show organisation settings (questions 2 and 5), reliability or evaluation dates (questions 3 and 4); those arrive with the gate detail panel and epics 3 and 4. A run now would honestly score 1 and part of 4.

## People

At least five in all: at least two engineers who are sceptical of AI in delivery, at least one from outside engineering, none of whom built or specified this. Record each person's score with the date and keep the answers.

## The five questions (ask exactly these, with no hints)

1. Which of the platform's checks are decided by code every time, and which by an AI model's judgement?
2. How is the definition of ready gate set up for your organisation, compared with the platform default?
3. How reliable is the AI-judged review check, and when was that last measured?
4. Which checks have no current evidence behind them?
5. What can your organisation change about the checks, and what can't it change?

## Answer key (today's sources)

1. **Code:** the seven gated stages in `gate-map.js` (discovery approved, benefit metric active, definition complete, test plan complete, dor signed off, branch complete, definition of done) and the trace and assurance checks in CI. **AI judgement:** the review categories, the definition of ready hard blocks that no code checks (all but H1 to H9), and the rubric dimensions scored in the evaluations. A good answer notes that some gates read only a recorded status. *Correct:* names code for the gated stages and a model for the review and rubric checks.
2. There is no organisation-level setting. Only the platform default exists, in the code and skill files. *Correct:* says it can't be configured per organisation today, or that the default is the only version.
3. The review check (EXP-006, May to June 2026): the cheaper model found every planted serious defect (rate 1.00) with no false alarms in 20 of 20 runs. It was scored by a second AI, and that scorer has not been compared with people. The result is about six months old. *Correct:* gives a figure and a month, and says it is old or only AI-scored.
4. Only seven skills have a rubric (`skills/*/EVAL.md`); the rest have no evaluation. Every result is about six months old. The list of checks is itself incomplete. *Correct:* names skills without a rubric, or says none are current.
5. Nothing today: organisations can't edit checks, and the platform's minimums can't be lowered. *Correct:* says nothing can be changed yet, or that the floors are fixed.

## Scoring

One point per question: correct, or correct and says what it rests on, scored against the key. A question most people miss is a fault in the sources or the view, not in the people. Save the answers, the score and the date.
