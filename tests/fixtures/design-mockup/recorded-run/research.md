# Research: order list at a repair shop counter

Run on 2026-12-08. The points rest on summaries of the pages as returned by the fetch tool.

## Practice for this kind of screen

- Put a human-readable identifier first and order columns by importance, so related fields sit together (Nielsen Norman Group, data tables).
- Make filtering quick and show clearly when a filter is on (Nielsen Norman Group, data tables).
- Help people keep their place across a row with borders, striping or highlighting (Nielsen Norman Group, data tables).
- Actions inside every row get crowded, or end up hidden (Nielsen Norman Group, data tables).
- Use status labels only for status, in plain words, and do not make them look like buttons (GOV.UK Design System, Tag).
- Never rely on colour alone to show status (WCAG, Web Content Accessibility Guidelines, success criterion 1.4.1 Use of Color).
- Mark column and row headers so each cell is named (GOV.UK Design System, Table).
- Do not leave an empty screen blank: say why it is empty and give a next step, and do not say "no records" while still loading (Nielsen Norman Group, empty states).
- Say what went wrong and how to recover, keep what the person typed and let them retry (Nielsen Norman Group, error messages).

## Problems with the current screen

- Status is a raw code such as `waiting_parts`.
- Nothing marks late jobs, so staff compare each due date with today by eye.
- A "Collected" button on every row is repeated and easy to press by mistake.
- "Error loading data" gives no cause and no way to recover.
- There is no empty state, so a search with no matches can look like a broken screen.
- Status and due date, the most urgent facts, are far from the customer name.

## Sources

- https://www.nngroup.com/articles/data-tables/
- https://design-system.service.gov.uk/components/tag/
- https://design-system.service.gov.uk/components/table/
- https://www.nngroup.com/articles/empty-state-interface-design/
- https://www.nngroup.com/articles/error-message-guidelines/
- https://www.w3.org/WAI/WCAG21/Understanding/use-of-color.html
