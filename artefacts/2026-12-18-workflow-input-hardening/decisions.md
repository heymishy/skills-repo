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
- **Decision:** the owner approved adding `governance/check-list.json` to the contract for that one change (155 to 158 in those 14 entries). Given in conversation as "Yes" to "Do you approve adding governance/check-list.json (14 line numbers, 155 to 158) to wfh-s1's contract?"
