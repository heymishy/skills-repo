# Spike B findings so far: tenant isolation and unpaid model use

**Date:** 2027-01-02 | **Status:** In progress, outcome not yet set | **Method:** reading code on master. Nothing below has been reproduced on a running server.

| Risk | State | Evidence |
|------|-------|----------|
| Saved documents are shared between tenants | **Open, serious** | `computeArtefactSavePath` (`src/web-ui/routes/skills.js`) gives `artefacts/<slug>/<skill>.md` with no tenant in it; the slug is the date plus the feature name (`routes/journey.js`). The root is the app's own folder unless `WUCE_TENANT_ROOT_BASE` is set, which it is not in the Fly config files, and `ctpl-s1` recorded it as unset on both apps on 2026-10-29. Two tenants who use the same feature name on the same day would write and read the same file. |
| Platform's own backlog shown on `/journey` | Closed | `ctpl-s1`, merged in #1037. |
| Other readers of the shared folder | Not yet checked | `ctpl-s1` named nine other route files and required an audit. No such audit was found. |
| Prompt-cache scoping (listed as open in the roadmap) | Closed by reading | Both turn paths pass `tenantId` and `sessionId`, and `_anthropicSystem` adds a scope line. |
| Unpaid model calls | Open | `ai-suggestion` and `POST /products/new` have no credit check or rate limit. |

## Next

Reproduce the shared-document case with two tenants against the real server code and a stub model, including whether one tenant's text reaches the other's screen or model prompt. Then audit the other readers.
