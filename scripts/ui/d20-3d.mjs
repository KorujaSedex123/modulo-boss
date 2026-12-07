/**
 * @fileoverview Zero-dependency perspective-projected 3D Icosahedron (d20) Canvas renderer.
 * Pure ES module; safe to import in headless Node environments without DOM/window.
 */

const PHI = (1 + Math.sqrt(5)) / 2;

function vecNormalize(v) {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function vecSub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function vecDot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function vecCross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}

function mat3ToQuat(m) {
  // m is row-major [[m00,m01,m02],[m10,m11,m12],[m20,m21,m22]]
  const m00 = m[0][0], m01 = m[0][1], m02 = m[0][2];
  const m10 = m[1][0], m11 = m[1][1], m12 = m[1][2];
  const m20 = m[2][0], m21 = m[2][1], m22 = m[2][2];
  const trace = m00 + m11 + m22;
  let w, x, y, z;

  if (trace > 0) {
    const s = Math.sqrt(trace + 1.0) * 2;
    w = 0.25 * s;
    x = (m21 - m12) / s;
    y = (m02 - m20) / s;
    z = (m10 - m01) / s;
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1.0 + m00 - m11 - m22) * 2;
    w = (m21 - m12) / s;
    x = 0.25 * s;
    y = (m01 + m10) / s;
    z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = Math.sqrt(1.0 + m11 - m00 - m22) * 2;
    w = (m02 - m20) / s;
    x = (m01 + m10) / s;
    y = 0.25 * s;
    z = (m12 + m21) / s;
  } else {
    const s = Math.sqrt(1.0 + m22 - m00 - m11) * 2;
    w = (m10 - m01) / s;
    x = (m02 + m20) / s;
    y = (m12 + m21) / s;
    z = 0.25 * s;
  }
  const len = Math.hypot(w, x, y, z) || 1;
  return [w / len, x / len, y / len, z / len];
}

function quatToMat3(q) {
  const [w, x, y, z] = q;
  const xx = x * x, yy = y * y, zz = z * z;
  const xy = x * y, xz = x * z, yz = y * z;
  const wx = w * x, wy = w * y, wz = w * z;
  return [
    [1 - 2 * (yy + zz), 2 * (xy - wz), 2 * (xz + wy)],
    [2 * (xy + wz), 1 - 2 * (xx + zz), 2 * (yz - wx)],
    [2 * (xz - wy), 2 * (yz + wx), 1 - 2 * (xx + yy)]
  ];
}

function quatNormalize(q) {
  const len = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / len, q[1] / len, q[2] / len, q[3] / len];
}

function quatMul(a, b) {
  return [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]
  ];
}

function quatFromAxisAngle(axis, angle) {
  const [ax, ay, az] = vecNormalize(axis);
  const half = angle * 0.5;
  const s = Math.sin(half);
  return [Math.cos(half), ax * s, ay * s, az * s];
}

function quatSlerp(a, b, t) {
  let bx = b[1], by = b[2], bz = b[3], bw = b[0];
  let cosHalf = a[0] * bw + a[1] * bx + a[2] * by + a[3] * bz;
  if (cosHalf < 0) {
    bw = -bw;
    bx = -bx;
    by = -by;
    bz = -bz;
    cosHalf = -cosHalf;
  }
  if (cosHalf >= 0.9995) {
    return quatNormalize([
      a[0] + (bw - a[0]) * t,
      a[1] + (bx - a[1]) * t,
      a[2] + (by - a[2]) * t,
      a[3] + (bz - a[3]) * t
    ]);
  }
  const halfTheta = Math.acos(Math.min(1, Math.max(-1, cosHalf)));
  const sinHalf = Math.sqrt(1 - cosHalf * cosHalf);
  const ratioA = Math.sin((1 - t) * halfTheta) / sinHalf;
  const ratioB = Math.sin(t * halfTheta) / sinHalf;
  return [
    a[0] * ratioA + bw * ratioB,
    a[1] * ratioA + bx * ratioB,
    a[2] * ratioA + by * ratioB,
    a[3] * ratioA + bz * ratioB
  ];
}

export function applyMat3(m, v) {
  return [
    m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
    m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
    m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2]
  ];
}

function parseColorToRgb(colorStr, fallback = [245, 158, 11]) {
  if (!colorStr || typeof colorStr !== "string") return fallback;
  const c = colorStr.trim();
  const hexMatch = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hexMatch) {
    let hex = hexMatch[1];
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16)
    ];
  }
  const rgbMatch = c.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  return fallback;
}

function mixRgb(a, b, t) {
  const clamped = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * clamped),
    Math.round(a[1] + (b[1] - a[1]) * clamped),
    Math.round(a[2] + (b[2] - a[2]) * clamped)
  ];
}

function clampVec2Magnitude(vec, maxMag = 1.6) {
  const mag = Math.hypot(vec[0], vec[1]);
  if (!Number.isFinite(mag) || mag === 0) return [0, 0];
  if (mag <= maxMag) return vec;
  const scale = maxMag / mag;
  return [vec[0] * scale, vec[1] * scale];
}

/**
 * Build unit icosahedron geometry with outward-wound faces, opposing d20 numbering (sum=21),
 * true on-plane centroids, orthonormal tangent bases, and per-face target quaternions.
 */
export function buildIcosahedronGeometry() {
  const rawVertices = [
    [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
    [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
    [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]
  ];
  const vertices = rawVertices.map(vecNormalize);

  const rawTriangles = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
  ];

  const baseFaces = rawTriangles.map((tri) => {
    let [a, b, c] = tri;
    const va = vertices[a];
    const vb = vertices[b];
    const vc = vertices[c];
    const centroid = [
      (va[0] + vb[0] + vc[0]) / 3,
      (va[1] + vb[1] + vc[1]) / 3,
      (va[2] + vb[2] + vc[2]) / 3
    ];
    const center = vecNormalize(centroid);
    let normal = vecNormalize(vecCross(vecSub(vb, va), vecSub(vc, va)));
    if (vecDot(normal, center) < 0) {
      [b, c] = [c, b];
      normal = vecNormalize(vecCross(vecSub(vertices[b], va), vecSub(vertices[c], va)));
    }
    return { indices: [a, b, c], centroid, center, normal };
  });

  // Pair opposing faces so opposite sides always sum to 21 (standard d20 layout).
  const paired = new Array(baseFaces.length).fill(false);
  const numbers = new Array(baseFaces.length).fill(0);
  let highVal = 20;
  for (let i = 0; i < baseFaces.length; i++) {
    if (paired[i]) continue;
    let bestOpp = -1;
    let lowestDot = Infinity;
    for (let j = i + 1; j < baseFaces.length; j++) {
      if (paired[j]) continue;
      const d = vecDot(baseFaces[i].normal, baseFaces[j].normal);
      if (d < lowestDot) {
        lowestDot = d;
        bestOpp = j;
      }
    }
    paired[i] = true;
    paired[bestOpp] = true;
    numbers[i] = highVal;
    numbers[bestOpp] = 21 - highVal;
    highVal -= 1;
  }

  const faces = baseFaces.map((face, idx) => {
    const rowZ = face.normal;
    const rawUp = vecSub(vertices[face.indices[0]], face.centroid);
    const proj = vecDot(rawUp, rowZ);
    const rowY = vecNormalize([
      rawUp[0] - rowZ[0] * proj,
      rawUp[1] - rowZ[1] * proj,
      rawUp[2] - rowZ[2] * proj
    ]);
    const rowX = vecNormalize(vecCross(rowY, rowZ));
    const targetMatrix = [rowX, rowY, rowZ];
    const targetQuat = mat3ToQuat(targetMatrix);

    return {
      indices: face.indices,
      number: numbers[idx],
      centroid: face.centroid,
      center: face.center,
      normal: face.normal,
      rightTangent: rowX,
      upTangent: rowY,
      targetMatrix,
      targetQuat
    };
  });

  const faceByNumber = new Map();
  for (const f of faces) {
    faceByNumber.set(f.number, f);
  }

  return { vertices, faces, faceByNumber };
}

/**
 * Interactive perspective-projected 3D Icosahedron (d20) canvas widget.
 */
export class Dice3DCanvas {
  constructor(containerEl, { size = 176, photosensitive = false } = {}) {
    this._container = containerEl ?? null;
    this._size = Math.max(96, Number(size) || 176);
    this._photosensitive = Boolean(photosensitive);
    this._geometry = buildIcosahedronGeometry();
    this._canvas = null;
    this._ctx = null;
    this._rafId = null;
    this._destroyed = false;

    const face20 = this._geometry.faceByNumber.get(20);
    const initialQuat = face20 ? [...face20.targetQuat] : [1, 0, 0, 0];
    this._quat = [...initialQuat];
    this._settledTargetQuat = [...initialQuat];
    this._settled = false;
    this._manualInspect = false;
    this._currentFace = 20;
    this._displayOverride = "d20";
    this._highlightType = null; // "crit" | "fumble" | null
    this._highlightUntil = 0;
    this._landingAt = 0;

    this._anim = null;
    this._lastFrameTime = 0;
    this._colors = {
      accent: [245, 158, 11],
      accent2: [251, 191, 36],
      panelAlt: [30, 22, 34],
      borderStrong: [245, 158, 11],
      text: [252, 246, 238]
    };

    if (typeof document !== "undefined" && this._container && typeof this._container.appendChild === "function") {
      this._initCanvas();
      this.refreshTheme();
      this._draw();
      if (!this._photosensitive) {
        this._startLoop();
      }
    }
  }

  _initCanvas() {
    const canvas = document.createElement("canvas");
    canvas.className = "boss-encounter-d20-canvas";
    canvas.width = this._size;
    canvas.height = this._size;
    canvas.style.width = `${this._size}px`;
    canvas.style.height = `${this._size}px`;
    canvas.setAttribute("aria-hidden", "true");
    this._container.appendChild(canvas);
    this._canvas = canvas;
    this._ctx = canvas.getContext?.("2d") ?? null;
    this._resizeDpr();
  }

  _resizeDpr() {
    if (!this._canvas) return;
    const dpr = Math.min(2.5, Math.max(1, Number(globalThis.window?.devicePixelRatio) || 1));
    const targetPx = Math.round(this._size * dpr);
    if (this._canvas.width !== targetPx || this._canvas.height !== targetPx) {
      this._canvas.width = targetPx;
      this._canvas.height = targetPx;
    }
    if (this._ctx && typeof this._ctx.setTransform === "function") {
      this._ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  refreshTheme() {
    if (!this._container || typeof globalThis.getComputedStyle !== "function") return;
    try {
      const cs = globalThis.getComputedStyle(this._container);
      this._colors.accent = parseColorToRgb(cs.getPropertyValue("--be-accent"), this._colors.accent);
      this._colors.accent2 = parseColorToRgb(cs.getPropertyValue("--be-accent-2"), this._colors.accent);
      this._colors.panelAlt = parseColorToRgb(cs.getPropertyValue("--be-bg-panel-alt"), [28, 22, 32]);
      this._colors.borderStrong = parseColorToRgb(cs.getPropertyValue("--be-border-strong"), this._colors.accent);
      this._colors.text = parseColorToRgb(cs.getPropertyValue("--be-text"), [252, 246, 238]);
    } catch {
      // Keep default palette
    }
    this._draw();
  }

  setPhotosensitive(flag) {
    const next = Boolean(flag);
    if (next === this._photosensitive) return;
    this._photosensitive = next;
    if (next) {
      this._stopLoop();
      this._anim = null;
      const target = this._geometry.faceByNumber.get(this._currentFace);
      if (target) {
        this._quat = [...target.targetQuat];
        this._settledTargetQuat = [...target.targetQuat];
      }
      this._draw();
    } else if (this._canvas && !this._destroyed) {
      this._startLoop();
    }
  }

  setFace(faceNumber, { labelOverride = null } = {}) {
    const clamped = this._clampFace(faceNumber);
    this._currentFace = clamped;
    this._displayOverride = labelOverride;
    this._anim = null;
    this._settled = true;
    this._manualInspect = false;
    const target = this._geometry.faceByNumber.get(clamped);
    if (target) {
      this._settledTargetQuat = [...target.targetQuat];
      this._quat = [...target.targetQuat];
    }
    this._draw();
  }

  /**
   * Rotate the die interactively from pointer drag deltas (dx, dy) and pause drift while inspecting.
   */
  rotateByDrag(dx = 0, dy = 0) {
    if (this._destroyed) return;
    const yaw = (Number(dx) || 0) * 0.012;
    const pitch = (Number(dy) || 0) * 0.012;
    if (yaw === 0 && pitch === 0) return;
    const qYaw = quatFromAxisAngle([0, 1, 0], yaw);
    const qPitch = quatFromAxisAngle([1, 0, 0], pitch);
    this._quat = quatNormalize(quatMul(qYaw, quatMul(qPitch, this._quat)));
    this._manualInspect = true;
    this._draw();
  }

  /**
   * Launch an immediate tumble before the exact server/Foundry result arrives.
   */
  startPreRoll() {
    if (this._destroyed) return;
    this._displayOverride = null;
    this._highlightType = null;
    this._settled = false;
    this._manualInspect = false;
    this._landingAt = 0;
    if (this._photosensitive) {
      this._draw();
      return;
    }
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    this._anim = {
      type: "preroll",
      startTime: now,
      axis: vecNormalize([0.75 + Math.random() * 0.4, 0.9 + Math.random() * 0.4, 0.35]),
      speed: 11.5
    };
    this._startLoop();
  }

  /**
   * Tumble in 3D and land cleanly facing `targetFace` (1..20).
   */
  rollTo(targetFace, { durationMs = 950, isCrit = false, isFumble = false, labelOverride = null } = {}) {
    if (this._destroyed) return;
    const clamped = this._clampFace(targetFace);
    this._currentFace = clamped;
    this._displayOverride = labelOverride;
    const face = this._geometry.faceByNumber.get(clamped);
    const targetQuat = face ? [...face.targetQuat] : [1, 0, 0, 0];
    this._settledTargetQuat = [...targetQuat];
    this._manualInspect = false;

    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (isCrit || clamped === 20) {
      this._highlightType = "crit";
      this._highlightUntil = now + durationMs + 2200;
    } else if (isFumble || clamped === 1) {
      this._highlightType = "fumble";
      this._highlightUntil = now + durationMs + 2200;
    } else {
      this._highlightType = null;
      this._highlightUntil = 0;
    }

    if (this._photosensitive) {
      this._quat = [...targetQuat];
      this._anim = null;
      this._settled = true;
      this._landingAt = now;
      this._draw(now);
      return;
    }

    this._settled = false;
    this._landingAt = 0;
    const randomAxis = vecNormalize([
      (Math.random() - 0.5) * 1.4 || 0.8,
      (Math.random() - 0.5) * 1.4 || 0.6,
      (Math.random() - 0.5) * 0.8 || 0.3
    ]);
    this._anim = {
      type: "rollTo",
      startTime: now,
      durationMs: Math.max(280, Number(durationMs) || 950),
      startQuat: [...this._quat],
      targetQuat,
      spinAxis: randomAxis,
      spinTurns: 2.35
    };
    this._startLoop();
  }

  _clampFace(num) {
    const n = Math.round(Number(num));
    if (!Number.isFinite(n)) return 20;
    return Math.max(1, Math.min(20, n));
  }

  _startLoop() {
    if (this._destroyed || this._rafId !== null || typeof globalThis.requestAnimationFrame !== "function") return;
    this._lastFrameTime = typeof performance !== "undefined" ? performance.now() : Date.now();
    const tick = (now) => {
      if (this._destroyed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this._lastFrameTime) / 1000));
      this._lastFrameTime = now;
      this._step(now, dt);
      this._draw(now);
      if (!this._photosensitive || this._anim) {
        this._rafId = globalThis.requestAnimationFrame(tick);
      } else {
        this._rafId = null;
      }
    };
    this._rafId = globalThis.requestAnimationFrame(tick);
  }

  _stopLoop() {
    if (this._rafId !== null && typeof globalThis.cancelAnimationFrame === "function") {
      globalThis.cancelAnimationFrame(this._rafId);
    }
    this._rafId = null;
  }

  _step(now, dt) {
    if (!this._anim) {
      if (this._manualInspect) {
        return;
      }
      if (this._settled) {
        if (this._photosensitive) {
          this._quat = [...this._settledTargetQuat];
        } else {
          // Lock onto targetQuat with a gentle ±4.5° floating sway so the rolled face stays front-and-center
          const maxRad = (4.5 * Math.PI) / 180;
          const swayX = Math.sin(now * 0.00145) * (maxRad * 0.78);
          const swayY = Math.cos(now * 0.00115) * (maxRad * 0.78);
          const swayQ = quatMul(
            quatFromAxisAngle([0, 1, 0], swayY),
            quatFromAxisAngle([1, 0, 0], swayX)
          );
          this._quat = quatNormalize(quatMul(swayQ, this._settledTargetQuat));
        }
        return;
      }

      if (!this._photosensitive) {
        // Gentle idle spin before the first roll
        const idleAxis = vecNormalize([0.28, 0.92, 0.16]);
        const dq = quatFromAxisAngle(idleAxis, dt * 0.52);
        this._quat = quatNormalize(quatMul(dq, this._quat));
      }
      return;
    }

    if (this._anim.type === "preroll") {
      const dq = quatFromAxisAngle(this._anim.axis, dt * this._anim.speed);
      this._quat = quatNormalize(quatMul(dq, this._quat));
      return;
    }

    if (this._anim.type === "rollTo") {
      const elapsed = now - this._anim.startTime;
      const rawT = Math.min(1, Math.max(0, elapsed / this._anim.durationMs));
      if (rawT >= 1) {
        this._quat = [...this._anim.targetQuat];
        this._settledTargetQuat = [...this._anim.targetQuat];
        this._settled = true;
        this._landingAt = now;
        this._anim = null;
        return;
      }
      // Cubic ease-out slerp combined with decaying extra spin so it tumbles convincingly then locks flat
      const eased = 1 - Math.pow(1 - rawT, 3);
      const baseQ = quatSlerp(this._anim.startQuat, this._anim.targetQuat, eased);
      const remainingAngle = (1 - eased) * Math.PI * 2 * this._anim.spinTurns;
      const spinQ = quatFromAxisAngle(this._anim.spinAxis, remainingAngle);
      this._quat = quatNormalize(quatMul(spinQ, baseQ));
    }
  }

  _project3D(v, cx, cy, radius, camDist) {
    const persp = camDist / (camDist - v[2]);
    return [
      cx + v[0] * radius * persp,
      cy - v[1] * radius * persp,
      v[2],
      persp
    ];
  }

  _drawDropShadow(ctx, s, cx, cy, radius, now) {
    const swayY = !this._photosensitive && !this._anim
      ? Math.sin(now * 0.0022) * 1.5
      : 0;
    const shadowY = cy + radius * 1.03 + swayY * 0.4;
    const rx = radius * 0.72;
    const ry = radius * 0.19;

    ctx.save();
    ctx.translate(cx, shadowY);
    ctx.scale(1, ry / rx);
    const grad = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
    grad.addColorStop(0, "rgba(0, 0, 0, 0.56)");
    grad.addColorStop(0.6, "rgba(0, 0, 0, 0.24)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawLandingBurst(ctx, cx, cy, radius, now, isCritActive, isFumbleActive) {
    if (this._photosensitive || !this._landingAt) return;
    const elapsed = now - this._landingAt;
    const burstMs = 680;
    if (elapsed < 0 || elapsed > burstMs) return;

    const p = elapsed / burstMs;
    const ease = 1 - Math.pow(1 - p, 2);
    const alpha = (1 - p) * 0.85;
    const ringRgb = isCritActive
      ? [254, 240, 138]
      : isFumbleActive
        ? [248, 113, 113]
        : this._colors.accent;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius * (0.9 + ease * 0.48), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${ringRgb[0]}, ${ringRgb[1]}, ${ringRgb[2]}, ${(alpha * 0.65).toFixed(3)})`;
    ctx.lineWidth = Math.max(1, 2.6 * (1 - p));
    ctx.stroke();

    // 8 subtle radial sparks
    for (let i = 0; i < 8; i++) {
      const theta = (i / 8) * Math.PI * 2 + 0.2;
      const r0 = radius * (0.94 + ease * 0.25);
      const r1 = radius * (1.02 + ease * 0.42);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(theta) * r0, cy + Math.sin(theta) * r0);
      ctx.lineTo(cx + Math.cos(theta) * r1, cy + Math.sin(theta) * r1);
      ctx.strokeStyle = `rgba(${ringRgb[0]}, ${ringRgb[1]}, ${ringRgb[2]}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.stroke();
    }
    ctx.restore();
  }

  _draw(now = typeof performance !== "undefined" ? performance.now() : Date.now()) {
    const ctx = this._ctx;
    if (!ctx) return;

    this._resizeDpr();
    const s = this._size;
    const cx = s * 0.5;
    const floatOffsetY = !this._photosensitive && !this._anim
      ? Math.sin(now * 0.0022) * 2.2
      : 0;
    const cy = s * 0.48 + floatOffsetY;
    const radius = s * 0.36;
    const camDist = 3.25;

    ctx.clearRect(0, 0, s, s);

    this._drawDropShadow(ctx, s, cx, s * 0.48, radius, now);

    const rot = quatToMat3(this._quat);
    const rotatedVerts = this._geometry.vertices.map((v) => applyMat3(rot, v));
    const projectedVerts = rotatedVerts.map((v) => this._project3D(v, cx, cy, radius, camDist));

    const lightDir = vecNormalize([0.46, 0.72, 0.52]);
    const rimDir = vecNormalize([-0.62, -0.44, 0.46]);

    const visibleFaces = [];
    for (const face of this._geometry.faces) {
      const rNormal = applyMat3(rot, face.normal);
      if (rNormal[2] <= -0.06) continue;
      const rCentroid = applyMat3(rot, face.centroid);
      const rRight = applyMat3(rot, face.rightTangent);
      const rUp = applyMat3(rot, face.upTangent);
      visibleFaces.push({ face, rNormal, rCentroid, rRight, rUp });
    }

    // Painter's algorithm: farthest first using true 3D centroid depth
    visibleFaces.sort((a, b) => a.rCentroid[2] - b.rCentroid[2]);

    const isCritActive = this._highlightType === "crit" && now < this._highlightUntil;
    const isFumbleActive = this._highlightType === "fumble" && now < this._highlightUntil;

    for (const item of visibleFaces) {
      const { face, rNormal, rCentroid, rRight, rUp } = item;
      const [ia, ib, ic] = face.indices;
      const pa = projectedVerts[ia];
      const pb = projectedVerts[ib];
      const pc = projectedVerts[ic];

      const diffuse = Math.max(0, vecDot(rNormal, lightDir));
      const rim = Math.max(0, vecDot(rNormal, rimDir));
      const spec = Math.pow(Math.max(0, rNormal[2]), 5);

      const baseDark = this._colors.panelAlt;
      const accent = this._colors.accent;
      const accent2 = this._colors.accent2;

      let fillRgb = mixRgb(baseDark, accent, 0.14 + diffuse * 0.42);
      fillRgb = mixRgb(fillRgb, accent2, rim * 0.2 + spec * 0.26);

      const isLandedFront = !this._anim && this._settled && face.number === this._currentFace;
      if (isLandedFront && isCritActive) {
        fillRgb = mixRgb(fillRgb, [250, 204, 21], 0.34);
      } else if (isLandedFront && isFumbleActive) {
        fillRgb = mixRgb(fillRgb, [239, 68, 68], 0.34);
      }

      const hiRgb = mixRgb(fillRgb, [255, 255, 255], 0.18 + spec * 0.2);
      const loRgb = mixRgb(fillRgb, [6, 5, 10], 0.42);

      // 2D projected triangle centroid (guaranteed strictly inside the facet)
      const tx = (pa[0] + pb[0] + pc[0]) / 3;
      const ty = (pa[1] + pb[1] + pc[1]) / 3;

      ctx.beginPath();
      ctx.moveTo(pa[0], pa[1]);
      ctx.lineTo(pb[0], pb[1]);
      ctx.lineTo(pc[0], pc[1]);
      ctx.closePath();

      // Faceted metallic/gemstone gradient fill
      const facetGrad = ctx.createLinearGradient(
        tx - radius * 0.32,
        ty - radius * 0.35,
        tx + radius * 0.32,
        ty + radius * 0.38
      );
      facetGrad.addColorStop(0, `rgba(${hiRgb[0]}, ${hiRgb[1]}, ${hiRgb[2]}, 0.98)`);
      facetGrad.addColorStop(0.55, `rgba(${fillRgb[0]}, ${fillRgb[1]}, ${fillRgb[2]}, 0.97)`);
      facetGrad.addColorStop(1, `rgba(${loRgb[0]}, ${loRgb[1]}, ${loRgb[2]}, 0.98)`);
      ctx.fillStyle = facetGrad;
      ctx.fill();

      // Dark beveled border
      ctx.strokeStyle = "rgba(8, 6, 12, 0.65)";
      ctx.lineWidth = isLandedFront ? 3.0 : 2.1;
      ctx.lineJoin = "round";
      ctx.stroke();

      // Crisp metallic/glowing outer edge
      const edgeAlpha = isLandedFront ? 0.96 : 0.35 + Math.max(0, rNormal[2]) * 0.55;
      const edgeRgb = isLandedFront && isCritActive
        ? [254, 240, 138]
        : isLandedFront && isFumbleActive
          ? [252, 165, 165]
          : isLandedFront
            ? mixRgb(this._colors.accent, [255, 255, 255], 0.35)
            : this._colors.accent2;
      ctx.strokeStyle = `rgba(${edgeRgb[0]}, ${edgeRgb[1]}, ${edgeRgb[2]}, ${edgeAlpha.toFixed(2)})`;
      ctx.lineWidth = isLandedFront ? 1.85 : 1.05;
      ctx.stroke();

      // Inner bevel sheen on settled front face
      if (isLandedFront) {
        ctx.save();
        ctx.clip();
        ctx.beginPath();
        const shrink = 0.86;
        ctx.moveTo(tx + (pa[0] - tx) * shrink, ty + (pa[1] - ty) * shrink);
        ctx.lineTo(tx + (pb[0] - tx) * shrink, ty + (pb[1] - ty) * shrink);
        ctx.lineTo(tx + (pc[0] - tx) * shrink, ty + (pc[1] - ty) * shrink);
        ctx.closePath();
        ctx.strokeStyle = `rgba(${edgeRgb[0]}, ${edgeRgb[1]}, ${edgeRgb[2]}, 0.34)`;
        ctx.lineWidth = 1.0;
        ctx.stroke();
        ctx.restore();
      }

      // Render 3D perspective-mapped numeral clipped strictly inside its projected triangle
      if (rNormal[2] > 0.16) {
        const label =
          isLandedFront && this._displayOverride
            ? String(this._displayOverride)
            : String(face.number);

        const eps = 0.05;
        const pC = this._project3D(rCentroid, cx, cy, radius, camDist);
        const pR = this._project3D(
          [rCentroid[0] + eps * rRight[0], rCentroid[1] + eps * rRight[1], rCentroid[2] + eps * rRight[2]],
          cx, cy, radius, camDist
        );
        const pU = this._project3D(
          [rCentroid[0] + eps * rUp[0], rCentroid[1] + eps * rUp[1], rCentroid[2] + eps * rUp[2]],
          cx, cy, radius, camDist
        );

        const baseScale = eps * radius * pC[3];
        if (baseScale > 0.001) {
          const right2D = clampVec2Magnitude([(pR[0] - pC[0]) / baseScale, (pR[1] - pC[1]) / baseScale], 1.4);
          const up2D = clampVec2Magnitude([(pU[0] - pC[0]) / baseScale, (pU[1] - pC[1]) / baseScale], 1.4);

          const textAlpha = Math.min(1, Math.max(0, (rNormal[2] - 0.16) / 0.45));
          const fontPx = label.length > 2 ? Math.round(s * 0.1) : Math.round(s * 0.138);

          ctx.save();
          // Strict clip to the projected triangle so numbers NEVER bleed or float outside facets
          ctx.beginPath();
          ctx.moveTo(pa[0], pa[1]);
          ctx.lineTo(pb[0], pb[1]);
          ctx.lineTo(pc[0], pc[1]);
          ctx.closePath();
          ctx.clip();

          // Map text (+x right, +y down) onto projected facet plane (+right2D, -up2D) centered at (tx, ty)
          ctx.transform(right2D[0], right2D[1], -up2D[0], -up2D[1], tx, ty);

          ctx.font = `800 ${fontPx}px "Cinzel", "Signika", Georgia, serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.lineJoin = "round";

          // Engraved dark outline stroke
          ctx.strokeStyle = `rgba(8, 6, 12, ${(textAlpha * 0.92).toFixed(2)})`;
          ctx.lineWidth = Math.max(2.2, fontPx * 0.16);
          ctx.strokeText(label, 0, 1);

          // High-contrast fill + crit/fumble glow
          const txt = this._colors.text;
          if (isLandedFront && isCritActive) {
            ctx.shadowColor = "rgba(250, 204, 21, 0.95)";
            ctx.shadowBlur = 10;
            ctx.fillStyle = `rgba(254, 243, 199, ${textAlpha.toFixed(2)})`;
          } else if (isLandedFront && isFumbleActive) {
            ctx.shadowColor = "rgba(239, 68, 68, 0.95)";
            ctx.shadowBlur = 10;
            ctx.fillStyle = `rgba(254, 202, 202, ${textAlpha.toFixed(2)})`;
          } else {
            ctx.shadowColor = "rgba(0, 0, 0, 0.78)";
            ctx.shadowBlur = 3;
            ctx.fillStyle = `rgba(${txt[0]}, ${txt[1]}, ${txt[2]}, ${textAlpha.toFixed(2)})`;
          }
          ctx.fillText(label, 0, 1);

          if (label === "6" || label === "9") {
            ctx.shadowBlur = 0;
            ctx.beginPath();
            ctx.moveTo(-fontPx * 0.26, fontPx * 0.46);
            ctx.lineTo(fontPx * 0.26, fontPx * 0.46);
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    }

    this._drawLandingBurst(ctx, cx, cy, radius, now, isCritActive, isFumbleActive);
  }

  destroy() {
    this._destroyed = true;
    this._stopLoop();
    if (this._canvas && typeof this._canvas.remove === "function") {
      this._canvas.remove();
    }
    this._canvas = null;
    this._ctx = null;
    this._container = null;
    this._anim = null;
  }
}
