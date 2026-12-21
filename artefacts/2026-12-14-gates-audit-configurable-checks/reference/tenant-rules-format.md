# Draft: the organisation rule file format (for gac-s10)

**Status:** draft for the owner's approval. Nothing is built from it until approved.
**Date:** 2026-12-18
**Amended 2026-12-18 (owner approved, decisions.md):** rule 4 changed as above; clarifications accepted: `schemaVersion` is required, duplicate and prototype pollution keys at any depth make the file malformed, and a Given/When/Then minimum above the acceptance criteria minimum is rejected for that setting.

## What the file is for

An organisation keeps its own stricter settings in its own repository. Every surface (the web interface and the command line) reads the same file through the shared governance package and applies it. A setting can only make a rule stricter than the platform's minimum; it can never weaken it.

## What can be set in version 1

Only settings that exist today as hard-coded numbers or as data, so that version 1 changes no behaviour until an organisation writes a file:

| Setting | What it controls | Platform floor | Where the platform value is today |
|---------|------------------|----------------|-----------------------------------|
| `thresholds.acceptanceCriteriaMinimum` | Fewest acceptance criteria a story needs (definition and definition of ready) | 3 | hard-coded in `src/enforcement/cli-outer-loop.js` (two places) |
| `thresholds.givenWhenThenMinimum` | Fewest Given/When/Then clauses a story needs (definition of ready check H2) | 3 | hard-coded in `src/enforcement/cli-outer-loop.js` |
| `modes.<stage>` | Whether a failing check at that stage only warns or blocks (`warn` or `block`) | the platform mode in `governance/check-modes.json` (all warn except definition of ready, which blocks) | `governance/check-modes.json` |

An organisation may raise a number or switch a stage from `warn` to `block`. It cannot lower a number or switch definition of ready to `warn`. Adding its own checks and showing the file's text in the view are later stories, not version 1.

## Where the file lives and what it is called

`governance/tenant-rules.json` on the default branch of the product's connected repository, read through the existing product repository connection (the one that already commits artefacts). If the connection cannot read it, gac-s10 stops and raises it; it builds no second connection. The file is plain JSON, at most 10 KB.

One file per product repository in version 1. An organisation-wide default that products inherit is deliberately left for later, because it adds a precedence rule between two files.

## The shape

```json
{
  "schemaVersion": 1,
  "thresholds": {
    "acceptanceCriteriaMinimum": 4,
    "givenWhenThenMinimum": 4
  },
  "modes": {
    "discovery": "block",
    "benefit-metric": "warn",
    "definition": "block",
    "test-plan": "warn",
    "definition-of-ready": "block"
  },
  "note": "Why we set these (shown to people looking at the gates view, at most 500 characters, plain text)"
}
```

All keys are optional. A missing key means the platform value applies.

## The rules for reading it

1. **Valid:** a threshold is an integer from the platform floor to 20; a mode is `warn` or `block`; the note is text of at most 500 characters. The file must be valid JSON of at most 10 KB with `schemaVersion` equal to 1.
2. **Below a floor:** a value below the platform floor, or a mode weaker than the platform mode, is rejected for that setting only. The platform value is applied, and the rejection (setting, value given, floor) is recorded and shown.
3. **Unknown keys:** ignored, and listed in the view as "not recognised".
4. **Malformed or too large:** the stage is refused with a clear message saying the file is malformed and why; nothing falls back silently to the platform values. (Changed 2026-12-18 with the owner's approval: it previously said the platform values apply.) Malformed means: not valid JSON, not an object, over 10240 bytes, `schemaVersion` missing or not the number 1, or a duplicate or prototype pollution key at any depth.
5. **No file, or no connected repository:** the platform values apply and the view says so, with a link to the product repository connection when none is connected.
6. **Recording:** every recorded check result carries the file's SHA-256 hash (or "none") and which settings were applied, so a later reader can see which rules were in force.
7. **Freshness:** read through a cache of up to 5 minutes, with a refresh button in the view.
8. **Isolation:** one organisation's file is never read for, or shown to, another organisation.

## Where the platform floors live

In a new platform file `governance/platform-floors.json` (numbers and minimum modes), so the floors are data that the shared governance package reads, not numbers repeated in code. The validators read the effective value (the larger of the floor and the organisation's value) from one function.

## The way it splits into stories

1. **gac-s10a: floors and the format.** The platform floors file, a pure function that checks a file's text against the rules above and returns the effective settings plus a list of rejections and notices, and the validators reading their numbers from it (with no organisation file the numbers are 3 and 3, so no verdict changes). No network, no screen.
2. **gac-s10b: reading it.** Fetch the file through the existing product repository connection as an injectable adapter (unwired stub throws, production wiring its own task, a wiring test of behaviour), the 5-minute cache and refresh, organisation isolation, the "no file", "malformed" and "no repository" notices in the gates view, and the hash recorded with each result.
3. **gac-s10c: applying it.** The web confirm step and the command line use the effective thresholds and modes, the gates view shows platform value and organisation value side by side, and a test shows that a raised value actually changes a verdict on both surfaces.

**Final split, revised 2026-12-18 after review run 3 (owner approved, decisions.md).** Build order: gac-s10a1, gac-s10a2; gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2; gac-s10c1a, gac-s10c1b, gac-s10c2; then gac-s10b2a, gac-s10b2b, gac-s10c3, gac-s10c4a, gac-s10c4b. The first group is the thin slice that changes what an organisation can enforce.

- **gac-s10a1:** the pure function that reads the file text against the floors. **gac-s10a2:** the floors and modes loader with its fail closed rules, the `settings` parameter of the validators, templated messages and the frozen verdict fixture.
- **gac-s10b1a:** the tenant-scoped resolver and the reader adapter. **gac-s10b1b:** the cache, per-person reachability and refresh. **gac-s10b1c1:** the confirm-path refusal and the stories-route guard. **gac-s10b1c2:** the relay and board message, the journey page and the two-tenant wiring test.
- **gac-s10b2a:** recording the state, hash and settings. **gac-s10b2b:** the read-state notices and refresh control on the gates view.
- **gac-s10c1a:** thresholds on the web. **gac-s10c1b:** thresholds on the command line (advisory). **gac-s10c2:** modes on the web.
- **gac-s10c3:** continuous integration, advisory: reports against the base branch file and does not block (owner decision, option b).
- **gac-s10c4a:** the settings display and rejections. **gac-s10c4b:** states with no organisation column, platform faults, the test seam and the visual test.

Left for later stories: tenant-added checks (the story's AC6) and showing the file's own text in the view (AC8).

## Version 2 (read by gac-s18a)

A file with `"schemaVersion": 2` is read as version 2. The whole number 2 is required; `2.0` is the same number and is accepted. Any other value (0, 3, text, true, null, 2.5, or no key) makes the file malformed with the reason `schemaVersion is missing or not 1 or 2`, and every caller refuses, as for any malformed file. Everything in version 1 is unchanged, and the result of reading any file (a file, no file, or a malformed file) now also holds `addedChecks` and `ciChecks`, both empty unless the file is version 2. In a version 1 file the two new keys are listed as not recognised and never act. Nothing from the file is ever run, turned into a pattern or used as a path; the authority for the format is `spikes/gac-s18-spike.md` (sections 4.3, 4.5 and 4.8).

An invalid entry is dropped alone with a fixed reason that never echoes a value; the rejection names the setting by position and field (for example `addedChecks[2].type`) and carries the value given cut to 100 characters. A key that is not an array is rejected as a whole (`addedChecks must be an array`). More than 10 `addedChecks` entries or more than 20 `ciChecks` entries: the first 10 or 20 are read and each later one is rejected with the reason `more than 10 entries` or `more than 20 entries`. The file limit of 10240 bytes is unchanged. Rejections are listed in one list in this order: thresholds, modes, note, `addedChecks` entries, `ciChecks` entries. A file whose entries are all rejected still applies the platform values and every valid setting.

| Key | Read as |
|-----|---------|
| `addedChecks` | array of at most 10 entries, each with exactly the keys below (any other key rejects the entry) |
| `addedChecks[].name` | text matching `^[a-z][a-z0-9-]{1,39}$`, unique among added checks (a name with a colon fails the pattern) |
| `addedChecks[].stage` | one of `discovery`, `benefit-metric`, `definition`, `test-plan`, `definition-of-ready` |
| `addedChecks[].type` | one of `heading-present`, `text-present`, `text-absent`, `field-filled` |
| `addedChecks[].text` | text of 1 to 120 characters with no control character, and not only spaces or line breaks (owner decision 2026-12-22: such an entry is rejected alone with the reason `must not be only spaces or line breaks`); never a pattern; returned exactly as written, never trimmed |
| `addedChecks[].mode` | optional, `warn` or `block`; returned as `warn` when absent |
| `addedChecks[].message` | optional text of at most 200 characters with no control character; returned as `null` when absent |
| `ciChecks` | array of at most 20 entries, each with exactly the keys below |
| `ciChecks[].name` | the same pattern as an added check name, unique among declared checks (the same name may appear in both lists) |
| `ciChecks[].workflowFile` | begins `.github/workflows/`, ends `.yml` or `.yaml`, at most 100 characters, no `..`, no backslash |
| `ciChecks[].job` | text of 1 to 100 characters with no control character |
| `ciChecks[].guards` | optional, one of the five stages; returned as `null` when absent |
| `ciChecks[].description` | optional text of at most 200 characters with no control character; returned as `null` when absent |

The pair (`workflowFile`, `job`) must be unique among declared checks, compared exactly (case sensitive); a repeat is rejected. Each accepted entry is returned as a fresh plain object with exactly the fields above, in file order. Judging an added check (gac-s18b), running and recording it (gac-s18c) and showing it (gac-s13) are other stories.

## Questions for the owner

1. Is one file per product repository right for version 1, with an organisation-wide default left for later?
2. Is `governance/tenant-rules.json` the name and place you want?
3. Are these three settings (two thresholds and the stage modes) the right first set, given they are the only hard-coded numbers and the only per-stage data that exist today?
4. Should the command line read the same file from the working copy of the repository it is run in, so both surfaces apply it?
