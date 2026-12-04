# Boss Encounter (Foundry VTT v14)

[![Foundry VTT v14](https://img.shields.io/badge/Foundry%20VTT-v14-orange?style=flat-square)](https://foundryvtt.com/)
[![Sistemas](https://img.shields.io/badge/Sistemas-D%26D%205e%20%7C%20PF2e%20%7C%20T20%20%7C%20Gen%C3%A9rico-blueviolet?style=flat-square)](#sistemas-compat%C3%ADveis)
[![Idiomas](https://img.shields.io/badge/Idiomas-PT--BR%20%26%20EN-blue?style=flat-square)](#)
[![CI](https://github.com/KorujaSedex123/modulo-boss/actions/workflows/ci.yml/badge.svg)](https://github.com/KorujaSedex123/modulo-boss/actions/workflows/ci.yml)
[![Latest Release](https://img.shields.io/github/v/release/KorujaSedex123/modulo-boss?style=flat-square)](https://github.com/KorujaSedex123/modulo-boss/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

> **Localized / Localizado:** Módulo completo com tradução nativa em **Português (Brasil)** (`pt-BR`) e **English** (`en`).

Encontros cinematográficos de Chefão para **Foundry VTT v14**, construídos 100% em ES Modules puros (`ApplicationV2`, zero jQuery, zero dependências de pacotes externos). Inclui posicionamento interativo no mapa estilo molde de magia, palco de iniciativa com dado d20 3D, **74 shaders WebGL/PIXI + fallback 2D**, **9 SFX procedurais em Web Audio**, barra de vida compartilhada com até **8 fases**, **Despertar Mítico**, **Ações/Resistências Lendárias**, **Ações de Covil**, **Reforços Ocultos** e **5 gatilhos automáticos** exclusivos para Chefões cadastrados.

---

## Instalação no Foundry VTT

### 1. Via URL de Manifesto (Recomendado)

1. No Foundry VTT, acesse **Add-on Modules** → **Install Module**.
2. Cole a URL direta do manifesto abaixo no campo **Manifest URL**:
   ```text
   https://github.com/KorujaSedex123/modulo-boss/releases/latest/download/module.json
   ```
3. Clique em **Install** e habilite **Boss Encounter** nas configurações do seu mundo (**Manage Modules**).

### 2. Instalação Manual / Local

1. Baixe `boss-encounter.zip` da [última Release](https://github.com/KorujaSedex123/modulo-boss/releases/latest) (ou clone este repositório).
2. Extraia ou crie um link simbólico/junção da pasta para:
   ```text
   <FoundryData>/Data/modules/boss-encounter
   ```
3. Reinicie o Foundry VTT e ative **Boss Encounter** em **Manage Modules**.

---

## Recursos Principais

- **Cadastro Exclusivo de Chefões:** Cadastre qualquer NPC como Chefão pelo **Token HUD** (`👑`), pelo cabeçalho da **Ficha de NPC** (`Chefão`), pelo botão **`Chefão`** no **Combat Tracker** ou pelo **Estúdio de 3 Colunas** (`ApplicationV2` sem jQuery). Monstros comuns nunca disparam o módulo por acidente.
- **Posicionamento Cinematográfico no Mapa (Molde de Magia):** Ao iniciar a batalha, posicione ou reposicione o Chefão com retículo luminoso e prévia fantasma do token (`Clique Esq`: invocar · `Scroll`: rotacionar · `Shift`: movimento livre sem grade · `Clique Dir / ESC`: cancelar). Se não houver token na cena, o módulo cria e oculta o token durante a introdução, revelando-o no impacto da chegada.
- **Palco de Iniciativa com Dado d20 3D Interativo:** Dado icosaédrico 3D com projeção em perspectiva nas 20 faces numeradas (trava exatamente na face rolada, modos **Normal / Vantagem / Desvantagem / Entrada Manual**), elevação automática de sobreposição para o **Dice So Nice** e sincronização ao vivo com o **Combat Tracker** do Foundry.
- **74 Shaders Procedurais WebGL/PIXI + Fallback 2D:**
  - `24` efeitos de chegada · `20` efeitos de fase · `6` terrenos persistentes no chão · `24` efeitos de derrota.
  - Terrenos persistentes usam ordenação `PrimaryCanvasGroup` v14 (acima de Mapas/Tiles e abaixo dos Tokens), **acompanham automaticamente o deslocamento do token do Chefão** (`terrainFollowsBoss`) e sincronizam via socket (`SET_TERRAIN` / `MOVE_TERRAIN`) para todos os jogadores.
  - Suporte opcional a sobreposições `.webm` e respeito integral a `canvas.photosensitiveMode`.
- **Áreas Telegrafadas no Chão (Telegraphed AoE):** Projete zonas de perigo estilo Soulsborne/MMO diretamente no mapa em formatos **`circle`**, **`cone`** ou **`line`** a partir do **Painel do Mestre** ou da API de Macros, com barra de preenchimento progressivo até o impacto, flash final seguro para fotossensibilidade e limpeza rápida.
- **Atmosfera Dinâmica da Arena & Foco de Câmera:** Defina sobrescritas opcionais de **escuridão da cena** (`darknessLevel` `0–1`) e **clima** (`weather`) para o encontro, por fase ou no Estado Mítico, com foco automático de câmera nas transições (`cameraFocusOnPhase`) e **restauração automática do estado original da cena** ao encerrar (`stopEncounter()`).
- **9 SFX Procedurais Web Audio Embutidos + Trilhas Musicais:** Efeitos sonoros sintetizados sem arquivos externos (`intro`, `arrival`, `phase`, `mythic`, `lair`, `victory`, `defeat`, `reinforcements`, `diceRoll`) com opção de áudio customizado por evento e crossfade de trilhas musicais via `AudioHelper` v14.
- **Barra de Vida Compartilhada, Fases & Despertar Mítico:** Até **8 fases** disparadas automaticamente por limiar de PV (%) com anúncio, shader, terreno e música dedicados, além de **Estado Mítico** aos 0 PV (nova reserva de PV, troca opcional de imagem/ator, recarga de Ações Lendárias e fases míticas próprias).
- **Ações Lendárias, Resistências Lendárias & Ações de Covil:** Marcadores interativos no Painel do Mestre e opcionais na Barra do Chefão, sincronizados com D&D 5e clássico (`value/max`) e 5e v4+ (`spent/max`), recarga automática no turno do Chefão e disparo automático de **Ações de Covil** na Iniciativa `20` (ou valor customizado).
- **Reforços Ocultos, 5 Gatilhos & Encerramento Integrado:** Ondas de reforços ocultos invocáveis a qualquer momento, **5 gatilhos** (**Início do Combate**, **Revelação do Token**, **Scene Region v14**, **Primeiro Dano** e **Macro na Hotbar**) e encerramento integrado do combate ativo do Foundry diretamente pelo Painel do Mestre.

---

## Sistemas Compatíveis

| Sistema (`game.system.id`) | Leitura/Atualização de PV | Iniciativa | Recursos Extras |
| :--- | :--- | :--- | :--- |
| **D&D 5e** (`dnd5e`) | `system.attributes.hp` | Bônus de iniciativa do ator | Sincroniza e recarrega Ações e Resistências Lendárias (`system.resources.legact` / `legres`, clássico e v4+) |
| **Pathfinder 2e** (`pf2e`) | `system.attributes.hp` | Percepção / Iniciativa | Compatível com modo nativo do Combat Tracker |
| **Tormenta 20** (`tormenta20`) | `system.attributes.pv` | `system.pericias.inic` | Suporte completo à barra compartilhada e fases |
| **Genérico / Outros** | Detecção automática (`hp`, `pv`, `health`) ou **Custom HP Data Path** | `1d20` (ou manual) | Configurável em *Configurações do Módulo → Custom HP Data Path* |

---

## Guia Rápido de Uso (Mestre)

1. **Cadastre o Chefão:** Selecione um token NPC na cena (ou abra sua ficha) e clique no ícone **`👑`** no Token HUD ou no botão **`Chefão`** do cabeçalho. Você também pode abrir o **Estúdio** pelos controles de Token à esquerda (`💀` / `👑`).
2. **Configure Visual, Fases e Terreno:** Nas abas **1 Look** e **3 Boss effects**, escolha o tema (`Ember`, `Requiem`, `Prism`, `Nitrate`), o shader de chegada e o **Terreno Persistente** da arena (`magma-cracks`, `void-corrupt`, `frost-rime`, `blight-mire`, `arcane-runes` ou `blood-pool` — definidos automaticamente pelo tema ou personalizáveis). Clique em **Test Effect** no editor ou **Preview Terrain** no Painel do Mestre para visualizar a animação de chão em tempo real.
3. **Ajuste Fases, Mítico & Covil:** Na aba **7 Bar & phases**, adicione até 8 fases por percentual de PV, habilite o **Estado Mítico** (se aplicável) e configure **Ações Lendárias / de Covil** e **Reforços Ocultos** (aba **6 Combat**).
4. **Escolha o Gatilho ou Inicie Direto:** Na aba **6 Combat**, habilite os gatilhos desejados (Início do Combate, Revelação do Token, Scene Region, Primeiro Dano ou **Criar Macro de Gatilho na Hotbar**), ou clique em **Iniciar Batalha do Chefão** / **Posicionar no Mapa e Iniciar**.
5. **Controle a Batalha ao Vivo:** No **Painel do Mestre**, ajuste PV, dispare fases manualmente, ative/limpe o terreno da arena, gaste Ações/Resistências Lendárias, anuncie a Ação de Covil, revele reforços e encerre a batalha (ou todo o combate do Foundry) quando o Chefão cair.

---

## API Pública para Macros

O módulo expõe sua API oficial em `game.modules.get("boss-encounter")?.api` (registrada em [`scripts/main.mjs`](scripts/main.mjs)):

```js
const bossApi = game.modules.get("boss-encounter")?.api;

// Abrir o Estúdio do Chefão (opcionalmente passando um ID de encontro)
bossApi?.openEditor();

// Abrir o Seletor Rápido de Chefões cadastrados
bossApi?.openBossLauncher();

// Cadastrar o token selecionado (ou um ator específico) como Chefão
await bossApi?.registerBossFromTarget({ token: canvas.tokens.controlled[0] });

// Disparar um Chefão cadastrado pelo ID ou nome (aceita { forcePlacement, previewOnly, skipInitiativeStage })
await bossApi?.triggerBoss("meu-chefao-id", { forcePlacement: true });

// Criar automaticamente uma Macro de gatilho na Hotbar do Mestre
await bossApi?.createTriggerMacro("meu-chefao-id");

// Tocar qualquer um dos 9 SFX procedurais embutidos (ou customSrc)
await bossApi?.playSfx("arrival", { volume: 0.85, style: "vortex" });

// Projetar uma área telegrafada (circle, cone ou line) no mapa e limpar depois
await bossApi?.triggerTelegraph({ shape: "cone", angle: 75, radius: 280, label: "Sopro Ígneo!" });
await bossApi?.clearTelegraphs();
```

Também ficam expostos na API para integrações avançadas:
- `bossApi.manager` (`EncounterManager`: `startEncounter`, `triggerPhase`, `triggerMythic`, `summonReinforcement`, `previewTerrain`, `clearTerrain`, `triggerTelegraph`, `clearTelegraphs`, `triggerLairAction`, `stopEncounter`, etc.)
- `bossApi.fxEngine` (`BossFxEngine`: `playEffect`, `setTerrain`, `moveTerrain`, `clearTerrain`, `playTelegraph`, `clearTelegraphs`, `promptTokenPlacement`, `triggerScreenShake`, `clearAll`)
- `bossApi.overlays` (`CombatOverlayController`)
- `bossApi.editorClass` (`BossEncounterEditor`)

---

## Como Publicar uma Nova Release (Automação GitHub)

O repositório conta com o workflow [`.github/workflows/release.yml`](.github/workflows/release.yml) (**Release Foundry Module**), que valida JSON, paridade de traduções, sintaxe `.mjs`, executa todos os testes (`node --test`), empacota `dist/module.json` + `dist/boss-encounter.zip` e publica os artefatos automaticamente:

1. **Via Push de Tag (Automático):**
   ```bash
   git tag v1.0.1
   git push origin v1.0.1
   ```
   Valida o código, gera `module.json` e `boss-encounter.zip`, cria a GitHub Release para a tag e anexa ambos os arquivos.
2. **Via Aba Releases do GitHub:**
   Crie uma nova Release na interface web do GitHub (ex.: tag `v1.0.1`). Ao publicar (`published`), o workflow compila e anexa automaticamente `module.json` e `boss-encounter.zip`.
3. **Via Execução Manual:**
   Acesse **Actions → Release Foundry Module → Run workflow**, informe a tag desejada (ex.: `v1.0.1`) e execute.

---

## Desenvolvimento e Testes Locais

Requer apenas **Node.js 20+** (não utiliza `npm install` nem bundler):

```bash
# Verificar sintaxe de todos os ES modules
Get-ChildItem -Recurse -Include *.mjs scripts,tools | ForEach-Object { node --check $_.FullName }

# Executar a suíte completa de testes unitários
node --test tests/*.test.mjs

# Simular o empacotamento de release sem gerar arquivos em dist/
node tools/package-release.mjs --dry-run

# Gerar dist/module.json e dist/boss-encounter.zip localmente
node tools/package-release.mjs --version 1.0.0 --repo KorujaSedex123/modulo-boss
```

---

## Contribuição e Licença

- **Reportar Bugs ou Sugerir Recursos:** Abra uma issue usando os modelos do repositório em [Issues](https://github.com/KorujaSedex123/modulo-boss/issues/new/choose).
- **Pull Requests:** Consulte o checklist em [Pull Requests](https://github.com/KorujaSedex123/modulo-boss/pulls) antes de enviar alterações.
- **Licença:** Distribuído sob a licença **MIT** — veja [LICENSE](LICENSE) para mais detalhes.
