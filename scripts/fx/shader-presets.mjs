/**
 * Procedural FX preset catalog for Boss Encounter (Foundry VTT v14 & Node-safe).
 * Zero external asset dependencies; all presets map to procedural WebGL shaders
 * with 2D PIXI.Graphics fallbacks.
 */

export const SHADER_TYPES = Object.freeze([
  "vortex",
  "shockwave",
  "terrain",
  "dissolve",
  "lightning",
  "eclipse"
]);

function definePreset(category, data) {
  return Object.freeze({
    id: data.id,
    name: data.name,
    category,
    shaderType: data.shaderType,
    primaryColor: data.primaryColor,
    secondaryColor: data.secondaryColor,
    speed: data.speed,
    scale: data.scale,
    flashIntensity: data.flashIntensity,
    description: data.description
  });
}

const ARRIVAL_PRESETS = Object.freeze([
  definePreset("arrivals", {
    id: "hellbreach",
    name: "Hellbreach",
    shaderType: "vortex",
    primaryColor: "#ff4500",
    secondaryColor: "#ffd000",
    speed: 1.35,
    scale: 1.25,
    flashIntensity: 0.75,
    description: "A molten infernal portal tears open beneath the boss."
  }),
  definePreset("arrivals", {
    id: "arcane-vortex",
    name: "Arcane Vortex",
    shaderType: "vortex",
    primaryColor: "#5c6cff",
    secondaryColor: "#38f2ff",
    speed: 1.2,
    scale: 1.15,
    flashIntensity: 0.55,
    description: "Spinning runic ley-lines coalesce into a shimmering arcane maelstrom."
  }),
  definePreset("arrivals", {
    id: "void-rift",
    name: "Void Rift",
    shaderType: "eclipse",
    primaryColor: "#6d28d9",
    secondaryColor: "#d946ef",
    speed: 1.1,
    scale: 1.3,
    flashIntensity: 0.5,
    description: "Reality splits around an event horizon of violet shadow."
  }),
  definePreset("arrivals", {
    id: "shadow-step",
    name: "Shadow Step",
    shaderType: "dissolve",
    primaryColor: "#3b2f63",
    secondaryColor: "#94a3b8",
    speed: 1.4,
    scale: 1.0,
    flashIntensity: 0.3,
    description: "Coiling umbral smoke condenses rapidly into solid form."
  }),
  definePreset("arrivals", {
    id: "frost-shatter",
    name: "Frost Shatter",
    shaderType: "shockwave",
    primaryColor: "#38bdf8",
    secondaryColor: "#e0f2fe",
    speed: 1.5,
    scale: 1.2,
    flashIntensity: 0.65,
    description: "A glacial shockwave erupts outward with crystalline shards."
  }),
  definePreset("arrivals", {
    id: "lightning-strike",
    name: "Lightning Strike",
    shaderType: "lightning",
    primaryColor: "#60a5fa",
    secondaryColor: "#fef08a",
    speed: 2.0,
    scale: 1.35,
    flashIntensity: 0.9,
    description: "Jagged skyfire arcs slam into the battlefield in a thunderous ring."
  }),
  definePreset("arrivals", {
    id: "meteor-impact",
    name: "Meteor Impact",
    shaderType: "shockwave",
    primaryColor: "#ea580c",
    secondaryColor: "#fde047",
    speed: 1.65,
    scale: 1.5,
    flashIntensity: 0.85,
    description: "A concussive fireball blast sends concentric shockwaves across the floor."
  }),
  definePreset("arrivals", {
    id: "blood-bloom",
    name: "Blood Bloom",
    shaderType: "vortex",
    primaryColor: "#991b1b",
    secondaryColor: "#f43f5e",
    speed: 1.05,
    scale: 1.2,
    flashIntensity: 0.45,
    description: "Crimson tendrils unfurl in a hypnotic ritualistic spiral."
  }),
  definePreset("arrivals", {
    id: "necromantic-rise",
    name: "Necromantic Rise",
    shaderType: "dissolve",
    primaryColor: "#10b981",
    secondaryColor: "#a7f3d0",
    speed: 0.95,
    scale: 1.25,
    flashIntensity: 0.4,
    description: "Soulfire wisps spiral upward from a cold grave mist."
  }),
  definePreset("arrivals", {
    id: "solar-flare",
    name: "Solar Flare",
    shaderType: "shockwave",
    primaryColor: "#f59e0b",
    secondaryColor: "#fffbeb",
    speed: 1.45,
    scale: 1.4,
    flashIntensity: 0.85,
    description: "Blinding radiant corona surges outward in golden waves."
  }),
  definePreset("arrivals", {
    id: "abyssal-surge",
    name: "Abyssal Surge",
    shaderType: "vortex",
    primaryColor: "#1e3a8a",
    secondaryColor: "#2dd4bf",
    speed: 1.25,
    scale: 1.3,
    flashIntensity: 0.5,
    description: "Crushing deep-sea currents whirl around an abyssal manifestation."
  }),
  definePreset("arrivals", {
    id: "emerald-spore",
    name: "Emerald Spore",
    shaderType: "dissolve",
    primaryColor: "#22c55e",
    secondaryColor: "#bef264",
    speed: 0.9,
    scale: 1.15,
    flashIntensity: 0.35,
    description: "Bioluminescent spores drift outward in a dense toxic cloud."
  }),
  definePreset("arrivals", {
    id: "crystal-eruption",
    name: "Crystal Eruption",
    shaderType: "lightning",
    primaryColor: "#06b6d4",
    secondaryColor: "#f0abfc",
    speed: 1.3,
    scale: 1.2,
    flashIntensity: 0.6,
    description: "Prismatic facets fracture the air with sharp harmonic arcs."
  }),
  definePreset("arrivals", {
    id: "storm-squall",
    name: "Storm Squall",
    shaderType: "lightning",
    primaryColor: "#334155",
    secondaryColor: "#7dd3fc",
    speed: 1.75,
    scale: 1.35,
    flashIntensity: 0.7,
    description: "Howling gale rings crackle with static discharge."
  }),
  definePreset("arrivals", {
    id: "crimson-eclipse",
    name: "Crimson Eclipse",
    shaderType: "eclipse",
    primaryColor: "#be123c",
    secondaryColor: "#fbbf24",
    speed: 1.0,
    scale: 1.35,
    flashIntensity: 0.6,
    description: "A blackened solar disc burns with a blood-gold corona."
  }),
  definePreset("arrivals", {
    id: "astral-descent",
    name: "Astral Descent",
    shaderType: "eclipse",
    primaryColor: "#6366f1",
    secondaryColor: "#e0e7ff",
    speed: 1.15,
    scale: 1.25,
    flashIntensity: 0.55,
    description: "Starlight folds inward as a celestial entity steps through the veil."
  }),
  definePreset("arrivals", {
    id: "magma-geyser",
    name: "Magma Geyser",
    shaderType: "terrain",
    primaryColor: "#dc2626",
    secondaryColor: "#fb923c",
    speed: 1.35,
    scale: 1.2,
    flashIntensity: 0.65,
    description: "Superheated fissures split the ground before erupting in lava."
  }),
  definePreset("arrivals", {
    id: "spectral-wail",
    name: "Spectral Wail",
    shaderType: "shockwave",
    primaryColor: "#14b8a6",
    secondaryColor: "#ccfbf1",
    speed: 1.3,
    scale: 1.4,
    flashIntensity: 0.5,
    description: "Translucent sonic ripples echo outward in ghostly concentric rings."
  }),
  definePreset("arrivals", {
    id: "iron-anvil",
    name: "Iron Anvil",
    shaderType: "shockwave",
    primaryColor: "#78716c",
    secondaryColor: "#f97316",
    speed: 1.6,
    scale: 1.3,
    flashIntensity: 0.7,
    description: "A titanic metallic slam sends sparks and dust flying outward."
  }),
  definePreset("arrivals", {
    id: "temporal-tear",
    name: "Temporal Tear",
    shaderType: "vortex",
    primaryColor: "#0ea5e9",
    secondaryColor: "#f59e0b",
    speed: 1.5,
    scale: 1.15,
    flashIntensity: 0.6,
    description: "Chronomantic rings spin in opposing directions around a time rift."
  }),
  definePreset("arrivals", {
    id: "venom-mist",
    name: "Venom Mist",
    shaderType: "dissolve",
    primaryColor: "#65a30d",
    secondaryColor: "#d9f99d",
    speed: 0.85,
    scale: 1.3,
    flashIntensity: 0.3,
    description: "Caustic vapor swirls low across the stone before coalescing."
  }),
  definePreset("arrivals", {
    id: "radiant-choir",
    name: "Radiant Choir",
    shaderType: "eclipse",
    primaryColor: "#eab308",
    secondaryColor: "#fef9c3",
    speed: 1.05,
    scale: 1.25,
    flashIntensity: 0.75,
    description: "Golden halos align overhead in a solemn celestial crescendo."
  }),
  definePreset("arrivals", {
    id: "infernal-gate",
    name: "Infernal Gate",
    shaderType: "terrain",
    primaryColor: "#b91c1c",
    secondaryColor: "#f59e0b",
    speed: 1.2,
    scale: 1.35,
    flashIntensity: 0.7,
    description: "Scorched sigils sear into the earth as hellfire pours through."
  }),
  definePreset("arrivals", {
    id: "starfall",
    name: "Starfall",
    shaderType: "dissolve",
    primaryColor: "#3b82f6",
    secondaryColor: "#f472b6",
    speed: 1.45,
    scale: 1.3,
    flashIntensity: 0.65,
    description: "Cascading comet embers scatter in an iridescent celestial shower."
  })
]);

const PHASE_PRESETS = Object.freeze([
  definePreset("phases", {
    id: "magma-burst",
    name: "Magma Burst",
    shaderType: "shockwave",
    primaryColor: "#ef4444",
    secondaryColor: "#fde047",
    speed: 1.55,
    scale: 1.35,
    flashIntensity: 0.8,
    description: "Superheated slag explodes outward as the boss enters a fiery rage."
  }),
  definePreset("phases", {
    id: "arcane-overload",
    name: "Arcane Overload",
    shaderType: "lightning",
    primaryColor: "#8b5cf6",
    secondaryColor: "#22d3ee",
    speed: 1.85,
    scale: 1.25,
    flashIntensity: 0.75,
    description: "Unstable mana discharges in wild prismatic arcs around the caster."
  }),
  definePreset("phases", {
    id: "blood-frenzy",
    name: "Blood Frenzy",
    shaderType: "shockwave",
    primaryColor: "#991b1b",
    secondaryColor: "#fb7185",
    speed: 1.7,
    scale: 1.3,
    flashIntensity: 0.7,
    description: "A violent crimson pulse heralds relentless aggression."
  }),
  definePreset("phases", {
    id: "frost-nova",
    name: "Frost Nova",
    shaderType: "shockwave",
    primaryColor: "#0284c7",
    secondaryColor: "#bae6fd",
    speed: 1.45,
    scale: 1.4,
    flashIntensity: 0.65,
    description: "A biting ring of flash-freezing vapor sweeps across nearby foes."
  }),
  definePreset("phases", {
    id: "void-collapse",
    name: "Void Collapse",
    shaderType: "eclipse",
    primaryColor: "#4c1d95",
    secondaryColor: "#c084fc",
    speed: 1.25,
    scale: 1.35,
    flashIntensity: 0.6,
    description: "Gravity implodes momentarily before snapping outward in dark waves."
  }),
  definePreset("phases", {
    id: "storm-tempest",
    name: "Storm Tempest",
    shaderType: "lightning",
    primaryColor: "#1d4ed8",
    secondaryColor: "#a5f3fc",
    speed: 2.1,
    scale: 1.4,
    flashIntensity: 0.85,
    description: "Roaring thunderheads unleash chained bolts in every direction."
  }),
  definePreset("phases", {
    id: "soul-harvest",
    name: "Soul Harvest",
    shaderType: "vortex",
    primaryColor: "#059669",
    secondaryColor: "#6ee7b7",
    speed: 1.3,
    scale: 1.3,
    flashIntensity: 0.5,
    description: "Spectral currents draw ambient vitality inward toward the boss."
  }),
  definePreset("phases", {
    id: "radiant-pulse",
    name: "Radiant Pulse",
    shaderType: "shockwave",
    primaryColor: "#d97706",
    secondaryColor: "#fef08a",
    speed: 1.4,
    scale: 1.35,
    flashIntensity: 0.8,
    description: "A blinding sanctifying wave radiates from the boss's core."
  }),
  definePreset("phases", {
    id: "toxic-eruption",
    name: "Toxic Eruption",
    shaderType: "dissolve",
    primaryColor: "#4d7c0f",
    secondaryColor: "#bef264",
    speed: 1.25,
    scale: 1.35,
    flashIntensity: 0.45,
    description: "Blighted spores and acid droplets burst from ruptured armor."
  }),
  definePreset("phases", {
    id: "shadow-veil",
    name: "Shadow Veil",
    shaderType: "eclipse",
    primaryColor: "#1e1b4b",
    secondaryColor: "#64748b",
    speed: 1.05,
    scale: 1.4,
    flashIntensity: 0.35,
    description: "Deepening darkness blankets the arena in an ominous shroud."
  }),
  definePreset("phases", {
    id: "ember-crown",
    name: "Ember Crown",
    shaderType: "vortex",
    primaryColor: "#c2410c",
    secondaryColor: "#fdba74",
    speed: 1.4,
    scale: 1.15,
    flashIntensity: 0.65,
    description: "A halo of swirling cinders ignites around the boss."
  }),
  definePreset("phases", {
    id: "thunder-clap",
    name: "Thunder Clap",
    shaderType: "lightning",
    primaryColor: "#475569",
    secondaryColor: "#fde047",
    speed: 2.2,
    scale: 1.45,
    flashIntensity: 0.9,
    description: "A deafening concussive crackle ripples outward at lightning speed."
  }),
  definePreset("phases", {
    id: "bone-shatter",
    name: "Bone Shatter",
    shaderType: "dissolve",
    primaryColor: "#d6d3d1",
    secondaryColor: "#78716c",
    speed: 1.5,
    scale: 1.25,
    flashIntensity: 0.55,
    description: "Ossified fragments blast outward as ancient wards snap."
  }),
  definePreset("phases", {
    id: "temporal-shift",
    name: "Temporal Shift",
    shaderType: "vortex",
    primaryColor: "#0284c7",
    secondaryColor: "#fbbf24",
    speed: 1.65,
    scale: 1.2,
    flashIntensity: 0.6,
    description: "Time stutters and accelerates inside a spinning chronal ring."
  }),
  definePreset("phases", {
    id: "crimson-tide",
    name: "Crimson Tide",
    shaderType: "terrain",
    primaryColor: "#7f1d1d",
    secondaryColor: "#ef4444",
    speed: 1.2,
    scale: 1.4,
    flashIntensity: 0.55,
    description: "Boiling scarlet veins surge outward beneath the combatants' feet."
  }),
  definePreset("phases", {
    id: "astral-burst",
    name: "Astral Burst",
    shaderType: "shockwave",
    primaryColor: "#4f46e5",
    secondaryColor: "#f0abfc",
    speed: 1.5,
    scale: 1.35,
    flashIntensity: 0.75,
    description: "A supernova ripple of starlight washes across the battlefield."
  }),
  definePreset("phases", {
    id: "gravity-well",
    name: "Gravity Well",
    shaderType: "vortex",
    primaryColor: "#312e81",
    secondaryColor: "#38bdf8",
    speed: 1.15,
    scale: 1.45,
    flashIntensity: 0.45,
    description: "Space warps inward around a crushing gravitational singularity."
  }),
  definePreset("phases", {
    id: "blight-wave",
    name: "Blight Wave",
    shaderType: "terrain",
    primaryColor: "#365314",
    secondaryColor: "#a3e635",
    speed: 1.15,
    scale: 1.4,
    flashIntensity: 0.4,
    description: "Withering corruption pulses rapidly across the ground."
  }),
  definePreset("phases", {
    id: "dragon-roar",
    name: "Dragon Roar",
    shaderType: "shockwave",
    primaryColor: "#b91c1c",
    secondaryColor: "#fb923c",
    speed: 1.8,
    scale: 1.55,
    flashIntensity: 0.8,
    description: "A primal bellow sends searing pressure rings across the entire chamber."
  }),
  definePreset("phases", {
    id: "mythic-awakening",
    name: "Mythic Awakening",
    shaderType: "eclipse",
    primaryColor: "#f59e0b",
    secondaryColor: "#c084fc",
    speed: 1.35,
    scale: 1.6,
    flashIntensity: 0.85,
    description: "Transcendent golden-violet power erupts as a second mythic form awakens."
  })
]);

const TERRAIN_PRESETS = Object.freeze([
  definePreset("terrains", {
    id: "magma-cracks",
    name: "Magma Cracks",
    shaderType: "terrain",
    primaryColor: "#991b1b",
    secondaryColor: "#fb923c",
    speed: 0.7,
    scale: 1.2,
    flashIntensity: 0.25,
    description: "Glowing fissures of molten rock spread persistently under the arena."
  }),
  definePreset("terrains", {
    id: "void-corrupt",
    name: "Void Corruption",
    shaderType: "terrain",
    primaryColor: "#3b0764",
    secondaryColor: "#c084fc",
    speed: 0.65,
    scale: 1.25,
    flashIntensity: 0.2,
    description: "Dark eldritch veins creep across the floor, pulsing with void energy."
  }),
  definePreset("terrains", {
    id: "frost-rime",
    name: "Frost Rime",
    shaderType: "terrain",
    primaryColor: "#0369a1",
    secondaryColor: "#bae6fd",
    speed: 0.55,
    scale: 1.15,
    flashIntensity: 0.2,
    description: "Crystalline hoarfrost fractures outward and coats the battlefield in ice."
  }),
  definePreset("terrains", {
    id: "blight-mire",
    name: "Blight Mire",
    shaderType: "terrain",
    primaryColor: "#3f6212",
    secondaryColor: "#a3e635",
    speed: 0.6,
    scale: 1.3,
    flashIntensity: 0.2,
    description: "Toxic ichor seeps through cracked stone in sickly glowing channels."
  }),
  definePreset("terrains", {
    id: "arcane-runes",
    name: "Arcane Runes",
    shaderType: "terrain",
    primaryColor: "#1d4ed8",
    secondaryColor: "#38bdf8",
    speed: 0.75,
    scale: 1.1,
    flashIntensity: 0.3,
    description: "Luminous geometric ley-lines etch themselves across the ground."
  }),
  definePreset("terrains", {
    id: "blood-pool",
    name: "Blood Pool",
    shaderType: "terrain",
    primaryColor: "#7f1d1d",
    secondaryColor: "#f43f5e",
    speed: 0.6,
    scale: 1.25,
    flashIntensity: 0.25,
    description: "Dark crimson tendrils pool and pulse across the ritual floor."
  })
]);

const DEFEAT_PRESETS = Object.freeze([
  definePreset("defeats", {
    id: "ash-dissolve",
    name: "Ash Dissolve",
    shaderType: "dissolve",
    primaryColor: "#57534e",
    secondaryColor: "#fb923c",
    speed: 1.0,
    scale: 1.2,
    flashIntensity: 0.35,
    description: "Embers drift upward as the fallen boss crumbles into glowing ash."
  }),
  definePreset("defeats", {
    id: "soul-shatter",
    name: "Soul Shatter",
    shaderType: "lightning",
    primaryColor: "#0d9488",
    secondaryColor: "#99f6e4",
    speed: 1.5,
    scale: 1.3,
    flashIntensity: 0.7,
    description: "Bound spirit energy fractures into dazzling spectral arcs."
  }),
  definePreset("defeats", {
    id: "void-implosion",
    name: "Void Implosion",
    shaderType: "eclipse",
    primaryColor: "#3b0764",
    secondaryColor: "#e879f9",
    speed: 1.35,
    scale: 1.25,
    flashIntensity: 0.65,
    description: "Reality snaps inward, swallowing the boss into a collapsing singularity."
  }),
  definePreset("defeats", {
    id: "radiant-banish",
    name: "Radiant Banish",
    shaderType: "shockwave",
    primaryColor: "#eab308",
    secondaryColor: "#ffffff",
    speed: 1.4,
    scale: 1.4,
    flashIntensity: 0.85,
    description: "Pure golden light purges the defeated foe in a sweeping halo."
  }),
  definePreset("defeats", {
    id: "crystal-fracture",
    name: "Crystal Fracture",
    shaderType: "dissolve",
    primaryColor: "#06b6d4",
    secondaryColor: "#f5d0fe",
    speed: 1.35,
    scale: 1.25,
    flashIntensity: 0.6,
    description: "Glittering shards splinter apart and evaporate into mist."
  }),
  definePreset("defeats", {
    id: "ember-fade",
    name: "Ember Fade",
    shaderType: "dissolve",
    primaryColor: "#ea580c",
    secondaryColor: "#fed7aa",
    speed: 0.9,
    scale: 1.15,
    flashIntensity: 0.3,
    description: "Dying sparks rise gently as fierce flames finally subside."
  }),
  definePreset("defeats", {
    id: "frost-crumble",
    name: "Frost Crumble",
    shaderType: "dissolve",
    primaryColor: "#38bdf8",
    secondaryColor: "#f0f9ff",
    speed: 1.1,
    scale: 1.2,
    flashIntensity: 0.45,
    description: "Frozen armor shatters into drifting snow and crystalline dust."
  }),
  definePreset("defeats", {
    id: "shadow-evaporate",
    name: "Shadow Evaporate",
    shaderType: "dissolve",
    primaryColor: "#1e293b",
    secondaryColor: "#94a3b8",
    speed: 0.95,
    scale: 1.25,
    flashIntensity: 0.2,
    description: "Umbral wisps unravel silently into nothingness."
  }),
  definePreset("defeats", {
    id: "star-collapse",
    name: "Star Collapse",
    shaderType: "eclipse",
    primaryColor: "#4f46e5",
    secondaryColor: "#fde047",
    speed: 1.4,
    scale: 1.35,
    flashIntensity: 0.75,
    description: "A miniature star dims and bursts into a final astral ring."
  }),
  definePreset("defeats", {
    id: "blood-drain",
    name: "Blood Drain",
    shaderType: "vortex",
    primaryColor: "#7f1d1d",
    secondaryColor: "#fb7185",
    speed: 1.15,
    scale: 1.2,
    flashIntensity: 0.35,
    description: "Crimson ribbons spiral inward as vital force drains away."
  }),
  definePreset("defeats", {
    id: "lightning-disperse",
    name: "Lightning Disperse",
    shaderType: "lightning",
    primaryColor: "#2563eb",
    secondaryColor: "#bae6fd",
    speed: 1.8,
    scale: 1.3,
    flashIntensity: 0.75,
    description: "Residual storm charge discharges harmlessly into thin air."
  }),
  definePreset("defeats", {
    id: "dust-wind",
    name: "Dust Wind",
    shaderType: "dissolve",
    primaryColor: "#a8a29e",
    secondaryColor: "#fde68a",
    speed: 0.85,
    scale: 1.3,
    flashIntensity: 0.2,
    description: "Ancient remains scatter on a dry, sweeping gust."
  }),
  definePreset("defeats", {
    id: "spectral-ascend",
    name: "Spectral Ascend",
    shaderType: "vortex",
    primaryColor: "#2dd4bf",
    secondaryColor: "#e0f2fe",
    speed: 1.0,
    scale: 1.2,
    flashIntensity: 0.45,
    description: "Luminous spirit rings lift upward in tranquil release."
  }),
  definePreset("defeats", {
    id: "abyss-swallow",
    name: "Abyss Swallow",
    shaderType: "vortex",
    primaryColor: "#0f172a",
    secondaryColor: "#14b8a6",
    speed: 1.2,
    scale: 1.3,
    flashIntensity: 0.35,
    description: "A dark whirlpool drags the defeated titan back into the depths."
  }),
  definePreset("defeats", {
    id: "inferno-burnout",
    name: "Inferno Burnout",
    shaderType: "shockwave",
    primaryColor: "#dc2626",
    secondaryColor: "#fde047",
    speed: 1.5,
    scale: 1.4,
    flashIntensity: 0.8,
    description: "A final fiery detonation consumes the last traces of infernal wrath."
  }),
  definePreset("defeats", {
    id: "stone-petrify",
    name: "Stone Petrify",
    shaderType: "terrain",
    primaryColor: "#57534e",
    secondaryColor: "#d6d3d1",
    speed: 0.8,
    scale: 1.1,
    flashIntensity: 0.25,
    description: "Calcified fissures lock the fallen monster into weathered stone."
  }),
  definePreset("defeats", {
    id: "temporal-unravel",
    name: "Temporal Unravel",
    shaderType: "vortex",
    primaryColor: "#0ea5e9",
    secondaryColor: "#fcd34d",
    speed: 1.4,
    scale: 1.25,
    flashIntensity: 0.55,
    description: "Chronal threads rewind and dissolve the boss from the timeline."
  }),
  definePreset("defeats", {
    id: "venom-melt",
    name: "Venom Melt",
    shaderType: "dissolve",
    primaryColor: "#4d7c0f",
    secondaryColor: "#d9f99d",
    speed: 0.95,
    scale: 1.2,
    flashIntensity: 0.25,
    description: "Corrosive froth bubbles away into harmless vapor."
  }),
  definePreset("defeats", {
    id: "thunder-scatter",
    name: "Thunder Scatter",
    shaderType: "shockwave",
    primaryColor: "#334155",
    secondaryColor: "#7dd3fc",
    speed: 1.65,
    scale: 1.35,
    flashIntensity: 0.7,
    description: "A crisp thunderclap disperses lingering storm clouds."
  }),
  definePreset("defeats", {
    id: "eclipse-fade",
    name: "Eclipse Fade",
    shaderType: "eclipse",
    primaryColor: "#6b21a8",
    secondaryColor: "#f43f5e",
    speed: 0.9,
    scale: 1.3,
    flashIntensity: 0.4,
    description: "The darkened corona slowly narrows and winks out."
  }),
  definePreset("defeats", {
    id: "bone-collapse",
    name: "Bone Collapse",
    shaderType: "dissolve",
    primaryColor: "#e7e5e4",
    secondaryColor: "#a8a29e",
    speed: 1.1,
    scale: 1.15,
    flashIntensity: 0.3,
    description: "Necromantic bindings snap as bones clatter into dust."
  }),
  definePreset("defeats", {
    id: "arcane-unweave",
    name: "Arcane Unweave",
    shaderType: "lightning",
    primaryColor: "#7c3aed",
    secondaryColor: "#67e8f9",
    speed: 1.3,
    scale: 1.25,
    flashIntensity: 0.55,
    description: "Spellthreads fray into shimmering ribbons of escaping mana."
  }),
  definePreset("defeats", {
    id: "prism-shatter",
    name: "Prism Shatter",
    shaderType: "shockwave",
    primaryColor: "#ec4899",
    secondaryColor: "#38bdf8",
    speed: 1.55,
    scale: 1.35,
    flashIntensity: 0.75,
    description: "Iridescent light refracts outward in a crystalline burst."
  }),
  definePreset("defeats", {
    id: "silence-fall",
    name: "Silence Fall",
    shaderType: "eclipse",
    primaryColor: "#334155",
    secondaryColor: "#cbd5e1",
    speed: 0.75,
    scale: 1.2,
    flashIntensity: 0.2,
    description: "A tranquil silver ring settles softly as battle finally ends."
  })
]);

export const FX_CATALOG = Object.freeze({
  arrivals: ARRIVAL_PRESETS,
  phases: PHASE_PRESETS,
  terrains: TERRAIN_PRESETS,
  defeats: DEFEAT_PRESETS
});

const CATEGORY_ALIASES = new Map([
  ["arrival", "arrivals"],
  ["arrivals", "arrivals"],
  ["phase", "phases"],
  ["phases", "phases"],
  ["terrain", "terrains"],
  ["terrains", "terrains"],
  ["defeat", "defeats"],
  ["defeats", "defeats"]
]);

const PRESET_BY_ID = new Map();
for (const list of Object.values(FX_CATALOG)) {
  for (const preset of list) {
    PRESET_BY_ID.set(preset.id, preset);
  }
}

/**
 * Look up a preset by its unique ID across all categories.
 * @param {string} id
 * @returns {object|null}
 */
export function getPresetById(id) {
  if (typeof id !== "string" || !id) return null;
  return PRESET_BY_ID.get(id) ?? null;
}

/**
 * Return all presets for a category (supports singular or plural names).
 * @param {string} category
 * @returns {readonly object[]}
 */
export function getPresetsByCategory(category) {
  if (typeof category !== "string" || !category) return [];
  const key = CATEGORY_ALIASES.get(category.toLowerCase());
  return key ? FX_CATALOG[key] : [];
}
