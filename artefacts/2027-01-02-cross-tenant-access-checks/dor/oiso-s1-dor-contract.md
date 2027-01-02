# Contract: oiso-s1

**Will change:** `src/web-ui/middleware/journey-access.js`, a new `middleware/resource-access-gate.js`, `server.js` (one router check), `routes/skills.js` (session owner and tenant), `routes/journey.js` (resume backfill), the new test and existing tests whose fixtures lack tenant IDs.

**Will not change:** file storage locations, sign-in, handlers' own stricter checks.
