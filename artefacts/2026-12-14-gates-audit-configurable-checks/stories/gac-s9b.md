## Story: Let a person label a sample of judged outputs, and keep how often the judge agrees

**Story ID:** gac-s9b
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e3-current-evidence.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`

## User Story

As a **sceptical lead engineer**,
I want to **read model outputs without seeing the judge's verdict, mark each pass or fail, and have the share of times the judge agreed with me kept with my name and the date**,
So that **a judge score can be cited only once it has been compared with people**.

## Benefit Linkage

**Metric moved:** Meta Metric 1 (the judge's scores can be cited, target at least 90% agreement, proposed)
**How:** It produces the human labels and the agreement figure that Meta Metric 1 is measured by. This is the first half of the older story gac-s9 (its criteria AC3 and AC5); the display half is gac-s9a.

## Architecture Constraints

- **The smallest honest version has no new screen (owner question O1, recommended).** A person records a label by running a command in a terminal: it shows one output at a time, as text, and asks for `pass` or `fail`. A web labelling screen would need a new route, role checks, a form with protection against forged requests, the design system and its 768px rule, and tenant rules about who may label; none of that is needed to label 30 outputs once by one or two named people. The honest cost of the smaller version, stated plainly: the labeller is a name typed on the command line, not a signed-in identity (the repository's own commit history, when the label file is committed by pull request, is the second record of who did it), and labelling happens at a keyboard, not in the product. If the owner wants a screen, it is a separate story after this one; nothing here blocks it, because the labels file is the same.
- **Files.** `governance/judge-labels.jsonl` (new, tracked, append-only, LF) with two kinds of line. `sample`: `kind`, `sampleId`, `refreshId`, `seed`, `date`, `items` (a list of `{ item, skill, caseId, runRef }` where `runRef` is the run's `refreshId`, `skill`, `caseId`, `model` and `trial`). `label`: `kind`, `sampleId`, `item`, `label` (`pass` or `fail`), `labeller`, `date`, `outputHash`. `agreement`: `kind`, `sampleId`, `refreshId`, `sampleSize`, `skills` (the list), `agreed`, `agreement`, `labellers`, `date`. The judge's verdict for an item is the `judgePass` on its run line in `governance/eval-results.jsonl` (gac-s8a); the label file never copies it.
- **Sampling.** `scripts/judge-labels.js sample --refresh <refreshId> --seed <n>` draws 30 run lines of that refresh that have a non-null `judgePass` and an output file, spread over at least 5 skills (round-robin over the skills that have runs, then random within a skill using the seed), and appends the `sample` line. With fewer than 30 eligible runs or fewer than 5 skills it refuses and says how many are short. The same seed on the same refresh gives the same sample.
- **Labelling blind.** `label --sample <sampleId> --labeller <name>` shows the next item no one has labelled yet: the skill name, the case id and the saved output text read from the output file; it never prints the judge's verdict, score or a run's scores, and it checks the file's SHA-256 against the run line's `outputHash` first, refusing a mismatch. It reads `pass`, `fail` or `skip` (skip saves nothing). The saved label line is appended before the next item is shown. The judge's verdict is revealed by `agreement` only.
- **Agreement.** `agreement --sample <sampleId>` refuses unless all 30 items have a label and the labelled items cover at least 5 skills; it then appends one `agreement` line: `agreed` is the number of items where the label equals the judge's pass or fail, `agreement` is `agreed / sampleSize`. Each item has exactly one label: two people may share the 30 items between them, but an item is never labelled twice, so there is no disagreement between labellers to resolve.
- **Untrusted text.** Output text and names printed in the terminal are written after control characters are removed (so a stored output cannot rewrite the terminal). Labeller names are limited to letters, digits, spaces, dots, hyphens and apostrophes up to 60 characters.
- **Named constraints.** Product constraint 5 (instruction sets and governance records are versioned and append-only) governs the labels file; product constraint 12 (model keys come from the secrets store, never a tracked file or the web process) applies by this story handling no key at all; ADR-013 (rules are read and applied only in the shared governance package under `src/enforcement/`) is why the sampling and agreement logic lives in `src/enforcement/judge-labels.js`. Added at readiness on 2026-12-22 when the definition of ready gate (check H9) found the section cited no named constraint; no behaviour changes.
- **Append-only.** `scripts/check-eval-results.js` (gac-s8a) is extended to validate this file the same way: valid lines of known kinds, earlier lines unchanged.
- **Not in the web process.** The script and module `src/enforcement/judge-labels.js` are required by nothing under `src/web-ui/` (the display story reads the file with its own reader, gac-s9a). The repository is public and the outputs are model answers to the platform's own synthetic corpus cases, never tenant data; a test asserts the sample is drawn only from runs of corpus files under `skills/`.
- **Needs real outputs.** The real sample needs a real refresh (gac-s8c). Building and testing this story uses made-up run lines and output files in a temporary folder.

## Dependencies

- **Upstream:** gac-s8a (the run lines, output files and the check script); gac-s8b is not needed to build it; gac-s8c is needed to use it for real
- **Downstream:** gac-s9a (shows the agreement record), gac-s13

## Acceptance Criteria

**AC1:** Given a refresh with at least 30 judged runs over at least 5 skills, When a sample is drawn, Then 30 items from at least 5 skills are saved under a sample id with the seed, the same seed gives the same sample, and fewer than 30 eligible runs or fewer than 5 skills is refused with the shortfall named and nothing appended.

**AC2:** Given a sample, When a person labels an item, Then they see only the skill, the case id and the output text, never the judge's verdict or scores, and the label is appended with the labeller's name, date and the output's hash before the next item is shown.

**AC3:** Given an output file whose hash does not match its run line, When it is about to be shown, Then it is refused with the item named and no label is saved.

**AC4:** Given 30 labelled items from at least 5 skills, When agreement is computed, Then one record is appended with the agreement, sample size, skills, labeller names and date, and the agreement equals the share of items where the label equals the judge's verdict (a stand-in with 24 agreeing items of 30 gives 0.8).

**AC5:** Given fewer than 30 labelled items, or labelled items from fewer than 5 skills, When agreement is asked for, Then it refuses, says what is missing, and appends nothing; and the judge's verdict was not printed by any earlier command.

**AC6:** Given an item that already has a label (by anyone), When someone tries to label it again, Then it is refused and the earlier label is unchanged (labels are never changed).

**AC7:** Given the labels file, When it is checked, Then it passes only if every line is valid and earlier lines are unchanged, and a label without a sample, an agreement without 30 labelled items, or an edited earlier line fails naming the line.

**AC8:** Given output text or a labeller name with control characters or terminal escape sequences, When it is shown or saved, Then the control characters are removed from what is printed and a name outside the allowed characters is refused.

## Out of Scope

- A labelling screen, sign-in based identity, a second-person approval of labels.
- Choosing the sample size or the 90% target (set in the benefit metric; this story uses 30 and 5 skills as the owner stated).
- Showing agreement anywhere on the gates view (gac-s9a); changing the judge model; re-labelling.
- Running a refresh (gac-s8a to gac-s8c).

## NFRs

- **Performance:** The test file finishes in under 10 seconds alone.
- **Security:** No credentials; text sanitised for the terminal; no tenant data; no network.
- **Accessibility:** Command line text only; every prompt is plain words, no colour-only meaning.
- **Audit:** Labelling records who and when; labels and agreement are append-only and committed by pull request.

## Complexity Rating

**Rating:** 2
**Scope stability:** Unstable (the owner may choose a screen, question O1)

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
