# Spike Outcome: What the web UI needs to run the design step well

**Opened:** 2026-12-08 | **Scope:** thorough | **Steps taken:** 8
**Done condition met:** Yes, with one limit: web sources were read as search summaries because page fetching was blocked.
**Artefact path:** `artefacts/2026-12-06-design-mockup-generation/spikes/web-ui-design-step-outcome.md`

---

## Outcome: REDESIGN

### What was found

| Capability the step needs | In the web UI today | Evidence |
|---------------------------|---------------------|----------|
| Read the feature's discovery, metrics and decisions | Partly: earlier artefacts and reference text are put into the prompt | `src/web-ui/routes/skills.js` `buildSystemPrompt` |
| Read the screen's code in the user's repository | Missing. The server's file root is the platform's own checkout unless per-account roots are set, which no known deployment does. GitHub reading exists for artefacts, not for code | `src/web-ui/adapters/repo-root.js`, `artefact-fetcher.js` |
| Let the model ask for a file | Missing in practice. The prompt describes read and list requests, but nothing in `src/` calls the code that runs them | `routes/journey.js` `buildSystemPrompt`, `modules/tool-executor.js` `processModelOutput` has no caller |
| Research the web | Missing. No tools are sent to the model, and the non-streaming call reads only the first content block | `src/modules/skill-turn-executor.js` |
| Draw several full screens | Partly: one reply is capped at 32,768 output tokens by default, so options need separate calls | `skill-turn-executor.js` `DEFAULT_MAX_TOKENS` |
| Keep drafts and versions | Missing. Neither deployment config mounts a disk, so files written on the server are lost when it is redeployed. The database holds one text artefact per journey and skill | `fly.toml`, `fly.staging.toml`, `adapters/journey-store-pg.js` |
| Show a mock-up safely | Planned (dmg-s9), recipe proven in Chromium | `spikes/safe-display-outcome.md` |
| Save an approval to the user's repository | Present for artefacts, with the user's own token | `adapters/artefact-commit-writer.js` |

### Reasoning

dmg-s9 and dmg-s13 assume that the design step already runs in the web UI and only needs a preview. Three things it depends on are missing: reading the user's code, researching, and keeping drafts. A preview pane built as written would have nothing to show. This is a change to the shape of epic 3, so the outcome is REDESIGN, not PROCEED. Nothing found makes the web route impossible.

The lost-drafts finding also corrects the decision of 2026-12-07 that the pane reads from the server working folder. Reading from that folder is still right while the file is there, but it needs a durable copy behind it, which is the disk-then-database pattern the application already uses for artefacts.

---

## If REDESIGN

**What needs to change:** epic 3 gains the stories below, and dmg-s9 and dmg-s13 follow them. Epic 1 (dmg-s1 to dmg-s5) is unaffected and can proceed.

| New or changed | What it does | Depends on |
|----------------|--------------|------------|
| New: read the screen's code | Fetches the chosen screen's files through the GitHub API with the user's own token, scoped to the account, with size limits, passed to the model as labelled data | dmg-s3 |
| New: run the step in the web UI | Brief, research, one model call per option, streamed progress, credit use recorded | The story above |
| New: durable drafts and versions | Database copy of each option and revision, scoped by account; disk first, database when the file is gone | None |
| Changed: dmg-s9 | Preview plus side-by-side comparison and version history; reads through the durable store | The two above |
| Optional: point at a part | Click an element to target a change request. Needs the discovery's out-of-scope line changed | dmg-s9 |
| Optional: checks before showing | Contrast, control labels and design tokens checked by code | dmg-s9 |
| Changed: dmg-s3 test plan | The guard "web UI requests carry no tools" becomes "only the research call carries a tool, and it is web search" | The run story |

**Suggested direction:** see `web-ui-design-step-output.md` for the options compared.

**Return to:** `/definition` for epic 3, then `/review` for the new and changed stories.

---

## What remains unknown

- Which model provider production uses. Web search as described is an Anthropic API tool; the code also has a Copilot provider, where it was not checked.
- Credit cost of a full run in the web UI. The trial figure of about 200,000 tokens came from a coding tool, not from this application.
- Whether 4 minutes holds in the web UI, and whether parallel option calls shorten it.
- Whether selected web pages can be summarised well enough with web search alone.
- Point-at-a-part inside a sandboxed frame has not been prototyped against a real generated page. The walkthrough does it without a frame.

---

## Discovery fields resolved

| Discovery field | Changed? | Updated value / clarification |
|-----------------|----------|-------------------------------|
| Problem statement | No | |
| MVP scope | Yes, if accepted | Items 2, 3 and 5 need new web UI work that no story covers |
| Assumptions | Yes | "Reading code and styles" is untested for the web UI, which cannot read the code today |
| Known risks | Yes | Add: the wait during generation; drafts lost on redeploy; user code leaking into web search queries |
| Technical constraints | Yes | No persistent server disk; one reply cannot hold three full screens |

**Discovery re-run needed?**
- [x] No — findings clarify details within the existing framing
- [ ] Yes

---

## Decision log reference

Not yet logged: the operator has not decided.
