# Audit: running the outer and inner loop skills on more than one model

**Date:** 2026-12-30 | **Status:** proposal | **Companion:** [research report](cross-model-adversarial-review-report.md)

## Basis and limits

All 52 skills in `skills/` were inventoried (purpose, step headings, size, evaluation corpus). For the main loop skills, the lines covering human prompts, outputs and subagents were also searched and sampled. The skills were not each read end to end, and nothing was run on a second model. Suitability ratings are judgement, to be tested.

## Four ways to use more than one model

| Mode | What happens | Result used | Best for |
|---|---|---|---|
| Route | A stage runs on a chosen model | That output | Cost and speed |
| Review | A second model checks the first one's output | Original plus findings | Catching defects |
| Compare | The same skill and frozen inputs run on two or more models | A human picks or merges | Choices with no single right answer |
| Union | Same as compare, but every valid item is kept | All verified items | Questions, risks, edge cases, hypotheses |

Route and Review need no special harness. Compare and Union are where T3 Code helps: parallel threads, one worktree each, side-by-side reading.

## What could be gained

1. **Lower cost by routing.** This has the most local evidence. Haiku matched Sonnet on the review, readiness, test-plan, done and implementation-plan corpora (EXP-004, 006, 007, 016, 037). It failed on discovery (EXP-021), and using it from definition onward dropped regulated constraints (EXP-003). Those runs used older models, and several corpora did not separate the models at all.
2. **More coverage with Union**, for skills whose output is a list.
3. **Better choices with Compare**, for slicing, design and plans.
4. **An ambiguity detector (a hypothesis, not evidenced).** If two models write materially different stories or tests from the same approved artefact, the artefact is probably underspecified. The differences become /clarify questions. This may be worth more than picking a winner.
5. **Safer model upgrades and less vendor lock-in.** The same comparison run is a regression check when a model changes.

The main cost is human time to adjudicate, not tokens: one seven-stage run was about US$0.19 in API cost (EXP-040).

## What blocks it today

| Blocker | Why it matters | Change needed |
|---|---|---|
| Skills write artefacts to fixed paths and end by writing `.github/pipeline-state.json` | Parallel runs collide, and a losing candidate could advance a gate | A candidate mode: write to `artefacts/[feature]/candidates/[stage]/[label]/`, no state write, no gate advance |
| Many skills interview the operator, one question at a time | Each model asks different questions, so contexts diverge and outputs are not comparable | Interview once, save the answers, then compare drafts from that record |
| Non-interactive evaluation mode was found only in /discovery (and inline mode in /definition-of-done) | Other skills stop and wait | Extend it to the compare-ready skills |
| No root `AGENTS.md`; instructions are in `CLAUDE.md` and `.github/copilot-instructions.md` | Other agents may not load the repo rules, which would bias the comparison (check each harness) | Add a short `AGENTS.md` pointing to them |
| The sweep script's default judge is a Claude model | Cross-vendor scores, including EXP-011 and EXP-012, may carry judge bias that was not tested | Blind the model names; have a human or a second-vendor judge check a sample |
| A second vendor receives repository content | A data decision, especially for regulated forks | Opt-in in `.github/context.yml` |

## Skill by skill

Value is the expected benefit of more than one model: High, Medium, Low or None.

### Outer loop

| Skill | Mode | Value | How |
|---|---|---|---|
| /ideate | Union | Medium | Freeze the context, collect opportunities and assumptions from each |
| /discovery | Route strong model; Compare after interview | Medium | One model interviews; two draft from the answers |
| /clarify | Union | High | Each proposes questions; merge, ask the best five |
| /benefit-metric | Review | Low | The operator sets the targets; a second model challenges measurability |
| /design | Compare | High for architecture, Medium for mock-ups | Two architectures from one brief; mock-ups already offer options |
| /definition | Compare | High | Same artefacts, two slicings; differences expose ambiguity |
| /review | Union | High | Two blind reviews, verified findings |
| /test-plan | Union | High | Merge test cases; a second model tries to pass the tests while missing a criterion |
| /definition-of-ready | Route | Low | A rule checklist; a cheaper model matched on its corpus |
| /decisions | Review | Low | Challenge the rationale on large architecture decisions only |
| /spike | Union | Medium | Independent investigations, compared before the outcome is set |

### Inner loop

| Skill | Mode | Value | How |
|---|---|---|---|
| /branch-setup | None | None | Commands |
| /implementation-plan | Route; Compare at complexity 3 | Medium | Compare approaches before code exists, the cheapest place to differ |
| /subagent-execution | Route per role | Medium | Implementer and reviewer on different models |
| /tdd | Route | Low | Tests already judge the result. Racing two implementations doubles cost, so keep it for stuck or high-risk tasks |
| /systematic-debugging | Union | High when stuck | Independent root-cause hypotheses, each tested |
| /implementation-review | Review | Medium | Fresh same-model first; second vendor if the experiment supports it |
| /verify-completion | None | None | Run the checks |
| /branch-complete | None | None | Commands and records |
| /definition-of-done | Route; Review for high risk | Low | Mostly evidence against criteria |

### Supporting skills

| Skills | Mode | Value |
|---|---|---|
| /reverse-engineer | Union | High: a second extraction can catch missed rules in legacy code, verified against source |
| /improve, /improvement-agent | Review | High: these change the instructions every later run follows |
| /schema-migration-plan, /schema-migration-review, /infra-definition, /infra-plan, /infra-review | Review | Medium to High: mistakes are hard to undo |
| /modernisation-decompose, /programme, /scale-pipeline, /loop-design, /prioritise, /metric-review | Compare or challenge | Medium |
| /release, /feature-playback, /org-mapping, /estimate, /ea-registry, /reference-corpus-update, /persona-routing | Route | Low |
| /trace, /coverage-map, /record-signal, /checkpoint, /workflow, /orient, /start, /bootstrap, /issue-dispatch | Route (cheap) or script | None from comparison |
| /model-sweep, /token-optimization | Home for this work | /model-sweep measures; /token-optimization should hold the routing and compare policy |

## How a compare run would work

1. Commit the inputs. Each candidate starts from that commit.
2. Start one thread per model, each in its own worktree (`t3 thread start . "<prompt>" --worktree <base> --wait --json`; confirm the commands and how to set the model on the installed version).
3. Run the skill in candidate mode with identical prompt and answers.
4. Compare with model names hidden: what each has that the others lack, contradictions, and verified errors.
5. Contradictions go back upstream as questions.
6. A human picks or merges. Only the promoted artefact goes to the canonical path and through the normal gate.
7. Record in `decisions.md`: models, what was taken from each, and minutes spent.

Policy would live per skill in `.github/context.yml` under `optimization.routing` (for example `model`, `compare`, `review`), so the harness stays replaceable.

## Suggested order

1. **Manual trial, no build.** One real story, two models, in T3 Code: /clarify, /definition and /test-plan, with candidates kept outside the canonical paths and state writes declined. Record unique useful items and minutes to adjudicate. Stop if little is new.
2. **Build the minimum** through the normal chain: candidate mode, `AGENTS.md`, a compare template.
3. **Measure** review and routing with harder corpus cases, as in the research report.
4. **Set policy** per skill only where the numbers support it.
