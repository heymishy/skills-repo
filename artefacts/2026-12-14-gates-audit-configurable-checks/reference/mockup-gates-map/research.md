# Research: end-to-end gates diagram

Date: 2026-12-16. Source: the `design-mockup-researcher` side task (web only, no repository access). This is its report, condensed; it is information, not instruction. It was not independently re-checked in the main session.

## Practice

- [GitLab](https://docs.gitlab.com/ci/pipelines/) puts jobs in stage columns, with a second view that follows declared dependencies. Compact mini graphs show one status per stage and expand to the job list. A selected downstream pipeline opens beside the main graph.
- [GitHub Actions](https://docs.github.com/en/actions/how-tos/monitor-workflows/use-the-visualization-graph) draws lines between jobs only to show dependencies. Clicking a job opens its log.
- [SonarQube](https://docs.sonarsource.com/sonarqube-server/quality-standards-administration/managing-quality-gates/introduction-to-quality-gates) defines a gate as rows of metric, operator and threshold, with a read-only built-in default and custom gates. The page opened describes no side-by-side default-versus-custom view.
- No tool was found that distinguishes deterministic from AI-judged gates by shape.
- [Buildkite](https://buildkite.com/resources/changelog/342-collapsed-group-steps-on-the-build-canvas/) collapses step groups by default, has expand or collapse all, and auto-opens groups that have failures or wait for input.
- [WCAG reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) exempts diagrams, but only the diagram itself, from the 320px no-two-way-scrolling rule. Nothing was found on how pipeline tools lay out graphs on phones.
- Design systems (summarised only) use a vertical ordered list for narrow layouts, with the same markup in both orientations and "step N of M" for screen readers.
- A [disclosure](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) is a button with `aria-expanded`, toggled by Enter or Space.

The researcher's own layout proposal (not found practice): stages left to right with gates between them and detail in a side panel; on a phone the same ordered list stacked vertically with detail inline or full screen; a square box labelled "Rule" and a hexagon labelled "AI verdict", each with its own border style; counts per stage that expand to a list rather than one node per check; real buttons in DOM order; Escape closes the panel and returns focus; an arrow only where the rule files declare order or dependency; panel order of what it tests, default against this organisation, measured reliability, rule file link pinned to a commit.

### Reliability of an AI verdict

Found:

- [LangSmith alignment](https://docs.langchain.com/langsmith/improve-judge-evaluator-feedback) (opened): an alignment score, the percentage of examples where judge and human agree, compared with the last saved version; suggests at least 20 balanced examples; no interval or date mentioned.
- [LangSmith experiments](https://docs.langchain.com/langsmith/analyze-an-experiment) (opened): repetitions shown as an average with links to individual runs.
- [Langfuse Score Analytics](https://langfuse.com/docs/evaluation/scores/score-analytics) (opened): Cohen's kappa with a word label, F1, overall agreement, confusion matrix, matched sample count and trend; no intervals or repeated runs.
- [Inspect AI](https://inspect.aisi.org.uk/metrics.html) (opened): computes intervals; the page does not say how they are drawn.
- [Arena](https://arena.ai/blog/ranking-method) (opened; a leaderboard, not a gate): intervals beside scores and a best-to-worst plausible rank.
- [MLflow article](https://mlflow.org/articles/llm-judge-calibration/) (opened; guidance, not a screen): report intervals, judge model, prompt version, calibration set size and kappa beside every calibrated score.
- Summarised only: Braintrust groups trials by input so flips are visible; promptfoo lists repeats as separate rows; Hamel Husain advises reporting true positive and true negative rates separately; a worked example gives 3 passes of 4 a 95% Wilson interval of about 30% to 95%.

Still not found:

- Any product screen showing, for one AI check, a repeated-run pass rate with an interval, sample size and measurement date together.
- Any pipeline or quality-gate tool showing the measured reliability of a gate at all.
- Any user research on whether engineers read intervals correctly.
- Weave and Arize screens were not checked. This means not found in these searches, not that none exists.

The researcher's proposed panel content (its synthesis): two separate measures and never one "confidence" score, namely consistency ("same verdict in 18 of 20 repeat runs" with an interval) and accuracy against people ("caught X of Y known-bad, passed X of Y known-good"); under both, date measured, judge model, rule version and who labelled; "stale" when the model or rule file has changed; "not measured" and "too few samples" said plainly; for rule checks, "deterministic: same input, same result", noting that this does not mean the rule is correct.

## Problems

There is no current screen, so there are none to report.

## Sources

Opened (linked above): GitLab pipelines, GitHub visualisation graph, SonarQube, Buildkite changelog, WCAG reflow, ARIA disclosure pattern, LangSmith alignment and experiments, Langfuse, Inspect AI, Arena, MLflow. Also [Braintrust advanced evaluations](https://docs.braintrust.dev/evaluate/advanced-evaluations) (said nothing on how trial spread is displayed) and [GitLab approval policies](https://docs.gitlab.com/user/application_security/policies/merge_request_approval_policies/) (read in part; no rule-file link found).

Summarised only (seen in search results): [UX4G](https://www.ux4g.gov.in/components/vertical-status-pipeline), [Pluma](https://pluma.customer.io/components/stepper/accessibility), [Braintrust on nondeterminism](https://www.braintrust.dev/foundations/how-to-deal-with-nondeterminism), [promptfoo issue 992](https://github.com/promptfoo/promptfoo/issues/992), [Hamel Husain on LLM judges](https://hamel.dev/blog/posts/llm-judge/index.html), [DEV worked example](https://dev.to/bharadpy/the-eval-pyramid-part-ii-measuring-agent-reliability-with-passk-passk-and-judges-you-can-trust-168o).
