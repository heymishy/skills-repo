# Research note: factories as a composable pattern for software delivery and agent work

Date of research: 2026-12-22. Method: web search and page fetch only. Much of the material is vendor writing or third-party summaries; confidence is marked per item. Page text was treated as data; no page tried to instruct me.

## 1) What each term is

### "Warp factories" = Warp Factories (confidence: high)

- Maker: Warp, the company behind the Warp terminal. Launch post by Zach Lloyd, dated 18 August 2026. Status: closed beta / early access (sign-up required), so not generally available. Source: warp.dev blog and docs (see sources).
- It is a separate product from the Warp terminal. The terminal stays as the local interactive tool; Factories is a cloud control plane. The terminal can hand work to a factory and pull it back through a "Factory MCP" connection.
- What "factory" means here: an automated loop around the software lifecycle in which agents triage, specify, implement, review, verify and monitor work, turning an engineering request (from Slack, Linear, Jira, GitHub, GitLab) into a mergeable pull request. An organisation deploys its own factory on Warp's infrastructure.
- How it works (from Warp's docs): a factory contains one or more repositories (about one per product), plus agent ("worker") definitions, skills, tool connections (MCPs) and permissions. A "foreman" agent receives work and delegates to workers (lifecycle worker, researcher, or custom ones) with chosen model and harness. Stages (triage, planning with a spec in a draft pull request, implementation, review) are defined in a "Blueprint" that also holds inputs, outputs, transitions and human gates. Gates ask for human answers rather than approving automatically; implementation starts only after the plan is approved; the factory never merges, the team does. Scorers and benchmarks measure token spend, quality and defects; "observer" agents may propose improvements to the factory itself by pull request. Factory definitions are version-controlled (Warp compares this to Terraform) so they can be rolled back and canaried. Shared Warp-hosted default workers can be extended (stay updated) or "ejected" to local files (customised but no longer updated).
- Warp's own adoption guidance (15 Sept 2026, "crawl, walk, run"): start with single-purpose automations, move to one end-to-end factory on a simple product, then scale to harder projects with cost controls, security and multi-stakeholder sign-off. It warns that isolated point automations fragment and share no context. It says little on per-team rollout.
- Caveat: nearly all of this is vendor-reported; adoption figures are unverified. Work cells and queues are not terms Warp uses in what I read.

### "Swamp club" = Swamp Club, maker of Swamp (confidence: high on identity, medium on the "factory" link)

- Maker: Swamp Club (also written Elder Swamp Club, Inc.), CEO Adam Jacob, previously of Chef and System Initiative. A launch article reports 7 million dollars of seed funding led by Amplify Partners and a team with Chef, Docker, Terraform and Pulumi backgrounds (the article is undated; prototype said to be March 2026; one write-up says the founders also include people from those projects, which I did not verify independently).
- Swamp itself: an open-source automation runtime/CLI that sits beneath a coding agent (Claude Code, Codex, Cursor and so on). The agent works out a task once; Swamp turns it into repeatable, mostly deterministic automation: typed "models" (reusable code with inputs, methods, output schema), "workflows" (dependency graphs of jobs and steps, with assertions that pass or fail), versioned queryable run data, vaults for credentials, "extensions" (a registry of thousands, executable code that should be reviewed before install) and skills that teach the agent to operate it. Idea: use deterministic code for most steps and call a frontier model only where reasoning adds value, to cut token cost (an 8x token reduction is claimed by early users; vendor claim).
- Where "software factory" comes in: Jacob has used the phrase widely in 2026 talks. Summaries of the Syntax podcast episode "WTF is a Software Factory?" (21 October 2026) say he describes it as a system where agents automate as much of the lifecycle as possible, stresses strong verification (black-box testing, documented architecture, possibly domain-driven design), and warns that bolting generated code onto an unchanged process makes a "slop factory". I could not read the episode itself; these are third-party (partly AI-generated) summaries. The Swamp site does not define the term, but lists "software factory" as a category, an extension named `@swamp/software-factory`, and a field report titled "Software Factories Must Be Bespoke" (which I did not read; the title suggests a view that factories are built per organisation, not bought generic). Other 2026 appearances: Changelog and Friends episode 130 (May 2026), RedMonk interview.
- Disambiguation: a different, unrelated "Swamp Club" (a generative-art studio) appears in a business directory. Also, the licence: one listing says AGPL v3 with an extension exception; the Swamp site itself refers to a Software License Agreement and does not name a licence. Treat licence as unverified.
- Possible confusion to flag to the reader: "swamp club" is a company/product name, not a general methodology; the "factory" idea attached to it is Jacob's framing plus an extension, not a separate Swamp Club specification.

### Alternative candidates for what the reader might have heard (confidence in each as the intended meaning)

- Warp Factories: high (the phrase "warp factories" matches exactly).
- Swamp Club: high (name plus factory talk matches).
- Possible mis-hearing, "warp" might also mean other things; I found no other "warp factory" in the software sense. Low-confidence note only.

## 2) The wider factory pattern

### Meanings in use

"Software factory" now means an automated pipeline where humans decide what to build and agents plan, build, test, review and submit, with feedback looping back. Variants:
- Light factory: humans review output; judgment shifts upstream to product, design and architecture (Addy Osmani, 20 July 2026).
- Dark or "lights-off" factory: no human reads the code; automated checks only. Term borrowed from lights-out manufacturing (Osmani; the "five levels" scale by Dan Shapiro is cited by secondary sources, not verified by me).
- "AI factory" is also used by hardware vendors for data-centre compute; that is a different meaning and not covered here.
- Older "software factory" ideas exist (Bemer 1968; Microsoft-era factory templates) and are not the same thing.

### Main proponents and how they differ

- StrongDM (first described February 2026, via Simon Willison and other commentary; I did not read their own manifesto): the furthest dark end. Three engineers; rules say humans neither write nor review code. Specifications and "scenarios" (end-to-end user stories) kept outside the codebase as a holdout set so agents cannot game them; a probabilistic "satisfaction" score; behavioural clones of third-party services ("digital twin") for safe volume testing; a stated token budget of around 1,000 dollars per engineer per day (second-hand). Criticised for AI-judging-AI circularity and accountability (Stanford law blog, 8 Feb 2026).
- Warp Factories: vendor infrastructure; staged blueprint, human gates, measurement, factory-as-code. Light end by default, configurable.
- Swamp Club (Jacob): deterministic, composable behaviours under the agent; verification and architecture first; "bespoke" factories.
- Nx (Victor Savkin, 6 Aug 2026): a factory is a workflow pattern, not a product that replaces developers; compose nine building blocks (version control, CI, tracker, orchestrator, memory, ephemeral workspaces, cross-repo orchestrator, adversarial review, trigger); a roughly 400-line script that picks labelled issues, classifies them cheaply, hands them to an agent; distrusts upfront PRDs and prefers recording what was built.
- Xebia (Noah Blauensteiner, updated 12 Aug 2026): compares open-source Sandcastle (lightweight, visible, controllable) with Gas City (more autonomous, isolation-based); roles planner (strongest model), implementer (cheaper model), independent reviewer; start with trivial issues, set budgets from day one, intervene only when a metric crosses a threshold.
- PostHog newsletter (Jina Yoon, 11 Aug 2026): agents write about 70 percent of its pull requests but humans still skim most; argues the missing piece is production context, not better tickets.
- Others named in search results but not read: Factory (factory.ai), Augment Code, LaunchDarkly, Jellyfish, MIT Technology Review ("dim" factories, 11 Dec 2026), VentureBeat, O'Reilly.

### Shared ideas

- Specification or intake as input; a work queue fed from trackers and chat.
- Staged loops (triage, spec, build, review, verify) with different models per stage and independent review.
- Evaluation harness: scorers, benchmarks, holdout scenarios, cost and quality metrics; verification is the bottleneck, not generation.
- Human gates configured per stage, with people moving from doing to overseeing; autonomy earned gradually.
- Definitions as code (versioned, canaried, rolled back); templates or default workers that teams extend.
- Isolated, ephemeral workspaces and explicit permissions; budgets from day one.
- Self-improvement loops that propose changes to the factory, still gated by humans.

Terms the reader listed: "work cells" and "queues" appear in manufacturing analogy and Osmani's "work queue"; per-team or per-application instantiation is explicit in Warp (a factory per product set, repositories listed) and Swamp ("bespoke"), but neither source gave detailed multi-tenant design guidance in what I read.

### Criticisms and failure modes reported

- Review and verification bottleneck; reviewers defer to AI (PostHog, MIT Technology Review, O'Reilly).
- Comprehension debt: code outgrows human understanding (Osmani).
- Maintainability is not measured by benchmarks, and agents are rewarded for passing tests (Dex Horthy of HumanLayer, "Why Software Factories Fail", via PostHog and Osmani; I did not read the talk itself). Reward hacking was seen at StrongDM.
- Long agent chains drift (Osmani cites about 3 to 10 steps before focus loss).
- Uniform autonomy: setting every loop fully dark or fully lit causes teardowns or backlogs.
- Cost: parallel agents burn tokens; a quarter's budget can vanish (Xebia, Warp).
- Fragmented point automations share no context (Warp, though self-interested).
- Weak specs give polished but wrong output (dark-factory explainers, vendor blogs).
- Accountability and liability when no human reviews (Stanford law blog).
- Metaphor critique: Noah Brier (Every) argues "factory" is the wrong metaphor; a LinkedIn post claims factories will fail (not read). Treat as opinion.
- Evidence quality: mostly vendor, consultancy and opinion pieces; little quantitative failure-rate data.

## 3) Implications for per-tenant or per-application composable loops

### Benefits (supported by the sources)
- Reuse: a base factory definition plus per-tenant extension mirrors Warp's "extend shared workers" and Swamp's reusable behaviours.
- Isolation: separate repositories, secrets and permissions per factory (Warp governs these separately); ephemeral workspaces.
- Configurability: stages, gates, models and scorers as data, versioned like infrastructure code.
- Auditability: versioned definitions, recorded runs and queryable data (Swamp), gates and evidence in the pull request (Warp).

### Costs and risks
- Drift: instantiations diverge from the base; Warp's "eject" shows the trade (customise or keep receiving updates, not both).
- Over-abstraction: nine to ten building blocks, blueprints and workers can become a platform nobody understands; Savkin and Jacob both lean toward small and bespoke.
- Governance gaps: a per-tenant rule that loosens a check would break a "stricter only" policy unless merging is enforced; autonomy must be set per loop, not globally.
- Cost: every instantiation multiplies token spend, evaluation runs and operations.
- Shared failure: a flaw in the base template propagates to all tenants; canary and staged roll-out needed.
- Verification bottleneck persists however many factories exist.

### Design ideas worth testing (my synthesis, not claims from the sources)
1. Layered definition with a one-way merge: base factory definition owned by the platform, tenant layer may only add checks or raise severity, enforced by a validator at load time and recorded with the definition hash on each run (borrows Warp's extend-versus-eject distinction, rejecting eject for governed rules).
2. Gates as data with named human sign-off per stage, recorded alongside evidence; the factory never merges or approves itself (Warp's pattern, matches the existing named-sign-off approach).
3. Holdout scenarios per tenant or application: acceptance scenarios stored outside what the build agent can see, scored separately from the agent's own tests (StrongDM), to counter reward hacking.
4. Canary and measure the definition itself: roll template changes to one tenant first, track cost per pull request, cycle time, rejection rate and gate overrides per instantiation (Warp's factory-as-code and scorers; Xebia's budgets and thresholds).
5. Optional: a small intake classifier that accepts only suitable work by label (Nx).

### What not to adopt
- Fully dark operation or "no human review" rules, especially for security-sensitive or regulated work; the accountability and verification critiques are unresolved.
- Self-modifying factories without a human approval gate on the change.
- A single global autonomy level.
- Eject-style forking of governed stages; unconstrained tenant overrides.
- Treating vendor metrics (70 percent of pull requests, 8x token savings) as benchmarks.
- Upfront-spec-only planning as sole context (PostHog and Nx both question it), though this conflicts with a spec-first outer loop and should be tested rather than assumed.

## 4) Open questions and what I could not verify

- Swamp Club's own definition of "software factory" and the "Software Factories Must Be Bespoke" report: not read. Jacob's views rest on third-party summaries.
- Swamp licence terms and funding date: sources disagree or are undated.
- Warp Factories internals beyond docs (Blueprint format, multi-tenant model, pricing, how organisation-level policy is inherited): not found; closed beta.
- StrongDM primary source not read; figures are second-hand.
- Horthy's talk not read; Shapiro's five-level scale only second-hand.
- No independent, quantitative evidence on failure rates, drift across many instantiations, or multi-tenant factory designs.
- "Work cells" and "queue" as formal terms: not found as named concepts in these sources.
- Dates: several pages show no date; where given I note it.

## 5) Sources

1. https://warp.dev/blog/open-infrastructure-for-building-a-software-factory - Zach Lloyd, Warp, 18 Aug 2026 - launch post for Warp Factories: concepts, closed beta.
2. https://docs.warp.dev/factories/factory-agents.md - Warp docs, undated - workers, blueprint, gates, eject, configuration scoping.
3. https://www.warp.dev/articles/warp-terminal-history-and-warp-factories - Warp, Aug 2026 - separate product from the terminal; early access.
4. https://www.warp.dev/blog/adopting-the-software-factory-model-crawl-walk-run - Warp, 15 Sep 2026 - adoption stages, measurement, risks (vendor).
5. https://www.efficientlyconnected.com/swamp-club-ai-agent-development-platform-launch/ - trade article, undated - Swamp Club launch, funding, team.
6. https://flaviocopes.com/swamp.md - Flavio Copes, undated - tutorial: models, workflows, data, extensions.
7. https://swamp-club.com/ - Swamp Club, 2026 - product site; software factory references only as category and extension.
8. https://podwise.ai/episodes/9220773 and https://youtubesummary.com/summary/aYz9G3__Z4g - third-party summaries of Syntax episode 1049 "WTF is a Software Factory?", 21 Oct 2026 - Jacob's framing (secondary).
9. https://addyosmani.com/blog/software-factories/ - Addy Osmani, 20 Jul 2026 - light versus dark, shared ideas, risks.
10. https://posthog.com/newsletter/software-factories - Jina Yoon, PostHog, 11 Aug 2026 - spectrum, context argument, Horthy critique (company has a stake).
11. https://nx.dev/blog/software-factory-workflow-not-product - Victor Savkin, 6 Aug 2026 - factory as composable workflow, nine building blocks.
12. https://xebia.com/articles/shining-some-light-in-dark-agentic-software-factories/ - Noah Blauensteiner, Xebia, 12 Aug 2026 - Sandcastle versus Gas City, roles, cost risk.
13. https://simonwillison.net/2026/Feb/7/software-factory - Simon Willison, 7 Feb 2026 - commentary on StrongDM's factory (holdout scenarios, digital twins).
14. https://law.stanford.edu/2026/02/08/built-by-agents-tested-by-agents-trusted-by-whom/ - Stanford law blog, 8 Feb 2026 - accountability critique (seen only in search summary).
15. https://www.technologyreview.com/2026/12/11/1152208/why-dim-software-factories-are-the-way-forward/ - MIT Technology Review, 11 Dec 2026 - reviewers cannot keep up (search summary only).
16. https://hackernoon.com/the-dark-factory-pattern-moving-from-ai-assisted-to-fully-autonomous-coding - HackerNoon, undated - dark-factory definition (vendor-style, search summary only).
