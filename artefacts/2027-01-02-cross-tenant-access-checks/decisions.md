# Decisions: oiso-s1

## The check runs in the router, not in each handler

- **Date:** 2027-01-02
- **Context:** Handlers were expected to call the guard, and several did not.
- **Decision:** `middleware/resource-access-gate.js` applies the one guard to every path carrying a journey or session ID, before any handler, body read or credit reservation. Handlers keep their stricter checks.
- **Rationale:** A new route under these paths is covered by default.

## Only the owner changes a session

- **Date:** 2027-01-02
- **Context:** Team members could run turns and edit in some session routes but not others.
- **Decision:** Reading a session is open to the same tenant; changing it or running the model is the owner's.
- **Rationale:** One rule for all session routes. It removes some actions a team member had.

## Records with no owner and no tenant belong to the platform

- **Date:** 2027-01-02
- **Context:** They were open to every signed-in user.
- **Decision:** Only the `PLATFORM_TENANT_ID` tenant may open them; if it is unset, nobody can.
- **Rationale:** Fail closed.
