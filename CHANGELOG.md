# Changelog

All notable changes to this project will be documented in this file.

## [0.9.0] - 2026-12-03

### Added
- **Workflow V5 Execution UX**: Implement Slice A of `ADW-Blueprint-Workflow-V5-Enforcement-And-Zero-Sync.md`: local commits on Step ticks (`tick --commit` / `git.commitOnStepTick`) and `handoff --commit`, best-effort editor auto-open for the active plan and `docs/ROADMAP.md` (`openInEditor`, `ticket.mjs open`, `session-start`), Post-Merge Debrief in `ticket.mjs merge`, and `AI-Dev-Workflow`'s own `docs/ROADMAP.md`. ([#72](https://github.com/AaronPG095/AI-Dev-Workflow/pull/72))
- **Workflow V5 Skills And Prompt Hardening**: Implement Slice C of `ADW-Blueprint-Workflow-V5-Enforcement-And-Zero-Sync.md`: add Approval Shorthand (`dev-workflow`), Visual Decision Cards + terminal `file://` note (`response-style`), `fleet-rollout` and `milestone-planner` skills (mirrored + registered), `HARD STOPS` in `renderDevProcessSection` (`< 2000` chars) & `AGENTS.md`, and Cursor/Copilot rule bridges in `scripts/sync.mjs`. ([#74](https://github.com/AaronPG095/AI-Dev-Workflow/pull/74))
- **Workflow V5 Takeover And Templates**: Implement Slice B of Workflow V5. Give incoming agents a CLI handoff brief, standardize document and Bug scaffolds, and show hook block counts by client. ([#73](https://github.com/AaronPG095/AI-Dev-Workflow/pull/73))
