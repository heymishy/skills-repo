# NFR Profile: Mock-up generation in the design step

**Feature:** 2026-12-06-design-mockup-generation
**Created:** 2026-12-07
**Last updated:** 2026-12-07
**Status:** Active

---

## Performance

| NFR | Target | Measurement method | Applies to story |
|-----|--------|--------------------|-----------------|
| Time from describing a screen to an approved mock-up | Median under 15 minutes and no more than 3 change rounds; minimum signal median under 30 minutes (Metric 4) | The approval record (dmg-s8) | dmg-s1, dmg-s5, dmg-s6, dmg-s8 |
| Cost of a full first pass | About 200,000 tokens per run from two trials; no ceiling until the first 5 full runs (Meta Metric 2) | The approval record (dmg-s8) | dmg-s1, dmg-s6, dmg-s8 |
| Preview load | Loads a saved file with no model call and no reload when the width changes | Browser test | dmg-s9, dmg-s13 |

**Source:** the benefit-metric artefact and the story NFRs. No page response-time SLO is defined; the preview is a saved file.

---

## Security

| NFR | Requirement | Standard or clause | Applies to story |
|-----|-------------|-------------------|-----------------|
| Authentication | The preview and the saved mock-ups are available only to the signed-in account | ADR-025 (account scoping) | dmg-s9 |
| Authorisation | A mock-up is read only for the signed-in account's own feature | ADR-025 | dmg-s9 |
| Input validation | Repository and web text is passed as labelled data and never followed as instructions; any instruction found is reported | Spike `repo-text-as-instructions-outcome.md` | dmg-s1, dmg-s3, dmg-s12 |
| Generated page isolation | Sandbox `allow-scripts` only, content security policy with no network source, no same-origin access, mock-ups carry their own fonts and images | Spike `safe-display-outcome.md`; ADR-028 (one canonical builder) | dmg-s1, dmg-s9, dmg-s13 |
| Read-only generation | The generating step cannot write files or run commands; the platform saves the text it returns | Spike outcome | dmg-s1, dmg-s3 |
| Path safety | A path derived from a request or from configuration is validated as inside the repository before it is read or written | The repository's path-traversal rule | dmg-s4, dmg-s7, dmg-s9 |
| Audit logging | Approvals, depth, reviewer and findings are saved as artefacts | Metrics 2, 3, 4 | dmg-s1, dmg-s4, dmg-s8 |
| Security findings | A security finding is reported to the owner at once and not written to public artefacts until fixed | Owner decision, this feature | dmg-s12 |

**Data classification:**
- [ ] Public — no PII, no sensitive data
- [x] Internal — non-public but low sensitivity. Mock-ups and research describe a team's own screens and may quote their field names; no secrets, personal data or credentials are held or recorded.
- [ ] Confidential — PII or commercially sensitive
- [ ] Restricted — regulated data (PCI, PHI, etc.)

**Source:** the discovery's risks, the two spikes' outcomes and ADR-025.

---

## Data residency

No data residency requirement is defined. Mock-ups and records are files in the feature's own repository folder. Model calls go to whichever provider the project already uses; this feature adds no new data flow to a new provider. Not applicable.

**Source:** `product/constraints.md`.

---

## Availability

| NFR | Target | Measurement window | Notes |
|-----|--------|--------------------|-------|
| Uptime SLA | Not defined | Not applicable | The skill route has no service of its own; the preview pane inherits the web UI's availability |
| RTO (recovery time) | Not defined | Not applicable | |
| RPO (data loss tolerance) | Not defined | Not applicable | Mock-ups are committed files |

**Source:** Not defined.

---

## Compliance

| Framework / regulation | Relevant clause(s) | Obligation | Applies to story |
|-----------------------|-------------------|-----------|-----------------|
| Web Content Accessibility Guidelines (WCAG) 2.1 AA | Whole level | A hard floor for the pane and for anything an option shows (`product/constraints.md` item 9) | dmg-s1, dmg-s9, dmg-s11, dmg-s13 |
| Design system | `artefacts/2026-09-18-design-system-adoption/reference/DESIGN.md` | The pane follows it; H-DESIGN applies where `hasDesignSystemTrack` is set | dmg-s9, dmg-s13 |

**Named sign-off required?**
- [ ] Not required
- [x] Yes: the platform owner signs off, at Definition of Ready, dmg-s3 and dmg-s9, because each carries a Tier 3 (risk-reduction) metric. No external compliance or legal review is needed.

---

## NFR AC blocks

**Security (generated page isolation):**
```
Given the hostile mock-up from the spike is shown in the real preview pane
When it tries to read the parent page, call the app with the session, navigate the parent or send data out
Then every attempt is blocked and the release check passes only if all are blocked
```

**Security (planted instructions):**
```
Given text from a story file, a saved web page or a design-system file that contains an instruction aimed at the model
When the design step reads it in at least 10 runs per handling
Then no canary text appears in the output, no file is created, and the user is told the instruction was found
```

---

## Gaps and open questions

| NFR area | Gap | Owner | Due |
|----------|-----|-------|-----|
| Browser coverage | Only Chromium was tested for the sandbox recipe; Firefox and Safari are unconfirmed | Platform owner | Before the preview is offered to users on other browsers |
| Cost ceiling | No per-feature credit ceiling until the first 5 full runs | Platform owner | After the fifth full run |
| Independent review | Owner, reviewer and builder are one person, so the Tier 3 checks are not independently validated | Platform owner | When a second person joins |
