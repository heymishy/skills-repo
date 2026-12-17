# Implementation review: run the rule checks in the web interface and record every result (gac-s4)

**Date:** 2026-12-18
**Reviewer:** three separate AI agents from the builder, read only; this record is the orchestrating session's summary of their reports for story gac-s4. It is not independent of the model.

## First review: FAIL

The web silently skipped every rule check when the results store was not wired, which the injectable adapter rule forbids and which would have left the audit trail empty with nobody told. Other findings: the warning page was the answer to a form post, so a refresh re-submitted the confirm and saved a second set of rows; block mode on the four warn-only stages was partly cosmetic because the stage was already recorded complete; a real merge interaction with the gac-s3 pull request (a parameter name and pinned line numbers). The reviewer also compared the old and new validators on 21,032 cases with no difference in any verdict, exit code or message.

## Second review: FAIL

Fixed: the unwired store now skips only in test mode; anywhere else the person sees "Not recorded" and the log names the store. The notice is now reached by redirect (post-redirect-get), so a refresh saves nothing. The reviewer then found the board's Advance route, a second web confirm path, never showed the notice, and for the last stage could return a false failure. The reviewer attack-tested the new notice route (sign-in, tenant, escaping, open redirect) and found it sound, and ran another differential (262,150 cases, 0 differences).

## Third review: PASS (no HIGH or MEDIUM findings)

The board relay now keeps its redirect and also returns the notice, and the board shows it. Request values cannot set the flags that carry the notice. The reviewer ran a differential of 52,857 cases (every artefact in the repository against all seven gates) with 0 differences, mutation-tested 17 deliberate breakages (15 caught), and confirmed the earlier fixes still hold for NODE_ENV values staging, production, development and unset. Five LOW findings: a malformed notice would leave the board stuck; the "checks could not run" case was worded as "could not be saved"; no test pinned the gate link fields on the board's refusal; a prototype hardening; and the clicked card kept "Advancing..." after a notice. All were fixed in a further commit and tested.

## Browser check by the orchestrating session

On a local test server the board loaded in a real browser with the new notice functions defined; Advance moved a seeded card to the next column; the existing board browser spec passes; and the board's own notice function, called in the live page with sample warning, not-recorded and malformed notices and hostile names, rendered a role alert box with the right labels and a Reload button, wrote hostile text as plain text and never mentioned a pass. Test mode replaces the validator with a stub, so a real failing stage could not be driven locally: the warning for a real failing check has not been seen in a browser.

## Left open

- The real Postgres table has not been run: the store is tested against the fake database only; the first real run is the staging deploy.
- A warning produced by a real failing stage has not been seen in a browser (see above).
- The notice is held in the in-memory session; after a server restart or on another instance it becomes a plain redirect (documented in the plan and a code comment).
- The results table is append-only in code only, not by a database rule.
- The web artefacts may fail checks written for the command line more often than expected; warn mode limits the effect and the failure rate is now recorded.
- The orchestrating session's browser check does not replace a screen reader pass.
