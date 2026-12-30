## Story: Keep user-typed names from running as script on the product, feature and journey pages

**Epic reference:** None (short-track bug fix)
**Discovery reference:** None (short-track)
**Benefit-metric reference:** None (short-track; direct security bug fix)
**Domain:** [web-ui, security]

## User Story

As a **product team member using the web app**,
I want to **have feature and stage names shown to me as text, whatever characters they contain**,
So that **a name someone else typed cannot run code in my signed-in session, and ordinary names with apostrophes do not break buttons**.

## Benefit Linkage

**Metric moved:** Direct bug fix (short-track convention, no formal metric).
**How:** Removes a stored script injection that would let one user act as another, and repairs the Rename and Assign pods buttons for names containing an apostrophe.

## Architecture Constraints

- `.github/standards/security/security-standards.md`: output encoding in all templates (cross-site scripting).
- `.github/standards/web-ui/web-ui-patterns.md`: reuse the shared helpers in `src/web-ui/utils/html-shell.js` rather than hand-rolling per route.
- Existing convention in `routes/skills.js` and `views/kanban-view.js`: `<` is written as `\u003c` when data is placed inside a script block.
- No new module under `src/`.

## Dependencies

- **Upstream:** None
- **Downstream:** None. Pull request 1249 (shared dialogs) edits nearby lines in `routes/features.js`; whichever merges second resolves that conflict.

## Acceptance Criteria

**AC1:** Given a feature whose name contains apostrophes, quotes, backslashes, HTML or script-like text, When I click Rename on its row, Then the rename handler receives exactly that name and nothing in the name runs.

**AC2:** Given the same names, When I click Assign pods, Then the handler receives exactly that name and nothing in the name runs.

**AC3:** Given a feature whose name contains `</script>`, When I open its feature page, Then no new script element appears and the delete prompt text contains the name exactly as typed.

**AC4:** Given a journey stage name or field, a field suggestion, or a feature metric key containing `</script>`, When I open the journey canvas, Then no new script element appears and the page script receives the value exactly as stored.

**AC5:** Given an ordinary name, When I view its row, Then the name and button labels read as before, and no test that passes on master today fails.

## Out of Scope

- Who may open `GET /features/:slug`. That route looks a journey up by slug without checking the account; it is already listed as a known gap in the security standards and needs its own story.
- Auditing client-side `innerHTML` writes in browser script.
- The repository picker's Select button (GitHub owner and repository names cannot contain the characters involved).
- Adding a Content Security Policy.

## NFRs

- **Performance:** None identified (string escaping only).
- **Security:** No user-typed value in the covered places can end a script block or a string literal.
- **Accessibility:** Button labels are unchanged.
- **Audit:** None identified.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable
