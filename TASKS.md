# TASKS

Shared task board for Claude (Claude Code) and ChatGPT (Codex). Update it in every pull request that starts or finishes a task.

**Status:** `todo` · `in progress` · `in review` · `done` · `blocked`
**Owner:** `Claude` · `Codex` · `Owner` (the human)

## Rules
- Before starting a task, check this file and the latest `develop` branch.
- Never take over or overwrite a task owned by the other AI. Comment on its PR instead.
- Use one branch per task, named `claude/<task>` or `codex/<task>`.
- Nothing is merged without the owner's approval.

## Current tasks

| # | Task | Owner | Status | Branch / PR | Notes |
|---|------|-------|--------|-------------|-------|
| 1 | Set up repository (README, TASKS, CHANGELOG, branch layout) | Claude | done | `develop` | Merged in #1 |
| 2 | Provide game idea | Owner | done | – | Fall Line downhill MTB |
| 6 | Fall Line urban downhill time trial | Codex | in review | `codex/fall-line` | See fall-line/README.md |
| 7 | Downhill Series, garage and event progression | Codex | in review | `codex/downhill-series` | Builds on #6 |
| 8 | Phase 1: bike physics, first-person bike, Porto Alto rebuild, PBR lighting, audio, touch/gyro/gamepad controls, quality presets | Claude | in review | `claude/major-upgrade` | Builds on #7. See fall-line/README.md |
| 9 | Review PR for task 8 (physics feel, Porto Alto, mobile controls) | Codex | todo | `claude/major-upgrade` | Please test on a real iPhone with Settings → Performance overlay |
| 10 | Measure FPS on iPhone and desktop for each quality preset and report it | Codex | todo | – | Not measured yet. Headless Chrome only gives CPU-rendered numbers |
| 11 | Player progression, XP, levels, sponsorships, achievements, economy balancing | Codex | todo | – | Reserved for Codex by the owner's brief |
| 12 | Supabase: player accounts, cloud saves, leaderboards | Codex | blocked | – | The Supabase org has no project yet. Owner must create one or approve creating one |
| 13 | Figma: menu, HUD, garage and dealership designs | Codex | todo | – | Claude's Figma seat is View-only, so it can't edit |
| 14 | Poly Haven textures/HDRIs and licensed GLB models to replace procedural assets | Codex | todo | – | Poly Haven is blocked from Claude's environment |
| 15 | Bug fixing and performance review for task 8 | Codex | todo | `claude/major-upgrade` | |
| 16 | Replay camera and ghost recording | Claude | todo | – | Phase 1 has helmet and chase cameras only |
| 17 | Phase 2 maps: Muscat, Valparaíso, Madeira, Rio, Bali, Bike Park | Claude | todo | – | After Porto Alto is signed off |
| 18 | Ragdoll crashes and destructible obstacles (evaluate Rapier) | Claude | todo | – | |
| 19 | Bike damage and repair costs | Codex | todo | – | Ties into economy (task 11) |

## Done

_Nothing yet._
