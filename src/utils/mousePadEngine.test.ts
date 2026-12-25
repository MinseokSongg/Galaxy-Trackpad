import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OneEuroFilter2D,
  clampCursorPosition,
  classifyTapGesture,
  computeAppleTrackpadDelta,
  computeEdgeMotionVelocity,
  computeScrollDelta,
  generateRoomCode,
  isPalmContact,
  shouldSuppressLandingJitter,
  stepScrollMomentum,
  validateRoomCode,
} from './mousePadEngine.ts';

test('OneEuroFilter2D dampens stationary hover jitter while tracking fast flicks', () => {
  const filter = new OneEuroFilter2D(1.2, 0.04, 1.0);
  let t = 1000;
  filter.filter(100, 100, t);
  let maxDeviation = 0;
  for (let i = 1; i <= 12; i++) {
    t += 8;
    const jitter = i % 2 === 0 ? 1.8 : -1.8;
    const out = filter.filter(100 + jitter, 100 - jitter, t);
    maxDeviation = Math.max(maxDeviation, Math.abs(out.x - 100));
  }
  assert.ok(maxDeviation < 0.75);

  let fastOut = { x: 100, y: 100 };
  for (let i = 1; i <= 8; i++) {
    t += 8;
    fastOut = filter.filter(100 + i * 35, 100, t);
  }
  assert.ok(fastOut.x > 335);
});

test('shouldSuppressLandingJitter freezes micro-drift on contact and releases on drag', () => {
  assert.equal(shouldSuppressLandingJitter(30, 2.5), true);
  assert.equal(shouldSuppressLandingJitter(80, 5.9), true);
  assert.equal(shouldSuppressLandingJitter(45, 9.5), false);
  assert.equal(shouldSuppressLandingJitter(130, 2.0), false);
});

test('computeAppleTrackpadDelta damps slow aiming and accelerates fast flicks', () => {
  const slow = computeAppleTrackpadDelta(1, 0, 20, 1.6, true);
  const fast = computeAppleTrackpadDelta(36, 0, 16, 1.6, true);
  assert.ok(slow.mx < 1.6);
  assert.ok(fast.mx / 36 > (slow.mx / 1) * 2.5);
});

test('computeEdgeMotionVelocity stays zero in center and pushes at pad borders', () => {
  const center = computeEdgeMotionVelocity(0.5, 0.5);
  assert.equal(center.vxPxPerSec, 0);
  assert.equal(center.vyPxPerSec, 0);

  const leftEdge = computeEdgeMotionVelocity(0.02, 0.5);
  assert.ok(leftEdge.vxPxPerSec < -400);
  assert.equal(leftEdge.activeEdges.left, true);

  const bottomRight = computeEdgeMotionVelocity(0.99, 0.98);
  assert.ok(bottomRight.vxPxPerSec > 500);
  assert.ok(bottomRight.vyPxPerSec > 500);
});

test('stepScrollMomentum decays smoothly to zero', () => {
  let v = 900;
  let moved = 0;
  for (let i = 0; i < 80; i++) {
    const step = stepScrollMomentum(v, 16);
    v = step.nextVelocity;
    moved += step.dyPx;
    if (!step.active) break;
  }
  assert.ok(moved > 100);
  assert.equal(v, 0);
});

test('classifyTapGesture distinguishes left, double, right clicks and drags', () => {
  assert.equal(classifyTapGesture(90, 2, false, null, 1000), 'left_click');
  assert.equal(classifyTapGesture(110, 3, false, 1000, 1220), 'double_click');
  assert.equal(classifyTapGesture(120, 2, true, null, 2000), 'right_click');
  assert.equal(classifyTapGesture(100, 24, false, null, 2000), 'none');
});

test('computeScrollDelta and clampCursorPosition handle bounds cleanly', () => {
  const down = computeScrollDelta(10, 1.0, true);
  const up = computeScrollDelta(10, 1.0, false);
  assert.ok(down.wheelDelta > 0);
  assert.ok(up.wheelDelta < 0);
  assert.deepEqual(clampCursorPosition(-25, 1999, 2880, 1800), { x: 0, y: 1800 });
});

test('isPalmContact and room code helpers work accurately', () => {
  assert.equal(isPalmContact('pen', 80, 80, 42, true), false);
  assert.equal(isPalmContact('touch', 50, 50, 42, false), true);
  assert.equal(isPalmContact('touch', 14, 14, 42, true), true);

  const code = generateRoomCode();
  assert.equal(code.length, 6);
  assert.equal(validateRoomCode(code), true);
  assert.equal(validateRoomCode('123'), false);
});
