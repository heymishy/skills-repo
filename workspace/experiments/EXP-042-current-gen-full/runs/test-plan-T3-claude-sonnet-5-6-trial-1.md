# Test plan: BL-2.4, reorder backlog items by drag-and-drop

**Nothing has been saved or run.** I have no file or command tools here, so both outputs are below for you to save.

**Choices made on your behalf**

| Step | Choice |
|---|---|
| Story and review | Story BL-2.4, with a passed review assumed (not included). It has 3 Given/When/Then ACs. |
| Stack | Option 1, the repo's configured stack. Playwright is confirmed by the story. **The unit and integration runner is unconfirmed** because I couldn't read `package.json`. |
| Test data | Option 6, mixed: synthetic cards, mocked API for unit and integration tests, and a seeded test backend for persistence in E2E. Tests set up their own data. No PCI or sensitive data. |
| Layout-dependent ACs | Option 1, Playwright E2E, for AC1, AC3 and the drag step in AC2. |
| Untestable ACs | None. |

---

## Output 1: Technical test plan

Save to `artefacts/2026-04-01-backlog-management-ui/test-plans/bl-2.4-test-plan.md`. The feature folder and story slug are inferred from the discovery reference and story ID.

### Test data strategy

- **Seed:** 5 story cards, in the order A, B, C, D, E, reset before each test.
- **Unit and integration:** synthetic data, with `GET` and `PATCH /stories/order` mocked.
- **E2E:** seeded test backend. A stateless mock can't show that the order was persisted.
- **Sensitivity:** none.

> ⚠️ **TEST DATA GAP:** It isn't confirmed that a resettable test backend or seeding method exists. This affects E2E-1 to E2E-3 and the manual script. Resolve it, or log a RISK-ACCEPT in /decisions, before /definition-of-ready. Owner: the team that owns the backlog API (to be named).

### Assumptions to confirm before implementation

1. The `PATCH` body is a bare array of story IDs, for example `["C","A","B","D","E"]`, containing the whole backlog.
2. The backlog view loads cards in saved order from a read endpoint, referred to here as `GET /stories`. The story doesn't name it.
3. `reorder(ids, draggedId, targetId)` and `useBacklogOrder()` are test seams proposed by this plan. They don't depend on which drag library is chosen.

### AC coverage

| AC | Unit (ordering logic) | Integration | E2E (real drag) |
|---|---|---|---|
| AC1: drop above target | U2, U3, U4 | I2 | **E2E-1** |
| AC2: order preserved | none | I1, I3 | **E2E-3** |
| AC3: position 3 to 1 | U1 | none | **E2E-2** |

Unit and integration tests don't verify dragging or on-screen position. Only the E2E tests do.

### Unit tests

| ID | Name | AC | Precondition and action | Expected result | Edge case |
|---|---|---|---|---|---|
| U1 | moves third card to first | AC3 | `reorder([A,B,C,D,E], C, A)` | `[C,A,B,D,E]` | No |
| U2 | moves card above a higher target | AC1 | `reorder([A,B,C,D,E], D, B)` | `[A,D,B,C,E]` | No |
| U3 | moves card above a lower target | AC1 | `reorder([A,B,C,D,E], B, E)` | `[A,C,D,B,E]` | Yes |
| U4 | leaves order unchanged on self-drop | AC1 | `reorder([A,B,C,D,E], C, C)` | `[A,B,C,D,E]` | Yes |

### Integration tests

| ID | Name | AC | Precondition and action | Expected result |
|---|---|---|---|---|
| I1 | sends the full new order | AC2 | Load A–E, call `moveStory(C, A)` | Exactly one `PATCH /stories/order` with body `["C","A","B","D","E"]` |
| I2 | shows new order before the save returns | AC1 | Hold the `PATCH` response, call `moveStory(D, B)` | Displayed order is A, D, B, C, E while the request is still pending |
| I3 | displays the saved order on remount | AC2 | Mock read returns C, A, B, D, E; mount, unmount, mount again | Cards display as C, A, B, D, E |

I3 may pass before implementation if the existing view already renders server order. If so, record it as a regression guard, not a TDD failing test.

### E2E tests (Playwright)

**Drag method:** drop on the **upper half** of the target card. Use `page.dragAndDrop()` with a target position. If the chosen library ignores it, use `page.mouse` (down, move in several steps, up). Assert the order of all five card titles, not only the moved card.

| ID | Name | AC | Action | Expected result |
|---|---|---|---|---|
| E2E-1 | drag places card above target | AC1 | Drag D above B | A, D, B, C, E |
| E2E-2 | drag from position 3 to position 1 | AC3 | Drag C onto A | C, A, B, D, E |
| E2E-3 | order survives leaving and returning | AC2 | Drag C onto A, wait for a successful `PATCH`, navigate to another view, return | C, A, B, D, E, loaded again from the backend |

All tests should fail now, apart from the possible exception noted for I3.

### NFR tests

None. The story states "None for this story".

### Gap table

| AC | Gap type | Handling | Status |
|---|---|---|---|
| AC1 | CSS-layout-dependent | E2E-1 | Covered, pending test data |
| AC2 (drag step) | CSS-layout-dependent | E2E-3 | Covered, pending test data |
| AC3 | CSS-layout-dependent | E2E-2 | Covered, pending test data |

### Story gaps (not covered by any AC, so no tests written)

- **Failed save:** nothing says what happens if the `PATCH` fails. The screen could show an order that was never saved. I recommend adding an AC before coding.
- **Accessibility:** the story offers only dragging. WCAG 2.2 AA (2.5.7) requires a single-pointer alternative that doesn't involve dragging, unless dragging is essential, and keyboard operation is a separate requirement (2.1.1). Check whether your product must meet these.
- **Concurrent edits:** behaviour when two people reorder at once is undefined.

### Run commands

```bash
npm test              # unit and integration: confirm what this runs in package.json
npx playwright test   # E2E
```

---

## Output 2: AC verification script

Save to `artefacts/2026-04-01-backlog-management-ui/verification-scripts/bl-2.4-verification.md`.

**Setup**
1. Ask the development team for the test system's web address and how to reset the test backlog.
2. Open the backlog. You should see five story cards in this order, top to bottom: **A, B, C, D, E**. The real titles may differ, so note them down.
3. Reset to A, B, C, D, E before each scenario.

### 🔴 Scenario 1: move a card up (AC1)
1. Click and hold card **D**.
2. Drag it to the top half of card **B** and let go.

**Expected:** the order is immediately **A, D, B, C, E**.
**Broken if:** D springs back, lands below B, or any card disappears or appears twice.

### 🔴 Scenario 2: third card to the top (AC3)
1. Drag card **C** onto card **A** and let go.

**Expected:** **C, A, B, D, E**.
**Broken if:** C and A simply swap places (C, B, A, D, E).

### 🔴 Scenario 3: the order is remembered (AC2)
1. Drag card **C** onto card **A**.
2. Wait a few seconds, then click to another page in the application.
3. Return to the backlog.

**Expected:** still **C, A, B, D, E**.
**Broken if:** the order is back to A, B, C, D, E.

### Scenario 4: move a card down (extra check for AC1)
1. Drag card **B** to the top half of card **E** and let go.

**Expected:** **A, C, D, B, E**.

### Scenario 5: put a card back where it was (extra check)
1. Pick up card **C**, move it slightly, and let go over its own place.

**Expected:** still **A, B, C, D, E**.

---

## Summary

**10 tests:** 4 unit, 3 integration, 3 E2E, 0 NFR. All 3 ACs are covered. The script has 5 scenarios.

**Not yet ready for /definition-of-ready.** First:
1. Confirm the seeded test backend and reset method.
2. Confirm the test runner from `package.json`.
3. Decide on the failed-save AC.

Then share the verification script with a domain expert to confirm the behaviour.

### Pipeline records (not written)

**Pipeline state was not updated**, and no timing record was added to `.github/pipeline-timings.jsonl`. Apply this to the BL-2.4 entry in `.github/pipeline-state.json`, setting `updatedAt` when you do:

```json
{
  "stage": "test-plan",
  "updatedAt": "<now>",
  "testPlan": {
    "status": "written",
    "totalTests": 10,
    "passing": 0,
    "artefact": "artefacts/2026-04-01-backlog-management-ui/test-plans/bl-2.4-test-plan.md"
  },
  "acTotal": 3,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": true,
  "e2eToolingRequired": true
}
```

Add to `workspace/capture-log.md`:

> (source: agent-auto) BL-2.4: drag behaviour in AC1–AC3 is verified by Playwright. Ordering logic and the save call are tested separately so they don't depend on the drag library. E2E persistence uses a seeded backend, not a mock; its availability is unconfirmed.