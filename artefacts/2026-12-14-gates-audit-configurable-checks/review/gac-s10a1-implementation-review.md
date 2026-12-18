# Implementation review: the rule file interpretation function (gac-s10a1)

**Date:** 2026-12-18
**Reviewer:** a separate AI agent from the builder, read only; this record is the orchestrating session's summary of its report for story gac-s10a1. It is not independent of the model.

## Review: FAIL, then fixed

The reviewer wrote about eighty adversarial inputs against the function and found one wrong verdict. A file of about 4 KB with arrays nested 2,000 deep, written into a setting that must be an object (or a number), made the rejection path call `JSON.stringify` on the nested value, which overflowed the stack and threw. A pure function that must always return a result could be made to throw by a tenant-authored file. Fixed in a second commit: a rejected array or object that cannot be rendered becomes the fixed tag `[array]` or `[object]`, otherwise it is cut to 100 code points as before. The orchestrating session re-ran the original crashing inputs at depths 1,500, 2,000 and 4,900 in all three places (`thresholds`, `modes`, a threshold value): each returns a normal rejected result.

What held: duplicate keys at every depth and in arrays, keys spelled with different escapes, keys that differ only after normalisation (correctly not duplicates), forbidden keys at any depth including a 700-deep chain, the size limit measured after normalisation, bytes versus characters, the note limit in code points, the hash identical for CRLF, LF and BOM forms, purity (no clock, no file access, no logging, inputs not mutated), and the builder's interface decisions (accepting either shape of the modes argument, throwing `TypeError` for invalid floors or modes, which is fail-closed). 45 mutants were run against the tests: all were killed except two that mattered, both fixed by new tests (the cut of an object or array value, and treating an array as a key-tracking frame).

## Findings and what was done

- HIGH: deeply nested array crashed the function: fixed with tests at two depths in six places.
- MEDIUM: the cut of an object or array `given` was untested: test added. Repeated strings and same-keyed objects inside arrays were untested: tests added.
- MEDIUM: the unrecognised-key list is unbounded tenant text: not changed in the function (the story allows it); recorded in `decisions.md` as a note for the recording and display stories, which must escape, truncate and cap it.
- LOW: large input is hashed before the size check, `-0` and `1e999` can appear in a rejection's `given`, a platform floor above 20 is the platform's choice: left as they are and recorded.

## Left open

- Every caller must wrap the call and treat a throw as refuse (recorded in `decisions.md` for gac-s10a2, gac-s10b1c1 and gac-s10c1b).
- The 143 tests passed before the first commit's review; 159 pass now. The red phase for the first commit is not visible in git because it is a single commit; the builder reported it task by task.
- No second full review was run on the fix: the orchestrating session verified it mechanically against the reviewer's original inputs.
