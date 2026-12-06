# Spike Outcome: safe display of generated mock-up HTML

**Opened:** 2026-12-06 | **Scope:** standard | **Steps taken:** 5
**Done condition met:** Yes
**Artefact path:** `artefacts/2026-12-06-design-mockup-generation/spikes/safe-display-outcome.md`

---

## Outcome: PROCEED

### What was found

A prototype ran against the real web UI server in test mode, with a signed-in session (page title "Skill session — definition", cookie `session_id`, HttpOnly, SameSite=Lax). A hostile mock-up tried to read the cookie and the parent page, read an authenticated app page, open a window, navigate the parent, post a form to the parent, and send requests to a second server on the same host. It was shown in four frame variants. The script is in `safe-display-evidence/prototype.js` and the raw results in `safe-display-evidence/results.json`.

| Attempt | No sandbox (control) | `sandbox="allow-scripts"`, no CSP | `sandbox="allow-scripts"` + CSP | `sandbox=""` + CSP |
|---|---|---|---|---|
| Read the parent page's title | Succeeded | Blocked | Blocked | Scripts do not run |
| Read the parent's local storage | Succeeded (read the planted secret) | Blocked | Blocked | n/a |
| Read an authenticated app page with the session | Succeeded (status 200, real page) | Blocked | Blocked | n/a |
| Send the session cookie to another server | **Sent** (cookie value arrived at the second server) | Request arrived, **no cookie** | **No request arrived** | **No request arrived** |
| Open a new window | Opened | Blocked | Blocked | n/a |
| Navigate the parent page away | Succeeded | Did not navigate | Did not navigate | Did not navigate |

One form POST to the app was observed in the whole run. Sandboxed frames without `allow-forms` cannot submit forms, so the browser blocks it by definition, but I did not record which frame sent the one POST that was seen.

Two further facts about the app today:
- The web UI sets no content security policy and no frame-restriction headers on any response (the response headers of a page are `content-type` and `transfer-encoding` only). There is no existing mechanism for showing untrusted HTML. The markdown renderer strips `<script>` and `<iframe>` with patterns, which is not a safe way to show a whole HTML page.
- The session cookie is already HttpOnly and SameSite=Lax. That did not stop an unsandboxed frame, because a same-origin frame can read the page and make requests from it.

### Reasoning

A sandbox without `allow-same-origin` gives the frame an opaque origin, so it cannot reach the cookie, the storage, the parent page or credentialed same-site requests. `allow-scripts` alone is enough for a mock-up to be interactive (tabs, toggles). But without a content security policy the frame can still send data out in the URL of an image or a request (it arrived at the second server, without a cookie), so anything the mock-up contains, including sample data drawn from the user's own artefacts, could leave. Adding a policy with `default-src 'none'` and no network sources stopped that in the prototype. Both controls together met the done condition: the hostile mock-up could not read or call anything with the session, could not move the parent, and could not send anything out.

---

## If PROCEED

**Unblocked stage:** /definition for the first slice (items 5 and 9).
**Conditions:** these must hold for PROCEED to remain valid, and should become acceptance criteria:
1. The preview frame always carries `sandbox="allow-scripts"` and never `allow-same-origin`, `allow-top-navigation`, `allow-forms` or `allow-popups`.
2. A content security policy of `default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'` is applied. Where it is injected as a meta tag it goes first in the document, ahead of any generated content. Preferred: serve the mock-up from its own route with the policy as a response header, so generated markup cannot be placed ahead of it.
3. Mock-ups carry their own fonts and images as data or inline styles, because the policy blocks outside sources. This is a rule for the generator.
4. The page that hosts the frame ignores any message the frame posts to it, unless a story deliberately adds one.
5. A browser test repeats this hostile mock-up against the real preview pane and fails if any row in the table above changes.

---

## What remains unknown

- Only Chromium was tested. Firefox and Safari follow the same sandbox rules, but I did not run them.
- The policy was applied by a meta tag in the frame's own document. A response header on a dedicated route was not tried, and is expected to be at least as strong.
- Hostile attempts were the ones listed. Other attacks (for example a very large or slow mock-up used to hang the page, or a mock-up that looks like the real sign-in page to trick a user) were not tested. The second is a risk of any displayed mock-up and is partly a matter of labelling the frame clearly as a preview.
- The absence of any content security policy on the rest of the web UI is a separate hardening gap and was not investigated further here.
