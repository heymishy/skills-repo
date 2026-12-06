# Decisions: Product context refresh

Feature: `2026-12-06-product-context-refresh`. Source: a whole-platform review of `product/` on 2026-12-06 (all five files read in full and checked against the repository). Entries below are proposals until the operator confirms them.

## D1 — The hosted product is deliberately part of the platform; "no persistent agent runtime" is narrowed to agents

- **Status:** Proposed, awaiting operator confirmation.
- **Context:** the mission, constraint 11, ADR-004 and the tech-stack say "no hosted service" or "no persistent agent runtime", while the platform ships a hosted web product (Fly, Postgres, Redis, Stripe) with live staging and production.
- **Proposal:** state that the hosted web product is a deliberate part of the platform. Keep constraint 11 for what it protects, that governance must run on standard CI and never require a hosted agent service or persistent message queue, and say plainly that the web product is not that.
- **Rationale:** the wording contradicts the repository today, which makes it unreliable as a constraint.

## D2 — One register: the guardrails register is live and `product/decisions.md` is frozen

- **Status:** Proposed, awaiting operator confirmation.
- **Context:** both registers use ADR numbers 004, 009 and 013 for different decisions. The guardrails register is at ADR-031; `product/decisions.md` stops at ADR-021.
- **Proposal:** freeze `product/decisions.md` with a header pointing to `.github/architecture-guardrails.md`, listing the clashing numbers, and carry the still-binding older decisions across by title.
- **Rationale:** renumbering would break every existing reference. A frozen file with a pointer fixes ambiguity at lower risk.

## D3 — Design-system compliance applies by default to any story that changes a screen

- **Status:** Proposed, awaiting operator confirmation.
- **Context:** constraint 9 reads as a hard block, but the flag that triggers it is opt-in per story, so a screen-changing story can avoid it. This is part of why the web UI looks poor.
- **Proposal:** the check applies to every story that adds or changes a screen, with an opt-out that needs a logged decision. Detecting "changes a screen" is the same offer logic as item 18 of the mock-up discovery (not tied to this repository's folder layout).
- **Rationale:** a constraint that depends on someone remembering to opt in is advisory in practice.

## D4 — The cross-tenant pipeline-state leak fix at `review` since 2026-10-29

- **Status:** Open, needs the operator's answer.
- **Question:** is `2026-10-29-cross-tenant-pipeline-state-leak-fix` still wanted, and should it be taken forward before beta? The roadmap treats cross-tenant gaps as a pre-beta need.
- **Effect on this chain:** only the roadmap wording in pcx-s3 depends on it.
