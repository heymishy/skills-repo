# Test plan: BL-2.4, Reorder backlog items by drag-and-drop

**Entry check:** The story has 3 Given/When/Then ACs, and review run 1 is PASS with no findings. The story artefact is assumed to be on file.

**Choices I made for you** (this run is non-interactive):

| Step | Choice |
|---|---|
| Story | BL-2.4 |
| Stack | Option 1, repo setup: `npm test` (`node scripts/run-all-tests.js`, plain Node with `assert`) and Playwright |
| Test data | Option 1, synthetic. No PCI or sensitive data |
| Layout-dependent ACs | AC1 to AC3 all get option 1, a real-browser E2E test |
| Untestable ACs | None |

**Gaps in the story (not blocking, but decide before `/definition-of-ready`):**
1. **Moving a card to the bottom:** AC1 only describes dropping *above* another card, so no AC says how a card becomes last.
2. **Failed save:** nothing says what the user sees if `PATCH /stories/order` fails. The screen could show an order that was never saved.
3. **Keyboard users:** there is no non-drag way to reorder, and the story states no NFRs. Please confirm that is intended.

---

## Output 1: Technical test plan

Save to `artefacts/2026-04-01-backlog-management-ui/test-plans/bl-2.4-reorder-backlog-drag-and-drop-test-plan.md`

### Test data strategy
- **Source:** synthetic. Seed five cards, `Story A` to `Story E`, in that order, with IDs `A` to `E`.
- **Isolation:** reset the order before every E2E test and run the spec serially, because the saved order is shared state.
- **Mocking:** unit and integration tests mock the API. The AC2 E2E test must use a real test backend, since a mock cannot prove the order was saved.
- **Owner:** self-contained. The coding agent writes the seed helper.
- **Sensitivity:** none.

### Assumed contract (confirm or adjust before implementing)
The story does not specify these, so they are my proposals:
- Ordering logic: `src/backlog/reorder.js` exports `moveAbove(ids, draggedId, targetId)`
- API client: `src/backlog/save-order.js` exports `saveOrder(ids, fetchImpl)`
- Request body: a bare JSON array of IDs
- Page: `/backlog`, with cards marked `data-testid="backlog-card"`
- Seed helper: `tests/e2e/helpers/seed-backlog.js`

### AC coverage

| AC | Unit | Integration | E2E | Manual |
|---|---|---|---|---|
| AC1: drop above target | — | — | E1, E2, E3 | Scenarios 1, 4 |
| AC2: order preserved | — | — | E4 | Scenario 2 |
| AC3: position 3 to 1 | — | — | E5 | Scenario 3 |

U1 to U4 and I1 support the logic behind these ACs but do **not** count as AC coverage.

### Unit tests (`tests/backlog-reorder.test.js`)

| ID | Test | Supports | Input | Expected | Edge |
|---|---|---|---|---|---|
| U1 | moves a lower card above a higher one | AC1, AC3 | `ABCDE`, drag C, target A | `CABDE` | No |
| U2 | moves a higher card above a lower one | AC1 | `ABCDE`, drag A, target D | `BCADE` | Yes |
| U3 | leaves order unchanged when dropped on itself | AC1 | `ABCDE`, drag B, target B | `ABCDE` | Yes |
| U4 | does not mutate the input array | AC1 | frozen `ABCDE`, drag C, target A | no error, input still `ABCDE` | Yes |

### Integration test (`tests/backlog-save-order.test.js`)

| ID | Test | Supports | Action | Expected |
|---|---|---|---|---|
| I1 | sends the full ordered ID array | AC2 | `saveOrder(['C','A','B','D','E'], fakeFetch)` | Exactly one call to `/stories/order`, method `PATCH`, parsed body deep-equals that array |

### E2E tests (`tests/e2e/backlog-reorder.spec.js`)

Drag with stepped mouse movements, which should suit either native or pointer-based drag libraries (confirm once one is chosen):

```js
async function dragAbove(page, from, to) {
  const card = name => page.getByTestId('backlog-card').filter({ hasText: name });
  const a = await card(from).boundingBox();
  const b = await card(to).boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.25, { steps: 10 });
  await page.mouse.up();
}
```

Assert order with `await expect(page.getByTestId('backlog-card')).toHaveText([...])`, using patterns that match each story name.

| ID | Test | AC | Action | Expected |
|---|---|---|---|---|
| E1 | moves a card above a higher target | AC1 | Drag D above B | A, D, B, C, E |
| E2 | moves a card above a lower target | AC1 | Drag A above D | B, C, A, D, E (A directly above D, not below it) |
| E3 | updates the list before the save returns | AC1 | Hold the PATCH with `page.route`, drag D above B, assert, then `route.continue()` | A, D, B, C, E while the request is still pending |
| E4 | keeps the order after leaving and returning | AC2 | Drag D above B, await a successful PATCH response, go to `/`, return to `/backlog` | A, D, B, C, E, read from the real backend |
| E5 | moves position 3 to position 1 | AC3 | Drag C onto the upper part of A | C, A, B, D, E |

### NFR tests
None. The story states "None for this story".

### Gap table

| AC | Gap type | Handling | Residual risk |
|---|---|---|---|
| AC1 | CSS-layout-dependent | E2E (E1 to E3) | Feel of the drag is checked manually only |
| AC2 | CSS-layout-dependent (the drag setup) | E2E (E4) | Needs a seedable test backend |
| AC3 | CSS-layout-dependent | E2E (E5) | None beyond the above |
| Not in ACs | Drop at bottom, failed save | Exploratory scenarios 6 and 7 | Behaviour undefined |

### Running the tests
```bash
npm test
npx playwright test tests/e2e/backlog-reorder.spec.js
```
All tests should fail now because the feature does not exist yet. Check that `scripts/run-all-tests.js` picks up the two new Node test files, and register them if it does not. A test that never runs does not count as failing.

---

## Output 2: AC verification script

Save to `artefacts/2026-04-01-backlog-management-ui/verification-scripts/bl-2.4-reorder-backlog-drag-and-drop-verification.md`

**Setup**
- Open the backlog view in a test environment, not the live backlog.
- You need five story cards in this order from the top: Story A, B, C, D, E. Ask a developer to set these up if they are not there.
- **Reset:** before each scenario, drag the cards back to A, B, C, D, E. To put a card at the bottom, ask a developer to reset the list.

**🔴 Scenario 1: Move a card above another (AC1)**
1. Click and hold Story D. Drag it to the top half of Story B and let go.
2. **Expect**, straight away and without refreshing: A, D, B, C, E.
- **Broken if:** the card springs back, lands below B, or a card disappears or appears twice.

**🔴 Scenario 2: The new order is kept (AC2)**
1. Drag Story D above Story B.
2. Go to a different page, then come back to the backlog.
3. **Expect:** A, D, B, C, E.
4. Refresh the page. **Expect** the same order.
- **Broken if:** the list returns to A, B, C, D, E.

**🔴 Scenario 3: Third card to the top (AC3)**
1. Drag Story C onto Story A and let go.
2. **Expect:** C, A, B, D, E.
- **Broken if:** C and A simply swap places (C, B, A, D, E).

**🔴 Scenario 4: Move a card downwards (AC1)**
1. Drag Story A to the top half of Story D and let go.
2. **Expect:** B, C, A, D, E.
- **Broken if:** A lands below D.

**Scenario 5: Cancelled drag (extra check)**
1. Pick up Story B and let go where it started.
2. **Expect:** A, B, C, D, E, unchanged.

**Scenario 6: Move to the bottom (exploratory, no agreed result)**
1. Try to drag Story A below Story E.
2. Write down what happens.

**Scenario 7: Save fails (exploratory, no agreed result)**
1. Turn off your network connection, then drag Story D above Story B.
2. Write down whether any message appears.
3. Reconnect and refresh. Write down the order shown.

---

## Summary and pipeline state

**Totals:** 4 unit, 1 integration, 5 E2E, 0 NFR tests. All 3 ACs are covered. There are 7 manual scenarios, including 2 exploratory ones for gaps.

**Pipeline state was not updated**, because I can't write files in this session. Nothing above has been saved or run. Apply this to the BL-2.4 entry in `.github/pipeline-state.json`, replacing `<now>`:

```json
{
  "stage": "test-plan",
  "updatedAt": "<now>",
  "testPlan": {
    "status": "written",
    "totalTests": 10,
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

Set `status: "written"` only once the test plan file is saved. No timing record was added to `.github/pipeline-timings.jsonl`, as I have no captured start time.

**For `workspace/capture-log.md`** (source: agent-auto): "BL-2.4: all drag ACs tested in Playwright; AC2 uses a real backend. Drop-at-bottom, failed-save and keyboard behaviour are unspecified."

**Next step:** have a domain expert confirm the verification script and settle the three story gaps, then run `/definition-of-ready`.