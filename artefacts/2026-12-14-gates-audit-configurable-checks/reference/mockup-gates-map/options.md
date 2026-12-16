# Mock-up options: end-to-end gates diagram

## Option A — Spine and side panel (recommended)
Best for: one markup that works at full, half and phone width with no sideways scrolling. It reads in order, and the selected gate's detail sits beside it (inline under the gate on a phone).
Gives up: the left-to-right "whole process in one glance" picture. Eight stages need some scrolling, and the Review to Definition of ready dependency is stated in words, not drawn.
Rests on: a sceptic reading stage by stage, and "needs: ..." text being understood as well as a drawn arrow.

## Option B — Register (no diagram, one expandable row per stage)
Best for: answering the five test questions and auditing. Uncovered and tenant status are visible on every row without selecting anything, and native expand/collapse works by keyboard with no script.
Gives up: the end-to-end diagram that discovery calls the core of the release, so picking it means amending that scope. It also has no drawn connections.
Rests on: the sceptic trusting a plain table more than a picture.

## Option C — Two lanes: rules above, AI judges below
Best for: seeing at once how much is decided by code and how much by a model. Lane, shape and label all say the kind, and only proven dependencies are drawn as arrows.
Gives up: simplicity. It needs a second list rendering for narrow widths, the map scrolls sideways between about 770 and 1000px, and detail sits below the map.
Rests on: one server-side data model feeding both the SVG and the list.

## Round two (diagram-only)

## Option D — Winding track with gate barriers (recommended)
Best for: following the work from start to finish at a glance. Each stage is a barrier across the track, with the model above and the code below.
Gives up: the second row reads right to left, and lines for distant requirements are few and orthogonal rather than a full dependency graph.
Rests on: the reader following numbered stations and chevrons, and telling the grey dashed road from the solid white "required" stretches.

## Option E — Metro map
Best for: a compact, memorable overview. The express lines underneath make "what really requires what" stand apart from the usual route.
Gives up: the gates are small, so check counts are bare numbers that depend on the legend.
Rests on: the reader knowing transit-map conventions.

## Option F — Swimlanes with a flowing river of work
Best for: showing how much a model decides versus code, and which artefact each gate clamps. It develops round one's option C.
Gives up: it is the densest of the three, and part of it looks like a grid.
Rests on: the reader caring which artefact is judged, not only which stage.

## Added on request

## Option G — Two loops

Best for: the shape the person asked for, a large outer loop with the per-story inner loop inside it, with each gate's kind and status on the loop.
Gives up: the required-order lines curve across the picture and are harder to follow than on a straight track; the phone view is option D's vertical track, not loops.
Rests on: the reader already thinking of the work as an outer and an inner loop.
