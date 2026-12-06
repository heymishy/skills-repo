# Design spike: the story map pane in the /definition session

Date: 2026-12-06. Screen: the right pane of the `/definition` skill session. Mock: `options.html` in this folder. Paths below are from the repository root. "DC" means `artefacts/2026-06-28-definition-canvas/`; "dic.1" to "dic.5" are its five stories.

## 1. Intent

The screen is where a solo engineer or small team sees how the feature has been broken into epics and stories, and corrects it without asking the model to rewrite everything.

- Main task (stated): reorder stories, add a missed story, and apply those changes (DC `discovery.md`, Problem Statement and MVP Scope).
- Tell model-written stories from operator-added ones, including after reload (DC `discovery.md`; `stories/dic.1.md` AC1 and AC5).
- See later phases as locked rows (`stories/dic.2.md`).
- Success measure: at most 1 chat turn per session spent only on reordering (DC `benefit-metric.md`, MM1, Meta-metric 1).
- Design system: story map with epic pills and story-count badge, phase grouping label, cards with `C:n` (complexity), "Apply changes (N pending)", above a Diagrams panel; panes stack below 768px (`artefacts/2026-09-18-design-system-adoption/reference/DESIGN.md`, Layout patterns and Responsive behavior).
- Replacing the story map with a node canvas is deferred (`artefacts/2026-10-10-infinite-canvas/discovery.md`, MVP Scope and Out of Scope), so no option here does that.
- Story order matters downstream (inferred): story identifiers are extracted from the definition artefact to drive the per-story review sequence (`artefacts/2026-07-24-definition-stories-default-all/stories/dsda-s1.md`).
- Reading the map is probably more frequent than editing it (inferred; no usage data found).

## 2. Data shape

Measured with a temporary script over `artefacts/*/`, excluding `archived` and folders whose names look like test fixtures (a name-based filter, so approximate). Epics and stories are counted as `.md` files in `epics/` and `stories/`. This is mostly work produced outside the web screen, used as a proxy for what the screen would hold.

| Measure | Result |
|---|---|
| Feature folders with stories | 341, holding 735 stories |
| Folders with no epics (not representative of this screen) | 277 |
| Folders with epics | 64 |
| Stories per feature, folders with epics | median 5, 90th percentile 12 |
| Epics per feature, folders with epics | median 1, 90th percentile 3, maximum 9 |
| Stories per epic | median 3, 90th percentile 6, maximum 22 |
| Largest feature | 22 stories, 9 epics |
| Story heading length | median 75 characters, 90th percentile 111, maximum 180 |
| Complexity 1 / 2 / 3 / not found | 318 / 339 / 46 / 32 |

The mock's typical case is 2 epics and 5 stories (2 epics is a chosen value between the median and the 90th percentile). The large case is 9 epics and 22 stories. The empty case is a session before any artefact text arrives.

I also ran the screen's own parser (extracted from `src/web-ui/routes/skills.js:3522-3654`) on 11 non-fixture-named `definition.md` files. Three produced zero epics (`2026-06-21-rtp-receiving-integration`, `2026-09-15-psrc-s1-sonnet-verify-3story`, `2026-09-15-wsap-s3-live-verify-3story`). Some of these files may not have come from the web screen.

## 3. What the screen does today

- Layout: the right pane is "Story Map" (initial basis 62%) above "Diagrams" (`src/web-ui/views/chat-view.js:796-852`). The chat pane starts at 46% and is resizable from 28% to 72% (`chat-view.js:679, 705`). Below 768px the panes stack (`chat-view.js:613-619`).
- Width (calculated from `chat-view.js` and `src/web-ui/utils/html-shell.js:523, 699`, not measured live): about 515px in a 1280px window and 600px in a 1440px window, with the sidebar open.
- Rendering: a table with one column per epic and one row per phase (`skills.js:3655-3713`, with a server-side twin at `2918-2976`). Cards show a "model" tag, identifier, title and `C:n`. Each cell ends in a "+" button. The header shows counts, slicing strategy and Apply.
- The map is redrawn from scratch on every draft chunk, which clears pending edits (`skills.js:3922-3925, 4115-4119`). This matches `dic.2` AC6, but nothing warns the user.
- Edits: mouse drag (`3733-3777`), touch tap (`3779-3818`), inline add (`3820-3862`), arrow keys (`3880-3903`), Apply (`4623-4666`, handler `3015-3104`).
- Details: clicking a card or epic header opens a dialog (`3933-3986, 4671-4678`).
- Empty: "Story map will appear here as epics and stories are generated." (`chat-view.js:824`); if nothing parses, "Generating definition… epics will appear here." (`skills.js:3656`).
- Styles: `chat-view.js:572-598`. A second copy of the `.dm-` styles is in `src/web-ui/routes/journey.js:1230` onwards and differs (it resets the epic header button; `chat-view.js` does not).

## 4. Defects

None of these were reproduced in a running product; no server was started. "Certain" means it follows directly from the code.

| # | Defect | Confidence | Evidence | Claim it contradicts |
|---|---|---|---|---|
| 1 | **Apply saves nothing.** The apply function ignores the submitted changes and rewrites the unchanged session content. The client then redraws from that content, so the edits disappear, while audit entries record them as made. | Certain | `skills.js:3001-3012, 3087-3103, 4657-4658` | `dic.5` AC2 and its architecture constraint; DC `dod/dic.5-dod.md` marks all criteria satisfied |
| 2 | **The Apply button is only wired once, at page load.** In a live session the button does not exist yet; every redraw replaces it with an unwired one. It can look enabled and do nothing. | Certain | `skills.js:3925, 4680-4681` | `dic.5` AC1 |
| 3 | **On touch, one tap on a card moves it to the end of its list** and records a pending reorder: `touchstart` selects it and `touchend` immediately places it. The same tap probably also opens the dialog. Scrolling that starts on a card may do the same. | Move: certain from code. Dialog and scroll: likely | `skills.js:3799-3818, 4671-4678` | `dic.4` AC1 and AC3 |
| 4 | **Later phases never appear.** `session.phaseModel` is never assigned and the phase parser is never called. | Certain | `skills.js:2913, 3055, 3341` | `dic.2` AC1 and AC7 |
| 5 | The "model turn in progress" refusal can never fire: `session.streamActive` is never set. | Certain | `skills.js:3029` | `dic.5` AC3 |
| 6 | No styles exist for the table, phase label, tags, model/new borders, locked rows, add button, input, Apply button, touch selection or rename message. I searched `.js` and `.css` under `src/web-ui`, excluding `port-extract`. | Certain for that search | `chat-view.js:572-598` | `dic.1` AC1 (dashed border); `dic.2` AC2 (hatched rows) |
| 7 | A card cannot be dragged to the last position: a drop only works on another card, and always inserts before it. | Certain | `skills.js:3765-3771` | `dic.1` AC2 (partly) |
| 8 | Clicking a newly added card opens the first story of the first epic. | Certain | `skills.js:3836-3848, 4673-4677` | none |
| 9 | Story cards are focusable "buttons" but Enter and Space do not open them. | Certain | `skills.js:3683, 3880-3887` | Web accessibility expectation in `dic.1` |
| 10 | Clicking an epic header opens the epic dialog and also adds the rename message behind it. | Certain | `skills.js:3662, 3869-3877` | `dic.1` AC4 (intent of the guard) |
| 11 | Leaving the add field with text in it neither adds the story nor closes the field. | Certain | `skills.js:3859-3861` | `dic.3` architecture constraint ("Enter or blur") |
| 12 | The client escaping function does not escape quotation marks but is used inside attributes, so a quote in an epic name breaks the markup. | Certain | `skills.js:3419-3421, 3690` | none |
| 13 | Unrecognised artefact shapes leave "Generating definition…" on screen with no explanation. | Certain for the three files in section 2 | `skills.js:3656` | none |
| 14 | Text is 9 to 11px. | Certain | `chat-view.js:576-588` | `DESIGN.md` Typography minimums |
| 15 | The audit trail "parity" has nothing to compare with: the only calls to the audit writer are for canvas edits. | Certain within `src/web-ui` | `skills.js:2996, 3091, 3097` | DC `benefit-metric.md` M1 (Metric 1) |

Defects 1 and 2 come before any redesign. No layout choice helps while edits cannot be saved.

## 5. Research findings

| Finding | Page opened | What it changes |
|---|---|---|
| Anything done by dragging also needs a single-pointer way without dragging; adjacent up/down controls are a listed example for sortable lists. | https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements | Visible move buttons in every option. |
| Show grabbability (handle, cursor), preview the drop, and avoid drag on touchscreens when a lower-effort method works. | https://www.nngroup.com/articles/drag-drop/ | Buttons are the main method in the mock; drag can stay as a mouse shortcut; replace the tap-to-place logic or fix it. |
| A story map reads left to right as a sequence of user steps and top to bottom as alternatives or priority; it is of little use for small enhancements. | https://www.mountaingoatsoftware.com/agile/user-stories/story-mapping | Inference: this screen's columns are epics, not user steps, so a side-by-side layout carries less meaning than in a classic story map. |
| Accordions suit one level of nesting; tree views suit several. | https://carbondesignsystem.com/components/tree-view/usage/ | Epic then story is one level, so collapsible sections are enough; no tree control. |

## 6. Options

Measured in the mock with Playwright, large data, 515px pane: sideways scroll inside the pane is 1375px for A and 0 for B and C.

### A. Repaired columns

Keep the epic-by-phase grid; add fixed 200px columns, real styles and move buttons.

- Best for: comparing a few epics side by side in a wide pane.
- Gives up: with 515px only about two columns fit; nine epics need heavy sideways scrolling. In the mock even the typical case overflows at phone width.
- Rests on: approved DC design; dragging-alternative finding.
- New behaviour: move buttons, a horizontal scroll container, styles.

### B. Stacked outline

Epics run down the pane as collapsible sections, stories full width. Phases are group headings; each later phase is one locked block. Apply stays pinned at the top.

- Best for: the real pane width, long titles, phone.
- Gives up: side-by-side comparison; the large case needs vertical scrolling (epics after the second start collapsed in the mock).
- Rests on: measured title lengths and pane width; accordion finding.
- New behaviour: collapse state (should survive redraws), move buttons.

### C. Epic picker and one epic

A wrapping row of epic pills with counts; below it, only the chosen epic.

- Best for: many epics, short pane.
- Gives up: never shows the whole breakdown; epic names are visible only for the chosen one.
- Rests on: epic maximum of 9; DESIGN.md epic pills.
- New behaviour: selected-epic state (should survive redraws), move buttons.

### Approved intent and decisions

| Intent or decision | A | B | C |
|---|---|---|---|
| Reorder within an epic only (`dic.1`) | Keeps | Keeps | Keeps |
| "Epic column" layout, epics side by side (DC `discovery.md`; `dic.1`, `dic.3`) | Keeps | **Contradicts** | **Contradicts** |
| One row per phase, later ones locked (`dic.2`) | Keeps | Changes: a heading and one block, not a cell per epic | Changes: same |
| Lock overlay in each cell (`dic.2` AC2) | Keeps | **Contradicts** | **Contradicts** |
| Model/new distinction by tag and border (`dic.1`, `dic.3`; DC `decisions.md` ADR-DIC-002) | Keeps | Keeps | Keeps |
| Add button in each empty current-phase cell (`dic.3` AC1) | Keeps (at the end of every column, as the code does) | Changes: end of every epic section | Changes: chosen epic only |
| Epic rename blocked with a message (ADR-DIC-001, an architecture decision record) | Keeps | Changes: header click collapses, so the message needs another trigger | Keeps (header click) |
| Batched Apply (ADR-DIC-003) | Keeps | Keeps | Keeps |
| Single-phase fallback (ADR-DIC-004) | Keeps | Keeps | Keeps |
| Touch tap-to-select, tap-to-place (`dic.4`) | Not shown; buttons added | **Drops** in the mock, replaced by buttons | **Drops**, same |
| Mouse drag and arrow-key reorder (`dic.1`) | Keeps (not built in mock) | Keeps (not built in mock) | Keeps (not built in mock) |
| Epic pills, count badge, `C:n`, phase label (`DESIGN.md`) | Keeps | Keeps | Keeps |
| Story map above Diagrams; stacking below 768px (`DESIGN.md`) | Keeps | Keeps | Keeps |
| Story and epic detail dialog (existing code) | Keeps | Keeps | Keeps |
| No node canvas yet (infinite-canvas discovery) | Keeps | Keeps | Keeps |

In the mock, B has no trigger for the rename message, because its header collapses the section. A real build needs one, for example inside the epic detail view.

## 7. Shown but not in the code or artefacts

- Up and down buttons.
- Collapsible epic sections (B) and the epic picker (C).
- A pinned Apply bar.
- "Your pending changes are kept." appended to the existing 409 (conflict) message, and the "Not saved until you apply" announcements.
- The "unsaved" identifier on added stories, and Enter-only adding in the mock.
- A one-block locked later phase (B and C).
- Story titles, epic names and the "walking skeleton" value are invented examples. A story detail dialog is only represented by a line of text. The mock does not implement drag, arrow-key reorder or the dialog.
- Fonts are named but not loaded, because the file makes no external requests.

## 8. Recommendation

1. First fix saving: defects 1, 2 and 3. Add a test that applies a reorder and an add and checks the artefact text changed. Decide how an added title-only story becomes a full story: `dic.5` says the definition skill processes it as a conversational turn, which the code does not do.
2. Then build **B**. It is the only option that keeps the whole breakdown readable at the real pane width in both data sizes without sideways scrolling and without hiding epics behind a picker.

B departs from approved intent, so you need to decide:

- Replace the "epic column" and per-cell phase wording in DC `discovery.md` (MVP Scope), `dic.1`, `dic.2` AC2 and `dic.3` AC1 with "epic section"? Record it in DC `decisions.md`.
- Replace `dic.4`'s tap-to-select and tap-to-place with move buttons? If you want to keep it, it must be fixed (defect 3).

If you want to keep columns, take A with the move buttons and accept the sideways scrolling; the saving fixes apply either way.

## 9. What I could not determine

- How the screen looks or behaves live: no server, no screenshots, no touch device.
- The real height and width of the pane, including the space taken by the stage navigator.
- Data from other users, or from sessions held only in a database.
- Whether anyone reorders stories now. MM1's baseline rests on one session, and with defects 1 and 2 post-release results would not reflect the design.
- Whether CSRF (cross-site request forgery) protection or other server middleware affects the Apply request.

The inputs were enough to propose a layout. They were not enough to show that reordering on this screen is worth keeping; that needs a working Apply and a few real sessions.

Mock verification: run with the repository's Playwright in Chromium at 1280px and 375px browser widths, all options, states and both data sizes: no script errors and no sideways page scroll. Move and add were exercised by keyboard and pointer. Option A scrolls sideways inside its pane by design. The temporary scripts and screenshot were removed.
