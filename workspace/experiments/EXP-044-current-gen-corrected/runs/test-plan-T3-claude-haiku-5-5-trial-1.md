# Test plan: BL-2.4 Reorder backlog items by drag-and-drop

Choices made without operator input (non-interactive run):
- **Test runner (Step 2):** Repo standard. The repo test setup says `npm test` runs `node scripts/run-all-tests.js` with plain Node `assert` scripts, and Playwright is used for browser tests. I could not open `package.json` directly, so this comes from the repo test setup note. Confirm before the first run.
- **Test data (Step 3):** Mixed (option 6). Synthetic backlog fixtures of 5 cards for unit and integration tests. The PATCH `/stories/order` call is mocked there. E2E runs against a seeded test environment with the same 5 cards. No PCI or sensitive-data follow-up applies, since the story handles no payment or personal data.
- **Layout-dependent ACs (Step 3a):** AC1 and AC3 depend on drop position in the rendered layout. Option 1 (Playwright E2E) applies. Playwright is configured (`playwright.config.js`), so there is no tooling gap.
- **AC4 scope:** No AC covers error handling when PATCH fails. I have not written a test for it. See open items.

---

## Output 1: Technical test plan

**Saved to (intended):** `artefacts/backlog-management-ui/test-plans/bl-2-4-reorder-backlog-drag-drop-test-plan.md`
*(Feature and slug are inferred from the discovery reference. Confirm them.)*

### Test data strategy

| Item | Decision |
|---|---|
| Source | Mixed |
| Unit | Synthetic array of 5 story IDs/titles generated in test setup |
| Integration | Synthetic cards; `PATCH /stories/order` and backlog GET mocked |
| E2E | Seeded test environment with 5 known cards, reset before each scenario |
| Sensitivity / PCI | Not applicable |
| Data gaps | None known. Confirm the seeded E2E environment is reachable from CI. |

### TDD discipline

All 11 tests must fail before implementation. The reorder function `moveStory` does not exist yet, so the unit tests fail on import. The integration and E2E tests fail because no drag handler or order PATCH exists. No test is expected to pass before coding starts.

The drag-and-drop library is not decided. Unit tests therefore target a pure reorder function and do not depend on the library. Interaction behaviour is tested only in E2E.

### AC coverage table

| AC | Summary | Unit | Integration | NFR | E2E | Classification |
|---|---|---|---|---|---|---|
| AC1 | Drop above target; others shift | U2, U4 | I1 | — | E1 | CSS-layout-dependent (E1) |
| AC2 | Order persists across navigation | — | I2 | — | E3 | Standard |
| AC3 | Position 3 → position 1, others shift down | U1 | I1 | — | E2 | CSS-layout-dependent (E2) |

### Gap table

| AC | Gap type | Handling | Risk-accept needed? |
|---|---|---|---|
| AC1 | CSS-layout-dependent | E2E (E1) | No |
| AC3 | CSS-layout-dependent | E2E (E2) | No |

No manual-only gaps remain. Both layout-dependent ACs are covered by E2E.

### Unit tests (`scripts/run-all-tests.js`, plain `assert`)

Target module (proposed): `src/backlog/reorder.js`, export `moveStory(ids, draggedId, targetId, position)`, where `position` is `before` or `after`. Confirm the module path and signature.

| ID | Name | AC | Precondition | Action | Expected |
|---|---|---|---|---|---|
| U1 | moveStory moves a card from position 3 to position 1 | AC3 | `[A,B,C,D,E]` | Move C before A | `[C,A,B,D,E]` |
| U2 | moveStory places dragged card immediately before target | AC1 | `[A,B,C,D,E]` | Move D before B | `[A,D,B,C,E]` |
| U3 | moveStory is a no-op when dragged card is dropped on itself | AC1 (edge) | `[A,B,C,D,E]` | Move C before C | `[A,B,C,D,E]` (same array, no change) |
| U4 | moveStory handles downward moves | AC1 | `[A,B,C,D,E]` | Move A before D | `[B,C,A,D,E]` |
| U5 | moveStory rejects an unknown story ID | Edge | `[A,B,C,D,E]` | Move `X` before A | Throws; input array unchanged |

Edge flag: U3, U5. U5 also checks that the input is not mutated.

### Integration tests (mocked API)

| ID | Name | AC | Precondition | Action | Expected |
|---|---|---|---|---|---|
| I1 | drop sends PATCH /stories/order with the post-move ID array | AC1, AC3 | Backlog rendered from mocked GET with 5 cards | Simulate drop via the component's drop handler, using the reorder function | One PATCH to `/stories/order`; body is the full new ordered array of IDs |
| I2 | backlog load renders persisted order | AC2 | Mocked GET returns `[C,A,B,D,E]` | Mount backlog view | Cards render in order C, A, B, D, E |
| I3 | PATCH body contains every story ID exactly once | AC1, AC2 | 5-card backlog | Reorder, then inspect PATCH body | Length 5; no duplicates; no missing IDs |

### NFR tests

None. The story states "None for this story." No NFR tests are written.

### E2E tests (Playwright, `tests/e2e/`)

Use `page.dragAndDrop()` or the Playwright drag API. Seed 5 cards and reset before each test. Confirm the exact run command against `package.json` (see open items).

| ID | Name | AC | Layout-dependent | Steps | Expected |
|---|---|---|---|---|---|
| E1 | Drag card 4 above card 2 | AC1 | Yes | Drag card 4 onto the upper half of card 2 | Card 4 is directly above card 2 in DOM order and by bounding-box `y`. Card 2 has moved down. Card 4 is not below card 2 (negative check). |
| E2 | Drag card at position 3 to position 1 | AC3 | Yes | Drag card 3 onto the upper half of card 1 | Order is 3, 1, 2, 4, 5 by DOM order and by `y`. |
| E3 | Order persists after navigating away | AC2 | No | Apply E2's reorder; navigate to another page; return to backlog | Order is 3, 1, 2, 4, 5. Real PATCH is confirmed by a 2xx response. |

### Expected failure state before implementation

- U1–U5: fail on import, because `src/backlog/reorder.js` does not exist.
- I1–I3: fail, because no drop handler or order PATCH exists.
- E1–E3: fail, because no drag-and-drop exists in the UI.

---

## Output 2: AC verification script

**Saved to (intended):** `artefacts/backlog-management-ui/verification-scripts/bl-2-4-reorder-backlog-drag-drop-verification.md`

🔴 = layout-dependent. Do not skip at smoke-test time.

### Setup

1. Start the app and the test backend. Use the project's run instructions. Confirm how `.env` is loaded before starting the server (see open items).
2. Seed the test backlog with exactly 5 stories, in this order: **Alpha, Bravo, Charlie, Delta, Echo**.
3. Open the Backlog page.

**Reset between scenarios:** Re-seed the backlog to Alpha, Bravo, Charlie, Delta, Echo.

### Scenario 1 🔴: Drop a card above another card (AC1)

1. Starting order: Alpha, Bravo, Charlie, Delta, Echo.
2. Drag **Delta** and drop it on the **upper half of Bravo**.
3. **Expected:** The list reads **Alpha, Delta, Bravo, Charlie, Echo**. Delta sits directly above Bravo. Bravo, Charlie, and Echo have shifted down by one position as needed.
4. **Negative check (broken behaviour):** Delta must not land below Bravo, must not jump to the top or bottom of the list, and must not cause any card to disappear or duplicate.

### Scenario 2 🔴: Move the third card to the first position (AC3)

1. Starting order: Alpha, Bravo, Charlie, Delta, Echo.
2. Drag **Charlie** (position 3) and drop it on the **upper half of Alpha** (position 1).
3. **Expected:** The list reads **Charlie, Alpha, Bravo, Delta, Echo**. Charlie is at position 1. Alpha has moved to position 2. Bravo has moved to position 3.
4. **Negative check (broken behaviour):** Alpha must not stay at position 1. Bravo must not stay at position 2. Charlie must not appear twice or be missing.

### Scenario 3: Order survives leaving the page (AC2)

1. Starting order: Alpha, Bravo, Charlie, Delta, Echo.
2. Apply Scenario 2's move. The list reads Charlie, Alpha, Bravo, Delta, Echo.
3. Navigate to a different page in the app (for example, the dashboard).
4. Return to the Backlog page.
5. **Expected:** The list still reads **Charlie, Alpha, Bravo, Delta, Echo**.

### Scenario 4: Dropping a card on itself changes nothing (edge)

1. Starting order: Alpha, Bravo, Charlie, Delta, Echo.
2. Drag **Charlie** and drop it on **Charlie**.
3. **Expected:** The list is unchanged: Alpha, Bravo, Charlie, Delta, Echo.

---

## State updates (not written)

This run has no file-write tools, so I have not written any of the following. Apply them to the project repo.

**`.github/pipeline-state.json`, story BL-2.4:**
```json
{
  "stage": "test-plan",
  "updatedAt": "<now, ISO 8601>",
  "testPlan": {
    "status": "written",
    "totalTests": 11,
    "passing": 0,
    "artefact": "artefacts/backlog-management-ui/test-plans/bl-2-4-reorder-backlog-drag-drop-test-plan.md"
  },
  "acTotal": 3,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": true,
  "e2eToolingRequired": true
}
```
`e2eToolingRequired` is `true` because E1 and E2 use Playwright. Playwright is already configured, so no tooling gap is recorded.

**`.github/pipeline-timings.jsonl`:** Append one record. I could not capture a real start timestamp, so replace the placeholder before saving:
```json
{"skill":"test-plan","featureSlug":"backlog-management-ui","storySlug":"bl-2-4-reorder-backlog-drag-drop","stage":"test-plan","startedAt":"<ISO 8601 captured at start of work>"}
```

**`workspace/capture-log.md` (source: agent-auto):**
- Layout-dependent ACs AC1 and AC3 assigned E2E (Playwright), not manual.
- Mixed test data: synthetic fixtures for unit and integration; seeded environment for E2E.
- Reorder logic specified as a pure function so tests do not depend on the undecided drag-and-drop library.

---

## Open items

1. **Confirm the E2E run command.** The repo test setup does not state how Playwright tests run. Check `package.json`. The `npm test` script covers only the plain Node suite.
2. **Confirm the `moveStory` module path and signature** (`src/backlog/reorder.js` is a proposal).
3. **Error handling is unspecified.** The ACs do not say what happens when `PATCH /stories/order` fails. Should the UI revert the order and show an error? This needs a product owner decision before tests are written. I have not added a test for it.
4. **Confirm the backlog GET endpoint name** used by I2 and E3.
5. **Confirm the `.env` loading step** before the server starts. The verification script needs the correct start command.
6. **Feature slug and story slug** are inferred. Correct the artefact paths if they differ.