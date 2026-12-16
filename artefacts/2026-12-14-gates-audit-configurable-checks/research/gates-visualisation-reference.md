# Reference: visualising an end-to-end governed delivery process

Feature: `2026-12-14-gates-audit-configurable-checks`. Gathered 2026-12-16 from five web searches. These are search-result summaries: the full pages were not read, and the vendor pages are marketing, not independent evaluation. Treat every point as a lead to verify before the diagram is designed.

## What mature pipeline tools do

- **Stages as columns, jobs grouped under each.** GitLab's early pipeline graph drew it this way and distinguished stages that contain jobs from empty ones. [GitLab visualisation of the CI file](https://gitlab.com/gitlab-org/gitlab/-/issues/241722)
- **A compact graph beside a full one.** GitLab's design system has a mini pipeline graph for monitoring a run and moving between stages and jobs, and recommends a plain status badge when only overall status is needed. [GitLab mini pipeline graph](https://design.gitlab.com/data-visualization/mini-pipeline-graph)
- **Do not draw connections you cannot prove.** GitLab shipped a graph without dependency lines because the lines were inaccurate and expensive to compute. [GitLab: placebo lines on the pipeline graph](https://about.gitlab.com/blog/placebo-lines-on-the-pipeline-graph/)
- **A dependency-only view lacks stage context.** GitLab treated a pure dependency graph as a minimal first version, not the full picture. [GitLab design issue](https://gitlab.com/gitlab-org/gitlab-design/-/issues/973)
- **Show progress and duration in the graph.** GitLab research found engineers wanted this. [GitLab issue](https://gitlab.com/gitlab-org/gitlab/-/issues/330078)
- **Link a visual element back to its definition.** GitLab identified linking a job in the graph to its YAML as a way to help new users learn. [GitLab issue](https://gitlab.com/gitlab-org/gitlab/-/issues/327210)
- **Scale needs a plan.** The mini graph does not scale to many stages, collapsing or merging adjacent same-status stages was proposed, the full graph shows at most 100 jobs per stage with progressive loading proposed, and small screens were a known weak spot. [GitLab mini-graph usability](https://gitlab.com/gitlab-org/gitlab/-/issues/327900), [100+ jobs](https://gitlab.com/gitlab-org/gitlab/-/issues/351831), [small screens](https://gitlab.com/gitlab-org/gitlab/-/issues/330081)
- **Nested, interactive, with logs in place.** Jenkins' redesigned graph view offers a nested graph, a collapsible stage list and real-time logs without leaving the page. [Jenkins pipeline graph view plugin](https://github.com/jenkinsci/pipeline-graph-view-plugin)
- **Colour-coded states.** ServiceNow's DevOps pipeline UI uses green, yellow, red and grey for success, waiting, failure and not yet run. [ServiceNow DevOps Pipeline UI](https://www.servicenow.com/docs/r/Mr7qUatbFXax1_h~z60rmA/ihcPnxZZ5solCxtcGEVdLQ) (This repository forbids colour as the only status indicator, so colour is not enough here.)

## Value streams

- DORA treats visualisation, including value stream maps, as a way to spot bottlenecks and track progress. [DORA value stream management guide](https://dora.dev/guides/value-stream-management/)
- A value stream map is a linear picture of each step from idea to production, and mapping the current state comes first. [GitLab value stream mapping](https://about.gitlab.com/topics/devops/value-stream-mapping/)
- Mapping can itself become waste if not done carefully. [Atlassian value stream mapping](https://www.atlassian.com/continuous-delivery/value-stream-mapping)

## Model-judged and agent steps

- LangSmith Studio draws the graph, highlights the nodes a run passed through, and lets you inspect state at every step. [LangSmith Studio](https://docs.langchain.com/langsmith/observability-studio)
- Arize labels traces with evaluation results and shows the metrics on a dashboard, using a judge model over a golden dataset. [Arize on LangGraph](https://arize.com/blog/langgraph/)
- Langfuse and Orq.ai both added graph views of agent traces. [Langfuse agent graphs](https://langfuse.com/docs/observability/features/agent-graphs.md)

## Policy gates

- The same rule can be enforced at several points, for example CI and Kubernetes admission, and each returns allow or deny. A periodic audit scan catches drift in what is already running. [OPA and Kubernetes](https://openpolicyagent.org/docs/kubernetes), [Kubernetes blog on Gatekeeper](https://kubernetes.io/blog/2019/08/06/opa-gatekeeper-policy-and-governance-for-kubernetes/)

## Software factory and SDLC dashboards (second round, 2026-12-16)

Again from search summaries, not full pages.

- **A coverage map per lifecycle stage.** Factory.ai's Software Factory dashboard presents the delivery lifecycle as an automation coverage map, with stage health, integrations and metrics per stage, showing what is connected, what is healthy and where to add coverage next. This is the closest match found to a "software factory" view, and it is in private preview. [Factory.ai Software Factory](https://docs.factory.ai/software-factory/overview)
- **Delivery events feeding dashboards.** Dynatrace models SDLC events (release, deploy, test pass) ingested through an API, with integrations for GitLab, Azure DevOps, Argo CD and GitHub. [Dynatrace pipeline observability](https://docs.dynatrace.com/latest/operate/pipeline-observability)
- **One-view dashboards.** Hygieia (Capital One, open source) and CloudBees' software delivery activity view aggregate a delivery pipeline into a single screen. [Hygieia](https://www.infoq.com/news/2016/03/hygieia/), [CloudBees software delivery activity](https://docs.cloudbees.com/docs/cloudbees-saas-platform/latest/analytics/software-delivery-activity)
- **A principled source worth reading in full.** [Information Visualization as a DevOps Monitoring Tool (SEI, Carnegie Mellon)](https://sei.cmu.edu/blog/information-visualization-as-a-devops-monitoring-tool)
- **Agentic SDLC.** An arXiv paper has a figure contrasting a traditional and an agentic SDLC: an orchestrator directs specialised sub-agents, and a human checks the work at intent, review and approval gates. It also has a phase-by-phase table of what the agent does and what the human does, and it proposes agent acceptance rate and supervision burden as measures beside cycle time and defect rate. [Agentic AI in the Software Development Lifecycle (arXiv 2604.26275)](https://arxiv.org/pdf/2604.26275)
- **The "dark factory" pattern.** Described as a spec going in and agents handling stages through to merge, with the coding agent never seeing the acceptance tests and a separate model judging the output, plus a governance layer limiting which systems agents can call. These are vendor blogs and personal posts, so treat the detail as unverified. [HackerNoon: the dark factory pattern](https://hackernoon.com/the-dark-factory-pattern-moving-from-ai-assisted-to-fully-autonomous-coding)
- **Swimlanes for responsibility.** General SDLC diagramming guidance uses swimlane diagrams to show who is responsible at each stage. [Miro on SDLC diagrams](https://miro.com/blog/sdlc-stages/)
- **No dedicated tool found** that renders SDLC stages with quality gates as a visual map.

## What it suggests for this feature

- Swimlanes by actor (a person, a model, the deterministic checker), so the diagram shows at a glance who decides what at each gate.
- A coverage view per stage in the style of Factory.ai: which checks exist, which are evaluated, and where coverage is missing.
- Human approval gates drawn distinctly from automated ones, as in the agentic SDLC figure.
- Showing the separation between the model that builds and the one that judges, where the platform has it.

## What it suggests for this feature (first round)

- One end-to-end diagram, pipeline stages across, gates between them, with drill-down to each gate.
- Deterministic and model-judged gates differ by shape and label, not colour alone.
- Each gate links to its rule file and shows the tenant's configuration against the platform default.
- Draw only connections the rule files can prove.
- A compact summary for scale and small screens, and a full view on demand.
- The "declared against actual CI checks" difference maps onto the policy-gate idea of an audit scan for drift.

## Gaps to close before designing

- Software factory visualisation: the second round found Factory.ai's coverage map and an agentic SDLC figure, but no dedicated tool that draws stages with quality gates as a map. The Factory.ai material is private preview and the dark-factory material is mostly blogs.
- Nothing found on showing run-to-run variance, repeated-trial score spread or confidence for model-judged checks. This is the part a sceptic will push on hardest.
- No source found on accessibility patterns for pipeline graphs beyond GitLab's note that the concept needed stress-testing for accessibility.
