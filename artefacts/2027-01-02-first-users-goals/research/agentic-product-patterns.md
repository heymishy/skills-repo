# What agentic products and software factories are converging on (spike C, first pass)

**Date:** 2027-01-02 | **Status:** First pass. Product claims come from each maker's own pages, mostly one page each, so anything not listed may still exist.

## Shared by several products

| Pattern | Seen in | Note |
|---|---|---|
| A human gate before work is accepted | [Factory](https://docs.factory.com/), [Devin](https://docs.devin.ai/get-started/devin-intro), [Symphony](https://github.com/openai/symphony/blob/main/SPEC.md), [GitHub Copilot](https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent) | Mostly at the pull request or handoff. [Kiro](https://kiro.dev/docs/specs/) and [Spec Kit](https://github.com/github/spec-kit) also gate between phases, as this platform does. |
| Saved specs, plans or work records | Kiro, Spec Kit; a [survey of six frameworks](https://arxiv.org/abs/2606.04967) reports the same and warns of over-trusting generated documents | |
| Tickets as the way work starts | Devin, Symphony, Copilot | |
| Several runs at once | Kiro, Factory, Devin, Symphony | |
| Run logs or session views as evidence | Copilot, Devin, Factory, Symphony | |

## Screen patterns (weaker: vendor and blog consensus)

Show the plan before acting; show the current step, what is done and what is next; keep documents and status in panels beside the chat; offer stop and undo; let autonomy vary with the risk of the action. Sources: [Zylos](https://zylos.ai/research/2026-05-28-agentic-ux-frontend-design-patterns-ai-agents/), [Fuselab](https://fuselabcreative.com/ui-design-for-ai-agents/), [Supik](https://supik.digital/agent-ux-patterns).

## Worth reading next

[Nielsen Norman Group, "The Role of UX in Agentic Software Factories"](https://www.nngroup.com/articles/ux-agentic-software-factories/) argues that the factory playbook it examines gives user experience no gate and no user research.

## Not established

Onboarding evidence: the benchmarks found are vendor claims that disagree, and nothing tested trying a product before signing up. Factory, Devin and Kiro need a deeper read than one page each.
