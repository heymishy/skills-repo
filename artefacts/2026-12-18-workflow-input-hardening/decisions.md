# Decisions: workflow input hardening

---

## 2026-12-18: Write a short-track story for workflow input hardening

**Context:** Two workflow files place values from pull request and push events in script text.
**Decision:** The story wfh-s1 exists: pass those values to the scripts through environment variables and add a test that keeps it that way.
**Rationale:** The owner agreed in conversation with "OK as you suggest" to a recommendation to write a short-track fix story for workflow input hardening.

---

## 2026-12-18: The wording in committed files is deliberately generic

**Context:** The repository is public.
**Decision:** Files and the pull request call this "workflow input hardening" and describe only the change itself.
**Rationale:** The owner asked that details stay out of committed files until the change is made.

---

## 2026-12-18: contract widened by the check list's pinned line numbers (Hamish King)

- **Context:** the three added lines in `assurance-gate.yml` moved a line that `governance/check-list.json` pins at line 155 in 14 entries, so `scripts/check-gate-list.js` failed.
- **Decision:** the owner approved adding `governance/check-list.json` to the contract for that one change (155 to 161 in those 14 entries). Given in conversation as "Yes" to "Do you approve adding governance/check-list.json (14 line numbers, 155 to 158) to wfh-s1's contract?" The target number moved from 158 to 161 as lines were added while the story was widened.
- **Standing instruction:** on 2026-12-18 the owner delegated mechanical contract additions of this kind to a reviewer subagent. The reviewer found 14 further entries pinned at 174 (now 180) and 5 pinned at 64 (now 66) in `governance/check-list.json`; the orchestrator re-points them as an accuracy-only change under that instruction.

---

## 2026-12-18: story widened to values from earlier steps, an end-of-options marker and a wider scan

- **Context:** after the first change, further values were still substituted into script text, and the test's scan covered only some ways of writing them.
- **Decision:** the owner agreed ("Yes") to widen wfh-s1 to values produced by earlier steps, an end-of-options marker before the branch-name argument, and a wider scan in the test. An earlier sign-off covered the narrower scope; the owner signed off the widened scope on 2026-12-18, as the DoR records. Wording stays generic while the repository is public.
