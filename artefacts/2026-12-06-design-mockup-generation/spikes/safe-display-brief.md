# Spike brief: safe display of generated mock-up HTML

**Feature:** 2026-12-06-design-mockup-generation
**Confirmed by:** Hamish King, 2026-12-06
**Question:** can the web UI show a generated mock-up (HTML we did not write) without it reaching the signed-in session?
**Type:** 1, technical feasibility
**Blocking:** /definition for the first slice (items 5 and 9)
**Scope:** standard, up to 6 steps
**Done condition:** a prototype run against the real server in test mode shows mock-up HTML in a sandboxed frame with a restrictive content security policy. A hostile mock-up must fail to read the session cookie or the parent page, call an app endpoint with the session, navigate the parent page, or send data out. A written result lists what the frame can and cannot do.
**Out of scope:** building the real preview pane; the Claude Code file route (a local file never touches a session).
**PROCEED:** a sandbox recipe works and goes into the stories. **REDESIGN:** the preview needs a separate origin or a download-only route. **DEFER:** it cannot be shown safely, so the preview is download-only for now.
