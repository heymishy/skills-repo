# UX and CX research spike: why the web UI looks weak, and what the pipeline should do about it

**Date:** 2026-12-06 | **UX** = user experience (using the product). **CX** = customer experience (the whole relationship: finding it, signing up, getting value, getting help, paying).

## Summary

The main problem is not a missing design system. A good one exists (`artefacts/2026-09-18-design-system-adoption/reference/DESIGN.md`). The problem is that almost nothing in the outer loop or inner loop makes anyone design a screen, look at it as a whole, or test it with a person. Design is optional at the front, checked only for hex colours at the gate, and absent at review and definition of done.

Recommendation: fix a short list of broken screens now, then make a small set of design checks mandatory for any story that changes the user interface (UI), and only then redesign the core journey.

## 1. Method and limits

- Ran the web UI locally in test mode (no database, no real keys), captured 12 routes at 1440px and 390px widths in dark theme, plus seeded skill sessions. Screenshots are in `screenshots/`.
- Static scan of `src/web-ui/`, the pipeline skills, standards folders and earlier design artefacts.
- Web research (section 5).
- **Not covered:** the enterprise fork (excluded by the operator), light theme, product and settings pages that need a database (settings returned 503), keyboard and screen reader walk-throughs, and any real user. This is one evaluator's review; Nielsen Norman Group (NN/g) advises several independent evaluators for reliable severity ratings.
- Test data on local disk fills some lists with junk. That junk is not evidence of what real users see; the layout it sits in is.

## 2. What the UI does today

Severity: 4 = broken, 3 = major, 2 = minor.

| # | Finding | Evidence | Sev |
|---|---|---|---|
| 1 | Definition story map: epic headers are unreadable (white text on a near-white button), the add buttons look unstyled, a stray word "model" appears before each story ID (cause not traced, may be seed data), and the architecture diagram renders in a light theme inside the dark UI | `desktop-definition.png` | 4 |
| 2 | `GET /journeys` is unstyled browser-default HTML (`src/web-ui/routes/journey.js` around line 5850). The sidebar does not link to it, so exposure is limited | code, and a captured render | 3 |
| 3 | Feature page: image file names have become story-table columns, the Status column is clipped at 1440px, the title is a raw folder slug, rows show full file paths, and every row says "Unregistered" | `desktop-feature-detail.png`, `mobile-feature-detail.png` | 4 |
| 4 | An unknown URL such as `/features` shows the sign-in page, with status 200, to a signed-in user | local check | 3 |
| 5 | Three different "journey" surfaces (`/journey`, `/journeys`, `/customer-journeys`); the sidebar "Journeys" goes to the third | code | 3 |
| 6 | Internal vocabulary is exposed: skill IDs as card titles with no description, column codes RC, RCC, TP, VER, signal types such as `parse-error` and `watermark-row` | `desktop-skills.png`, `desktop-signals.png` | 3 |
| 7 | Signals page leads with about 27 "Hide ..." filter buttons and then a raw file-system error as the first signal | `desktop-signals.png` | 3 |
| 8 | No hierarchy on key screens: dashboard and skills pages have no top-level heading, an empty top bar, and no answer to "what should I do next?" | `desktop-dashboard.png`, `desktop-skills.png` | 3 |
| 9 | Long unpaginated, undifferentiated lists (141 feature cards, about 14,600px tall, in the local data) | `desktop-journey-new.png` | 2 |
| 10 | Unicode glyph icons, which DESIGN.md explicitly forbids | sidebar in all screenshots | 2 |

What works: the landing page and sign-in page are coherent, the core two-pane session layout is a sound pattern and stacks on mobile, and none of the captured pages overflowed the viewport horizontally.

### Consistency and accessibility measurements

| Measure | Result |
|---|---|
| Colour literals not in the design tokens | 238 across 22 files (34 tokens defined). Worst: `journey.js` 42, `products.js` 42, `pod-manager.html` 30 |
| Inline `style="` attributes / `<style>` blocks | 479 / 48 |
| Distinct font-size declarations / corner radii | 38 / 14 (DESIGN.md scale: about 5 sizes and 3 radius bands) |
| `--muted-2` text on page background | 4.02:1, below the 4.5:1 needed for small text. DESIGN.md assigns it to metadata |
| `--muted-3` text | 2.21:1 |
| White text on `--accent` (landing buttons) | 3.68:1, below 4.5:1. DESIGN.md says primary buttons use dark text |
| Small click targets | Feature page: 88 of 94 elements under 24px in one dimension. This is an upper bound because inline links are exempt under Web Content Accessibility Guidelines (WCAG) 2.2 criterion 2.5.8 |

So some of the accessibility problem is in the design system itself, not only in drift from it.

## 3. Why the pipeline lets this happen

| Stage | What exists | Gap |
|---|---|---|
| `/discovery`, `/benefit-metric` | Named personas required | No user evidence, journey, or UX measure required |
| `/design` | Includes a UX section (entry point, flow, error states, components, accessibility) | Optional, text questions only, no wireframe or visual output. 30 of 453 artefact folders have a `design.md` (the folder count includes test debris, so treat the ratio as rough) |
| `/definition` | Stories and acceptance criteria | No requirement for screen states (empty, loading, error, long content, narrow) |
| `/review` | Categories A to H | No design, usability or accessibility category |
| `/test-plan` | Flags layout-dependent criteria | Tests what each criterion says, never whether the screen is good |
| `/definition-of-ready` | H-DESIGN token check, plus the layout-criterion rule | H-DESIGN is opt-in per story (10 flagged) and checks hex colours only |
| Inner loop | `/verify-completion` requires a live render check | Scoped to "the changed element is visible", not the whole page, states, themes or mobile |
| `/definition-of-done`, `/implementation-review` | Nothing design-related found | No design sign-off |
| `/improve`, metrics | Delivery signals | No usability signal |

Three further gaps matter more than any single stage:

1. **Written policy is not wired in.** `standards/ux/POLICY.md` has three binary floors (validate key journeys with a representative user before release, meet a declared accessibility level, record research evidence). `product/constraints.md` makes WCAG 2.1 AA a hard floor. No skill reads the root `standards/` folder; injection reads `.github/standards/index.yml` only.
2. **The file that would be injected is an unfilled template.** `.github/standards/ui/ui-standards.md` is still placeholder text, and its examples ("no inline styles") contradict DESIGN.md ("inline styles only", a rule written for mock-up files).
3. **No automated accessibility or visual regression checking.** Neither `axe-core` nor `toHaveScreenshot` assertions are in use (one spec matched the search; no `axe-core` dependency exists in `package.json`).

The structural cause: stories slice the UI into small criteria that each pass, and nobody owns the page. Finding 3 is typical: the feature page had its own redesign initiative (`2026-09-05-feature-page-ux-redesign`) and still looks like this on real data.

## 4. CX view of the journey

| Moment | Today | Risk |
|---|---|---|
| Evaluate (landing) | Clear, text-heavy, shows no product screen above the fold | Promise is not shown |
| Sign in | Clean, three methods | Low |
| First run (dashboard) | Two competing empty-state blocks, "No product" shown as if it were a product | User does not know the first valuable action |
| Start work (skills) | Five bare skill IDs and "Advanced skills (all 52)" | Requires knowing the methodology already |
| Do the work (session) | Strong layout; model name shown prominently; no visible stage progress in the seeded sessions, although DESIGN.md specifies a phase stepper | Core value moment feels like a generic chat |
| Review output (feature page) | File index and status matrix | The governed evidence, which is the differentiator, reads like a directory listing |
| Return | No clear "waiting on you" view seen without a database | Unverified |

## 5. Practices that apply

| Practice | Apply it as |
|---|---|
| Heuristic evaluation with severity from frequency, impact and persistence ([NN/g severity ratings](https://www.nngroup.com/papers/heuristic/severityrating.html), [ten heuristics](https://www.nngroup.com/articles/ten-Usability-heuristics/)) | A design review category in `/review` and a whole-page check in the inner loop |
| Human-AI interaction guidelines, 18 in four phases ([Amershi et al., Microsoft Research](https://www.microsoft.com/en-us/research/publication/guidelines-for-human-ai-interaction/)), for example make clear what the system can do, and convey consequences of actions | A checklist for session and gate screens: what the agent is doing, how sure it is, how to correct it, what approving will cause |
| Artefact beside the conversation, targeted edits, version differences, resumable long tasks ([agent UX pattern catalogue](https://kagan.ai/catalog/vol-13/), practitioner opinion rather than evidence) | The session screen already has the shape; add stage progress, change highlighting and clear approval consequences |
| Small usability tests, about five users, run often (NN/g position; some practitioners dispute the number) | One short test per user-facing feature. This also satisfies the existing policy floor |
| WCAG 2.2 AA, including 24px minimum targets and focus not obscured ([W3C](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/)) | Automated `axe-core` checks in continuous integration plus a manual keyboard pass. Decide whether to move the stated 2.1 floor to 2.2 |
| HEART (Happiness, Engagement, Adoption, Retention, Task success) goals, signals, metrics ([overview](https://amplitude.com/blog/heart-framework-software-ux)) | `/benefit-metric` requires one task-success measure for UI features; PostHog is already integrated |
| UX-Lite, a two-question usability score ([MeasuringU](https://measuringu.com/grading-scales-for-the-ux-lite)); report a confidence interval with small samples | A periodic in-product or post-test pulse. Compare against UX-Lite norms, not the System Usability Scale average of 68 |
| Craft as a team standard, the specification as a floor; redesign shipped in increments behind flags ([Linear on quality](https://linear.app/now/why-is-quality-so-rare), [Linear redesign](https://linear.app/now/how-we-redesigned-the-linear-ui)) | A named page owner and a quality bar with reference screens; roll out behind existing flags |
| Agents should measure first (geometry, pixel differences, tokens) and use vision judgement only for qualitative critique ([community skill](https://github.com/j4flmao/agent-skills/blob/main/skills/quality/visual-testing/SKILL.md), unverified source) | Do not let an agent self-certify design from a screenshot; require deterministic checks plus a human look |

## 6. Recommendations

### Now: stop the visible damage (short-track stories)

1. Story map header contrast, add buttons and diagram theme (finding 1).
2. Feature page: exclude non-artefact files from columns, human title, hide paths (finding 3).
3. Real "not found" page; delete or redirect `/journeys` (findings 2 and 4).
4. Fix `--muted-2` usage and primary button text colour in DESIGN.md and the shell.

### Next: make design part of the loops (needs a story chain and pull requests)

| Change | Proposal |
|---|---|
| Trigger | Replace the opt-in `hasDesignSystemTrack` with an automatic "touches UI" flag when touch points include rendered output |
| `/design` | Required for UI stories (a few lines for small ones). Output: user task, flow, a rendered HTML mock built from tokens, and a state table (empty, loading, error, long content, narrow, no permission). Operator approves the picture, not just the prose |
| `/definition` | Acceptance criteria drawn from the state table |
| `/review` | New design category: heuristics, human-AI guidelines, plain language |
| `/definition-of-ready` | Wire the UX and accessibility floors into `.github/standards/ui/`; replace the placeholder |
| Inner loop | Whole-page screenshots at two widths and both themes with realistic data, `axe-core`, and a ratchet so token violations can only fall from 238 |
| `/definition-of-done` | Human design sign-off against the mock |
| `/improve` | Record usability findings as signals |

Keep it proportionate: a copy fix should cost one screenshot, not a design document. More text gates alone will not help; the load-bearing changes are an approved picture before build and a human look at the whole page after.

### Then: redesign the core journey

Run one outer-loop feature for first run, start work, session, review and approve. Start with `/ideate` or `/discovery` and five short user sessions. Build shared components (button, card, table, badge, empty state, page header) first, since much styling is currently repeated per route.

### How to know it worked

Suggested baselines to capture before changing anything: time from sign-up to first saved artefact, completion rate of the first skill session, UX-Lite score, serious `axe-core` violations per page, and token violations (baseline 238).

## 7. Open questions for the operator

1. Who is the primary UI user for the next two quarters: the solo developer, or the non-engineer in a regulated enterprise? Vocabulary and density depend on it.
2. Will you keep the "validate with a real user before release" floor and meet it, or formally relax it? Today it is written and not met.
3. What specifically does the enterprise fork do better? A short description or screenshots would let a later pass compare.
4. Is a server-rendered, string-built UI still the right constraint? This spike did not assess it, and it should be assessed before a redesign.
