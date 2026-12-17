# Implementation review: the gate detail panel (gac-s3)

**Date:** 2026-12-17
**Reviewer:** a separate AI agent from the builder, read only; this record is the orchestrating session's summary of its report for story gac-s3. It is not independent of the model.

## Review: PASS (no HIGH findings)

The reviewer tried to break the rule file route (parent folder paths, encoded and double-encoded paths, absolute and drive paths, backslashes, null bytes, trailing spaces, case changes, array and missing values) and every one returned 400. A listed file returned 200, and a symlink cannot escape because the real path is checked as well. Every interpolated value is escaped, and the not-found notice echoes nothing from the request. Reliability always reads "Not measured"; old results come only from experiment manifests whose status is complete, are labelled old, and carry model and date from the file. The 422 response keeps its existing fields and gains two; the HTML page appears only for a browser that asks for it, and the board and its relay never do. Only contract files changed, and the design colour check passes on all five source files.

## Findings and what was done

- MEDIUM: the failure page used the bare page shell, so it had no navigation and lacked the content-type header. Fixed: the server passes its pool and the page uses the shared navigation wrapper, with the header; two tests added (36 tests now pass).
- MEDIUM: if a caller sent a browser Accept header to the board relay, the HTML body would fail its JSON read. No caller does; left open and listed below.
- LOW: a leftover scaffold comment in the test file. Removed.
- LOW: the Dockerfile copies the whole experiments folder (about 14 MB) when only each manifest is read. No secrets found; left as it is, because Docker cannot copy one file per folder without flattening.
- LOW: the "Platform default" text is generic, because no editable setting exists yet (gac-s10).
- LOW: the Escape handler runs on any key press, so Escape inside another control also closes the panel.

## Left open

- The board and approval screens show the failure as plain text, so the gate link is not clickable there (those files are outside the contract).
- Two cited rule files (`scripts/validate-trace.sh`, `.github/scripts/run-assurance-gate.js`) are not in the deployed image; the panel says so.
- The first journey change was written before its test (red-first slip); the tests now cover it.
- No screen reader pass, no Linux screenshot baselines, and the reviewer did not run the browser spec.
