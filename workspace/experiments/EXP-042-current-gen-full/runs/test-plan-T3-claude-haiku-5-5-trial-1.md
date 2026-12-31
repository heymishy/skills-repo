I can't read `package.json`, `playwright.config.js`, or the story and review artefacts, and I can't write files. Everything below is inline, and nothing is saved, so the pipeline state and timing record are not written.

## Decisions made (non-interactive run)

| Step | Recommended option taken | Reason |
|---|---|---|
| Entry check | Proceed | You stated the story has 3 ACs and passed review. I'm taking that as given. |
| Test runner (Step 2) | Option 1, repo standard | Unit and integration runner is unconfirmed because I couldn't read `package.json`. I've used `npm test` as the entry point. **Verify before coding.** E2E is Playwright, per your note about `playwright.config.js`. |
| Test data (Step 3) | Option 1, synthetic | Matches your guidance: seeded 5-card backlog, no PCI or sensitive data. |
| Layout check (Step 3a) | Option 1, E2E browser test | AC1 and AC3 depend on rendered drop position, so jsdom can't verify them. Playwright is configured, so there is no tooling gap. |
| Untestable ACs (Step 4) | None flagged | AC2 is testable at integration level, with an E2E check added. |

## Output 1: Technical test plan

**Story:** BL-2.4, Reorder backlog items by drag-and-drop
**Save to (not written):** `artefacts/backlog-management-ui/test-plans/bl-2-4-reorder-drag-drop-test-plan.md`

### Test data strategy
- **Source:** Synthetic (option 1). Seed 5 story cards, titled "Story 1" to "Story 5", at positions 1 to 5 in that order.
- **PCI or sensitivity:** Not applicable.
- **Ownership:** Self-contained. Each test creates and tears down its own seed.
- **Data gaps:** None.
- **Mocking:** Unit and integration tests mock `PATCH /stories/order` and the GET backlog call. E2E uses the test backend with real persistence.

### AC coverage table

| AC | Summary | Unit | Integration | E2E | Gap type |
|---|---|---|---|---|---|
| AC1 | Drop above target; others shift | — (see note) | — | E1 | CSS-layout-dependent |
| AC2 | Order survives navigation | — | I1, I2 | E3 | Standard |
| AC3 | Position 3 to 1 shifts others down | — (see note) | — | E2 | CSS-layout-dependent |

*Note:* U1–U3 test the pure reorder function only. They support AC1 and AC3 but do not verify them. Per the skill rule, drag-drop ACs are not counted as covered by Unit or Integration.

### Unit tests (reorder function, supporting)

- **U1** `reorderStories moves item from index 2 to index 0 and shifts the others down`
  - Covers: supports AC3 (not coverage)
  - Precondition: `[1,2,3,4,5]`
  - Action: move id 3 to index 0
  - Expected: `[3,1,2,4,5]`
- **U2** `reorderStories moves item downward when target is below its origin`
  - Covers: supports AC1 (not coverage)
  - Precondition: `[1,2,3,4,5]`
  - Action: move id 1 to just above id 4
  - Expected: `[2,3,1,4,5]`
  - Edge case: yes (drop direction)
- **U3** `reorderStories returns an unchanged list when an item is dropped on itself`
  - Covers: edge case
  - Precondition: `[1,2,3,4,5]`
  - Action: move id 2 onto id 2
  - Expected: `[1,2,3,4,5]` with no PATCH call
  - Edge case: yes

### Integration tests (AC2 and the reorder-to-API seam)

- **I1** `on reorder, PATCH /stories/order is called with the full ordered ID array`
  - Covers: AC2 (part 1)
  - Precondition: mocked API, 5 stories
  - Action: trigger reorder move id 3 to top
  - Expected: PATCH body `[3,1,2,4,5]`, one call
- **I2** `backlog renders stories in the order returned by GET, not insertion order`
  - Covers: AC2 (part 2)
  - Precondition: mocked GET returns `[3,1,2,4,5]`
  - Action: mount the backlog view
  - Expected: rendered order is `3,1,2,4,5`

### NFR tests
None for this story (confirmed in the story artefact). No NFR tests written.

### E2E tests (Playwright, real browser)

- **E1** (AC1) `dragging card 4 onto card 2 places card 4 immediately above card 2`
  - Precondition: seeded 5-card backlog
  - Action: `page.dragAndDrop(card4, card2)`
  - Expected: visible order is `1,4,2,3,5`, with card 4 directly above card 2
  - Negative check: card 2 must not stay in place with card 4 below it
- **E2** (AC3) `dragging position 3 onto position 1 moves it to position 1 and shifts the others down`
  - Precondition: seeded 5-card backlog
  - Action: `page.dragAndDrop(card3, card1)`
  - Expected: visible order is `3,1,2,4,5`
  - Negative check: card 1 must not be overwritten or dropped out of the list
- **E3** (AC2) `reordered backlog survives navigation away and back`
  - Precondition: seeded backlog
  - Action: drag card 5 onto card 1, navigate to another page, return to backlog
  - Expected: order is `5,1,2,3,4`, read from the server after reload

Each E2E test runs in a fresh browser context and must not depend on another test's state.

### Gap table

| Gap | AC | Type | Handling | Risk-accept needed |
|---|---|---|---|---|
| Drop position is layout-dependent | AC1 | CSS-layout-dependent | E2E (E1) | No |
| Drop position is layout-dependent | AC3 | CSS-layout-dependent | E2E (E2) | No |

No manual-only handling. No E2E tooling gap.

### TDD status
All tests are written to fail against current code. The reorder function and the PATCH call do not exist yet, so U1–U3, I1, and E1–E3 fail now. I2 fails until the backlog view reads order from GET. Confirm this when the suite is first run.

**Totals:** 3 unit, 2 integration, 3 E2E, 0 NFR. ACs covered: 3 of 3.

## Output 2: AC verification script

**Save to (not written):** `artefacts/backlog-management-ui/verification-scripts/bl-2-4-reorder-drag-drop-verification.md`

**Setup**
1. Open the backlog page in the test environment.
2. Reload the seed so the backlog shows five cards, titled Story 1 to Story 5, top to bottom.
3. Reset before each scenario by reloading the seed.

🔴 marks checks on drag behaviour. Do not skip these at smoke-test time.

**Scenario 1: Drop a card above another card** (AC1) 🔴
1. Click and hold **Story 4**.
2. Drag it onto **Story 2**, dropping it over the upper half of Story 2.
3. Release.
- **Expected:** Story 4 appears directly above Story 2. The order from top is Story 1, Story 4, Story 2, Story 3, Story 5. Stories 2 and 3 move down to make room.
- **Wrong (fail):** Story 2 stays put with Story 4 below it, or Story 4 lands at the bottom of the list.

**Scenario 2: Order survives leaving the page** (AC2)
1. Drag **Story 5** onto **Story 1**.
2. Click any other page in the app, then return to the backlog.
- **Expected:** Order from top is Story 5, Story 1, Story 2, Story 3, Story 4.
- **Wrong (fail):** The original order returns, or the order changes again on return.

**Scenario 3: Move a card from third place to first** (AC3) 🔴
1. Confirm **Story 3** is third from the top.
2. Drag **Story 3** onto **Story 1**.
3. Release.
- **Expected:** Order from top is Story 3, Story 1, Story 2, Story 4, Story 5.
- **Wrong (fail):** Story 1 is overwritten or missing, or Story 3 stays third.

## Output 3: Pipeline state (to write, not written)

Write to `.github/pipeline-state.json` in the project repo, for story BL-2.4:

```json
{
  "stage": "test-plan",
  "updatedAt": "<now, ISO 8601>",
  "testPlan": {
    "status": "written",
    "totalTests": 8,
    "passing": 0,
    "artefact": "artefacts/backlog-management-ui/test-plans/bl-2-4-reorder-drag-drop-test-plan.md"
  },
  "acTotal": 3,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": true,
  "e2eToolingRequired": true
}
```

**Capture log** (`workspace/capture-log.md`, source: agent-auto), to write:
- AC1 and AC3 classified CSS-layout-dependent; E2E chosen over manual-only. Playwright already configured.
- Unit tests U1–U3 test the reorder function only and are not AC coverage.

**Timing record:** not written. Needs `appendTimingRecord({skill: "test-plan", featureSlug: "backlog-management-ui", storySlug: "<story slug>", stage: "test-plan", startedAt})`.

## Completion status

**Test plan drafted for BL-2.4 ✅ (inline only)**
- 3 unit, 2 integration, 3 E2E, 0 NFR, 3 of 3 ACs covered
- Test data: synthetic, ready
- Layout gaps: 2 (AC1, AC3), both covered by E2E

**Not completed:** saving both artefacts, writing pipeline state, writing the capture log, and writing the timing record. Pipeline state is **not** updated.

**Before coding:**
1. Confirm the unit and integration runner from `package.json` and replace `npm test` if needed.
2. Confirm the seed titles "Story 1" to "Story 5" match the test seed.
3. Have a domain expert review the verification script before implementation.