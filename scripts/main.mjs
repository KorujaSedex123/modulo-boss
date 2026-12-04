import { MODULE_ID, SOCKET_EVENTS } from "./constants.mjs";
import { registerSettings } from "./settings.mjs";
import { BossSocket } from "./socket.mjs";
import { AudioManager } from "./audio-manager.mjs";
import { SystemAdapter } from "./system-adapter.mjs";
import { EncounterManager } from "./encounter-manager.mjs";
import { BossFxEngine } from "./fx/index.mjs";
import { CombatOverlayController } from "./ui/overlays-index.mjs";
import { BossEncounterEditor, EDITOR_PARTIAL_PATHS } from "./ui/encounter-editor.mjs";

function registerHandlebarsHelpers() {
  const hb = globalThis.Handlebars;
  if (!hb || typeof hb.registerHelper !== "function") return;

  const helpers = {
    eq: (a, b) => a === b,
    ne: (a, b) => a !== b,
    gt: (a, b) => Number(a) > Number(b),
    lt: (a, b) => Number(a) < Number(b),
    and: (...args) => args.slice(0, -1).every(Boolean),
    or: (...args) => args.slice(0, -1).some(Boolean),
    includes: (arr, val) => Array.isArray(arr) && arr.includes(val),
    json: (obj) => JSON.stringify(obj ?? null)
  };

  for (const [name, fn] of Object.entries(helpers)) {
    if (!hb.helpers?.[name]) {
      hb.registerHelper(name, fn);
    }
  }
}

function wireSocketListeners({ socket, manager, fxEngine, overlays, audio }) {
  const isGM = () => Boolean(globalThis.game?.user?.isGM);

  socket.register(SOCKET_EVENTS.START_INTRO, async ({ encounter }) => {
    if (isGM() || !encounter) return;
    audio.setVolume(encounter.audio?.volume ?? 0.8);
    if (encounter.audio?.introTrack) {
      await audio.playTrack(encounter.audio.introTrack, {
        loop: true,
        volume: encounter.audio.volume,
        fadeMs: encounter.audio.fadeMs
      });
    }
    await overlays.showIntro(encounter, { previewOnly: false });
  });

  socket.register(SOCKET_EVENTS.SHOW_INITIATIVE, async (stageState) => {
    if (isGM()) return;
    await overlays.showInitiativeStage(stageState, {
      isGM: false,
      onRoll: (arg1, arg2 = {}) => {
        const isPayloadObj = arg1 && typeof arg1 === "object" && !Array.isArray(arg1);
        const payload = isPayloadObj ? arg1 : { participantId: arg1, ...arg2 };
        socket.emitToGM(SOCKET_EVENTS.PLAYER_ROLL_INITIATIVE, {
          participantId: payload.participantId ?? payload.combatantId ?? null,
          rollMode: payload.rollMode ?? payload.mode ?? "normal",
          manualValue: payload.manualValue ?? null
        });
      }
    });
  });

  socket.register(SOCKET_EVENTS.UPDATE_INITIATIVE, (stageState) => {
    if (isGM()) return;
    overlays.updateInitiativeStage(stageState);
  });

  socket.register(SOCKET_EVENTS.PLAYER_ROLL_INITIATIVE, async (payload = {}) => {
    if (!isGM()) return;
    const participantId = payload.participantId ?? payload.combatantId ?? null;
    const rollMode = payload.rollMode ?? payload.mode ?? "normal";
    const manualValue = payload.manualValue ?? null;
    await manager.rollInitiativeParticipant(participantId, { rollMode, manualValue });
  });

  socket.register(SOCKET_EVENTS.BEGIN_COMBAT, async ({ barState }) => {
    if (isGM()) return;
    overlays.hideInitiativeStage();
    if (barState?.showBar) {
      await overlays.showBossBar(barState);
    }
  });

  socket.register(SOCKET_EVENTS.SHOW_BOSS_BAR, async (barState) => {
    if (isGM()) return;
    await overlays.showBossBar(barState);
  });

  socket.register(SOCKET_EVENTS.UPDATE_BOSS_BAR, (barState) => {
    if (isGM()) return;
    overlays.updateBossBar(barState);
  });

  socket.register(SOCKET_EVENTS.TRIGGER_PHASE, async ({ phaseData, barState }) => {
    if (isGM()) return;
    if (barState) overlays.updateBossBar(barState);
    if (phaseData?.effectPreset || phaseData?.webmOverlay) {
      await fxEngine.playEffect({
        category: "phase",
        presetId: phaseData.effectPreset,
        webmPath: phaseData.webmOverlay
      });
    }
    if (phaseData?.terrainPreset) {
      await fxEngine.setTerrain({
        presetId: phaseData.terrainPreset,
        tokenId: phaseData.tokenId,
        x: phaseData.x,
        y: phaseData.y,
        intensity: phaseData.intensity
      });
    }
    if (phaseData?.audioTrack) {
      await audio.playTrack(phaseData.audioTrack, { loop: true });
    }
    await overlays.announcePhase(phaseData);
  });

  socket.register(SOCKET_EVENTS.TRIGGER_MYTHIC, async ({ barState, banner }) => {
    if (isGM()) return;
    if (barState) overlays.updateBossBar(barState);
    if (banner) await overlays.showEnding(banner);
  });

  socket.register(SOCKET_EVENTS.PLAY_FX, async (params) => {
    if (isGM()) return;
    await fxEngine.playEffect(params);
  });

  socket.register(SOCKET_EVENTS.SET_TERRAIN, async (params) => {
    if (isGM() || !params?.presetId) return;
    await fxEngine.setTerrain(params);
  });

  socket.register(SOCKET_EVENTS.MOVE_TERRAIN, (params) => {
    if (isGM()) return;
    fxEngine.moveTerrain?.(params);
  });

  socket.register(SOCKET_EVENTS.CLEAR_TERRAIN, async () => {
    if (isGM()) return;
    await fxEngine.clearTerrain();
  });

  socket.register(SOCKET_EVENTS.PLAY_TELEGRAPH, (params) => {
    if (isGM()) return;
    fxEngine.playTelegraph?.(params);
  });

  socket.register(SOCKET_EVENTS.CLEAR_TELEGRAPHS, () => {
    if (isGM()) return;
    fxEngine.clearTelegraphs?.();
  });

  socket.register(SOCKET_EVENTS.CAMERA_FOCUS, async (params) => {
    if (isGM() || globalThis.canvas?.photosensitiveMode) return;
    await globalThis.canvas?.animatePan?.(params);
  });

  socket.register(SOCKET_EVENTS.SCREEN_SHAKE, ({ level }) => {
    if (isGM()) return;
    fxEngine.triggerScreenShake(level);
  });

  socket.register(SOCKET_EVENTS.SHOW_ENDING, async (endingPayload) => {
    if (isGM()) return;
    overlays.hideBossBar();
    await overlays.showEnding(endingPayload);
  });

  socket.register(SOCKET_EVENTS.STOP_ENCOUNTER, async () => {
    if (isGM()) return;
    await audio.stopAll({ fadeMs: 400 });
    await fxEngine.clearAll();
    overlays.hideAll();
  });

  socket.register(SOCKET_EVENTS.STOP_AUDIO, async ({ fadeMs = 300 } = {}) => {
    await audio.stopAll({ fadeMs });
  });

  socket.register(SOCKET_EVENTS.PLAY_SFX, async ({ cueName, customSrc = "", volume, style = "default", enableBuiltIn = true } = {}) => {
    if (isGM() || !cueName) return;
    await audio.playSfx(cueName, { customSrc, volume, style, enableBuiltIn });
  });

  socket.register(SOCKET_EVENTS.TRIGGER_LAIR_ACTION, async ({ lairData } = {}) => {
    if (isGM() || !lairData) return;
    await overlays.announcePhase(lairData);
  });
}

function getApi() {
  return globalThis.game?.modules?.get(MODULE_ID)?.api ?? null;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function openBossEditor(encounterId = null) {
  const api = getApi();
  const manager = api?.manager ?? null;
  const existing = globalThis.foundry?.applications?.instances?.get?.("boss-encounter-editor");
  if (existing) {
    if (encounterId) {
      existing.selectedEncounterId = encounterId;
      existing.workingCopy = null;
      existing.mediaChecks = [];
    }
    existing.render({ force: true });
    return existing;
  }
  const app = new BossEncounterEditor({ manager, encounterId });
  app.render({ force: true });
  return app;
}

async function launchBossDialog(encounter, { actor = null, token = null } = {}) {
  const api = getApi();
  const manager = api?.manager;
  if (!manager || !encounter) return;

  const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
  if (!DialogV2?.wait) {
    await manager.startEncounter(encounter, { previewOnly: false, actor, token });
    return;
  }

  const title = encounter.narrative?.title || encounter.name || "Chefão";
  const subtitle = encounter.narrative?.subtitle || "";
  const art = encounter.look?.artPath || token?.document?.texture?.src || actor?.img || "icons/svg/skull.svg";

  await DialogV2.wait({
    window: { title: `Chefão: ${title}`, icon: "fa-solid fa-crown" },
    content: `<div class="boss-encounter-launch-card">
      <img class="boss-encounter-launch-avatar" src="${escapeHtml(art)}" alt="${escapeHtml(title)}" />
      <div>
        <div class="boss-encounter-launch-name">${escapeHtml(title)}</div>
        ${subtitle ? `<div class="boss-encounter-launch-sub">${escapeHtml(subtitle)}</div>` : ""}
        <div class="boss-encounter-launch-hint">Esta batalha rastreia exclusivamente este Chefão cadastrado.</div>
      </div>
    </div>`,
    buttons: [
      {
        action: "start",
        label: "Iniciar Batalha do Chefão",
        icon: "fa-solid fa-swords",
        default: true,
        callback: async () => {
          const res = await manager.startEncounter(encounter, { previewOnly: false, actor, token });
          if (res?.cancelled) {
            globalThis.ui?.notifications?.info?.("Posicionamento cancelado.");
          }
        }
      },
      {
        action: "place",
        label: "Posicionar no Mapa",
        icon: "fa-solid fa-crosshairs",
        callback: async () => {
          const res = await manager.startEncounter(encounter, {
            previewOnly: false,
            actor,
            token,
            forcePlacement: true
          });
          if (res?.cancelled) {
            globalThis.ui?.notifications?.info?.("Posicionamento cancelado.");
          }
        }
      },
      {
        action: "preview",
        label: "Preview (Só GM)",
        icon: "fa-solid fa-eye",
        callback: async () => {
          await manager.startEncounter(encounter, { previewOnly: true, actor, token });
        }
      },
      {
        action: "edit",
        label: "Editar Chefão",
        icon: "fa-solid fa-pen",
        callback: () => {
          openBossEditor(encounter.id);
        }
      }
    ]
  });
}

async function openBossLauncher() {
  const api = getApi();
  const manager = api?.manager;
  if (!manager) return;

  const bosses = manager.listEncounters();
  if (bosses.length === 0) {
    globalThis.ui?.notifications?.info?.(
      globalThis.game?.i18n?.localize("BOSS_ENCOUNTER.Notifications.NoRegisteredBosses") ??
        "Nenhum Chefão cadastrado ainda. Cadastre um Chefão primeiro."
    );
    openBossEditor();
    return;
  }

  const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
  if (!DialogV2?.wait) {
    openBossEditor(bosses[0].id);
    return;
  }

  const activeSceneId = globalThis.canvas?.scene?.id || "";
  const rowsHtml = bosses
    .map((boss) => {
      const title = boss.narrative?.title || boss.name;
      const art = boss.look?.artPath || "icons/svg/skull.svg";
      const onScene = Boolean(
        (boss.bossTokenId && globalThis.canvas?.tokens?.get?.(boss.bossTokenId)) ||
          (boss.sceneId && boss.sceneId === activeSceneId)
      );
      return `<div class="boss-encounter-picker-row" data-boss-id="${escapeHtml(boss.id)}">
        <div class="boss-encounter-picker-info">
          <img class="boss-encounter-picker-img" src="${escapeHtml(art)}" alt="${escapeHtml(title)}" />
          <div>
            <div class="boss-encounter-picker-name">${escapeHtml(title)}</div>
            <div class="boss-encounter-picker-meta">${onScene ? "Na cena atual" : "Outra cena / Sem token na cena"} · ${boss.barAndPhases?.phases?.length || 0} fase(s)</div>
          </div>
        </div>
        <div class="boss-encounter-picker-actions">
          <button type="button" class="boss-encounter-btn boss-encounter-btn-success boss-encounter-btn-sm" data-boss-launch="${escapeHtml(boss.id)}">
            <i class="fa-solid fa-swords"></i> Iniciar
          </button>
          <button type="button" class="boss-encounter-btn boss-encounter-btn-primary boss-encounter-btn-sm" data-boss-place="${escapeHtml(boss.id)}" title="Posicionar no Mapa">
            <i class="fa-solid fa-crosshairs"></i> Posicionar no Mapa
          </button>
          <button type="button" class="boss-encounter-btn boss-encounter-btn-sm" data-boss-preview="${escapeHtml(boss.id)}" title="Preview (Só GM)">
            <i class="fa-solid fa-eye"></i>
          </button>
          <button type="button" class="boss-encounter-btn boss-encounter-btn-sm" data-boss-edit="${escapeHtml(boss.id)}" title="Editar Chefão">
            <i class="fa-solid fa-pen"></i>
          </button>
        </div>
      </div>`;
    })
    .join("");

  let activeDialog = null;
  await DialogV2.wait({
    window: { title: "Iniciar Batalha de Chefão", icon: "fa-solid fa-crown" },
    content: `<div class="boss-encounter-picker-list">
      <p class="boss-encounter-picker-note">Apenas Chefões cadastrados aparecem abaixo (monstros comuns não ativam o módulo).</p>
      ${rowsHtml}
    </div>`,
    render: (_event, dialog) => {
      activeDialog = dialog;
      const root = dialog?.element;
      if (!root) return;

      for (const btn of root.querySelectorAll("[data-boss-launch]")) {
        btn.addEventListener("click", async () => {
          const id = btn.dataset.bossLaunch;
          const boss = manager.getEncounter(id);
          if (!boss) return;
          await activeDialog?.close?.();
          const res = await manager.startEncounter(boss, { previewOnly: false });
          if (res?.cancelled) {
            globalThis.ui?.notifications?.info?.("Posicionamento cancelado.");
          }
        });
      }
      for (const btn of root.querySelectorAll("[data-boss-place]")) {
        btn.addEventListener("click", async () => {
          const id = btn.dataset.bossPlace;
          const boss = manager.getEncounter(id);
          if (!boss) return;
          await activeDialog?.close?.();
          const res = await manager.startEncounter(boss, { previewOnly: false, forcePlacement: true });
          if (res?.cancelled) {
            globalThis.ui?.notifications?.info?.("Posicionamento cancelado.");
          }
        });
      }
      for (const btn of root.querySelectorAll("[data-boss-preview]")) {
        btn.addEventListener("click", async () => {
          const id = btn.dataset.bossPreview;
          const boss = manager.getEncounter(id);
          if (!boss) return;
          await activeDialog?.close?.();
          await manager.startEncounter(boss, { previewOnly: true });
        });
      }
      for (const btn of root.querySelectorAll("[data-boss-edit]")) {
        btn.addEventListener("click", async () => {
          const id = btn.dataset.bossEdit;
          await activeDialog?.close?.();
          openBossEditor(id);
        });
      }
    },
    buttons: [
      {
        action: "register",
        label: "+ Cadastrar Novo Chefão",
        icon: "fa-solid fa-plus",
        callback: () => {
          openBossEditor();
        }
      },
      {
        action: "close",
        label: "Fechar",
        default: true
      }
    ]
  });
}

function registerSceneControlTools(controls) {
  if (!globalThis.game?.user?.isGM) return;

  const openEditor = () => openBossEditor();

  const toggleGmPanel = () => {
    const manager = getApi()?.manager;
    if (!manager) return;
    const state = manager.getState();
    if (state.status === "idle") {
      openBossLauncher();
      return;
    }
    manager.overlays.showGmPanel(manager.buildGmPanelState(), manager._buildGmPanelCallbacks());
  };

  // Foundry v14 uses an object map on controls.tokens?.tools; older versions used an Array.
  if (Array.isArray(controls)) {
    const tokenGroup = controls.find((c) => c.name === "token" || c.name === "tokens");
    if (!tokenGroup || !Array.isArray(tokenGroup.tools)) return;
    tokenGroup.tools.push(
      {
        name: "boss-encounter-editor",
        title: "BOSS_ENCOUNTER.Controls.OpenEditor",
        icon: "fa-solid fa-skull",
        button: true,
        onClick: openEditor
      },
      {
        name: "boss-encounter-gm-panel",
        title: "BOSS_ENCOUNTER.Controls.GmPanel",
        icon: "fa-solid fa-crown",
        button: true,
        onClick: toggleGmPanel
      }
    );
    return;
  }

  const tokenTools = controls?.tokens?.tools;
  if (tokenTools && typeof tokenTools === "object") {
    tokenTools["boss-encounter-editor"] = {
      name: "boss-encounter-editor",
      title: "BOSS_ENCOUNTER.Controls.OpenEditor",
      icon: "fa-solid fa-skull",
      button: true,
      order: 90,
      onChange: openEditor
    };
    tokenTools["boss-encounter-gm-panel"] = {
      name: "boss-encounter-gm-panel",
      title: "BOSS_ENCOUNTER.Controls.GmPanel",
      icon: "fa-solid fa-crown",
      button: true,
      order: 91,
      onChange: toggleGmPanel
    };
  }
}

function injectTokenHudBossButton(hud, html) {
  if (!globalThis.game?.user?.isGM) return;
  const element = html instanceof globalThis.HTMLElement ? html : html?.[0];
  if (!element || element.querySelector(".boss-encounter-hud-btn")) return;

  const token = hud?.object ?? null;
  const tokenDoc = hud?.document ?? token?.document ?? null;
  const actor = token?.actor ?? tokenDoc?.actor ?? null;
  if (!tokenDoc || actor?.hasPlayerOwner) return;

  const manager = getApi()?.manager;
  if (!manager) return;

  const existing = manager.findEncounterForBoss({
    tokenId: tokenDoc.id,
    actorUuid: actor?.uuid || "",
    actorId: actor?.id || tokenDoc.actorId || ""
  });

  const col = element.querySelector(".col.right") ?? element.querySelector(".col.left") ?? element;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `control-icon boss-encounter-hud-btn${existing ? " is-boss" : ""}`;
  btn.title = existing
    ? "Chefão: Iniciar Batalha (Clique Direito: Editar)"
    : "Cadastrar como Chefão";
  btn.setAttribute("aria-label", btn.title);
  btn.innerHTML = '<i class="fa-solid fa-crown"></i>';

  btn.addEventListener("click", async (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    hud?.clear?.();
    if (existing) {
      await launchBossDialog(existing, { actor, token });
      return;
    }
    try {
      const { encounter } = await manager.registerBossFromTarget({ actor, token });
      globalThis.ui?.notifications?.info?.(`Chefão "${encounter.name}" cadastrado.`);
      openBossEditor(encounter.id);
    } catch (err) {
      globalThis.ui?.notifications?.error?.(err.message);
    }
  });

  btn.addEventListener("contextmenu", (ev) => {
    if (!existing) return;
    ev.preventDefault();
    ev.stopPropagation();
    hud?.clear?.();
    openBossEditor(existing.id);
  });

  col.appendChild(btn);
}

function injectCombatTrackerBossButton(_app, html) {
  if (!globalThis.game?.user?.isGM) return;
  const element = html instanceof globalThis.HTMLElement ? html : html?.[0];
  if (!element || element.querySelector(".boss-encounter-tracker-btn")) return;

  const host =
    element.querySelector(".combat-tracker-header .encounter-controls") ??
    element.querySelector(".combat-tracker-header .header-actions") ??
    element.querySelector(".combat-tracker-header") ??
    element;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "boss-encounter-tracker-btn";
  btn.title = "Iniciar batalha de um Chefão cadastrado";
  btn.innerHTML = '<i class="fa-solid fa-crown"></i><span>Chefão</span>';
  btn.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    void openBossLauncher();
  });

  host.appendChild(btn);
}

function registerActorBossHeaderControls() {
  if (typeof globalThis.Hooks?.on !== "function") return;

  const handleBossActorAction = async (actor) => {
    const manager = getApi()?.manager;
    if (!manager || !actor || actor.hasPlayerOwner) return;
    try {
      const { encounter, created } = await manager.registerBossFromTarget({ actor });
      if (created) {
        globalThis.ui?.notifications?.info?.(`Chefão "${encounter.name}" cadastrado.`);
      }
      openBossEditor(encounter.id);
    } catch (err) {
      globalThis.ui?.notifications?.error?.(err.message);
    }
  };

  globalThis.Hooks.on("getHeaderControlsApplicationV2", (app, controls) => {
    if (!globalThis.game?.user?.isGM || !Array.isArray(controls)) return;
    const actor = app?.document;
    if (!actor || actor.documentName !== "Actor" || actor.hasPlayerOwner) return;
    if (controls.some((c) => c.class === "boss-encounter-actor-btn")) return;

    controls.push({
      label: "Chefão",
      icon: "fa-solid fa-crown",
      class: "boss-encounter-actor-btn",
      onClick: () => void handleBossActorAction(actor)
    });
  });

  globalThis.Hooks.on("getActorSheetHeaderButtons", (sheet, buttons) => {
    if (!globalThis.game?.user?.isGM || !Array.isArray(buttons)) return;
    const actor = sheet?.actor ?? sheet?.object;
    if (!actor || actor.hasPlayerOwner) return;
    if (buttons.some((b) => b.class === "boss-encounter-actor-btn")) return;

    buttons.unshift({
      label: "Chefão",
      class: "boss-encounter-actor-btn",
      icon: "fa-solid fa-crown",
      onclick: () => void handleBossActorAction(actor)
    });
  });
}

if (typeof globalThis.Hooks?.once === "function") {
  globalThis.Hooks.once("init", () => {
    registerSettings();
    registerHandlebarsHelpers();

    const loader =
      globalThis.foundry?.applications?.handlebars?.loadTemplates ??
      globalThis.loadTemplates;
    if (typeof loader === "function") {
      void loader(Object.values(EDITOR_PARTIAL_PATHS));
    }

    globalThis.Hooks.on("getSceneControlButtons", (controls) => {
      registerSceneControlTools(controls);
    });

    globalThis.Hooks.on("renderTokenHUD", (hud, html) => {
      injectTokenHudBossButton(hud, html);
    });

    globalThis.Hooks.on("renderCombatTracker", (app, html) => {
      injectCombatTrackerBossButton(app, html);
    });

    registerActorBossHeaderControls();
  });

  globalThis.Hooks.once("ready", () => {
    const socket = new BossSocket();
    socket.init();

    const audio = new AudioManager();
    const fxEngine = new BossFxEngine();
    const overlays = new CombatOverlayController();
    const adapter = new SystemAdapter();
    const manager = new EncounterManager({
      socket,
      audio,
      fx: fxEngine,
      overlays,
      adapter
    });

    wireSocketListeners({ socket, manager, fxEngine, overlays, audio });

    const mod = globalThis.game?.modules?.get(MODULE_ID);
    if (mod) {
      mod.api = {
        manager,
        fxEngine,
        overlays,
        editorClass: BossEncounterEditor,
        openEditor: openBossEditor,
        openBossLauncher,
        registerBossFromTarget: (opts) => manager.registerBossFromTarget(opts),
        triggerBoss: (encounterOrId, opts) => manager.triggerBoss(encounterOrId, opts),
        createTriggerMacro: (encounterId) => manager.createTriggerMacro(encounterId),
        playSfx: (cueName, opts) => audio.playSfx(cueName, opts),
        triggerTelegraph: (opts) => manager.triggerTelegraph(opts),
        clearTelegraphs: () => manager.clearTelegraphs()
      };
    }

    globalThis.Hooks.on("combatStart", (combat) => {
      if (!globalThis.game?.user?.isGM) return;
      void manager.handleCombatStart(combat);
    });

    globalThis.Hooks.on("combatTurnChange", (combat, prior, current) => {
      if (!globalThis.game?.user?.isGM) return;
      void manager.handleCombatTurnChange(combat, prior, current);
    });

    globalThis.Hooks.on("combatRound", (combat, updateData) => {
      if (!globalThis.game?.user?.isGM) return;
      void manager.handleCombatTurnChange(combat, { round: Math.max(0, (updateData?.round ?? combat?.round ?? 1) - 1) }, {
        round: updateData?.round ?? combat?.round ?? 1,
        turn: updateData?.turn ?? combat?.turn ?? 0
      });
    });

    globalThis.Hooks.on("updateToken", (tokenDoc, changed, options) => {
      if (!globalThis.game?.user?.isGM) return;
      void manager.handleTokenUpdate(tokenDoc, changed, options);
    });

    globalThis.Hooks.on("updateActor", (actor, changed, options) => {
      if (!globalThis.game?.user?.isGM) return;
      manager.handleActorUpdate(actor, changed, options);
    });

    globalThis.Hooks.on("deleteCombat", () => {
      if (!globalThis.game?.user?.isGM) return;
      const state = manager.getState();
      if (state.status !== "idle" && !state.previewOnly) {
        manager.stopEncounter({ endFoundryCombat: false });
      }
    });
  });
}
