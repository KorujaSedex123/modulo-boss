import test from "node:test";
import assert from "node:assert/strict";
import { BossSfxEngine, SFX_CUES } from "../scripts/fx/sfx-engine.mjs";
import { AudioManager } from "../scripts/audio-manager.mjs";

function createMockAudioContext({ state = "running" } = {}) {
  const createdOscillators = [];
  const createdGains = [];
  const createdBuffers = [];
  let resumed = 0;

  class MockAudioContext {
    constructor() {
      this.state = state;
      this.currentTime = 1.5;
      this.sampleRate = 44100;
      this.destination = { id: "dest" };
    }
    async resume() {
      resumed += 1;
      this.state = "running";
    }
    createOscillator() {
      const osc = {
        type: "sine",
        stopped: false,
        disconnected: false,
        frequency: {
          value: 440,
          setValueAtTime() {},
          exponentialRampToValueAtTime() {}
        },
        connect() {},
        start() {},
        stop() {
          this.stopped = true;
        },
        disconnect() {
          this.disconnected = true;
        },
        addEventListener() {}
      };
      createdOscillators.push(osc);
      return osc;
    }
    createGain() {
      const gain = {
        disconnected: false,
        gain: {
          value: 1,
          setValueAtTime() {},
          linearRampToValueAtTime() {},
          exponentialRampToValueAtTime() {}
        },
        connect() {},
        disconnect() {
          this.disconnected = true;
        }
      };
      createdGains.push(gain);
      return gain;
    }
    createBuffer(channels, length, sampleRate) {
      const buf = {
        channels,
        length,
        sampleRate,
        getChannelData: () => new Float32Array(length)
      };
      createdBuffers.push(buf);
      return buf;
    }
    createBufferSource() {
      return {
        buffer: null,
        stopped: false,
        disconnected: false,
        connect() {},
        start() {},
        stop() {
          this.stopped = true;
        },
        disconnect() {
          this.disconnected = true;
        },
        addEventListener() {}
      };
    }
    createBiquadFilter() {
      return {
        type: "lowpass",
        frequency: {
          setValueAtTime() {},
          exponentialRampToValueAtTime() {}
        },
        connect() {},
        disconnect() {}
      };
    }
  }

  return {
    MockAudioContext,
    getStats: () => ({
      oscillators: createdOscillators,
      gains: createdGains,
      buffers: createdBuffers,
      resumed
    })
  };
}

test("SFX_CUES contains all 9 required cinematic cues", () => {
  assert.deepEqual(SFX_CUES, [
    "intro",
    "arrival",
    "phase",
    "mythic",
    "lair",
    "victory",
    "defeat",
    "reinforcements",
    "diceRoll"
  ]);
});

test("BossSfxEngine returns false cleanly outside browser/AudioContext", async () => {
  const prevAudioCtx = globalThis.AudioContext;
  const prevWebkitCtx = globalThis.webkitAudioContext;
  const prevGame = globalThis.game;
  try {
    delete globalThis.AudioContext;
    delete globalThis.webkitAudioContext;
    delete globalThis.game;

    const engine = new BossSfxEngine();
    for (const cue of SFX_CUES) {
      const res = await engine.playSfx(cue);
      assert.equal(res, false);
    }
    engine.stopAll();
  } finally {
    globalThis.AudioContext = prevAudioCtx;
    globalThis.webkitAudioContext = prevWebkitCtx;
    globalThis.game = prevGame;
  }
});

test("BossSfxEngine synthesizes oscillators/gains across all 8 cues, resumes suspended context, and stopAll cleans up", async () => {
  const prevAudioCtx = globalThis.AudioContext;
  const mock = createMockAudioContext({ state: "suspended" });
  try {
    globalThis.AudioContext = mock.MockAudioContext;
    const engine = new BossSfxEngine();

    for (const cue of SFX_CUES) {
      const ok = await engine.playSfx(cue, { volume: 0.8, style: "vortex" });
      assert.equal(ok, true, `Expected playSfx("${cue}") to succeed`);
    }

    const stats = mock.getStats();
    assert.equal(stats.resumed, 1, "Suspended AudioContext should be resumed");
    assert.ok(stats.oscillators.length >= 16, "Expected multiple synthesized oscillators");
    assert.ok(stats.gains.length >= 16, "Expected multiple gain envelopes");

    engine.stopAll();
    assert.ok(stats.oscillators.every((o) => o.stopped && o.disconnected));
    assert.ok(stats.gains.every((g) => g.disconnected));
  } finally {
    globalThis.AudioContext = prevAudioCtx;
  }
});

test("AudioManager.playSfx prefers customSrc, falls back to built-in BossSfxEngine, and skips when disabled", async () => {
  const prevAudioCtx = globalThis.AudioContext;
  const prevFoundry = globalThis.foundry;
  const mock = createMockAudioContext();
  const helperPlays = [];

  try {
    globalThis.AudioContext = mock.MockAudioContext;
    globalThis.foundry = {
      audio: {
        AudioHelper: {
          async play(opts) {
            helperPlays.push(opts);
            return { stop() {} };
          }
        }
      }
    };

    const manager = new AudioManager({ baseVolume: 0.9 });

    // 1. Custom SFX file takes priority over built-in Web Audio synthesis
    await manager.playSfx("arrival", { customSrc: "audio/roar.ogg", volume: 0.7 });
    assert.equal(helperPlays.length, 1);
    assert.equal(helperPlays[0].src, "audio/roar.ogg");
    assert.equal(mock.getStats().oscillators.length, 0);

    // 2. Empty customSrc + enableBuiltIn !== false -> uses built-in BossSfxEngine
    const builtInOk = await manager.playSfx("phase", { customSrc: "", style: "lightning" });
    assert.equal(builtInOk, true);
    assert.ok(mock.getStats().oscillators.length > 0);
    assert.equal(helperPlays.length, 1);

    // 3. enableBuiltIn: false with empty customSrc -> skipped cleanly
    const countBefore = mock.getStats().oscillators.length;
    const skipped = await manager.playSfx("mythic", { customSrc: "", enableBuiltIn: false });
    assert.equal(skipped, false);
    assert.equal(mock.getStats().oscillators.length, countBefore);
  } finally {
    globalThis.AudioContext = prevAudioCtx;
    globalThis.foundry = prevFoundry;
  }
});
