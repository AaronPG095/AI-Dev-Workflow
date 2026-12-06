# <PREFIX> Product & Release Roadmap

Canonical milestone roadmap. Each subversion (`0.8`, `0.9`, `1.0`, …) is a milestone with a checklist linked to `docs/plans/*.plan.md` or `docs/architecture/*.md`.

> **When to use this file:** New products, work spanning ≥ 2 milestones/subversions, or release prioritization. Single-PR work uses a `Plan` only; multi-PR work within one milestone uses a `Blueprint`.

---

## Shipped Milestones

### <CURRENT_VERSION>
- **Status:** Shipped
- [x] Baseline production release

---

## Active Milestone

### <ACTIVE_TRAIN>
- **Status:** In Progress
- **Goal:** <1-sentence outcome for this milestone>

#### Phase 1: <Optional Batch Name> (approve & execute 2–4 related PRs in one go; keep 1 PR per Plan)
- [ ] <Capability / deliverable 1> — `docs/plans/<PREFIX>-Plan-<Topic>-<YYYY-MM>.plan.md`
- [ ] <Capability / deliverable 2> — `docs/plans/<PREFIX>-Plan-<Topic>-<YYYY-MM>.plan.md`
- [ ] Milestone verification & release closeout (`node scripts/ticket.mjs release closeout <ACTIVE_TRAIN>`)

---

## Upcoming Milestones

### <NEXT_MINOR>
- **Status:** Planned
- **Goal:** <1-sentence outcome>
- [ ] <Planned capability 1>
- [ ] <Planned capability 2>

### <FUTURE_MINOR>
- **Status:** Planned
- **Goal:** <1-sentence outcome>
- [ ] <Planned capability 1>

---

## Backlog (Unassigned)

- [ ] <Candidate idea awaiting milestone assignment>
