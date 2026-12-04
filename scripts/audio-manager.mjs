import { SETTINGS_KEYS } from "./constants.mjs";
import { getSetting } from "./settings.mjs";
import { BossSfxEngine } from "./fx/sfx-engine.mjs";

export class AudioManager {
  constructor({ baseVolume = 0.8 } = {}) {
    this.baseVolume = baseVolume;
    this.currentTrack = null;
    this.currentSrc = "";
    this.cueTracks = new Set();
    this.sfx = new BossSfxEngine();
  }

  getEffectiveVolume(trackVolume) {
    const base = Number.isFinite(Number(trackVolume)) ? Number(trackVolume) : this.baseVolume;
    const clientMult = Number(getSetting(SETTINGS_KEYS.CLIENT_AUDIO_MULTIPLIER, 1));
    const safeMult = Number.isFinite(clientMult) ? Math.max(0, Math.min(1, clientMult)) : 1;
    return Math.max(0, Math.min(1, base * safeMult));
  }

  setVolume(volume) {
    const num = Number(volume);
    if (Number.isFinite(num)) {
      this.baseVolume = Math.max(0, Math.min(1, num));
    }
    if (this.currentTrack && typeof this.currentTrack.fade === "function") {
      try {
        this.currentTrack.fade(this.getEffectiveVolume(), { duration: 150 });
      } catch {
        // Ignore if sound not ready
      }
    }
  }

  async _unlockAudio() {
    try {
      await globalThis.game?.audio?.unlock?.();
    } catch {
      // Ignore audio unlock errors
    }
  }

  async playTrack(src, { loop = true, volume, fadeMs = 800 } = {}) {
    if (!src || typeof src !== "string") return null;
    const AudioHelper = globalThis.foundry?.audio?.AudioHelper ?? globalThis.AudioHelper;
    if (!AudioHelper || typeof AudioHelper.play !== "function") return null;

    if (this.currentSrc === src && this.currentTrack) {
      return this.currentTrack;
    }

    await this._unlockAudio();
    await this.stopCurrentTrack({ fadeMs });

    try {
      const effectiveVolume = this.getEffectiveVolume(volume);
      const sound = await AudioHelper.play(
        {
          src,
          volume: effectiveVolume,
          loop: Boolean(loop),
          autoplay: true
        },
        false
      );
      this.currentTrack = sound ?? null;
      this.currentSrc = src;
      return this.currentTrack;
    } catch (err) {
      console.warn(`[boss-encounter] Failed to play track "${src}":`, err);
      return null;
    }
  }

  async playCue(src, { volume } = {}) {
    if (!src || typeof src !== "string") return null;
    const AudioHelper = globalThis.foundry?.audio?.AudioHelper ?? globalThis.AudioHelper;
    if (!AudioHelper || typeof AudioHelper.play !== "function") return null;

    await this._unlockAudio();

    try {
      const effectiveVolume = this.getEffectiveVolume(volume);
      const sound = await AudioHelper.play(
        {
          src,
          volume: effectiveVolume,
          loop: false,
          autoplay: true
        },
        false
      );
      if (sound) {
        this.cueTracks.add(sound);
        if (typeof sound.addEventListener === "function") {
          sound.addEventListener("end", () => this.cueTracks.delete(sound), { once: true });
        }
      }
      return sound ?? null;
    } catch (err) {
      console.warn(`[boss-encounter] Failed to play cue "${src}":`, err);
      return null;
    }
  }

  async playSfx(cueName, { customSrc = "", volume, style = "default", enableBuiltIn = true } = {}) {
    if (typeof customSrc === "string" && customSrc.trim()) {
      return this.playCue(customSrc.trim(), { volume });
    }
    if (enableBuiltIn !== false && this.sfx && typeof this.sfx.playSfx === "function") {
      return this.sfx.playSfx(cueName, {
        volume: this.getEffectiveVolume(volume),
        style
      });
    }
    return false;
  }

  async stopCurrentTrack({ fadeMs = 0 } = {}) {
    const track = this.currentTrack;
    this.currentTrack = null;
    this.currentSrc = "";
    if (!track) return;

    await this._stopSound(track, fadeMs);
  }

  async stopAll({ fadeMs = 0 } = {}) {
    this.sfx?.stopAll?.();
    await this.stopCurrentTrack({ fadeMs });
    const cues = Array.from(this.cueTracks);
    this.cueTracks.clear();
    await Promise.all(cues.map((sound) => this._stopSound(sound, fadeMs)));
  }

  async _stopSound(sound, fadeMs = 0) {
    if (!sound) return;
    try {
      if (fadeMs > 0 && typeof sound.fade === "function") {
        await sound.fade(0, { duration: fadeMs });
      }
      if (typeof sound.stop === "function") {
        await sound.stop();
      }
    } catch {
      // Ignore cleanup errors on already-stopped Foundry Sound instances
    }
  }
}
