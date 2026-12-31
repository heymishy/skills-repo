# Review: Staff Report Export Tool (Run 1)

**Result: all 4 stories FAIL, with 10 HIGH findings. None should go to /test-plan yet.**

I reviewed all 4 stories (S1.1, S1.3, S2.1, S2.2), treating this as a first run. I have no file access here, so the reports below are not saved and pipeline state is not updated.

## Decisions needed first

These start in the discovery artefact, so editing stories alone won't settle them. Owners: Ben Nguyen and Christine Halliday.

| # | Question | Recommendation |
|---|----------|----------------|
| D1 | Which fields can be reported? Out-of-scope limits exports to "role, department, start date, location". C1 excludes only three field types, and MVP item 4 says coordinators access "all staff data fields". | Use an explicit allowlist. Add names or identifiers only by approved decision. |
| D2 | Scope item 2 says export within **3 seconds**. The performance requirement "from scope item 2" says generation within **10 seconds**. | Treat them as separate limits: generation ≤10 s and export ≤3 s. |
| D3 | Can a scheduled report be emailed to any address? | Restrict to internal users who are authorised to see the data. |

---

## FINDINGS

### Across the batch
- **B-M1:** Numbering jumps from S1.1 to S1.3. *Action:* confirm whether S1.2 was dropped or is missing. S1.1 relies on a "report preview" that no story defines.
- **B-M2:** "All constraints propagated to all stories" overstates coverage. The constraints are written into the stories, but S1.3 and S2.2 have no AC that tests them. *Action:* mark ✓ only where an AC verifies the constraint.

### S1.1: Column selector and filters
`review/s1.1-review-1.md` · 2026-12-31

| ID | Cat. | Finding | Recommended action |
|----|------|---------|--------------------|
| 1-H1 | B | AC1: "all staff data columns except salary, performance rating, and home address". This would expose any other field, such as date of birth or bank details, against discovery's out-of-scope limit. | Resolve D1, then list the permitted fields in AC1. |
| 1-H2 | C | AC2: "only columns for staff in their direct report hierarchy... outside their management chain". This confuses columns with rows. "Hierarchy" and "chain" also allow indirect reports, but C2 says **direct reports only**. | Rewrite as a row-level rule: only direct reports appear. Add an indirect report as a negative case. |
| 1-H3 | C | The story promises filters by "department, role type, and date range", but no AC tests **role type**. | Add a role type AC and one for combined filters. |
| 1-M1 | C | No AC shows excluded fields are unavailable to Line Managers, or rejected if requested directly. | Add a negative AC covering both roles and a crafted request. |
| 1-M2 | D | The persona is HR Coordinator, but AC2 is Line Manager behaviour with no user story of its own. | Split out a Line Manager story, or name both personas. |
| 1-L1 | B | Out-of-scope "Saved filter templates" could be read as conflicting with S2.2's saved definitions. | State that saving for scheduling is in S2.2. |

### S1.3: Report generation engine
`review/s1.3-review-1.md` · 2026-12-31

| ID | Cat. | Finding | Recommended action |
|----|------|---------|--------------------|
| 1-H1 | D | "NFRs: None recorded." Discovery requires generation within 10 seconds for up to 50,000 rows. | Add that NFR with its dataset size. |
| 1-H2 | C | AC1–AC3 test only job status. None checks that the report has the selected columns, applied filters and complete rows, which is the point of the story. | Add an AC for dataset accuracy and completeness, plus a zero-results case. |
| 1-H3 | C | No AC tests C1 (excluded at query layer) or C2 (Line Manager limited to direct reports). | Add one negative AC for each. |
| 1-M1 | C | AC2 notifies only "when the coordinator is on the report builder page". Nothing covers navigating away. | Add an AC for how they find the completed report later. |
| 1-L1 | A | "So that I receive an accurate, complete dataset" names no metric outcome, though the benefit linkage cites M1. | Tie it to producing the report within M1's 5 minutes. |
| 1-L2 | E | "Runs as a background job" is a design choice with no discovery or ADR reference. | Cite the ADR or record the decision, and check it can meet 10 seconds. |

### S2.1: CSV export
`review/s2.1-review-1.md` · 2026-12-31

| ID | Cat. | Finding | Recommended action |
|----|------|---------|--------------------|
| 1-H1 | B, D | NFR: "available within 5 minutes of report generation completing". Discovery says **3 seconds**. This allowance alone uses all of M1's 5-minute target. | Change to ≤3 s for up to 50,000 rows, subject to D2. |
| 1-H2 | C | AC2: "the report downloads successfully" cannot be meaningfully tested. That leaves only two substantive ACs. | Specify the file received, its rows and columns, filename and UTF-8 encoding. |
| 1-M1 | C | AC1 says "Export to CSV... is prepared", then AC2 introduces an undefined "Download" click. | Define one flow with observable states. |
| 1-M2 | C | AC3 covers another user's report, but not an owner whose access has since been reduced. | Add an AC that checks access again at export time. |
| 1-L1 | C | Nothing addresses spreadsheet formula injection, although files are intended for Excel. | Add an AC to neutralise cells that would run as formulas. |

### S2.2: Scheduled delivery
`review/s2.2-review-1.md` · 2026-12-31

| ID | Cat. | Finding | Recommended action |
|----|------|---------|--------------------|
| 1-H1 | B | AC1 accepts any "recipient email address". Staff data could go to someone with no access, including externally, which bypasses C2. | Resolve D3 and add an AC rejecting unauthorised recipients. |
| 1-H2 | C | No AC tests excluded fields on scheduled runs, or that access is "re-evaluated at each scheduled run time". | Add ACs for both, including an owner who has lost access. |
| 1-M1 | C | Schedules can be listed (AC4) but not edited, paused or deleted. | Add at least delete or disable, with any scope note needed. |
| 1-M2 | C | A saved fixed date range would filter every recurring run to the same start dates. | Define whether date ranges are fixed or relative. |
| 1-M3 | C | AC3 reports email delivery failure by email, which may fail for the same reason. | Add an in-app failure status or notification. |
| 1-M4 | D | "Estimated effort:" is blank. | Add an estimate. |
| 1-M5 | C | AC2 requires delivery within 5 minutes, while the NFR allows this at p95. | Use one threshold in both. |
| 1-L1 | C | Schedule time of day has no timezone or daylight saving rule. | State the timezone. |

### Categories E–H
- **E (architecture):** not assessed beyond S1.3 1-L2, because `architecture-guardrails.md` was not available to me.
- **F, G, H (fixture hygiene):** N/A, as no story names a touched file.

---

## SCORE

I assumed the per-story epic, discovery and benefit-metric links and the coverage matrix are in order.

| Story | Traceability | Scope integrity | AC quality | Completeness |
|-------|--------------|-----------------|------------|--------------|
| S1.1 | 4: M1 linked | **2**: 1-H1 | **2**: 1-H2, 1-H3 | 4: persona gap only |
| S1.3 | 3: weak "So that" | 4: design note only | **2**: 1-H2, 1-H3 | **2**: 1-H1 |
| S2.1 | 4: M1 linked | 3: inherits D1 | **2**: 1-H2 | **2**: 1-H1 |
| S2.2 | 4: M2 linked | **2**: 1-H1 | **2**: 1-H2 | 3: effort blank |

## VERDICT

| Story | Verdict | HIGH | MEDIUM | LOW |
|-------|---------|------|--------|-----|
| S1.1 | **FAIL**: field and access rules are wrong or untested | 3 | 2 | 1 |
| S1.3 | **FAIL**: output, access rules and performance are unverified | 3 | 1 | 2 |
| S2.1 | **FAIL**: contradicts the export time limit | 2 | 2 | 1 |
| S2.2 | **FAIL**: allows data to reach unauthorised recipients | 2 | 5 | 1 |

There are also 2 batch-level MEDIUM findings.

**Next step:** settle D1–D3, fix the HIGH findings, then re-run /review. Start with S1.1 1-H1, since the field list affects all four stories.

---

## Not yet recorded

**Pipeline state was not updated.** Apply these values to `.github/pipeline-state.json` and `workspace/state.json`, after saving the reports under `artefacts/2026-02-14-staff-report-export/review/`.

All four stories take `stage: "review"`, `reviewStatus: "has-findings"`, `health: "red"` and `updatedAt: 2026-12-31`. Set `highFindings` to S1.1: 3, S1.3: 3, S2.1: 2, S2.2: 2.

No timing records or guardrail entries were written.

**For `workspace/capture-log.md` (source: agent-auto):**
- Constraints were copied into stories without ACs to test them.
- Discovery performance targets were lost or changed in the stories.
- An exclusion list replaced discovery's narrower list of permitted fields.