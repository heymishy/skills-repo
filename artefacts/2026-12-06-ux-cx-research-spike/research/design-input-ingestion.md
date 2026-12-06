# Addendum: bringing Figma files and mock-ups into the outer loop

**Date:** 2026-12-06 | Proposal only; nothing built or tested against Figma.

## Where we are

- `/design` and `/discovery` read files from `artefacts/[feature]/reference/`. Images are described in `templates/reference-index.md` as "visible but not processed as structured data".
- The web UI upload accepts `.md` files only, up to 1 MB (`src/web-ui/modules/reference-validator.js`), and writes them as UTF-8 text. Mock-ups cannot be uploaded there today.
- Nothing links a story or acceptance criterion to a screen.

## Two constraints that shape the design

1. **Figma's Model Context Protocol (MCP) server only accepts clients listed in Figma's catalogue**, such as Claude Code, VS Code and Cursor ([remote server setup](https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/)). The inner loop in Claude Code can use it. Our web app cannot on the documented path, so it would need Figma's REST (web) API or file uploads.
2. **Read limits are tight on free and view-only seats.** The MCP page lists 20 reads a month ([rate limits](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/)); other Figma sources say 6; the REST API has its own limits ([REST limits](https://developers.figma.com/docs/rest-api/rate-limits)). Fetch once at approval and cache. Solo engineers often have no paid seat or no Figma at all, so Figma must be optional.

## Proposal: one "design input" record, several ways in

| Source | How it arrives | Priority |
|---|---|---|
| Screenshot, photo of a sketch, exported PNG or PDF | Upload | First: works for everyone |
| Figma frame link | Claude Code: MCP (`get_design_context`, `get_screenshot`, `get_variable_defs`). Web app: REST API with the user's own token | Second |
| HTML mock-up made outside the platform | Upload or repository path | Second |
| Existing product screen | Screenshot, as the "before" | With the first |

Each screen gets one entry in `reference/design-manifest.md`: screen ID, name, source link and node ID, snapshot image and its hash, states covered, who approved it and when. The snapshot matters because a Figma file can change after approval, which would break traceability.

## How each loop stage uses it

| Stage | Behaviour |
|---|---|
| `/discovery`, `/ideate` | Accept links or images as source material |
| `/design` | Ingest, list the screens and flow, and report what is missing (empty, loading, error, narrow width), colours or components outside the design system, and accessibility problems. The operator approves |
| `/definition` | Stories and acceptance criteria cite screen IDs |
| `/definition-of-ready` | A UI story cites an approved screen or records a one-line waiver |
| Inner loop | Coding agent receives the snapshot and, where available, Figma context. Output from Figma is React and Tailwind by default, so it must be treated as reference and rewritten for our server-rendered HTML |
| `/verify-completion` | Built screen shown beside the approved snapshot at two widths; a person judges the match |
| `/definition-of-done`, `/trace` | Sign-off recorded; flag screens whose source changed since approval |

## Risks to handle in the stories

- Text inside design files and images is untrusted input to the agent and must not be followed as instructions.
- Store Figma tokens encrypted (`src/web-ui/utils/token-crypto.js` exists), accept only Figma hostnames for links, and validate uploaded file types by content.
- Not verified: whether the web app's model calls can send images at all. Check this first; without it, upload gives storage but no analysis.

## Policy conflicts to resolve

- `product/constraints.md` item 10 says the platform does not generate design artefacts, and `product/mission.md` says it is not a design tool. **The main report's proposal that `/design` produce a rendered mock-up conflicts with this, and I missed it.** Ingesting is consistent; generating needs the constraint changed.
- Item 8 says design artefacts are "referenced, not embedded". Storing a pinned snapshot needs an explicit reading of that rule.

## Suggested first slice

Upload an image in the web UI or drop it in `reference/`, record it in the manifest, have `/design` produce the screen list and gap report, and cite screen IDs in stories. Add Figma links after that proves useful.
