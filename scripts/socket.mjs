import { SOCKET_NAME } from "./constants.mjs";

export class BossSocket {
  constructor({ socketName = SOCKET_NAME } = {}) {
    this.socketName = socketName;
    this.handlers = new Map();
    this._bound = false;
    this._listener = (message) => this._dispatch(message);
  }

  init() {
    if (this._bound) return;
    const gameSocket = globalThis.game?.socket;
    if (gameSocket && typeof gameSocket.on === "function") {
      gameSocket.on(this.socketName, this._listener);
      this._bound = true;
    }
  }

  destroy() {
    const gameSocket = globalThis.game?.socket;
    if (this._bound && gameSocket && typeof gameSocket.off === "function") {
      gameSocket.off(this.socketName, this._listener);
    }
    this._bound = false;
    this.handlers.clear();
  }

  register(eventType, handler) {
    if (typeof handler !== "function") return () => {};
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, new Set());
    }
    this.handlers.get(eventType).add(handler);
    return () => this.off(eventType, handler);
  }

  on(eventType, handler) {
    return this.register(eventType, handler);
  }

  off(eventType, handler) {
    const set = this.handlers.get(eventType);
    if (set) {
      set.delete(handler);
    }
  }

  emit(eventType, payload = {}, { localEcho = false } = {}) {
    const envelope = {
      type: eventType,
      payload,
      senderId: globalThis.game?.user?.id ?? null,
      timestamp: Date.now()
    };

    const gameSocket = globalThis.game?.socket;
    if (gameSocket && typeof gameSocket.emit === "function") {
      gameSocket.emit(this.socketName, envelope);
    }

    if (localEcho) {
      this._dispatch(envelope);
    }
    return envelope;
  }

  emitAsGM(eventType, payload = {}, options = {}) {
    if (!globalThis.game?.user?.isGM) return null;
    return this.emit(eventType, payload, options);
  }

  emitToGM(eventType, payload = {}) {
    return this.emit(eventType, payload, { localEcho: Boolean(globalThis.game?.user?.isGM) });
  }

  async _dispatch(message) {
    if (!message || typeof message !== "object" || !message.type) return;
    const set = this.handlers.get(message.type);
    if (!set || set.size === 0) return;

    for (const handler of set) {
      try {
        await handler(message.payload ?? {}, message);
      } catch (err) {
        console.error(`[boss-encounter] Socket handler error for ${message.type}:`, err);
      }
    }
  }
}
