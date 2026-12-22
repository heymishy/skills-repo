# Implementation review: gac-s9b label a sample of judged outputs and keep the judge agreement

**Branch:** feature/gac-s9b (builder commits e72df08ce test and 7b540d264 feat; reviewer additions in 5ae2b9e7d and the commit that carries this record). **Verdict:** PASS WITH FINDINGS. No HIGH or MEDIUM finding. Four LOW findings (one fixed by added tests, three accepted or for the owner). Every acceptance criterion (AC1 to AC8) has a test that really asserts it.

## Spec and quality

- Scope matches the DoR contract: `src/enforcement/judge-labels.js`, `scripts/judge-labels.js`, `governance/judge-labels.jsonl` (empty, tracked, no CR), the edit of `scripts/check-eval-results.js` (labels check added, about 15 lines), the test file and the plan. No CI or `package.json` change. A test (N2) checks that nothing under `src/web-ui/` mentions the module.
- Blind labelling (headline risk a): every print path of the label command was read. It prints only the item number, skill, case id, the sanitised output text, the fixed prompt, "Saved: item N labelled pass|fail by <name>" (the person's own answer) and fixed or sanitised error text. The verdict (`judgePass`) is read in one place only, `computeAgreement`. Probe with outputs containing "pass", "fail", "verdict", "score", "true", "false" and escape sequences: only the output text itself carried those words. The hash-refusal path prints no scores and no text, asks nothing (added R1; mutations M03, M04, M42 killed). The `agreement` command prints counts and the ratio only.
- Integrity (b): `verifyOutput` reads the bytes, hashes them, and compares with the run line's `outputHash` before returning any text, so the text cannot be shown before the check. The label stores the run line's hash. The path guard resolves against the repository root and requires the root plus a separator, so `../x`, absolute paths, `workspace/../../x` and a sibling folder with the same prefix are refused (probed, then pinned by R2). Eligible runs also need the file to exist inside the root.
- Terminal safety (c): `sanitize` strips C0 (except line feed and tab), delete, C1 and text direction marks, and is applied by `say()` for everything printed by the label session, and to every error and success line elsewhere. Names pass `validateLabeller` (letters, digits, space, dot, hyphen, apostrophe, 1 to 60 after trim) before any item is shown.
- Sample (d): round-robin over sorted skill names, seeded shuffle (mulberry32) within a skill after a stable sort, so the same refresh and seed give the same sample; the sample id is derived from refresh and seed and a second draw is refused with nothing appended; fewer than 30 judged runs with an output file, or fewer than 5 skills, refuses naming both shortfalls; only runs of the named refresh whose case file is under `skills/` are eligible.
- One label per item (e): refused in `addLabel`, in the command's `--item` path, and in the file check. Agreement refuses unless 30 items are labelled over at least 5 skills, and computes `agreed` as label equals `judgePass` (a stand-in of 24 of 30 gives 0.8).
- Append-only and LF (f): every append is one JSON line plus a line feed; a file that does not end in a line feed is not appended to; the checker compares earlier lines with the base ref (`git show <base>:governance/judge-labels.jsonl`) and rejects CR characters. The checker does NOT re-derive `agreed` from the run lines or compare label hashes with the run lines. The story does not require it: AC7 asks for valid lines, links (label needs a sample, agreement needs 30 labelled items) and unchanged earlier lines. See L2.
- Readline input (g): the path that no test exercises was run for real by copying the script and module to a temporary folder and piping input. Checked: a normal answer, an empty answer (reprompts, five failures end the session with nothing saved), end of input after answers (stops cleanly, saved labels kept, exit 0), end of input at once, answers with CRLF line endings and with no final line feed, and `/dev/null` input. No bug found. Only cosmetic: when input is piped, the next line starts on the same line as the prompt (a person at a terminal presses Enter, so it does not show).

## Timings (seconds, wall time alone, Windows)

| File | Runs |
|---|---|
| `tests/check-gac-s9b-judge-labels.js` as built (17 tests) | 13.8 (file timer 13.6) in this review; story NFR asks for under 10 |
| `tests/check-gac-s9b-judge-labels.js` with R1 to R10 (27 tests) | 8.3, 8.1 (the earlier 13.8 was while other agents were running) |
| `tests/check-gac-s8a-eval-refresh.js` (34 passed) | 4.9 |
| `node scripts/check-eval-results.js --base origin/master` | exit 0 (labels file not on base: noted, not an error) |

`tests/check-pcr-s1-test-runner.js` was not run (known load-related timing test).

## Mutations (source restored with `git checkout -- <file>`, `git status --short` empty after each; run of `tests/check-gac-s9b-judge-labels.js`)

First run against the builder's 17 tests, then survivors re-run after the added tests.

| # | Mutation | Builder tests | Killed by |
|---|---|---|---|
| M01 | sanitize strips almost nothing | killed | T14 |
| M02 | print helper not sanitised | killed | T14 |
| M03 | judge verdict printed with the item | killed | T4, T9 |
| M04 | run scores printed on hash refusal | survived | R1 |
| M05 | hash check skipped | killed | T6 |
| M06 | path guard removed | survived | R2 |
| M07 | guard without the separator (sibling prefix) | survived | R2 |
| M08 | name length 61 accepted | killed | T15 |
| M09 | name allows a slash | survived | R3 |
| M10 | name allows a line break | survived | R3 |
| M11 | name not trimmed | killed | T15 |
| M12 | seed ignored | killed | T2 |
| M13 | no shuffle within a skill | killed | T2 |
| M14 | round robin removed | survived | R4 |
| M15 | four skills accepted | killed | T3, T8 |
| M16 | 29 items | killed | T1, T3, T5, T7, T8, T9, T11 |
| M17 | 31 runs needed | survived | R4 (exactly 30 runs) |
| M18 | 6 skills needed | survived | R4 (exactly 5 skills) |
| M19 | same sample drawn twice | killed | T2 |
| M20 | unjudged runs eligible | killed | T3 |
| M21 | non-corpus runs eligible | survived | R4 |
| M22 | run without an output file eligible | killed | T3 |
| M23 | other refreshes eligible | survived | R4 |
| M24 | second label accepted (in addLabel) | survived | R5 |
| M25 | agreement without all 30 labelled | killed | T8 |
| M26 | agreement without 5 skills | killed | T8 |
| M27 | agreement counts only pass with pass | killed | T7, T9, T12 |
| M28 | agreement divided by 29 | killed | T7, T11, T12 |
| M29 | CRLF written | killed | T1, T11, T12 |
| M30 | earlier-line comparison skipped | killed | T11 |
| M31 | CR in the file not reported | survived | R6 |
| M32 | file check allows a label twice | survived | R6 |
| M33 | checker script ignores the labels file | killed | T11 |
| M34 | checker passes no base ref | survived | R7 (real git repository) |
| M35 | addLabel skips its own hash check | survived | R5 |
| M36 | label stores a wrong hash | killed | T5 |
| M37 | file check ignores the labeller rule | survived | R6 |
| M38 | file check ignores the agreement ratio | survived | R6 |
| M39 | carriage return kept | killed | T14 |
| M40 | C1 controls kept | killed | T14 |
| M41 | an error line not sanitised | survived | R8 |
| M42 | hash refusal does not stop the session | survived | R1 |
| M43 | labelled items shown again | killed | T4, T5, T7, T8, T9, T11, T12 |
| M44 | second agreement allowed | survived | R8 |
| M45 | no line-feed guard before append | survived | R10 |
| M46 | agreement compare written with "not fail" | equivalent mutant (judgePass is always boolean) | none possible |
| M47 | agreement line prints labellers unsanitised | equivalent mutant (names are validated before they are saved and the file check rejects others) | none possible |
| M48 | raw (untrimmed) labeller name passed to addLabel | equivalent mutant (addLabel validates and trims again) | none possible |
| M49 | answer not lowercased | survived | R9 |
| M50 | skip saves a label | killed | T5 |

50 mutations ran. 24 were killed by the builder's tests, 23 survived and were killed by the added tests (R1 to R10), 3 are equivalent mutants. The tree was clean after every one.

## Findings

- L1 (fixed): 23 of 50 mutations survived the builder's tests: the output path guard had no test at all, the 30-run and 5-skill boundaries, other refreshes and non-corpus runs, the round robin, the checks inside `addLabel`, the file check's own rules (CR, repeated label, labeller name, ratio), the base-ref comparison through git, a second agreement, the line-feed guard and answer parsing. Added R1 to R10 (10 tests; 17 became 27 passing); all 23 are now killed.
- L2 (for the owner, accepted): the check script does not re-derive `agreed` from the run lines, nor compare a label's `outputHash` with the run line. A hand-written agreement line with a consistent but wrong count would pass the check in a pull request; the only protection is that the command computes it and review sees the line. The story does not require re-derivation (AC7), so it is not a defect. If wanted, it is a small later story (the checker would also read `governance/eval-results.jsonl`).
- L3 (accepted): the output path guard allows any file under the repository root, not only `workspace/experiments/eval-refresh-<id>/`, and does not resolve symbolic links. This matches the guard of gac-s8a (the story asks for "inside the repository root"), and a run line is append-only, committed by pull request, and the file's hash must match. A hand-edited run line could point at another tracked file and have it shown to the labeller. Tightening to the experiments folder is a one-line change if the owner wants it.
- L4 (accepted): the test file took 13.8 s alone once while other agents were running (the NFR says under 10 s); 8.1 to 8.3 s measured quiet. The 25 s guard is only a hang guard.

## Not run

- A real terminal session (manual verification scenario 5: typing at a real terminal, Ctrl-D, Ctrl-C). The piped-input run above covers end of input but not a live terminal.
- `tests/check-pcr-s1-test-runner.js` (known timing test).
- The real refresh data (needs gac-s8c); everything used made-up run lines and output files in temporary folders, no network and no key.
