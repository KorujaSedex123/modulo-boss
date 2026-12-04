# Boss Encounter (Foundry VTT v14)

Cinematic, system-agnostic boss encounters for **Foundry VTT v14** featuring 74 procedural WebGL/PIXI shaders, interactive spell-template token placement, procedural Web Audio SFX, multi-stage initiative handoff, shared boss health bar with up to 8 phase thresholds, Mythic second-form transformations, Legendary Actions / Resistances & Lair Actions, hidden reinforcements, and automatic Foundry Combat triggers.

Localized in **Português (Brasil)** (`pt-BR`) and **English** (`en`).

---

## Compatibility

- **Foundry VTT**: v14 (`minimum: "14"`, `verified: "14"`, `maximum: "14.999"`)
- **Systems**:
  - **D&D 5e (`dnd5e`)**: Reads/updates `system.attributes.hp`, initiative bonus, and syncs/refreshes `system.resources.legact` (Legendary Actions) & `system.resources.legres` (Legendary Resistances) for both classic (`value/max`) and 5e v4+ (`spent/max`) sheets.
  - **Pathfinder 2e (`pf2e`)**: Reads `system.attributes.hp` and initiative/perception modifiers, with native Combat Tracker support.
  - **Tormenta 20 (`tormenta20`)**: Reads `system.attributes.pv` and `system.pericias.inic`.
  - **Generic / System-Agnostic**: Automatic HP path detection plus configurable **Custom HP Data Path** setting.

---

## Features

- **Boss-Only Registration & Launch**: Register NPCs from the **Token HUD** (`👑`), **NPC Actor Sheet** header, **Combat Tracker** (`Chefão` button), or the 3-column `ApplicationV2` **Boss Encounter Studio**. Ordinary monsters never trigger the module.
- **Interactive Map Placement**: Displays a spell-template targeting reticle + ghost token preview (`Left Click`: summon, `Scroll`: rotate, `Shift`: free placement, `Right Click / ESC`: cancel), spawns the token automatically if missing, and reveals it inside the arrival shader.
- **74 Procedural WebGL Shaders + 2D Fallback**: `24` arrivals, `20` phase effects, `6` persistent spreading ground terrains, and `24` defeats — zero external packs required (optional `.webm` overlays supported) with automatic `canvas.photosensitiveMode` protection.
- **Built-in Web Audio SFX**: 9 procedural cues (`intro`, `arrival`, `phase`, `mythic`, `lair`, `victory`, `defeat`, `reinforcements`, `diceRoll`) with per-event custom audio overrides.
- **Legendary & Lair Actions**: Interactive Legendary Action & Legendary Resistance pips in the GM Panel and optional pips on the shared Boss Bar, automatic recharge on the Boss's turn, and automatic Lair Action announcements at Initiative 20 (or custom initiative).
- **Foundry Triggers**: Auto-start Foundry Combat (`combat.startCombat()`), `combatStart` hook, `updateToken` reveal hook, `Scene Region` entry trigger, `onFirstDamage` hook, and 1-click Hotbar Macro generator.

---

## Installation

### Local / Manual
1. Copy or symlink this folder to `<FoundryData>/Data/modules/boss-encounter`.
2. Restart Foundry VTT and enable **Boss Encounter** in **Manage Modules**.

### Via GitHub Release Manifest URL
1. Create a Release in your GitHub repository with tag `v1.0.0` (for example).
2. The included workflow [`.github/workflows/release.yml`](.github/workflows/release.yml) automatically validates all files, runs `node --test`, builds `dist/module.json` (with the exact repository URLs) and `dist/boss-encounter.zip`, and attaches both files to the GitHub Release.
3. In Foundry VTT → **Add-on Modules** → **Install Module**, paste:
   `https://github.com/<your-user>/<your-repo>/releases/latest/download/module.json`

---

## Development & Packaging

Requires **Node.js 20+** (no `npm install` or bundler needed):

```bash
# Run unit tests
node --test tests/*.test.mjs

# Build release module.json + boss-encounter.zip locally into dist/
node tools/package-release.mjs --version 1.0.0 --repo your-user/boss-encounter
```
