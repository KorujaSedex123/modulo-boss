import test from "node:test";
import assert from "node:assert/strict";

import { buildIcosahedronGeometry, applyMat3, Dice3DCanvas } from "../scripts/ui/d20-3d.mjs";

test("buildIcosahedronGeometry produces 12 unit vertices, 20 outward faces, on-plane centroids, orthonormal tangents, and unique 1..20 numbers summing to 21 on opposite sides", () => {
  const { vertices, faces, faceByNumber } = buildIcosahedronGeometry();

  assert.equal(vertices.length, 12);
  for (const v of vertices) {
    const len = Math.hypot(v[0], v[1], v[2]);
    assert.ok(Math.abs(len - 1) < 1e-6, `Vertex length should be 1, got ${len}`);
  }

  assert.equal(faces.length, 20);
  const seenNumbers = new Set();
  for (const face of faces) {
    assert.equal(face.indices.length, 3);
    seenNumbers.add(face.number);

    // Centroid must lie strictly on the triangle plane (length ~0.795 < 0.85)
    assert.ok(Array.isArray(face.centroid) && face.centroid.length === 3);
    const centroidLen = Math.hypot(face.centroid[0], face.centroid[1], face.centroid[2]);
    assert.ok(centroidLen > 0.7 && centroidLen < 0.85, `Centroid length should be < 0.85, got ${centroidLen}`);

    const [ia, ib, ic] = face.indices;
    const va = vertices[ia];
    const vb = vertices[ib];
    const vc = vertices[ic];
    const expectedCentroid = [
      (va[0] + vb[0] + vc[0]) / 3,
      (va[1] + vb[1] + vc[1]) / 3,
      (va[2] + vb[2] + vc[2]) / 3
    ];
    for (let k = 0; k < 3; k++) {
      assert.ok(Math.abs(face.centroid[k] - expectedCentroid[k]) < 1e-6);
    }

    // Outward winding check: dot(normal, center) > 0
    const dotOut =
      face.normal[0] * face.center[0] +
      face.normal[1] * face.center[1] +
      face.normal[2] * face.center[2];
    assert.ok(dotOut > 0.9, `Face ${face.number} should be outward wound (dot=${dotOut})`);

    // Target orientation matrix aligns rightTangent -> +X, upTangent -> +Y, normal -> +Z
    const rotatedRight = applyMat3(face.targetMatrix, face.rightTangent);
    assert.ok(Math.abs(rotatedRight[0] - 1) < 1e-6);
    assert.ok(Math.abs(rotatedRight[1]) < 1e-6);
    assert.ok(Math.abs(rotatedRight[2]) < 1e-6);

    const rotatedUp = applyMat3(face.targetMatrix, face.upTangent);
    assert.ok(Math.abs(rotatedUp[0]) < 1e-6);
    assert.ok(Math.abs(rotatedUp[1] - 1) < 1e-6);
    assert.ok(Math.abs(rotatedUp[2]) < 1e-6);

    const rotatedNormal = applyMat3(face.targetMatrix, face.normal);
    assert.ok(Math.abs(rotatedNormal[0]) < 1e-6);
    assert.ok(Math.abs(rotatedNormal[1]) < 1e-6);
    assert.ok(Math.abs(rotatedNormal[2] - 1) < 1e-6);
  }

  assert.equal(seenNumbers.size, 20);
  for (let n = 1; n <= 20; n++) {
    assert.ok(faceByNumber.has(n), `Missing face number ${n}`);
    const opp = faceByNumber.get(21 - n);
    const f = faceByNumber.get(n);
    const oppDot =
      f.normal[0] * opp.normal[0] +
      f.normal[1] * opp.normal[1] +
      f.normal[2] * opp.normal[2];
    assert.ok(oppDot < -0.99, `Face ${n} and ${21 - n} should be opposite (dot=${oppDot})`);
  }
});

test("Dice3DCanvas settles and stays locked around targetQuat after setFace and rollTo", () => {
  const { faceByNumber } = buildIcosahedronGeometry();
  const die = new Dice3DCanvas(null, { size: 176, photosensitive: false });

  assert.equal(die._settled, false);
  die.setFace(14);
  assert.equal(die._settled, true);

  const face14 = faceByNumber.get(14);
  const dotQuat = (a, b) => Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]);
  assert.ok(dotQuat(die._quat, face14.targetQuat) > 0.9999);

  // Even after many idle steps, settled die stays tightly locked around targetQuat (±4.5 deg sway)
  for (let t = 1000; t <= 10000; t += 500) {
    die._step(t, 0.016);
    assert.ok(
      dotQuat(die._quat, face14.targetQuat) > 0.995,
      `Settled die drifted too far at t=${t}: dot=${dotQuat(die._quat, face14.targetQuat)}`
    );
  }

  // rollTo completes into settled state and stays locked on rolled face
  die.startPreRoll();
  assert.equal(die._settled, false);
  die.rollTo(20, { durationMs: 300, isCrit: true });
  assert.equal(die._settled, false);

  const start = die._anim.startTime;
  die._step(start + 350, 0.016);
  assert.equal(die._settled, true);
  assert.equal(die._anim, null);

  const face20 = faceByNumber.get(20);
  assert.ok(dotQuat(die._quat, face20.targetQuat) > 0.9999);

  for (let t = start + 500; t <= start + 8000; t += 400) {
    die._step(t, 0.016);
    assert.ok(dotQuat(die._quat, face20.targetQuat) > 0.995);
  }

  die.setPhotosensitive(true);
  die._step(start + 9000, 0.016);
  assert.ok(dotQuat(die._quat, face20.targetQuat) > 0.99999);
  die.destroy();
});

test("Dice3DCanvas.rotateByDrag updates _quat cleanly as a unit quaternion and works headlessly", () => {
  const die = new Dice3DCanvas(null, { size: 176, photosensitive: false });
  die.setFace(12);
  const before = [...die._quat];

  assert.doesNotThrow(() => die.rotateByDrag(45, -30));
  assert.equal(die._manualInspect, true);

  const norm = Math.hypot(die._quat[0], die._quat[1], die._quat[2], die._quat[3]);
  assert.ok(Math.abs(norm - 1) < 1e-6, `Expected unit quaternion, got norm=${norm}`);
  const dot = Math.abs(
    before[0] * die._quat[0] +
    before[1] * die._quat[1] +
    before[2] * die._quat[2] +
    before[3] * die._quat[3]
  );
  assert.ok(dot < 0.99, "rotateByDrag should visibly change orientation");

  // While inspecting, _step does not drift orientation away
  const inspected = [...die._quat];
  die._step(5000, 0.016);
  for (let i = 0; i < 4; i++) {
    assert.ok(Math.abs(die._quat[i] - inspected[i]) < 1e-6);
  }

  // Zero delta is a clean no-op
  assert.doesNotThrow(() => die.rotateByDrag(0, 0));
  die.destroy();
});

test("Dice3DCanvas operates safely in headless Node without DOM", () => {
  const die = new Dice3DCanvas(null, { size: 176, photosensitive: false });
  assert.doesNotThrow(() => die.setFace(14));
  assert.doesNotThrow(() => die.startPreRoll());
  assert.doesNotThrow(() => die.rollTo(20, { isCrit: true }));
  assert.doesNotThrow(() => die.rotateByDrag(12, 8));
  assert.doesNotThrow(() => die.setPhotosensitive(true));
  assert.doesNotThrow(() => die.refreshTheme());
  assert.doesNotThrow(() => die.destroy());
});
