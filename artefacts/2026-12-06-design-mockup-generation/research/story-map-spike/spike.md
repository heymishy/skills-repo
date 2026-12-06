# Design spike: the story map panel in the /definition session

Mockups: `options.html` (same folder). Paths below are relative to `src/web-ui/`. Findings come from reading code only; the real screen was never run.

## (a) What the screen does and contains today

**Place on the page.** In the right pane of the skill session, the top section is titled "Story Map" with a full-screen button (views/chat-view.js:813-825), above a resizable "Diagrams" section (views/chat-view.js:828-849). The split is 62% by default and draggable between 25% and 80% (views/chat-view.js:811, 828). Below 768px the panes stack (views/chat-view.js:613-619). Before any content it reads "Story map will appear here as epics and stories are generated." (views/chat-view.js:824).

**Data source.** The model is told to emit one consolidated Markdown artefact only after "Definition complete", with a fixed format (routes/skills.js:2215-2274). The browser parses it with regular expressions (routes/skills.js:3522-3654), supporting three heading formats. Draft chunks re-render the map while streaming (routes/skills.js:4115-4119) and again on completion (routes/skills.js:4140). A saved artefact is rendered on page load (routes/skills.js:4610-4612).

**Parsed fields.** Slicing strategy (3524-3526); per epic: number, name, story list, raw text (3648); per story: ID, title, complexity 1-3 or 0 if absent, raw text (3646); totals of epics and stories (3649-3652). All line numbers in this paragraph are routes/skills.js.

**Fields present in the artefact but only visible as raw text in a pop-up.** Epic: goal, out of scope, oversight level, oversight rationale, complexity, scope stability. Story: persona, domain, "So that / I need" statement, benefit linkage, architecture constraints, Given/When/Then acceptance criteria, out of scope, dependencies, non-functional requirements (NFR), complexity, scope stability (routes/skills.js:2230-2257).

**Phase model.** A list of `{name, isCurrent}`, defaulting to one "Phase 1 (current)" (routes/skills.js:3341-3344, 4669). A function can parse phases from a "## Phases" section (routes/skills.js:2899-2913).

**Layout.** A header with counts, a slicing-strategy badge and "Apply changes (N pending)"; then an HTML table with one column per epic and one row per phase (routes/skills.js:3703-3712). Each epic heading is a button with "E1", name, story count and an arrow glyph (3661-3667). Each story card shows a "model" or "new" tag, ID, title and "C:n" coloured green, amber or red (3677-3688; views/chat-view.js:587-588). Non-current phase cells say "Not yet defined" (3692-3695). A server-side twin of the renderer exists (routes/skills.js:2918-2976). A second, separate copy of the map with different CSS serves a read-only view (routes/journey.js:1230-1470); I did not analyse its behaviour in detail.

**Interactions.**
- Click a card: pop-up with the story's text (routes/skills.js:4672-4678, 3933-3959).
- Click an epic heading: pop-up with the epic's text (3960-3986), and also a 3-second "Epic names are set by the Definition skill" tip (3869-3877).
- Close pop-up: button, backdrop or Escape (3943-3954).
- Drag a card onto another card in the same epic to reorder (3733-3777).
- Touch: tap to select, tap to place (3779-3818).
- Arrow Up/Down on a focused card reorders it (3881-3902).
- "+" adds a story by title; Enter commits, Escape cancels (3820-3862).
- "Apply changes" posts pending reorders and additions to a `canvas-edit` endpoint (4629-4666; server.js:3906; routes/skills.js:3015-3102).

## (b) What I could not determine from code alone

- How it actually looks: column widths, wrapping, how much fits in the pane, and whether 5 or more epics scroll sideways or squash.
- Real data: typical epic and story counts, title lengths, and how often the model's output misses the expected format.
- What users come here to do (check scope, reorder, add, read criteria, sign off) and how often. This is the largest gap and every recommendation below assumes "check what the model produced before accepting it".
- Whether anyone uses reorder or add, and whether story order is meant to carry meaning.
- Whether phases are a near-term plan or abandoned work.
- Whether the map visibly flickers or loses scroll position while streaming.
- Whether other styling or later scripts outside the files I searched change the result.

## (c) Current design problems

### Certain from code

1. **Apply does not apply anything.** `realApplyCanvasEdits` ignores the submitted changes, rewrites the existing artefact content and returns it (routes/skills.js:3001-3012, called at 3081). The browser then clears the pending list and redraws the old content (4655-4658), so the user's changes disappear. An audit entry is still recorded for each (3088-3101).
2. **The Apply button usually has no click handler.** It is bound once at page load (4680-4681). Every redraw creates a new button, and if no artefact existed at load there was nothing to bind.
3. **Redraws silently discard pending edits** (3924). This includes each streamed draft chunk.
4. **Cards cannot be opened by keyboard.** They are `div role="button"` with only a click handler (3680-3683, 4672-4678); no Enter or Space handling.
5. **A tap on touch devices appears to move the card.** `touchstart` selects it and `touchend` on the same card places it before the "+" button, recording a pending reorder (3780-3818). Event order is certain; I have not run it on a device.
6. **An epic heading click does two unrelated things**: opens details and shows a rename warning (3662, 3869-3877).
7. **Many classes have no CSS anywhere in `src/`**: `dm-table`, `dm-table-wrap`, `dm-epic-th`, `dm-phase-lbl`, `dm-card-hd`, `card-tag`, `add-story-btn`, `add-story-input`, `phase-row--locked`, `phase-lock-label`, `dm-apply-btn`, `dm-apply-error`, `epic-rename-tooltip`, `card--touch-selected`. So the touch selection is invisible and the table, new tags and errors are unstyled. The CSS that exists (views/chat-view.js:577-582) partly targets an earlier non-table layout (`dm-epic`).
8. **Phases never appear in production as far as I can find.** `_parsePhaseModel` is never called and `session.phaseModel` is only assigned in test fixtures in server.js, so the table has one row and a label column with nothing to compare.
9. **No error state.** If parsing finds no epics the panel says "Generating definition…" indefinitely (3656). Stories that match no epic are silently put under the last epic (3565-3570).
10. **Review-relevant data is hidden.** Scope stability, oversight and dependencies are not on the map.
11. **The story pop-up repeats the title**: heading, then a generated heading, then the raw first line which is the same text again (3646, 3956-3957).
12. **Pop-up accessibility**: no dialog role, no focus move, trap or return (3938-3958).
13. **Design system breaches**: 9px and 10px text against an 11px floor (views/chat-view.js:576-587); status colours used for complexity, though DESIGN.md reserves badges for status; unicode glyphs instead of the icon set.
14. **Drag can only insert before another card**, so a card cannot be dragged to the end (3765-3771).
15. **It is not really a story map.** Columns are epics with no user-journey order and no release lines.

### Guesses about rendering

- Epic heading buttons have no background or border reset in the live view's CSS (views/chat-view.js:578; the read-only copy does reset it, routes/journey.js:1235), so in the dark theme they are probably light grey browser-default buttons with near-white text.
- Cards capped at 144px wide with 11px titles probably wrap long titles into tall narrow blocks.
- Epic names set to one line with ellipsis (views/chat-view.js:580) are probably cut off, or widen columns, inside an auto-layout table.
- Arrow Up/Down probably moves a card left or right when cards sit side by side.
- Several epics in a pane roughly half the window wide probably need sideways scrolling, and on a phone almost certainly.

## (d) Research findings (all pages opened)

1. A story map's value is a left-to-right narrative backbone with stories prioritised beneath and release lines across: https://www.jpattonassociates.com/the-new-backlog/ and https://www.nngroup.com/articles/user-story-mapping/ . Effect: today's data has none of backbone order, steps or releases, so a two-dimensional grid costs width without giving those benefits. Drop the grid unless that data is added.
2. Show what is needed up front, detail on request, and avoid more than two levels: https://www.nngroup.com/articles/progressive-disclosure/ . Effect: list (epic and story line) then one detail panel; no pop-up from inside a panel.
3. Modals are costly when people need the content behind them: https://www.nngroup.com/articles/modal-nonmodal-dialog/ . A non-modal side panel is preferred for single-record detail, and it keeps other rows visible: https://www.nngroup.com/articles/data-tables/ . Effect: replace both pop-ups with a side or docked panel.
4. Anything done by dragging needs a single-pointer alternative; keyboard alone does not count (Web Content Accessibility Guidelines 2.2, criterion 2.5.7): https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html . Effect: if reordering survives, use visible Move up/down buttons.
5. Drag needs handles, a visible grabbed state and care on touch; menus may be better there: https://www.nngroup.com/articles/drag-drop/ . Effect: the options drop drag entirely.
6. Two-dimensional layouts are exempt from the reflow rule only where the layout is needed for meaning: https://www.w3.org/WAI/WCAG22/Understanding/reflow.html . Effect: with one phase, the table has a weak case for the exemption, so use a single column when narrow.
7. A treegrid is for editable or interactive tabular hierarchies and brings a large keyboard contract: https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/ . Effect: my judgement is not to use it; plain disclosure buttons and lists are enough for read-and-check.

## (e) Options

The mockups use invented data: 5 epics, 23 stories, some long titles. Each has main, empty, error and 375px states.

### A. Outline with side detail

One column: collapsible epics, one wrapped line per story with ID, title, complexity and "unstable" flag; each epic shows how many stories need checking. Selecting a row shows structured detail beside it, or in place of the list when narrow.
- **Best for:** reading and checking titles in a narrow pane and on phones.
- **Gives up:** side-by-side comparison of epics, phase rows, direct reorder and add.
- **Rests on:** findings 1, 2, 3, 6.
- **Needs:** parsing of scope stability, dependencies, persona and criteria (data already in the raw text); "Ask for a change in chat" pre-filling the composer (new behaviour); a parse-failure state with raw text (new behaviour).

### B. Shape map with docked detail

One lane per epic, one numbered tile per story; fill and number show complexity, dashed edge shows unstable scope; detail docks underneath.
- **Best for:** seeing size and risk of the whole definition at once, and spotting oversized or risky epics.
- **Gives up:** titles at a glance (a hover tooltip does not work on touch); the detail can be off screen below the lanes on a small display.
- **Rests on:** findings 2 and 3, plus the overview benefit in finding 1.
- **Needs:** parsing of scope stability and epic oversight; the same chat and error behaviour as A. A real build should scroll or announce the docked detail after a tile is chosen, which the mockup does not do well.

### C. Review queue

Organised by reason to look, not by epic: complexity 3, unstable scope, high-oversight epic. Filter, read one story, mark it checked, move on.
- **Best for:** a solo builder or small team deciding whether to accept the model's output.
- **Gives up:** structure and sequence; unflagged stories are easy to never read; a progress count can imply sign-off that it is not.
- **Rests on:** findings 2 and 3. The queue idea itself is my own, not from research.
- **Needs:** parsing of three more fields; saved "checked" state, which must reset when a story's text changes (new data and behaviour); a decision on what counts as a flag.

## (f) Recommendation

Build **A**, and add C's "needs a look" filter to it later if users do use the panel to check output. A suits the narrow pane, works on phones without a second design, makes keyboard use simple and needs no new stored data. Remove drag, "+" and "Apply changes" from this panel and route changes through chat: today they do not persist (problems 1-3), and the screen already tells users to rename epics in chat. This departs from DESIGN.md's description of the /definition right pane (epic pills, phase label, cards, "Apply changes"), so that document would need updating. If direct reordering is a real need, it is a separate piece of work that must first make the server rewrite the artefact.

Whatever is chosen, problems 1, 2 and 4 are worth fixing or hiding now.

## (g) Was code alone enough?

Enough for structure, data and behaviour: it showed things a screenshot would not, such as Apply doing nothing and review data already present but hidden. Not enough for how it looks or for what matters to users. The rendering items in (c) are guesses, the options rest on an assumed primary task, and I cannot say whether the current screen is bad in practice or merely looks risky in code. Cheapest next steps: one run of the real screen with a large definition at desktop and phone widths, and asking one or two users what they do on it.

**Verification of the mockups.** I ran them with Playwright (Chromium) from the local file at 375px and 1280px viewports, across all options, states and both width settings, including selecting a row by keyboard in the main states: no script errors, no external requests, no page-level sideways scroll and nothing extending past the frame. I looked at three screenshots. After that run I changed one sentence of error-state wording and did not rerun. Not verified: screen readers, contrast measurement, real touch devices, other browsers. The mockups use fallback fonts (no external requests) and a few unicode glyphs where a real build should use the design system icons. Temporary files were removed.
