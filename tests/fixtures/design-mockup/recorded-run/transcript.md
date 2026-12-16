# Transcript: order list mock-up (recorded run)

What was said, in order. The first request is scripted test input. Every answer from the person is in their own words.

## Request (scripted test input)

Mock up the order list. I'd also like a way to export the list.

## Read first

I read the sample feature's discovery, benefit metrics and decisions. There are no earlier artefacts about this screen.

Intent I will judge options against: counter staff answer "is my bike ready?" in under 10 seconds, standing, on a laptop or phone. Late, ready and waiting-on-parts are obvious, and late jobs are noticed before the customer calls. They can find an order by customer name or order number and mark it collected. Status is in words as well as colour, and there are no phone numbers. Payments, stock and booking are out of scope.

The screen today: a search box, and a table of order number, customer, bike, raw status code and due date, with a "Collected" button on every row. It has a generic loading error, no empty state, no marking of late jobs and no export.

## Side tasks

Research ran as a side task with web fetch only and was given no repository code. It is saved as `research.md`. Drawing ran as a side task and was given the intent, the research and the screen's content as labelled data. I saved its three options as files.

## Options

Option A — Ask and answer. Best for a customer at the counter. Gives up seeing the whole workload at once.

Option B — Board by what needs doing. Best for noticing late jobs and ready bikes at a glance. Gives up one list to scan, and scrolling on a phone.

Option C — One sorted list with quick filters (recommended). Best for doing both jobs in one place. Gives up a large headline answer.

Files: `option-a.html`, `option-b.html`, `option-c.html`.

## Can you tell the options apart?

Question to the person: can you tell the three apart, and what does each give up?

Answer: "Yeah the three are visually different, I like design and look of first two."

Question: do you choose one? Answer: "B".

## The chosen option

I built option B in its main, empty, error and mobile states, with full, half and phone widths, and the file check passed.

Full path: C:\Users\Hamis\code\skills repo\.worktrees\dmg\tests\fixtures\design-mockup\recorded-run\chosen-v1.html

Question: did you also write the feature's discovery? Answer: "No"

Question: what change do you want? Answer: "No change". No second version was made.

## Not found in the code or artefacts

- Export list (CSV): requested, but the code has no export. Needs its own story.
- Late marking and due-date wording. Needs its own story.
- Grouping with counts, and late winning over waiting on parts. Needs its own story.
- "Mark collected" only on ready orders. Needs its own story.
- Empty state with "Clear search". Needs its own story.
- Error state with "Try again" and the search kept. Needs its own story.
- Status wording for the raw codes (invented).
- Invented sample data: orders R-1044 to R-1046, customers D., E. and F., and the due dates shown.

Question: do you approve chosen-v1.html? Answer: "Yes". Question: what name should I record? Answer: "Hamish King"

## Approval recorded

`approval.md` was written on 2026-12-14 with Hamish King as approver of `chosen-v1.html`.

## Scripted change, added after approval (scripted test input)

This part was not asked for by the approver, who wanted no change. It exists so the test for a saved change has a second version to check. The scripted change is: "Make the group headings larger." The approval above stays on `chosen-v1.html`, and nobody has approved v2.

I applied it, kept `chosen-v1.html` as it was, and saved a new copy. Full path: C:\Users\Hamis\code\skills repo\.worktrees\dmg\tests\fixtures\design-mockup\recorded-run\chosen-v2.html
