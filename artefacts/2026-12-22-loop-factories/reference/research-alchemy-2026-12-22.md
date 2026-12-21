# Research note: Alchemy and adjacent composable infrastructure and agent-oriented tooling

Date of research: 2026-12-22. Method: web search and page fetches only. Several adjacent tools (AWS CDK, Encore, Backstage, Pkl, Nickel, Wing detail) were NOT fetched directly; rows for them rest on general background knowledge and are marked "unverified in this pass".

## 1) What Alchemy is

| Fact | Detail | Confidence |
|---|---|---|
| Publisher | Site lists Functionless Corp. as copyright holder; GitHub organisation alchemy-run; one third-party site credits Sam Goodwin as the original developer. Governance and company are not described. | Medium |
| Licence | Apache-2.0 (site and repository agree). | High |
| Maturity | Repository shows about 2.5k stars, 372 forks, 3,272 commits on main, 76+ contributors on the site. Version 2 is explicitly "beta" with possible breaking changes; npm shows versions up to at least 2.0.0-beta.87; dated release notes exist (beta 38 on 2026-05-13). A v1 line (0.9x, Cloudflare-centred) exists and v1 state is NOT compatible with v2 (migration guide advises destroy then redeploy). | Medium-high |
| Programming model | v2 is "Infrastructure as Effects": one typed TypeScript program built on the Effect library. It combines infrastructure resources with domain models (commands, pure decide functions, invariants, events), business-language "stories" and verification, and "AI processes" (agent work restricted to named commands and views). Layers bind contracts to real platforms so the same program can run in memory, locally or in a cloud. v1 used a simpler async `alchemy("app")` script style. | Medium (from the vendor's own site) |
| Resources and composition | Resources declared in code (for example a Cloudflare Worker, D1 database, S3 bucket, Axiom dataset, GitHub comment). Docs cover Stacks, Resources, Actions, Outputs, References, Lifecycle and Providers; each cloud provider is its own package in v2. Bindings grant a runtime function one narrow permission and a limited client; IAM policy is inferred from bindings. | Medium |
| Stages | A stage is an isolated instance of a stack (dev, staging, prod, pr-42) with its own state and physical names. Docs include one stage per git worktree and per-PR stages in CI. | High (vendor docs) |
| State | A "state store" persists resource state between deploys to compute diffs. A Cloudflare-backed store exists, a Postgres-backed custom store is a documented guide, and a state CLI browses and deletes entries. Older docs say CI requires a remote store. So it is TypeScript-first IaC without a hosted state service, but state does exist and must be stored somewhere you choose. | Medium |
| Secrets | v2: read through Effect Config and a Redacted type; secret providers include dotenv, environment variables, Doppler, Infisical, 1Password. v1: secrets encrypted inside state with a password per stage. Credentials for clouds sit in a local profiles file. | Medium |
| Plan and diff | CLI has plan (same as deploy --dry-run), deploy (computes plan, asks approval), destroy, drift (re-observes the cloud), nuke, dev, logs, profile, state. Providers implement a diff operation. | Medium |
| Providers | Cloudflare (deepest), AWS, GCP, Azure, Fly, Hetzner, Kubernetes, Railway, DigitalOcean, Neon, PlanetScale, Turso, Prisma Postgres, Stripe, GitHub, Axiom, sandboxes (E2B, Daytona, Modal). Breadth is claimed; depth outside Cloudflare is unverified. | Medium |
| Testing | Tests deploy the real stack to an isolated stage, assert, then destroy; local emulators optional; harness `@alchemy.run/test` works with bun test or Vitest; provider testing helper exists. | Medium |

Sources: https://alchemy.run/ , https://alchemy.run/llms.txt , https://github.com/alchemy-run/alchemy , https://v2.alchemy.run/ , https://alchemy.run/migrating-from-v1 , https://v2.alchemy.run/blog/2026-05-13-beta-38/ , third-party page https://www.mintlify.com/alchemy-run/alchemy (v1-era secrets and state).

Not verified: independent adoption numbers, npm download counts (npm returned 403), production case studies, financial backing, bus factor.

## 2) What "agent-native" means in practice

Alchemy (concrete, from its own site):
- Machine-readable documentation: `llms.txt` (index) and `llms-full.txt` (full text, about 200k characters) published on the site; versioned llms files also appear on a CDN.
- A "build it with your agent" prompt that scaffolds a project and asks for confirmation before each deploy.
- A documentation search endpoint listed by a third party (Algolia docsearch MCP page for the repository) exists, but I could not confirm an official Alchemy MCP server. The site text I read does not claim one.
- CLI an agent can drive: plan, deploy, drift, state, logs, with an approval step; per-worktree stages support several agents in parallel.
- The distinctive idea: "AI processes" in the program itself, where an agent may only use commands and views named in the contract, and domain invariants can be checked by a verifier across command sequences. That is the part most relevant to governance; it is a vendor claim and I saw no independent evaluation.

Adjacent tools:
- Terraform: official open-source Terraform MCP server reported generally available (InfoQ, June 2026); registry lookup for everyone, workspace/platform operations need HCP Terraform or Enterprise; HashiCorp warns not to use it with untrusted clients.
- Pulumi: local and hosted MCP servers (Pulumi lists 11 tools for the local one) and "Neo", a vendor agent that can plan and run infrastructure tasks; all vendor-sourced.
- Dagger: native LLM primitive (experimental, from v0.18); typed module functions become tools an agent can call inside a container; the commentary framing it as modules plus agents is third-party.
- Crossplane: argues its API-first, declarative control plane suits agents (Upbound, a vendor with an interest).
- Generic pattern across all: documentation for models, a CLI or server with a preview step, and human approval before apply. None of these removes the need for a policy or approval layer outside the model.

## 3) Comparison table

| Tool | What it is | Programming model | State | Composition model | Agent-friendliness | Maturity | Licence | Fit for per-tenant composition | Main risk |
|---|---|---|---|---|---|---|---|---|---|
| Alchemy v2 | TypeScript/Effect IaC plus domain and AI-process modelling | Typed program, resources, layers | Self-chosen store (Cloudflare, Postgres, local) | Stacks, stages, layers, bindings | llms.txt, CLI plan/drift, restricted AI processes | Beta, young, 2.5k stars | Apache-2.0 | Good in concept (stage per tenant); unproven at scale | Beta breaking changes, v1 to v2 break, small vendor, Effect learning curve |
| Pulumi | General IaC in real languages | Programs in TS, Python, Go, etc. | Pulumi Cloud or self-hosted backend | Components, stacks, stack references | MCP servers, Neo agent (vendor) | Mature, widely used | Apache-2.0 (engine) | Strong: stack per tenant, policy packs | Vendor cloud pull; heavy cloud orientation |
| SST | Full-stack app framework on AWS (v3 on Pulumi/Terraform providers) | TypeScript config | Stored in the user's cloud account | Components, stages | Modest (unverified) | Established, AWS-focused | MIT (unverified) | Stages per tenant possible; AWS only | Platform narrowness |
| Terraform / OpenTofu | Declarative HCL IaC | HCL, plan then apply | State file, remote backends | Modules, workspaces | Official MCP server, plan output reads well | Very mature | Terraform BUSL; OpenTofu MPL-2.0 (from background knowledge) | Strong via modules and workspaces | Verbosity; licence split |
| CDK for Terraform | TS wrapper generating Terraform | Programs synthesising HCL/JSON | Terraform's | Constructs | n/a | Deprecated, archived 2025-12-10; community fork CDK Terrain | MPL-2.0 (unverified) | Do not adopt | Abandonment |
| AWS CDK | TS/Python constructs to CloudFormation | Programs | CloudFormation | Constructs, stages | Official AWS MCP tooling exists (unverified in this pass) | Very mature | Apache-2.0 | AWS only | Lock-in to AWS |
| Crossplane | Kubernetes control plane for infra | YAML or function pipelines, compositions | Kubernetes API (etcd) | Composite resources, claims | API-first, continuous reconciliation | CNCF graduated 2025-11-06 | Apache-2.0 | Strong: a claim per tenant | Requires Kubernetes; operational weight |
| Nitric | Cloud-agnostic app framework | App code declares resources; generates Pulumi/Terraform | Via the generated tool | Providers per cloud | Unverified | Active, small | Apache-2.0 (unverified) | Medium | Small project |
| Encore | Backend framework with infra from code | Annotated Go/TS | Managed by Encore cloud or self-host | Services, environments | Unverified | Established, commercial | Open core (unverified) | Medium | Framework lock-in |
| Dagger | Pipelines as code in containers | Typed functions in many languages | Cache only | Modules, Daggerverse | LLM primitive, experimental | Established, moving fast | Apache-2.0 | Good for the delivery loop itself | CUE SDK was dropped (forum report); experimental AI features |
| Wing | Cloud-oriented language | Own language to Terraform/CDK | Target's | Preflight/inflight | Unverified | Small, status unclear (not confirmed archived) | MIT (unverified) | Low | Niche, maintenance uncertainty |
| Pkl / CUE / Nickel | Configuration languages with validation | Typed, constraint-based config | None | Imports, unification (CUE), merging (Nickel) | Typed schemas helpful for agents (reasoned, not sourced) | Mixed; not researched | Open (unverified) | Strong for validating per-tenant overrides | Learning curve; Dagger's retreat from CUE shows adoption friction |
| Backstage templates / golden paths | Portal with scaffolder templates | YAML templates, plugins | Catalog database | Software templates | Unverified | Mature (CNCF) | Apache-2.0 | Fits onboarding a new tenant | Heavy to run |

Rows marked unverified came from background knowledge, not from this pass.

## 4) What could be learned and leveraged

1. Tenant as a stage, with the full configuration declared in typed code. Benefit: one stack definition, one instance per tenant, own state and names. Cost: need a place to store per-tenant state and a naming rule. Experiment: define a small typed function that takes a tenant record (rules file location, strictness, environment names) and returns a plain data description of that tenant's gates; unit test it for two tenants without deploying anything.
2. Plan before apply for governance changes. Benefit: a tenant rule-file change produces a reviewable diff of effective gates before it takes effect (Alchemy plan and drift, Terraform plan). Cost: need a pure function from rules to effective gates and a diff printer. Experiment: take two versions of one tenant's rule file, produce the effective-gate list for each, print the difference, and compare with how the gac stories describe it.
3. Narrow, declared capabilities for agents. Benefit: Alchemy's AI-process idea (an agent may use only named commands) and Dagger's typed tools map onto the pipeline's skills; a tenant could declare which actions an agent may take. Cost: designing the contract vocabulary. Experiment: write one skill's allowed actions as a typed list and check an agent session's recorded actions against it after the fact (read-only audit).
4. Machine-readable documentation and CLI contracts. Benefit: llms.txt style index of the platform's own rules and a CLI whose output is stable JSON make agent driving more reliable. Cost: low. Experiment: publish an index file listing the gate rules and CLI commands, then have an agent answer five questions from it and score accuracy.
5. Validated configuration layer for per-tenant overrides. Benefit: a schema or configuration language (CUE, Pkl or a plain JSON Schema) enforces "stricter only, never looser" than the platform baseline. Cost: another language to learn; likely a JSON Schema plus code check is enough. Experiment: encode the rule "tenant may tighten but not relax" as a check and run it against sample override files.
6. Test the composition against an isolated instance. Benefit: Alchemy deploys a stack to a throwaway stage, asserts, destroys; the same shape fits a per-tenant ephemeral staging instance. Cost: staging capacity and cleanup. Experiment: script one throwaway tenant on staging, run the gate flow, delete it, and time it.

## 5) What would not transfer

- The heavy cloud-resource orientation: most of Alchemy, Pulumi, SST, Terraform and Crossplane exists to create buckets, databases and functions; this platform already deploys to a managed container platform and does not need a resource graph engine for its core job.
- Adopting Alchemy itself: beta status, Effect-based style, and a Cloudflare-first emphasis make it a poor basis for a governed product today. Treat it as a source of ideas.
- Crossplane needs Kubernetes; Backstage is a large portal; CDKTF is deprecated.
- Lock-in and maturity: Alchemy v1 to v2 required destroy and recreate; vendor-hosted agents (Neo, Terraform platform features) tie capability to a paid platform.

## 6) Open questions and unverified items

- Whether Alchemy has an official MCP server; no confirmation found.
- Independent adoption, download numbers, funding, long-term maintenance commitment.
- Real behaviour of secrets in v2 beyond the docs index (Redacted handling, leakage into state).
- Any evaluation of Alchemy "AI processes" outside the vendor.
- Direct verification of AWS CDK, Encore, Backstage, Pkl, Nickel, Wing and SST current status and licences.
- Dagger AI features are experimental and I saw only third-party commentary beyond the blog.
- The fetch tool returned only the first half of the 197k-character llms.txt, so later sections were not read.
- Page content contained no instructions aimed at me.

## 7) Sources

- https://alchemy.run/ , Alchemy project (Functionless Corp.), undated, main source on the model, providers, agent prompt.
- https://alchemy.run/llms.txt , same, undated, doc index covering CLI, state store, secrets, stages, testing.
- https://github.com/alchemy-run/alchemy , same, undated, licence, stars, beta warning.
- https://v2.alchemy.run/ and https://v2.alchemy.run/blog/2026-05-13-beta-38/ , same, 2026-05-13, beta release history.
- https://alchemy.run/migrating-from-v1 , same, undated, state incompatibility.
- https://www.mintlify.com/alchemy-run/alchemy , third-party mirror of v1-era docs, undated, secrets password and remote state.
- https://www.pulumi.com/topics/agentic-infrastructure/mcp-for-infrastructure-as-code/ , Pulumi, 2026, vendor view of MCP and Neo.
- https://www.hashicorp.com/en/blog/terraform-mcp-server-four-real-world-ai-infrastructure-patterns , HashiCorp, vendor view of Terraform MCP.
- https://infoq.com/news/2026/06/terraform-mcp-server-ga/ , InfoQ, 2026-06, general availability report.
- https://dagger.io/blog/llm/ , Dagger, LLM primitive, experimental.
- https://www.cncf.io/announcements/2025/11/06/cloud-native-computing-foundation-announces-graduation-of-crossplane/ , CNCF, 2025-11-06, graduation.
- https://www.pulumi.com/blog/cdktf-is-deprecated-whats-next-for-your-team/ and https://thenewstack.io/ibm-hashicorp-sunsets-terraforms-external-language-support/ , Pulumi (interested party) and The New Stack, Dec 2025, CDKTF deprecation.
- https://www.thoughtworks.com/en-in/radar/tools/cdk-terrain , Thoughtworks, community fork of CDKTF.
- https://sst.dev/blog/moving-away-from-cdk , SST, why SST moved to Pulumi and Terraform providers.
- https://github.com/nitrictech/nitric , Nitric project README, generates Pulumi or Terraform.
- https://github.com/winglang/wing , Wing project, status unconfirmed.
