# Test plan run: BL-2.4, Reorder backlog items by drag-and-drop

**Entry check: passed.** The story is present, review run 1 is PASS with 0 HIGH findings, and there are 3 Given/When/Then ACs.

**Nothing has been saved.** I have no file access in this run, so both files and the pipeline state entries are below, ready to save.

**Choices made on your behalf**

| Step | Choice |
|---|---|
| Story | Yes, BL-2.4 |
| Test context | 1, the repo's configured setup: `npm test` → `node scripts/run-all-tests.js`, plain Node scripts with `assert`, Playwright in `tests/e2e/`. Taken from the setup you supplied; I did not read `package.json`. |
| Test data | 6, mixed: synthetic, with the API mocked in unit/integration tests only |
| Data owner | 1, tests create and reset their own data |
| Layout-dependent ACs | 1, E2E browser test for all three. Playwright is configured, so there is no tooling gap. |
| Untestable ACs | None |

⚠️ **AC1, AC2 and AC3 are browser-layout-dependent.** The drop target depends on rendered position, so DOM simulation cannot verify them. AC2 is included because its starting condition is a real drag.

---

## Output 1: Technical test plan

**Save to:** `artefacts/2026-04-01-backlog-management-ui/test-plans/bl-2.4-reorder-backlog-drag-drop-test-plan.md`

# Test Plan: Reorder backlog items by drag-and-drop (BL-2.4)

**Review:** PASS (run 1)
**Status:** Written; all tests expected to fail before implementation
**Totals:** 4 unit | 1 integration | 4 E2E | 0 NFR | 9 total

### Test commands

| Tests | Command |
|---|---|
| Unit and integration | `npm test` |
| E2E | `npx playwright test tests/e2e/backlog-reorder.spec.js` |

Confirm that `scripts/run-all-tests.js` discovers new files automatically. If it uses a fixed list, register the new unit and integration files there.

### Test data strategy

| Item | Decision |
|---|---|
| Source | Synthetic |
| Seed | Five cards in this order: Story A, Story B, Story C, Story D, Story E |
| Unit/integration | In-memory IDs `['A','B','C','D','E']`; `PATCH /stories/order` stubbed |
| E2E | Seeded test backend, with **PATCH not mocked**. A static mock would let AC2 pass without anything being persisted. |
| Isolation | Reset to A, B, C, D, E before each E2E test; do not run tests sharing this backlog in parallel |
| PCI/sensitivity | None; no real data |
| Ownership | Self-contained in test setup/teardown |

⚠️ **To confirm:** the inputs do not say how the E2E backend is seeded and reset. If no mechanism exists, this is a TEST DATA GAP. Owner: the engineer implementing the story. Resolve it before /definition-of-ready.

### AC coverage

| AC | Verified by | Supporting logic tests (not AC coverage) | Gap type |
|---|---|---|---|
| AC1: card lands immediately above target, others shift | E2E-1, E2E-2 | U1, U2 | CSS-layout-dependent |
| AC2: order preserved after leaving and returning | E2E-4 | INT-1 | CSS-layout-dependent (drag step) |
| AC3: position 3 dropped onto position 1 | E2E-3 | U3 | CSS-layout-dependent |

Unit and integration tests check ordering and persistence logic only. They do not prove that dragging works.

### Unit tests

**Proposed contract:** a pure function, `moveCard(orderedIds, draggedId, targetId)`, returns the new order. The name is a suggestion, and it stays independent of the undecided drag library. All four tests fail now because the function does not exist.

| ID | Test name | Supports | Precondition | Action | Expected result | Edge |
|---|---|---|---|---|---|---|
| U1 | Places card above target when moving up | AC1 | A, B, C, D, E | Move E to target B | `['A','E','B','C','D']` | No |
| U2 | Places card above target when moving down | AC1 | A, B, C, D, E | Move A to target D | `['B','C','A','D','E']` (catches the off-by-one error after removal) | Yes |
| U3 | Moves third card to first | AC3 | A, B, C, D, E | Move C to target A | `['C','A','B','D','E']` | No |
| U4 | Leaves order unchanged when dropped on itself | AC1 guard ("a different story card") | A, B, C, D, E | Move C to target C | `['A','B','C','D','E']` | Yes |

### Integration test

**INT-1: Sends the complete new order when a reorder completes**
- **Supports:** AC2
- **Seam:** reorder handling → backend API client
- **Precondition:** order is A, B, C, D, E; HTTP layer stubbed to return success
- **Action:** invoke the reorder-complete handler with C dragged to A
- **Expected:** exactly one `PATCH` to `/stories/order`, carrying all five IDs in the order `['C','A','B','D','E']`
- **Fails now because:** the handler does not exist
- **To confirm:** whether the array is the whole request body or sits inside a named field

### E2E tests (Playwright)

**Rules for all four tests**
- Assert the starting order is A, B, C, D, E before dragging, so a bad seed cannot give a false result.
- Read displayed order by sorting cards on their rendered vertical position, not DOM order alone.
- Assert the full five-card sequence, using retrying assertions rather than fixed waits.
- Use `page.dragAndDrop()` or `locator.dragTo()` with an explicit `targetPosition`. If the chosen library ignores these, use `page.mouse` down, stepped moves and up. Do not dispatch synthetic drag events.

**E2E-1: Moves a card up to sit immediately above the target**
- **Covers:** AC1
- **Action:** drag Story E and drop it on the top edge of Story B
- **Expected:** A, E, B, C, D
- **Fails now because:** dragging does not reorder cards

**E2E-2: Moves a card down to sit immediately above the target** (edge case)
- **Covers:** AC1
- **Action:** drag Story A and drop it on the top edge of Story D
- **Expected:** B, C, A, D, E
- **Fails now because:** dragging does not reorder cards

**E2E-3: Moves the third card to first when dropped onto the first card**
- **Covers:** AC3
- **Action:** drag Story C and drop it on the centre of Story A
- **Expected:** C, A, B, D, E
- **Fails now because:** dragging does not reorder cards

**E2E-4: Preserves the new order after leaving and returning**
- **Covers:** AC2
- **Action:** drag Story C onto Story A, wait for a successful `PATCH /stories/order` response, open a different page, then return with a full page load
- **Expected:** C, A, B, D, E, both before leaving and after returning
- **Fails now because:** no reorder or save occurs
- **Note:** the full load ensures the order comes from the backend, not browser memory

### NFR tests

None. The story states "None for this story".

### Gap table

| AC | Gap | Gap type | Handling | Risk accept needed |
|---|---|---|---|---|
| AC1 | Not verifiable in unit/integration | CSS-layout-dependent | E2E-1, E2E-2; Scenarios 1 and 4 | No |
| AC2 | Drag step not verifiable in unit/integration | CSS-layout-dependent | E2E-4; Scenario 3 | No |
| AC3 | Not verifiable in unit/integration | CSS-layout-dependent | E2E-3; Scenario 2 | No |

No AC is untested or manual-only.

### Behaviour the story does not define

These have no tests because the expected result would be a guess. The product owner should decide each one.

1. **Moving a card to the bottom.** AC1 only defines dropping *above* another card, so there is no defined way to make a card last. **Resolve this before coding.**
2. **Dropping onto the middle of a lower card.** AC1 suggests the card lands above the target; AC3's pattern suggests it takes the target's position. For A dropped onto D, that is B, C, A, D, E or B, C, D, A, E.
3. **A failed save.** The story does not say whether the card returns to its old position or an error appears.
4. **Keyboard reordering.** No accessibility NFR is stated. Confirm this is intentional, as it may affect the library choice.

---

## Output 2: AC verification script

**Save to:** `artefacts/2026-04-01-backlog-management-ui/verification-scripts/bl-2.4-reorder-backlog-drag-drop-verification.md`

# Verification Script: Reorder backlog items by drag-and-drop

**Use this for:** agreeing the behaviour before coding, checking it after release, and demos.
**Before coding:** read each scenario and ask, "Is this what should happen?"

### Setup

1. Ask the delivery team for the test site address and a product owner login.
2. Ask them to load the five-card test backlog.
3. Open the backlog. From top to bottom, you should see **Story A, Story B, Story C, Story D, Story E**.

**Reset before every scenario:** ask the team to reload the test backlog, or how to do it yourself. Refresh the page and check the order is A, B, C, D, E. Do not reset by dragging, because that relies on the feature you are checking.

### 🔴 Scenario 1: Move a card up (AC1)

1. Press and hold the mouse button on the **Story E** card.
2. Drag it up until the pointer is over the **top edge of the Story B card**, not its middle.
3. Release the button.

**You should see:** Story A, **Story E**, Story B, Story C, Story D. Story E stays directly above Story B, and the cards below move down to make room.

**It is broken if:** Story E springs back to the bottom, lands below Story B, covers another card, or a card disappears or appears twice.

☐ Pass ☐ Fail  Notes: ______

### 🔴 Scenario 2: Move the third card to the top (AC3)

1. Press and hold the mouse button on the **Story C** card, third from the top.
2. Drag it until the pointer is over the **middle of the Story A card**.
3. Release the button.

**You should see:** **Story C**, Story A, Story B, Story D, Story E.

**It is broken if:** Story C lands second, Story C and Story A simply swap places (C, B, A, D, E), or nothing moves.

☐ Pass ☐ Fail  Notes: ______

### 🔴 Scenario 3: The new order is remembered (AC2)

1. Drag **Story C** onto the **middle of the Story A card** and release.
2. Check the order is Story C, Story A, Story B, Story D, Story E.
3. Click through to any other page on the site.
4. Return to the backlog.

**You should see:** the same order as in step 2: Story C, Story A, Story B, Story D, Story E.

**It is broken if:** the cards return to A, B, C, D, E, or show the new order briefly and then jump back.

☐ Pass ☐ Fail  Notes: ______

### 🔴 Scenario 4: Move a card down (AC1, edge case)

1. Press and hold the mouse button on the **Story A** card.
2. Drag it down until the pointer is over the **top edge of the Story D card**, not its middle.
3. Release the button.

**You should see:** Story B, Story C, **Story A**, Story D, Story E.

**It is broken if:** Story A lands below Story D, lands between Story B and Story C, or springs back to the top.

☐ Pass ☐ Fail  Notes: ______

### Questions to answer before coding

1. How should someone move a card to the very bottom?
2. If a card is dropped on the middle of a lower card, should it land above or below that card?
3. What should the person see if the new order cannot be saved?
4. Should people be able to reorder cards using only the keyboard?

**Reviewed by:** ______ **Date:** ______ **Behaviour is correct:** ☐ Yes ☐ No

---

## State update: not written

Apply these fields to BL-2.4 in `.github/pipeline-state.json`, setting `updatedAt` to the time of saving:

```json
{
  "stage": "test-plan",
  "updatedAt": "<ISO 8601 time of saving>",
  "testPlan": {
    "status": "written",
    "totalTests": 9,
    "passing": 0,
    "artefact": "artefacts/2026-04-01-backlog-management-ui/test-plans/bl-2.4-reorder-backlog-drag-drop-test-plan.md"
  },
  "acTotal": 3,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": true,
  "e2eToolingRequired": true
}
```

- **Timing record:** not appended to `.github/pipeline-timings.jsonl`. I had no clock to capture `startedAt`, so I have not invented one.
- **For `workspace/capture-log.md` (source: agent-auto):** "BL-2.4: all three ACs classified CSS-layout-dependent and assigned to Playwright. E2E persistence test uses an unmocked PATCH. Moving to the bottom, dropping mid-card when moving down, and save failure are undefined in the story."

---

## Completion

**Test plan drafted for Reorder backlog items by drag-and-drop**

- **Technical plan:** 4 unit | 1 integration | 4 E2E | 0 NFR; 3 of 3 ACs covered
- **Verification script:** 4 scenarios, including 1 edge case; no manual-only gaps
- **Test data:** synthetic; ⚠️ E2E seed and reset mechanism to be confirmed

**Recommended next step:** save the files, then have the product owner review the verification script and answer its four questions. Settle how a card moves to the bottom and confirm E2E seeding before running /definition-of-ready.