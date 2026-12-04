/**
 * Procedural Web Audio API cinematic SFX engine for Boss Encounter.
 * Zero external audio file dependencies; works in Foundry VTT v14 and
 * returns false safely in Node/headless environments without AudioContext.
 */

export const SFX_CUES = Object.freeze([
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

const STYLE_PITCH_MOD = Object.freeze({
  default: 1.0,
  shockwave: 1.0,
  vortex: 1.12,
  eclipse: 0.84,
  lightning: 1.28,
  terrain: 0.78,
  dissolve: 1.06
});

export class BossSfxEngine {
  constructor() {
    /** @type {AudioContext|null} */
    this._ownedContext = null;
    /** @type {Set<object>} */
    this._activeNodes = new Set();
  }

  /**
   * Reuse Foundry's game.audio.context if open, otherwise lazily create a browser AudioContext.
   * Returns null in Node/headless environments where AudioContext is unavailable.
   * @returns {AudioContext|null}
   */
  _getContext() {
    const foundryCtx = globalThis.game?.audio?.context;
    if (foundryCtx && foundryCtx.state !== "closed") {
      return foundryCtx;
    }
    if (this._ownedContext && this._ownedContext.state !== "closed") {
      return this._ownedContext;
    }
    const AudioCtx = globalThis.AudioContext ?? globalThis.webkitAudioContext ?? null;
    if (typeof AudioCtx !== "function") {
      return null;
    }
    try {
      this._ownedContext = new AudioCtx();
      return this._ownedContext;
    } catch {
      return null;
    }
  }

  /**
   * @param {object} node
   */
  _trackNode(node) {
    if (!node) return;
    this._activeNodes.add(node);
    if ("onended" in node || typeof node.addEventListener === "function") {
      const cleanup = () => {
        this._activeNodes.delete(node);
        try {
          node.disconnect?.();
        } catch {
          // Ignore disconnect errors
        }
      };
      if (typeof node.addEventListener === "function") {
        node.addEventListener("ended", cleanup, { once: true });
      } else {
        node.onended = cleanup;
      }
    }
  }

  /**
   * Create a frequency-modulated or enveloped oscillator note routed into destination.
   * @private
   */
  _playTone(ctx, dest, {
    type = "sine",
    startFreq = 220,
    endFreq = null,
    delay = 0,
    duration = 0.4,
    gain = 0.35,
    attack = 0.015
  }) {
    if (typeof ctx.createOscillator !== "function" || typeof ctx.createGain !== "function") {
      return;
    }
    const now = (ctx.currentTime ?? 0) + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = type;
    if (osc.frequency?.setValueAtTime) {
      osc.frequency.setValueAtTime(Math.max(20, startFreq), now);
      if (endFreq !== null && osc.frequency.exponentialRampToValueAtTime) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
    } else if (osc.frequency) {
      osc.frequency.value = startFreq;
    }

    if (env.gain?.setValueAtTime) {
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime?.(Math.max(0.0001, gain), now + Math.min(attack, duration * 0.4));
      env.gain.exponentialRampToValueAtTime?.(0.0001, now + duration);
    } else if (env.gain) {
      env.gain.value = gain;
    }

    osc.connect(env);
    env.connect(dest);
    this._trackNode(osc);
    this._trackNode(env);

    osc.start?.(now);
    osc.stop?.(now + duration + 0.02);
  }

  /**
   * Optional filtered white-noise burst when createBuffer / createBufferSource exist.
   * @private
   */
  _playNoiseBurst(ctx, dest, {
    delay = 0,
    duration = 0.35,
    gain = 0.2,
    filterType = "lowpass",
    startFreq = 1200,
    endFreq = 240
  }) {
    if (
      typeof ctx.createBuffer !== "function" ||
      typeof ctx.createBufferSource !== "function" ||
      typeof ctx.createGain !== "function"
    ) {
      return;
    }
    const sampleRate = ctx.sampleRate || 44100;
    const frameCount = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData?.(0);
    if (data) {
      for (let i = 0; i < frameCount; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }

    const now = (ctx.currentTime ?? 0) + delay;
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const env = ctx.createGain();
    if (env.gain?.setValueAtTime) {
      env.gain.setValueAtTime(Math.max(0.0001, gain), now);
      env.gain.exponentialRampToValueAtTime?.(0.0001, now + duration);
    }

    let tail = env;
    if (typeof ctx.createBiquadFilter === "function") {
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency?.setValueAtTime?.(startFreq, now);
      filter.frequency?.exponentialRampToValueAtTime?.(Math.max(40, endFreq), now + duration);
      src.connect(filter);
      filter.connect(env);
      this._trackNode(filter);
    } else {
      src.connect(env);
    }

    tail.connect(dest);
    this._trackNode(src);
    this._trackNode(env);

    src.start?.(now);
    src.stop?.(now + duration + 0.02);
  }

  /**
   * Synthesize a procedural Web Audio SFX for the given cue.
   * @param {string} cueName
   * @param {object} [options]
   * @param {number} [options.volume=0.75]
   * @param {string} [options.style="default"]
   * @returns {Promise<boolean>}
   */
  async playSfx(cueName, { volume = 0.75, style = "default" } = {}) {
    const ctx = this._getContext();
    if (!ctx) return false;

    if (ctx.state === "suspended" && typeof ctx.resume === "function") {
      try {
        await ctx.resume();
      } catch {
        // Continue safely even if resume rejects
      }
    }

    const safeVol = Math.max(0, Math.min(1, Number.isFinite(Number(volume)) ? Number(volume) : 0.75));
    if (safeVol <= 0.001) return false;

    const master = ctx.createGain?.();
    if (!master) return false;
    if (master.gain?.setValueAtTime) {
      master.gain.setValueAtTime(safeVol, ctx.currentTime ?? 0);
    } else if (master.gain) {
      master.gain.value = safeVol;
    }
    master.connect(ctx.destination);
    this._trackNode(master);

    const mod = STYLE_PITCH_MOD[style] ?? 1.0;

    switch (cueName) {
      case "intro":
        this._playTone(ctx, master, { type: "sawtooth", startFreq: 55 * mod, endFreq: 82.4 * mod, duration: 1.25, gain: 0.38, attack: 0.18 });
        this._playTone(ctx, master, { type: "triangle", startFreq: 110 * mod, endFreq: 164.8 * mod, delay: 0.12, duration: 1.1, gain: 0.25, attack: 0.2 });
        this._playTone(ctx, master, { type: "sine", startFreq: 120, endFreq: 38, delay: 0.05, duration: 0.55, gain: 0.45, attack: 0.01 });
        break;

      case "arrival":
        this._playTone(ctx, master, { type: "sine", startFreq: 145 * mod, endFreq: 32, duration: 0.65, gain: 0.6, attack: 0.008 });
        this._playTone(ctx, master, { type: "sawtooth", startFreq: 95 * mod, endFreq: 48 * mod, duration: 0.55, gain: 0.3, attack: 0.01 });
        this._playTone(ctx, master, { type: "triangle", startFreq: 420 * mod, endFreq: 180 * mod, delay: 0.02, duration: 0.45, gain: 0.22, attack: 0.005 });
        this._playNoiseBurst(ctx, master, { duration: 0.5, gain: 0.28, filterType: "bandpass", startFreq: 1600 * mod, endFreq: 160 });
        break;

      case "phase":
        this._playTone(ctx, master, { type: "sawtooth", startFreq: 110 * mod, endFreq: 220 * mod, duration: 0.55, gain: 0.34, attack: 0.02 });
        this._playTone(ctx, master, { type: "square", startFreq: 165 * mod, endFreq: 330 * mod, delay: 0.06, duration: 0.5, gain: 0.18, attack: 0.02 });
        this._playTone(ctx, master, { type: "sine", startFreq: 90, endFreq: 42, duration: 0.45, gain: 0.45, attack: 0.01 });
        this._playNoiseBurst(ctx, master, { duration: 0.35, gain: 0.2, filterType: "highpass", startFreq: 900, endFreq: 2400 });
        break;

      case "mythic": {
        const notes = [146.83, 220.0, 293.66, 440.0];
        notes.forEach((freq, idx) => {
          this._playTone(ctx, master, {
            type: idx % 2 === 0 ? "sawtooth" : "triangle",
            startFreq: freq * mod,
            endFreq: freq * mod * 1.02,
            delay: idx * 0.11,
            duration: 0.75,
            gain: 0.24,
            attack: 0.03
          });
        });
        this._playTone(ctx, master, { type: "sine", startFreq: 110, endFreq: 36, duration: 0.85, gain: 0.5, attack: 0.01 });
        this._playNoiseBurst(ctx, master, { delay: 0.1, duration: 0.75, gain: 0.22, filterType: "bandpass", startFreq: 600, endFreq: 2800 });
        break;
      }

      case "lair":
        this._playTone(ctx, master, { type: "sawtooth", startFreq: 68 * mod, endFreq: 45 * mod, duration: 0.72, gain: 0.36, attack: 0.02 });
        this._playTone(ctx, master, { type: "sine", startFreq: 110, endFreq: 34, duration: 0.78, gain: 0.52, attack: 0.01 });
        this._playTone(ctx, master, { type: "triangle", startFreq: 311.13 * mod, endFreq: 293.66 * mod, delay: 0.08, duration: 0.68, gain: 0.24, attack: 0.01 });
        this._playNoiseBurst(ctx, master, { duration: 0.45, gain: 0.24, filterType: "lowpass", startFreq: 950 * mod, endFreq: 140 });
        break;

      case "victory": {
        const chord = [261.63, 329.63, 392.0, 523.25];
        chord.forEach((freq, idx) => {
          this._playTone(ctx, master, {
            type: "triangle",
            startFreq: freq,
            endFreq: freq,
            delay: idx * 0.09,
            duration: 0.85,
            gain: 0.26,
            attack: 0.02
          });
        });
        break;
      }

      case "defeat": {
        const fall = [220.0, 185.0, 146.83, 98.0];
        fall.forEach((freq, idx) => {
          this._playTone(ctx, master, {
            type: "sawtooth",
            startFreq: freq,
            endFreq: freq * 0.88,
            delay: idx * 0.14,
            duration: 0.65,
            gain: 0.24,
            attack: 0.03
          });
        });
        this._playTone(ctx, master, { type: "sine", startFreq: 75, endFreq: 32, delay: 0.1, duration: 0.95, gain: 0.4, attack: 0.02 });
        break;
      }

      case "reinforcements":
        this._playTone(ctx, master, { type: "sawtooth", startFreq: 130.81 * mod, endFreq: 138.59 * mod, delay: 0, duration: 0.26, gain: 0.3, attack: 0.02 });
        this._playTone(ctx, master, { type: "sawtooth", startFreq: 196.0 * mod, endFreq: 196.0 * mod, delay: 0.18, duration: 0.52, gain: 0.34, attack: 0.02 });
        this._playTone(ctx, master, { type: "sine", startFreq: 105, endFreq: 48, delay: 0.18, duration: 0.32, gain: 0.4, attack: 0.01 });
        break;

      case "diceRoll":
        [0, 0.055, 0.11, 0.17].forEach((delay, idx) => {
          this._playTone(ctx, master, {
            type: "triangle",
            startFreq: 760 - idx * 95,
            endFreq: 260,
            delay,
            duration: 0.06,
            gain: 0.22,
            attack: 0.004
          });
        });
        this._playTone(ctx, master, { type: "sine", startFreq: 587.33, endFreq: 587.33, delay: 0.21, duration: 0.2, gain: 0.18, attack: 0.008 });
        break;

      default:
        this._playTone(ctx, master, { type: "triangle", startFreq: 220 * mod, endFreq: 110 * mod, duration: 0.35, gain: 0.3, attack: 0.01 });
        break;
    }

    return true;
  }

  /**
   * Immediately stop and disconnect all active synthesized SFX nodes.
   */
  stopAll() {
    for (const node of Array.from(this._activeNodes)) {
      this._activeNodes.delete(node);
      try {
        node.stop?.(0);
      } catch {
        // Ignore stop errors for non-source nodes or already-stopped oscillators
      }
      try {
        node.disconnect?.();
      } catch {
        // Ignore disconnect errors
      }
    }
  }
}
