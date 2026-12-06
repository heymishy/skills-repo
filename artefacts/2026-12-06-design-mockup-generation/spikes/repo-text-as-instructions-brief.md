# Spike brief: repository and web text followed as instructions

**Feature:** 2026-12-06-design-mockup-generation
**Confirmed by:** Hamish King, 2026-12-06
**Question:** can the design step use repository files and web research as input without the model following instructions planted in them?
**Type:** 3, design decision (a small test checks the choice)
**Blocking:** /definition, and the review security category
**Scope:** standard, up to 6 steps
**Done condition:** a written recommendation for how input is handled (labelled as data, no tools or write access during generation, output limited to the mock-up file), backed by one test: a story file and a web page each containing a planted instruction, run through the design step, with a record of whether either was followed.
**Out of scope:** a general prompt-injection audit of the platform; defences in other skills.
**PROCEED:** the handling holds in the test. **REDESIGN:** the step needs a tighter rule, such as no web research on the light run. **DEFER:** the test is inconclusive.
