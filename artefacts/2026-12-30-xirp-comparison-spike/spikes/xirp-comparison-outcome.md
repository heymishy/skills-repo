# Spike Outcome: Spotify Xirp compared with the skills platform

**Opened:** 2026-12-30 | **Scope:** thorough | **Steps taken:** 7
**Done condition met:** Partially. The comparison and recommendation are complete, but no Spotify page could be fetched (the session network does not allow those hosts) and Xirp was not run. Every statement about Xirp comes from web search summaries.
**Artefact path:** `artefacts/2026-12-30-xirp-comparison-spike/spikes/xirp-comparison-outcome.md`

---

## Outcome: PROCEED

Keep the current architecture. Xirp is not a competing delivery framework: it is a macOS desktop app for running many coding-agent sessions. Borrow a few ideas from it. Separately, fix the gap this spike found in our own continuous integration (CI) assurance gate.

## What was found

Source marks: **[S]** a Spotify page, read only as a search summary; **[T]** a third party; **[I]** inference by the agent; **[V]** verified in this repository.

### What Xirp is

- A vendor-neutral "agentic development environment" for many concurrent sessions across Claude Code, Codex, Gemini CLI, Pi and Cursor, each session able to run in its own git worktree [S].
- macOS only, in public beta, proprietary, free during the beta; later pricing is not published [S, T]. No remote or server sessions in the beta [T].
- Works alone for projects, terminal sessions, worktrees, file and git views, local rules and skills, session status, notifications and a multi-session grid [S].
- Optionally connects to Spotify Portal (commercial Backstage) for the software catalog, ownership, dependencies, wiki pages and shared Workspaces, reached by the agent through the Model Context Protocol (MCP) [S].
- Session transcripts can be uploaded by hand to a Workspace and reused as context by later sessions. They are not redacted [S].
- Optional usage telemetry is on by default and is described as excluding prompts, code and file paths [S].
- The preview terms let Spotify process customer session data for product development, safety and debugging, require the customer to hold rights to any employer or third-party code in it, include an indemnity from the customer, and allow the product to be changed or withdrawn at any time [S].
- Spotify reports more than 1,300 engineers and 36,000 sessions internally [S, T].

### Side by side

| Area | Xirp | Skills platform |
|------|------|-----------------|
| Purpose | Run and watch many agent sessions | Govern delivery from idea to definition of done |
| Unit of work | Session | Story with acceptance criteria, tests and a signed-off contract |
| Specification before code | None found | Discovery, benefit metric, definition, review, test plan, definition of ready |
| Quality gates | None found; file and git review by a person | Skill-level gates plus CI checks (see the gap below) |
| Traceability | Session transcripts | Artefact chain from benefit to production, CI trace records |
| Standards | Local rules and skills folders | Three-tier standards injected at definition of ready |
| Parallel work | Core strength: worktree per session, grid, status, notifications | Worktree per story (`/branch-setup`); no cross-session view |
| Organisational context | Live catalog through Portal | `/ea-registry`, a registry maintained by hand |
| Cross-session memory | Uploaded transcripts | `workspace/state.json`, `workspace/learnings.md`, artefacts |
| Agent choice | Five harnesses | Instruction files for several harnesses; model routing measured by evaluation |
| Improvement loop | None found | `/improve`, improvement agent, evaluation suite |
| Platforms | macOS app | Text files and Node scripts, plus a web application |

"None found" means the searches showed none, not that none exists. The skills platform column rests on the README and skill files except where the gap below says otherwise.

### Gap found in our own assurance gate [V]

`README.md` says the merge gate is structural for instruction-set hash verification, scope immutability against the definition of ready, and `POLICY.md` floors. The required check, "Run assurance gate", runs `.github/scripts/run-assurance-gate.js`, whose built-in checks confirm that `workspace/state.json` and `.github/pipeline-state.json` parse as JSON and that the `artefacts/` directory and `.github/governance-gates.yml` exist, plus four trace fields for regulated stories. Its `traceHash` is a hash of the run's own metadata. None of the three claimed controls is in it. The master ruleset requires that check and two staging end-to-end checks, and zero approving reviews; the unit test job in `pr-checks.yml` is not a required check. Traces are stored on the `traces` branch, not on master as the README says.

Not checked: whether any of the three controls is enforced somewhere outside the required checks, for example by a test inside the unit suite or by a person at review.

## Reasoning

| Option | Assessment |
|--------|------------|
| 1. Adopt Xirp as the session layer for this project | Not now. It is macOS only and this repository's session notes indicate a Windows workstation [I, from the mention of a directory junction]. It is a preview with data terms that need reading first. Nothing stops an individual Mac user trying it. |
| 2. Build an equivalent session manager | No. It is a large desktop product outside the platform's purpose. |
| 3. Keep the architecture, borrow specific ideas | Recommended. The two sit at different layers and can coexist. |

Ideas worth considering, in order:

1. **A diff-against-contract judge in CI.** This comes from Spotify's background agent Honk, not from Xirp: after deterministic checks, a language model compares the diff with the prompt, and Spotify reports it vetoes about a quarter of sessions, with about half of those corrected, mostly for going outside instructions [S]. Our definition of ready contract is a better input than a prompt. This would also help close the scope gap above.
2. **A view across parallel stories:** which worktrees are active, which story and stage each holds, and which needs a person [I].
3. **A software catalog adapter** so `/discovery` and `/definition` can read dependency context from Backstage or Portal where a team has one, instead of only the hand-kept registry [I].
4. **Delegating bulk file reads to a cheaper model.** Spotify reports about 90% savings on bulk reads in one Java monorepo using a Claude Code plugin called shunt; editing and reasoning could not be delegated [S]. This is separate from Xirp.

If someone does run the platform inside Xirp [I, untested]: `CLAUDE.md` should still load in Claude Code sessions, but our skills would probably not appear in Xirp's Skills tab because they are not registered in a harness skill folder, and a Xirp worktree followed by `/branch-setup` could nest one worktree inside another.

## If PROCEED

**Unblocked stage:** none was blocked.
**Conditions:** revisit if Xirp gains specification or merge-gate features, ships on Windows or Linux, or a consumer of this platform runs Spotify Portal.

## What remains unknown

- Full text of Spotify's documentation and preview terms; actual behaviour of Xirp; any workflow, hook, permission or audit features the search summaries did not surface.
- Whether transcripts flow to Portal automatically (Spotify's blog suggests so) or only on manual upload (its documentation and FAQ say so).
- Post-beta pricing.

## Sources

- https://xirp.spotify.com/ and https://xirp.spotify.com/plans
- https://portal.spotify.com/blog/introducing-xirp
- https://backstage.spotify.com/docs/xirp , and its /faq, /sessions, /xirp-and-portal and /workspaces/launching-sessions pages
- https://backstage.spotify.com/spotify-for-backstage-terms/xirp-preview-terms
- https://engineering.atspotify.com/2025/12/feedback-loops-background-coding-agents-part-3
- https://engineering.atspotify.com/2026/9/portal-by-spotify-cut-my-claude-code-token-usage-by-90
- https://devlery.com/en/blog/spotify-xirp-agent-session-manager and https://4geeks.com/en/blog/ai-tools/what-is-xirp-spotify-agentic-development-environment (third party)

## Decision log reference

Not logged. The operator has not yet chosen whether to record this in `/decisions`.
