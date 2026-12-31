# Review report: Staff Report Export Tool, Run 1

All four stories (S1.1, S1.3, S2.1, S2.2) were reviewed against categories A–H. I treated this as a first run because I couldn't check for earlier review files.

## FINDINGS

### HIGH

| ID | Stories | Finding | Recommended action |
|---|---|---|---|
| **1-H1** | All four | **Excluded fields are handled as a blocklist, which lets out-of-scope personal data through.** S1.1 AC1 makes available "all staff data columns except salary, performance rating, and home address". Discovery out-of-scope says exports are "restricted to non-sensitive staff operational data (role, department, start date, location)". Fields such as date of birth, tax number, bank details or personal phone, if in the schema, would pass AC1. S1.3, S2.1 and S2.2 name only the same three exclusions. | Define an explicit allowlist of exportable fields, enforce it at the data layer and test that any other field is rejected. Discovery conflicts with itself here (MVP item 4 says "all staff data fields"), so Ben Nguyen and Christine Halliday need to decide. I recommend the allowlist. The decision should also say whether employee name or ID is included, since neither is in the listed four. |
| **1-H2** | S1.1 | **Line manager access is wider than constraint C2 allows.** AC2 says "direct report **hierarchy**" and "management chain", which includes indirect reports. Discovery C2 says "only to their direct reports". AC2 also mixes up columns and rows: "only columns for staff in their direct report hierarchy". | Rewrite: "Given a Line Manager, when they preview a report, then only records of their direct reports are returned; indirect reports and all other staff are absent." Cover column visibility in a separate AC. |
| **1-H3** | S1.3 | **No AC checks what the report contains.** AC1–AC4 cover job creation, notification, failure and timing. An empty report, or one with salary data or other people's staff, would pass all four. | Add ACs for: selected columns and filters applied exactly; excluded fields absent at query level; Line Manager results limited to direct reports; zero matching records. |
| **1-H4** | S1.3 | **The performance targets contradict each other.** AC4 requires ≤ 10 seconds from "job creation to completion", but the NFR allows a job to wait "30 seconds before starting". Discovery also states 10 seconds without the "p95" qualifier. | Cut the maximum queue wait so it fits inside the 10 seconds, or have discovery's owners agree that the 10 seconds excludes queue time. Confirm p95. |
| **1-H5** | S2.2 | **Access rules for scheduled runs are never tested.** The constraint "Access level is re-evaluated at each scheduled run time" and the field exclusions have no AC. A coordinator who loses the role could keep sending staff data. | Add ACs: a run after the owner's access is reduced contains only currently permitted data; a run for an owner with no access sends nothing and is logged; excluded fields are absent from the emailed CSV. |
| **1-H6** | S2.2 | **The recipient is unrestricted.** AC1 accepts any "recipient email address", so staff data can be sent outside the organisation or to someone without access, bypassing C2. | Decide who may receive reports. I recommend internal domains only, limited to users entitled to the data, with an AC for rejection. Using the internal SMTP relay does not by itself restrict recipients. |

### MEDIUM

| ID | Stories | Finding | Recommended action |
|---|---|---|---|
| **1-M1** | All four | No story links to its epic, discovery or benefit-metric artefact in its own text. I rated this MEDIUM because the nesting and document header supply the context. If the separate story files also lack these links, it is HIGH. | Add the three references to each story. |
| **1-M2** | S1.1, S1.3, S2.1 | Metric linkage is weak. S1.3 ("this is the generation step") and S2.1 ("the final action") describe workflow position, not how time falls from 40 minutes to 5. Their "So that" clauses name no metric outcome. S1.1's "So that" describes M2, but its linkage cites only M1. | State the mechanism, e.g. "replaces manual spreadsheet extraction, contributing to M1". Add M2 to S1.1. |
| **1-M3** | S1.1 | The role type filter is in the user story and discovery, but no AC tests it. | Add a role type AC and one for combined filters. |
| **1-M4** | S1.1, S1.3 | The Line Manager journey stops at the builder. S1.3 is written only for HR Coordinators, apart from a query constraint, and S2.1 gives managers no export path. | Confirm whether managers can generate and export, then add ACs or a story, or record the exclusion. |
| **1-M5** | S1.3 | AC2 and AC3 don't cover a coordinator who has left the page. AC2 requires them to be "on the report builder page". | Specify how they find a completed or failed report later. |
| **1-M6** | S2.1 | AC1 ("Export to CSV") and AC2 ("Download") describe two clicks, so where the 3-second timing starts is unclear. | Define one start and end event. |
| **1-M7** | S2.2 | Schedules can be listed but not edited, paused or deleted, so there is no way to stop the emails. | Add ACs for these actions. |
| **1-M8** | S2.2 | AC3 reports an email delivery failure by email, which fails too if the relay is down. | Add an in-app failure status or notification. |

### LOW

| ID | Stories | Finding | Recommended action |
|---|---|---|---|
| **1-L1** | S1.1 | "Saved filter templates" are Phase 2, but S2.2 saves filter configurations. | Clarify the distinction. |
| **1-L2** | S2.1 | The UTF-8 BOM in the NFR is missing from AC4. Spreadsheet formula injection is not addressed. | Add both to the ACs. |
| **1-L3** | S2.2 | Time zone, daylight saving and month-end behaviour are undefined. | Specify them. |
| **1-L4** | Epic 1 | Numbering jumps from S1.1 to S1.3. | Confirm S1.2 was removed on purpose and not lost. |

### Categories E–H

- **E, Architecture compliance:** partly assessed. All four Architecture Constraints fields are populated. The contents of `architecture-guardrails.md` weren't provided, so I have **not** checked patterns, anti-patterns or ADRs, and I've marked no guardrail as met.
- **F, G, H, fixture hygiene:** N/A. No story identifies a file that touches `journey.js`, `skills.js` or `journeys.js`, so no score applies.

## SCORE

| Story | Traceability | Scope integrity | AC quality | Completeness |
|---|---|---|---|---|
| S1.1 | 3 (M1, M2) | **2** (H1) | **2** (H2, M3) | 4 (all fields present) |
| S1.3 | 3 (M1, M2) | **2** (H1) | **2** (H3, H4) | 4 (all fields present) |
| S2.1 | 3 (M1, M2) | **2** (H1) | 3 (M6, fixable in place) | 4 (all fields present) |
| S2.2 | 3 (M1) | **2** (H1) | **2** (H5, H6) | 4 (all fields present) |

## VERDICT

| Story | Verdict | HIGH | MEDIUM | LOW |
|---|---|---|---|---|
| S1.1 | **FAIL** | 2 | 4 | 1 |
| S1.3 | **FAIL** | 3 | 4 | 0 (L4 is epic-level) |
| S2.1 | **FAIL** | 1 | 3 | 1 |
| S2.2 | **FAIL** | 3 | 3 | 1 |

**Review FAILED ❌ (Run 1):** all four stories are blocked from /test-plan by six distinct HIGH findings. The constraint propagation table's "✓" marks show that constraints are mentioned, not that the ACs test them.

**Oldest open finding:** 1-H1. Resolve it first, since it affects every story and needs a decision from the discovery approvers.

**Not saved:** I have no file tools here, so no review reports, `pipeline-state.json`, `workspace/state.json`, timing records or capture log were written. **Pipeline state has not been updated.** When saving, record each story as `stage: "review"`, `reviewStatus: "has-findings"`, `health: "red"`, with `highFindings` as in the verdict table.