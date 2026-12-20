---
name: milestone-planner
description: Shape product or release work spanning multiple milestones into a roadmap, architecture blueprint, and independently reviewable plans with explicit dependencies and closeout criteria.
---

# Milestone planner

Use for a new product, work spanning two or more release milestones/subversions, or prioritization across milestones. A single PR uses one Plan; multiple PRs within one milestone use a Blueprint (optionally grouped into `#### Phase N: <Name>` batch-execution units inside `docs/ROADMAP.md` while keeping 1 PR per Plan). Keep `docs/ROADMAP.md` as the canonical milestone index when this repository provides one.

## Planning sequence

1. **Inspect the source of truth.** Read repository `AGENTS.md`, `docs/ROADMAP.md`, relevant plans/blueprints, and current release metadata. Use `node scripts/ticket.mjs release status` and `node scripts/ticket.mjs blueprint [list|status]` when supported. Separate shipped facts from proposed work.
2. **Define outcomes and boundaries.** State target milestone, user outcome, non-goals, constraints, measurable exit conditions, external dependencies, and risks before ordering work.
3. **Draw the dependency path.** For consequential sequencing choices, provide a Visual Decision Card: Mermaid dependency flow plus a numbered knobs table (`#1`, `#2`, …) whose options describe meaningful sequencing/scope choices. Ask for approval after the user can inspect the concrete proposal; record approval in Blueprint or Plan Notes.
4. **Create the roadmap and blueprint.** Add or update milestone checklists in `docs/ROADMAP.md` when work spans milestones. Scaffold a multi-PR blueprint with `node scripts/ticket.mjs blueprint "<Topic>" [--version <ver>]`; include goal/non-goals, architecture boundaries, invariants, a Mermaid diagram, one-PR-per-slice table, living updates, and approval notes. Keep a single-PR change in a Plan without unnecessary blueprint scaffolding.
5. **Split into plans.** Create one plan per independently reviewable PR with `node scripts/ticket.mjs new "<Topic>" --type Feature [--version <ver>] [--impact none|patch|minor|major] [--blueprint <path>] [--depends-on "<prior-plan>"]`. Give each plan observable `AC#` criteria, steps mapped to those criteria, appetite, risks, and explicit prerequisites. Use `node scripts/ticket.mjs ready --blueprint <path>` to inspect unblocked work and `node scripts/ticket.mjs blueprint status <path>` for rollup.
6. **Order and maintain.** Prefer dependency order and deliverable slices; avoid plans that require several PRs to land together. Update roadmap/blueprint status as evidence changes, preserve completed history, and defer blocked items with a reason rather than deleting checkboxes.
7. **Close milestone.** Verify every plan and deferred item, then use `node scripts/ticket.mjs release closeout <version>` when its checks are satisfied. Closeout does not replace required plan review, checks, and merge process.

## Guardrails

- Do not silently change a milestone's goal, version, or release scope; present material alternatives with a decision card and obtain approval.
- Keep architecture blueprints opt-in for single-PR work. Do not mark a milestone shipped while required criteria or merge gates remain open.
- Do not create duplicate plans for the same slice. Preserve stable `devTicketKey` values when renaming plans.
- Follow `dev-workflow` for tickets, implementation, review, shipping, and merge authorization.

## Roadmap contract

Follow `docs/_ROADMAP.template.md` for every roadmap edit. Before finalizing roadmap changes, run `adw roadmap lint --strict` and resolve all errors.
