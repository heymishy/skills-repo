# Discovery: The outer and inner loops as composable factories, per organisation or per application

**Status:** DRAFT. Not approved. Written 2026-12-22 from two research notes and the state of the gates audit feature. Nothing here is a decision, and no story, metric or build follows from it until the owner approves it.

**Discovery date:** 2026-12-22

## Problem Statement

The platform has two loops. The outer loop runs from discovery to a named human sign-off at definition of ready. The inner loop runs from plan, through test-first build and independent review, to a pull request that a person merges. Today these loops are one shared definition that every organisation (tenant) runs the same way. An organisation can only change them through its own rule file, which can raise thresholds and stage modes and (from version 2) add checks, and the rule file can never make anything weaker than the platform.

The owner has been reading and listening about "software factories" and has asked whether each loop could become a composable factory that is instantiated per organisation or per application. The open question is whether that framing gives anything the rule file does not, and what it would cost.

The idea is worth exploring now because the gates audit feature has just made the loops' governing rules visible and configurable (the gates view, the rule file, the results store, version 2 of the rule file format). That is most of the "definition as data" a factory needs. What is missing is the loops themselves being declared and instantiated, not only their checks.

## Who It Affects

- The platform owner and engineering lead, who decide how much of the loops an organisation may shape.
- Organisation administrators and approvers, who would own a factory definition in their own repository.
- Sceptical engineers and auditors, who need to see which definition governed a piece of work.
- The agents that run the loops, which would read a definition instead of a fixed set of skill files.

## Why Now

- A short research pass on 2026-12-22 found that "factory" is becoming a normal word for agent-driven delivery, and that the closest products share ideas this platform already has: staged loops, evaluation harnesses, human gates, definitions held as code, and isolated workspaces.
- Version 2 of the rule file is being built, so the format for "an organisation adds to the platform" is being set now. Deciding the factory question after it is set would be harder.
- Two small ideas from the research fit what is already built and are cheap now: recording a hash of the effective definition on every run, and showing a plan and diff of the effective gates when a rule file changes.

## What the research found (with its limits)

The sources are almost all vendor-written, and the research agents could not verify some claims. Details, confidence levels and source links are in `reference/research-factories-2026-12-22.md` and `reference/research-alchemy-2026-12-22.md`. A deeper pass on the two named products is in `reference/research-warp-deep-2026-12-22.md` and `reference/research-swamp-deep-2026-12-22.md`; its main findings are in the next section.

- **Warp Factories** (a product announced in August 2026, in early access): a control plane where a foreman agent hands work from issue trackers and chat to worker agents, through a "Blueprint" that names the stages and the human gates. The factory does not merge; the team does. Definitions are versioned like infrastructure code. Shared default workers can be extended (and stay updated) or ejected (customised, but no longer updated).
- **Swamp** (an open-source runtime under coding agents, from Swamp Club): turns agent-discovered tasks into repeatable, mostly deterministic workflows with typed models, versioned run data and an extension registry. "Software factory" is its chief executive's framing, and the link is only medium confidence because the primary podcast could not be read.
- **The wider pattern:** a "light" factory keeps humans reviewing; a "dark" factory removes them. Reported failure modes are a review bottleneck, comprehension debt, agents rewarded only for passing tests, drift on long agent chains, token cost and unclear accountability for unreviewed code. No source described a multi-tenant design.
- **Alchemy** (a beta TypeScript infrastructure-as-code project) and its neighbours (Pulumi, Terraform, Crossplane, Dagger and others): useful for ideas about stages as isolated copies per tenant, a plan and diff before any change, restricting an agent to named commands, and an index of machine-readable documentation. Not a candidate dependency: it is beta, Effect-heavy and oriented to cloud resources.

## What the deeper pass added (2026-12-22)

Same limits apply: mostly vendor documentation, no independent production reports found for either product.

- **Warp Factories, mechanics:** a factory is a tree of YAML and Markdown files rooted at one file; the Blueprint holds stages, human gates and conditional transitions, and scorers, benchmarks and runners are separate files. The schema is alpha. Definitions are validated by a status check on pull requests and applied as one unit, the last valid one is kept on failure, and a new run uses the definition in force when it starts. Transitions are prose conditions a model evaluates, not deterministic code. Scorers are model judges with a pass threshold and a sample rate; benchmarks pin tasks to commit identifiers; the documented regression method is baseline, change one thing, rerun on the same tasks, compare. Shared defaults are versioned and immutable once published and are extended by overlays; an update that clashes with local changes holds the factory on its last version; ejecting stops updates. Setting a gate override to null removes a human gate, so "stricter only" is not enforced structurally. Only one gate kind is documented (a pause until a person answers), and who may answer and how it is recorded are not documented. The factory never merges; branch protection enforces that. No customers are named, pricing sources disagree, and a competitor's analysis says 22 of the vendor's own example factories fail its public schema.
- **Swamp, mechanics:** a command line and runtime under a coding agent. Typed building blocks have a code type and a YAML definition; workflows are graphs with expressions and manual approval gates; every run writes immutable, versioned, queryable data; secrets live in vaults; extensions live in a registry with immutable versions that can be deprecated or withdrawn. An agent drives it through skills, instruction files and an optional server endpoint (off by default) that can search, read and run workflows. Its source licence is AGPL version 3, with an exception that lets extensions and definitions carry any licence; the official distribution is a separate commercial product (free for personal use, paid per user for work). A seed round of 7 million dollars is reported (October 2026). The repository dates from January 2026, and outside contributions are refused. Its chief executive says factories are bespoke and built from primitives, treats black-box acceptance tests as the foundation, says per-change human review is no longer required and admits accountability is unresolved; the company's own data showed reviews stopping converging after three or four rounds. Swamp has no documented organisation-level policy layer (higher configuration sources override lower ones), does not sandbox extension code, and a local run can skip approval gates.
- **Reading across the two:** both are about turning agent work into versioned, reviewable definitions with recorded runs, and both stop short of what this platform already treats as fixed: a named human sign-off with a recorded reason, and organisation rules that can only tighten. That is where this platform is ahead of what the sources document, and it should not be given up for the sake of a factory metaphor.
- **Ideas the notes support testing** (their synthesis, to be judged in the spike): validate a definition on pull requests and keep the last valid one; pin every run to the definition version in force and record it; score the loops themselves with a baseline, one change and a rerun; allow self-improvement only as pull requests that name the regressions they address; typed contracts for what each stage takes in and puts out; append-only, queryable run records; supply-chain checks on shared parts; acceptance tests the build agent cannot edit; and a cap on review rounds.

## MVP Scope

No build is proposed. The first piece of work, if approved, is a short design spike, not a feature:

1. Write down what a factory definition of the outer loop and of the inner loop would contain for this platform (stages, the gates and their modes, the named human approval points, the evidence each stage records), by reading the skill files and the check list as data.
2. Decide which parts an organisation may add to or tighten, and which parts are fixed, keeping the existing rule that an organisation can only make things stricter.
3. Propose the two cheap steps for the gates audit work: a hash of the effective definition recorded on every run, and a plan and diff of the effective gates when a rule file changes.

## Out of Scope

- Dark operation (no human review) and any factory that changes itself without a gate and a named approver.
- One global autonomy level for every organisation.
- "Eject"-style forks of governed stages, because they would break the stricter-only guarantee.
- Adopting Alchemy, Warp, Swamp or any other product as a dependency.
- Anything that lets an organisation's file make the platform run code supplied by that organisation.

## Assumptions and Risks

- Assumption: most of the value is in the definition being data that an agent and a person can both read, and in recording which definition governed each run. That is the part that overlaps with what the rule file and results store already do.
- Risk: drift between instantiations, and a failure in the shared base that reaches every organisation at once.
- Risk: cost and effort multiplied per organisation, and over-abstraction (a general factory engine nobody needs) when the platform has one fixed pair of loops today.
- Risk: the research is mostly vendor claims about very new products; the ideas may be sound while the products are not.
- Open question for the owner: is this about organisations tailoring the loops (a configuration problem) or about running many loops in parallel as separate factories (a scaling problem)? The answer changes the design.

## Directional Success Indicators

- A person who did not build the platform can answer, from the platform alone, which definition of the loops governed a given piece of work.
- An organisation can change what its loops require without a platform release, and cannot make them weaker.
- A change to an organisation's definition is shown as a plan and diff before it takes effect.

## Constraints

- The platform may never promote to production, merge, or sign off by itself; named humans do (existing owner rules).
- An organisation's definition can only be stricter than the platform's, and fails closed.
- The repository is public: nothing in this folder may describe an unfixed weakness.
- Product constraints already in force (append-only governance records, model keys never in tracked files or the web process, tenant isolation).

## Contributors

Hamish King (engineering lead; raised the idea from outside reading and listening). Research notes by AI research agents on 2026-12-22.

## Reviewers

None yet.

## Approved By

Not approved. Awaiting the owner.
