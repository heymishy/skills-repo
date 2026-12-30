# Test plan: Reorder backlog items by drag-and-drop (BL-2.4)

> ⚠️ **Nothing has been saved or run.** I have no file or command access in this session, so both outputs are inline below. The pipeline state, timing record and capture log have not been written.

**Entry check:** 3 Given/When/Then ACs are present. The review report wasn't included, so it is assumed to be PASS.

| Step | Choice made |
|---|---|
| 1. Story | Yes, BL-2.4 |
| 2. Test context | Option 1, repo config. **The unit/integration runner is unconfirmed** because I couldn't read `package.json`. Playwright is confirmed by the story. |
| 3. Test data | Option 6, mixed: synthetic and self-contained, with PATCH mocked in integration tests only |
| 3a. Layout-dependent ACs | Option 1, E2E browser test, for AC1, AC3 and the drag in AC2 |
| 4. Untestable ACs | None |

### Resolve before /definition-of-ready

1. **Drop position is ambiguous.** AC1 says "drop it above" a card and AC3 says "drop it onto" a card. This plan assumes both insert the dragged card immediately above the target. On that reading, dropping position 1 onto position 2 changes nothing, and no AC describes how to move a card to the bottom.
2. **Save failure is undefined.** No AC says what the user sees if `PATCH /stories/order` fails. I recommend adding one. It is not tested here.
3. **Accessibility is not addressed.** NFRs say "None for this story", but drag-only reordering excludes keyboard users and would not meet WCAG 2.2 criteria 2.1.1 and 2.5.7. Add an AC for a non-drag alternative, or log a RISK-ACCEPT in /decisions.

---

# Output 1: Technical test plan

**Save to:** `artefacts/2026-04-01-backlog-management-ui/test-plans/bl-2.4-reorder-backlog-drag-and-drop-test-plan.md`

**Runners**
- Unit/integration: use the command in the `package.json` `scripts` block. Confirm it before coding.
- E2E: Playwright, using the existing `playwright.config.js`.

## Test data strategy

| Item | Detail |
|---|---|
| Source | Synthetic, created in setup and removed in teardown |
| Seed | Five cards in order: Card A, Card B, Card C, Card D, Card E |
| ID rule | Seed IDs must not sort into A–E order, so accidental sorting by ID is caught |
| Isolation | Each E2E test starts from a freshly seeded backlog |
| Unit/integration | PATCH and backlog-load responses mocked |
| E2E | **PATCH must not be mocked for E2E-4**, or persistence is not proven |
| PCI/sensitivity | None; no real data |
| Owner | Self-contained in the tests |
| Data gaps | None identified; the coding agent needs a way to seed the E2E backend |

## AC coverage

| AC | Unit | Integration | E2E | Manual scenario |
|---|---|---|---|---|
| AC1: card lands above target | – | – | E2E-1, E2E-2 | 1, 2 |
| AC2: order preserved on return | – | INT-1, INT-2 | E2E-4 | 4 |
| AC3: position 3 to position 1 | – | – | E2E-3 | 3 |

UNIT-1 and UNIT-2 check only the ordering calculation. They support AC1 and AC3 but **do not count as coverage**, because a DOM simulation cannot verify a drag.

## Unit tests

Function names are for the coding agent to choose.

**UNIT-1: moves an item upward when placed before an earlier item**
- **Supports:** AC3
- **Precondition:** order is `[A, B, C, D, E]`
- **Action:** calculate the order with C placed before A
- **Expected:** `[C, A, B, D, E]`
- **Edge case:** no

**UNIT-2: moves an item downward when placed before a later item**
- **Supports:** AC1
- **Precondition:** order is `[A, B, C, D, E]`
- **Action:** calculate the order with A placed before D
- **Expected:** `[B, C, A, D, E]`
- **Edge case:** yes; catches the off-by-one error caused by removing the item before inserting it

## Integration tests

**INT-1: sends the full ordered ID list when a reorder completes**
- **AC:** AC2
- **Seam:** backlog component to API client
- **Precondition:** five cards loaded; PATCH mocked to succeed
- **Action:** invoke the component's reorder-completed handler for C placed before A. Do not simulate pointer events.
- **Expected:** exactly one `PATCH /stories/order`, containing the IDs for `[C, A, B, D, E]` in that order
- **Edge case:** no

**INT-2: displays cards in the order the API returns**
- **AC:** AC2
- **Seam:** API response to rendered list
- **Precondition:** mocked backlog load returns `[C, A, B, D, E]`
- **Action:** render the backlog view
- **Expected:** card titles read C, A, B, D, E
- **Edge case:** yes; catches re-sorting by ID or title

> **TDD note:** INT-2 may already pass if the current view renders in API order. If so, keep it as a regression test and record that it was not a failing test.

## E2E tests (Playwright)

**Shared drag helper:** put the drag in one helper, because the library is undecided. `page.dragAndDrop()` may be enough. If the chosen library needs intermediate pointer movement, use `page.mouse` down, move in steps, then up. Do not call application handlers directly.

**Order assertion:** read titles from top to bottom by on-screen vertical position, using retrying assertions rather than fixed waits.

**E2E-1: moves a card up when dropped above another card**
- **AC:** AC1
- **Precondition:** A, B, C, D, E displayed
- **Action:** drag E and release over the upper part of B
- **Expected:** A, E, B, C, D; five cards, no duplicates
- **Edge case:** no

**E2E-2: moves a card down when dropped above a later card**
- **AC:** AC1
- **Precondition:** A, B, C, D, E displayed
- **Action:** drag A and release over the upper part of D
- **Expected:** B, C, A, D, E
- **Edge case:** yes; downward direction

**E2E-3: moves the third card to first when dropped onto the first card**
- **AC:** AC3
- **Precondition:** A, B, C, D, E displayed
- **Action:** drag C and release at the centre of A
- **Expected:** C at position 1, A at 2, B at 3; D and E stay at 4 and 5
- **Edge case:** no

**E2E-4: preserves the reordered sequence after leaving and returning**
- **AC:** AC2
- **Precondition:** A, B, C, D, E displayed; real test backend
- **Action:** start listening for the PATCH response, drag C onto A, and confirm the response succeeds. Go to another page, then return with a full page load so in-memory state is lost.
- **Expected:** C, A, B, D, E
- **Edge case:** no

## NFR tests

None. The story states "None for this story". See the accessibility item above.

## Expected initial failures

The unit tests, INT-1 and all E2E tests should fail because reordering does not exist. Check that E2E tests fail on the **order assertion or missing PATCH**, not on seeding or selectors.

## Gap table

| Item | Gap type | Handling | Status |
|---|---|---|---|
| AC1 drag and position | CSS-layout-dependent | E2E-1, E2E-2 | Covered by E2E |
| AC3 drag and position | CSS-layout-dependent | E2E-3 | Covered by E2E |
| AC2 drag precondition | CSS-layout-dependent | E2E-4 | Covered by E2E |
| Save failure | Missing requirement | Product decision | Open |
| Keyboard/non-drag alternative | Missing requirement | New AC or RISK-ACCEPT | Open |
| Drop at bottom of list | Ambiguous requirement | Clarify the AC | Open |

No AC relies on manual-only verification, and there is no E2E tooling gap.

---

# Output 2: AC verification script

**Save to:** `artefacts/2026-04-01-backlog-management-ui/verification-scripts/bl-2.4-reorder-backlog-drag-and-drop-verification.md`

**Use this for:** agreeing the behaviour before coding, checking it after release, and demonstrating it to stakeholders.

## Setup

1. Ask the development team for the test site address and a product owner login.
2. Ask them to load five cards in this order: **Card A, Card B, Card C, Card D, Card E**.
3. Sign in and open the backlog. Check that the cards appear in that order.

**Reset before each scenario:** ask the team to reload the five cards, then refresh the page. Check that the order is A, B, C, D, E.

## Scenario 1: Move a card up (AC1)

1. Press and hold on **Card E**.
2. Drag it up to the top part of **Card B**, then let go.

**You should see:** Card A, Card E, Card B, Card C, Card D.

**It is broken if:** Card E jumps back to the bottom, lands below Card B, appears twice or disappears.

☐ Pass ☐ Fail

## Scenario 2: Move a card down (AC1, edge case)

1. Press and hold on **Card A**.
2. Drag it down to the top part of **Card D**, then let go.

**You should see:** Card B, Card C, Card A, Card D, Card E.

**It is broken if:** Card A lands below Card D, or one place too high, between Card B and Card C.

☐ Pass ☐ Fail

## Scenario 3: Move the third card to the top (AC3)

1. Press and hold on **Card C**, the third card.
2. Drag it onto the middle of **Card A**, the first card, then let go.

**You should see:** Card C, Card A, Card B, Card D, Card E.

**It is broken if:** Card C and Card A simply swap, giving C, B, A, or if Card C lands second.

☐ Pass ☐ Fail

## Scenario 4: The new order is remembered (AC2)

1. Drag **Card C** onto the middle of **Card A**, then let go.
2. Check that the order is Card C, Card A, Card B, Card D, Card E.
3. Click to a different page on the site.
4. Go back to the backlog.
5. Refresh the page.

**You should see:** Card C, Card A, Card B, Card D, Card E after both step 4 and step 5.

**It is broken if:** the cards return to A, B, C, D, E at either point.

☐ Pass ☐ Fail

## Questions for the reviewer before coding

1. Should dropping one card onto another always place it **above** that card, even when dragging down?
2. How should someone move a card to the very bottom?
3. What should people see if the new order cannot be saved?
4. How should someone who cannot drag with a mouse reorder cards?

---

# Completion

**Test plan drafted for Reorder backlog items by drag-and-drop**

- **Tests:** 2 unit, 2 integration, 4 E2E, 0 NFR; 3 of 3 ACs covered
- **Verification script:** 4 scenarios, including 1 edge case; no manual-only gaps
- **Test data:** synthetic

**Pipeline state not updated.** Apply these fields to the BL-2.4 story in `.github/pipeline-state.json` once the files are saved, and set `updatedAt` to the time of writing:

```json
{
  "stage": "test-plan",
  "testPlan": {
    "status": "written",
    "totalTests": 8,
    "passing": 0,
    "artefact": "artefacts/2026-04-01-backlog-management-ui/test-plans/bl-2.4-reorder-backlog-drag-and-drop-test-plan.md"
  },
  "acTotal": 3,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": true,
  "e2eToolingRequired": true
}
```

**Also outstanding:**
- Save both files. I chose the story slug, so adjust it if the story file uses a different one. The templates weren't included either, so check the layout against them.
- Confirm the unit/integration runner in `package.json`.
- Append the timing record. I have no captured start time to supply.
- Add to `workspace/capture-log.md` (source: agent-auto): "BL-2.4: drag ACs assigned to Playwright; AC2 E2E uses an unmocked PATCH; drop-onto interpreted as insert-above."

**Recommended next step:** have the product owner review the verification script and answer its four questions. **Hold /definition-of-ready until the drop-position question is settled**, because a different answer would change the expected results.