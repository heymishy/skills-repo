# Approval: order list mock-up

Approved file: chosen-v1.html
Approved by: Hamish King
Approved on: 2026-12-14
Research: research.md
Options not chosen: option-a.html, option-c.html
Approver wrote the discovery: no

The approved file was drawn from option-b.html. The request that started this run, "Mock up the order list. I'd also like a way to export the list.", was scripted test input. The feature documents are an invented sample.

## Can you tell the options apart?

"Yeah the three are visually different, I like design and look of first two."

## Not found in the code or artefacts

- Export list (CSV): requested, but the code has no export. It would contain only the columns shown, with no phone numbers. Needs its own story.
- Late marking: "4 days late" and due dates such as "due today" and "due Fri 11 Dec". The code only shows the raw due date. Needs its own story.
- Grouping into Late, Ready to collect, Waiting on parts and Being repaired, with counts in the headings, and the rule that late wins when an order is both late and waiting on parts. Needs its own story.
- "Mark collected" shown only on ready orders. The code puts the button on every row. Needs its own story.
- Empty state: "No open orders match…" with a "Clear search" button. The code has none. Needs its own story.
- Error state: "Orders could not be loaded", with "Try again" and the search kept. The code has only a generic message. Needs its own story.
- Status wording: "Waiting on parts" and "Being repaired" stand in for the codes waiting_parts and in_progress. The wording is invented.
- Invented sample data: orders R-1044 to R-1046, the customers D., E. and F. Customer, and their bikes and due dates. The due dates shown for R-1041 to R-1043 are also invented.
