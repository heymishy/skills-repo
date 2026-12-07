# Spike Output: What the web UI needs to run the design step well

**Spike:** web-ui-design-step
**Parent feature:** 2026-12-06-design-mockup-generation
**Discovery artefact:** `artefacts/2026-12-06-design-mockup-generation/discovery.md`
**Outcome:** REDESIGN
**Output date:** 2026-12-08

---

## Uncertainty addressed

What must be built or changed for the web UI to run the design step, and what would make that experience best in class? The experience half is in `research/web-ui-experience.md`.

---

## Options evaluated

### How the web UI reads the screen's code

| Option | Description | Pros | Cons | Verdict |
|--------|-------------|------|------|---------|
| 1 | Application picks the files and fetches them through the GitHub API before the model call | Simple, bounded, no model-driven file access, matches how artefacts are read | Needs the person to confirm which files make up the screen | ✓ Recommended |
| 2 | Give the model a read-file tool and run a tool loop | Finds related files itself | New tool loop in both providers; repository text can steer what is read next | ✗ Not for the first release |
| 3 | Clone the user's repository on the server | Everything available | No persistent disk, one shared root, high isolation risk | ✗ Ruled out |

### How it researches

| Option | Description | Pros | Cons | Verdict |
|--------|-------------|------|------|---------|
| 1 | Separate research call with Anthropic's [web search tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool), capped with `max_uses`, citations built in | Little code; [10 US dollars per 1,000 searches plus tokens](https://docs.claude.com/en/docs/about-claude/pricing), so a few cents of search per run | Anthropic provider only; response parsing must handle several block types | ✓ Recommended |
| 2 | Call a third-party search service from the application | Works with any provider | New supplier, key and data flow | ✗ Only if production does not use Anthropic |
| 3 | Offer no research in the web UI (light run only) | No new capability | Drops discovery item 3 for web users | ✗ Fallback if cost is too high |

The research call is given the kind of screen and the intent, never the repository code. Otherwise text planted in the code, or the model itself, could put private content into a search query.

### How options are drawn

| Option | Description | Pros | Cons | Verdict |
|--------|-------------|------|------|---------|
| 1 | One call to agree the three approaches, then one call per option in parallel | Options appear one by one; stays under the reply cap; one failure does not lose the others | More calls; the approaches must be fixed first or they converge | ✓ Recommended |
| 2 | One call that returns all three | Simple | Likely over the reply cap; nothing to see until the end | ✗ Ruled out |

### Where drafts and versions live

| Option | Description | Pros | Cons | Verdict |
|--------|-------------|------|------|---------|
| 1 | Write to disk, copy each version to a new database table, read disk then database | Matches the existing artefact pattern and ADR-029 (Architecture Decision Record 29, local checkout is canonical); account scoping in the query | New table and migration | ✓ Recommended |
| 2 | Disk only | Nothing new | Drafts lost on every redeploy | ✗ Ruled out |
| 3 | Commit every draft to the user's repository | Durable, no new table | Fills their history with drafts | ✗ Ruled out |

---

## Recommendation

Release in two steps. First, dmg-s1 to dmg-s3 as planned, for people working through a coding agent: it needs no application change and it tests whether the options are any good before the web route is paid for. Second, redefine epic 3 as the web experience, using option 1 in each table above and principles 1 to 6 and 8 from the experience note. Add point-at-a-part and the automatic checks as separate stories after that.

---

## Constraints confirmed

| Constraint | Source | Implication |
|------------|--------|-------------|
| No persistent server disk | `fly.toml`, `fly.staging.toml` | Anything a person expects to find tomorrow needs a database or repository copy |
| Reply cap of 32,768 output tokens by default | `skill-turn-executor.js` | One call per option |
| The model is sent no tools today | `skill-turn-executor.js` | Research is new capability, and the dmg-s3 guard test must change with it |

---

## Discovery fields resolved

| Discovery field | Changed? | Updated value / clarification |
|-----------------|----------|-------------------------------|
| Problem statement | No | |
| Target users | No | |
| MVP scope | Yes, if accepted | New web UI stories; two release steps |
| Out of scope | Yes, only if accepted | "Clicking on the mock-up" would allow clicking to target a change; dragging stays out |
| Assumptions | Yes | The web UI cannot read the user's code today |
| Known risks | Yes | The wait; lost drafts; code leaking into search queries |
| Success criteria | No | Measures proposed in the experience note are not agreed |
| Technical constraints | Yes | No persistent disk; reply cap |

**Discovery re-run needed?**
- [x] No — findings clarify details within the existing framing
- [ ] Yes

---

## Remaining unknowns

See the outcome file.

---

## Decision log reference

Not yet logged: the operator has not decided.
