# Changelog

All notable changes to **Boss Encounter** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2026-12-07

### Added
- **Theme-Reactive Studio Editor UI:** Live theme accent adaptation across `Ember`, `Requiem`, `Prism`, and `Nitrate`, encounter library search filter with live counter badge, pulsing `Unsaved` dirty badge, `Ctrl+S` / `Cmd+S` save shortcut, and highlighted Actor drag-and-drop dropzone feedback.
- **Boss HP Bar Temp HP, Deltas & Critical State:** Shimmering Temp HP / Shield bar overlay and `+temp` badge, animated floating damage/heal delta chips, low-HP (`<= 25%`) critical glow pulse, and diamond phase threshold markers with crossed indicators and tooltips.
- **GM Battle Director UX Upgrades:** Minimize/expand toggle with collapsed HP% readout, reset position button, `localStorage` viewport-clamped position persistence, scrollable body for smaller screens, and safe 2-click confirmation (`3.2s` window) for `Stop Encounter`.
- **Tactile 3D d20 & Initiative Shortcuts:** Pointer-drag 3D inspection (`rotateByDrag`) without triggering accidental rolls, plus `Space` / `R` keyboard roll shortcut on the Initiative Stage.

### Fixed
- Added `BOSS_ENCOUNTER.Overlays.GmPanel.NoReinforcements` translation key across both `en.json` and `pt-BR.json` for 100% i18n parity.

## [1.0.0] - 2026-12-04

### Added
- **Foundry VTT v14 Native Architecture:** Pure ES Modules (`ApplicationV2` + `HandlebarsApplicationMixin`, `DialogV2`, `FilePicker.implementation`, `AudioHelper`), zero jQuery, and strictly scoped CSS (`.boss-encounter-*` / `#boss-encounter-*`).
- **3-Column Boss Encounter Studio:** Library & starter templates (*Dragon Boss*, *Lich / Necromancer*, *Abyssal Demon*, *Eldritch Titan*), 4 visual themes (*Ember*, *Requiem*, *Prism*, *Nitrate*), 4 intro layouts, live mini-preview, JSON & visual profile import/export, media checks, and validation summary.
- **Boss-Only Registration & Launchers:** Quick registration and launch from the Token HUD (`👑`), NPC Actor Sheet header, Combat Tracker (`Chefão`), and Scene Controls.
- **Interactive Spell-Template Map Placement:** Canvas reticle + ghost token preview (`Left Click`: summon, `Scroll`: rotate, `Shift`: free placement, `Right Click / ESC`: cancel), supporting `"if-missing"`, `"always"`, and `"existing"` placement modes plus configurable arrival reveal delay.
- **Initiative Stage with Interactive 3D d20:** Perspective-projected numbered 20-sided die locking cleanly onto the rolled face, Normal / Advantage / Disadvantage / Manual modes, Dice So Nice overlay elevation compatibility, and live Foundry Combat Tracker synchronization.
- **74 Procedural WebGL/PIXI Shaders + 2D Fallback:** `24` arrivals, `20` phase bursts, `6` persistent ground terrains with Foundry v14 `PrimaryCanvasGroup` sorting, boss-following movement (`terrainFollowsBoss` / `moveTerrain`), and `SET_TERRAIN` / `MOVE_TERRAIN` socket synchronization, plus `24` defeats, optional `.webm` overlays, screen shake, and `canvas.photosensitiveMode` protection.
- **Telegraphed AoE Danger Zones:** Soulsborne/MMO-style `circle`, `cone`, and `line` floor telegraphs projected from the GM Battle Director or Macro API (`triggerTelegraph` / `clearTelegraphs`) with progressive fill indicator and photosensitive-safe impact pulse.
- **Arena Atmosphere & Camera Focus:** Optional per-encounter, per-phase, and mythic `darknessLevel` (`0–1`) and `weather` overrides plus `cameraFocusOnPhase` pans, automatically snapshotted and restored to the scene's original state on `stopEncounter()`.
- **9 Built-in Procedural Web Audio SFX + Music Crossfades:** Synthesized cues (`intro`, `arrival`, `phase`, `mythic`, `lair`, `victory`, `defeat`, `reinforcements`, `diceRoll`) with per-event custom audio overrides.
- **Shared Boss Bar, Phases, Mythic State, Legendary & Lair Actions:** Up to 8 HP-threshold phases, Mythic second-form transformation at 0 HP, D&D 5e (classic & v4+) Legendary Actions/Resistances tracking and turn recharge, automatic Lair Action announcements, hidden reinforcement waves, and 5 Boss-only triggers (Combat Start, Token Reveal, Scene Region v14, First Damage, and Hotbar Macro).
- **System Adapters & Localization:** Built-in support for `dnd5e`, `pf2e`, `tormenta20`, and generic systems via Custom HP Data Path, fully localized in **English (`en`)** and **Português (Brasil) (`pt-BR`)**.
- **CI, Automated Releases & Community Templates:** GitHub Actions workflows for unit testing (`node --test`), i18n key parity checks, syntax checks, automated `module.json` + `boss-encounter.zip` release packaging, MIT `LICENSE`, and GitHub Issue/PR templates.
