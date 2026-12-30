# Spike Outcome: Spotify Xirp compared with the skills platform

**Opened:** 2026-12-30 | **Scope:** thorough | **Steps taken:** 7, then a second pass on the same day against the primary pages
**Done condition met:** Yes, for what Spotify documents. The session network was opened to Spotify's hosts and the Xirp documentation, preview terms, product pages and engineering posts were read directly. Xirp was not installed or run.
**Artefact path:** `artefacts/2026-12-30-xirp-comparison-spike/spikes/xirp-comparison-outcome.md`

---

## Outcome: PROCEED

Keep the current architecture. Xirp is not a competing delivery framework: it is a macOS desktop app for running many coding-agent sessions. Borrow a few ideas from it. Separately, fix the gap this spike found in our own continuous integration (CI) assurance gate.

## What was found

Source marks: **[S]** a Spotify page read directly; **[I]** inference by the agent; **[V]** verified in this repository.

### What Xirp is

- "A macOS desktop app for running AI coding agents across multiple projects and sessions", supporting Claude Code, Codex, Gemini CLI, Pi and Cursor [S, docs]. The plans page FAQ names only Claude, Gemini CLI and Codex.
- Beta, proprietary, free for now. Windows and Linux are not supported, and there is no server or remote-session mode [S]. The landing page says sessions run "locally or remotely", which the FAQ contradicts.
- Session features: persistent terminals; an optional new git worktree per session with per-project setup and cleanup scripts; grid view; states Working, Idle, Waiting, Queued, Completed and Failed with notifications; an optional workflow status (backlog, in progress, in review, done, blocked); diff review and pull request status; token and estimated cost per session and day with a daily spend alert; a weekly summary; an `xirp` command line tool that can list and message running sessions [S].
- Skills and rules tabs read the agents' global and project skill folders and files such as `CLAUDE.md` and `AGENTS.md` [S]. Models, permissions and sandboxing stay in each agent's own configuration [S].
- Optional Spotify Portal connection: software catalog, Workspaces with resources, decision records, wiki pages that are proposed by generation and accepted by a person, and uploaded session transcripts, reached through the Model Context Protocol (MCP). It does not work with open-source Backstage [S].
- Transcript upload is manual. Transcripts include the conversation, tool calls, file changes, reasoning and file paths, and are not redacted [S]. Spotify's launch blog says transcripts "flow back into Portal" after each session; the FAQ lists automatic upload as not supported.
- Usage telemetry is on by default and excludes prompts, code and file paths. The app must reach Spotify at least once every seven days [S].
- Spotify reports more than 36,000 internal sessions [S].

### Preview terms (last updated 15 December 2026) [S]

- Spotify may store and use session data, including prompts and source code, to "develop and improve its products and services". The customer keeps ownership.
- The customer warrants it has rights to any employer or third-party code in that data, and indemnifies Spotify.
- Provided as is, with no warranties or indemnities from Spotify; Spotify's liability is capped at USD 5,000; it can be changed or withdrawn at any time; primarily for internal evaluation.
- Section 8 bars a customer from disclosing non-public features, bugs or performance, and from making "any public statement regarding Xirp without Spotify's prior written consent". This binds whoever accepts the terms. This spike was written from public pages without accepting them.

### Side by side

| Area | Xirp | Skills platform |
|------|------|-----------------|
| Purpose | Run and watch many agent sessions | Govern delivery from idea to definition of done |
| Unit of work | Session with a free-text goal | Story with acceptance criteria, tests and a signed-off contract |
| Specification before code | None in the pages read | Discovery, benefit metric, definition, review, test plan, definition of ready |
| Quality gates | None in the pages read; a person reviews diffs and pull requests | Skill-level gates plus CI checks (see the gap below) |
| Traceability | Session history and transcripts | Artefact chain from benefit to production, CI trace records |
| Standards | Local rules and skills folders | Three-tier standards injected at definition of ready |
| Parallel work | Core strength: status, notifications, grid, queued sessions | Worktree per story (`/branch-setup`); no cross-session view |
| Cost visibility | Per session and per day, with alerts | Model routing set from evaluation; no live spend view found |
| Organisational context | Live catalog through Portal | `/ea-registry`, a registry maintained by hand |
| Cross-session memory | Uploaded transcripts and Workspace wiki | `workspace/state.json`, `workspace/learnings.md`, artefacts |
| Improvement loop | None in the pages read | `/improve`, improvement agent, evaluation suite |
| Platforms | macOS app | Text files and Node scripts, plus a web application |

The skills platform column rests on the README and skill files except where the gap below says otherwise.

### Gap found in our own assurance gate [V]

`README.md` says the merge gate is structural for instruction-set hash verification, scope immutability against the definition of ready, and `POLICY.md` floors. The required check, "Run assurance gate", runs `.github/scripts/run-assurance-gate.js`, whose built-in checks confirm that `workspace/state.json` and `.github/pipeline-state.json` parse as JSON and that the `artefacts/` directory and `.github/governance-gates.yml` exist, plus four trace fields for regulated stories. Its `traceHash` is a hash of the run's own metadata. None of the three claimed controls is in it. The same job also runs `bin/skills validate --story` (definition of ready hard blocks H1 to H9) for each story in the feature it resolves, but that step is marked `continue-on-error`, so it reports and cannot fail the job. The master ruleset requires that check and two staging end-to-end checks, and zero approving reviews; the unit test job in `pr-checks.yml` is not a required check. Traces are stored on the `traces` branch, not on master as the README says.

Not checked: whether any of the three controls is enforced somewhere outside the required checks, for example by a test inside the unit suite or by a person at review.

## Reasoning

| Option | Assessment |
|--------|------------|
| 1. Adopt Xirp as the session layer for this project | Not now. It is macOS only and this repository's session notes indicate a Windows workstation [I, from the mention of a directory junction]. Its preview terms put rights and indemnity obligations on the user. |
| 2. Build an equivalent session manager | No. It is a large desktop product outside the platform's purpose. |
| 3. Keep the architecture, borrow specific ideas | Recommended. The two sit at different layers and can coexist. |

Ideas worth considering, in order:

1. **A diff-against-contract judge.** From Spotify's background agent Honk, not Xirp. After formatting, build and test verifiers, a language model compares the diff with the original prompt before a pull request is opened. It vetoes about a quarter of sessions and the agent corrects about half of those; the most common cause is going outside instructions; Spotify has not yet evaluated the judge itself [S]. Our definition of ready contract is a better input than a prompt, and running it in CI would help close the gap above [I].
2. **Status, "needs you" and cost across parallel stories.** Xirp does this per session. The useful addition for us is tying it to story and pipeline stage [I].
3. **A software catalog adapter** so `/discovery` and `/definition` can read dependency context from a catalog, including open-source Backstage, which Xirp does not support [I].
4. **Delegating bulk file reads to a cheaper model.** Spotify's Claude Code plugin shunt blocks reads of files over 350 lines and sends them to a worker model, with mean bulk-read savings of about 90% on one Java monorepo. It needs a Portal instance; editing and reasoning are not delegated [S]. The hook pattern could be copied without Portal [I].

If someone does run the platform inside Xirp [I, untested]: `CLAUDE.md` should load and appear in the Rules tab, but our skills would probably not appear in the Skills tab because they are not in a harness skill folder. Xirp adds hooks and a status line wrapper to coding agents' settings [S]. Running `/branch-setup` inside a Xirp worktree could nest worktrees, which Xirp's settings page advises against.

## If PROCEED

**Unblocked stage:** none was blocked.
**Conditions:** revisit if Xirp gains specification or merge-gate features, ships on Windows or Linux, leaves preview, or a consumer of this platform runs Spotify Portal.

## What remains unknown

- How Xirp behaves in use.
- The Master Customer Agreement, acceptable use policy and AI terms that the preview terms incorporate were not read.
- Pricing after the beta.

## Sources

- https://backstage.spotify.com/docs/xirp and its FAQ, getting started, sessions, projects, settings, changelog, Portal and Workspace pages
- https://backstage.spotify.com/spotify-for-backstage-terms/xirp-preview-terms
- https://xirp.spotify.com/ and https://xirp.spotify.com/plans
- https://portal.spotify.com/blog/introducing-xirp
- https://engineering.atspotify.com/2025/12/feedback-loops-background-coding-agents-part-3
- https://engineering.atspotify.com/2026/9/portal-by-spotify-cut-my-claude-code-token-usage-by-90

## Decision log reference

Not logged. The operator has not yet chosen whether to record this in `/decisions`.
