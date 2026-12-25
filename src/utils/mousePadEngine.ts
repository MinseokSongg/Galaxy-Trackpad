export interface RelativeMoveResult {
  mx: number;
  my: number;
  speedPxPerMs: number;
}

export class OneEuroFilter1D {
  private minCutoff: number;
  private beta: number;
  private dCutoff: number;
  private xPrev: number | null = null;
  private dxPrev = 0;
  private tPrevMs: number | null = null;

  constructor(minCutoff = 1.2, beta = 0.04, dCutoff = 1.0) {
    this.minCutoff = Math.max(0.05, minCutoff);
    this.beta = Math.max(0, beta);
    this.dCutoff = Math.max(0.05, dCutoff);
  }

  private alpha(cutoffHz: number, dtSec: number): number {
    const tau = 1.0 / (2.0 * Math.PI * cutoffHz);
    return 1.0 / (1.0 + tau / dtSec);
  }

  filter(value: number, timestampMs: number): number {
    if (!Number.isFinite(value)) return this.xPrev ?? 0;
    if (this.xPrev === null || this.tPrevMs === null) {
      this.xPrev = value;
      this.dxPrev = 0;
      this.tPrevMs = timestampMs;
      return value;
    }

    const dtSec = Math.max(1, timestampMs - this.tPrevMs) / 1000.0;
    this.tPrevMs = timestampMs;

    const dx = (value - this.xPrev) / dtSec;
    const aD = this.alpha(this.dCutoff, dtSec);
    const dxHat = aD * dx + (1 - aD) * this.dxPrev;
    this.dxPrev = dxHat;

    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const a = this.alpha(cutoff, dtSec);
    const xHat = a * value + (1 - a) * this.xPrev;
    this.xPrev = xHat;
    return xHat;
  }

  reset(): void {
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrevMs = null;
  }
}

export class OneEuroFilter2D {
  private fx: OneEuroFilter1D;
  private fy: OneEuroFilter1D;

  constructor(minCutoff = 1.2, beta = 0.04, dCutoff = 1.0) {
    this.fx = new OneEuroFilter1D(minCutoff, beta, dCutoff);
    this.fy = new OneEuroFilter1D(minCutoff, beta, dCutoff);
  }

  filter(x: number, y: number, timestampMs: number): { x: number; y: number } {
    return {
      x: this.fx.filter(x, timestampMs),
      y: this.fy.filter(y, timestampMs),
    };
  }

  reset(): void {
    this.fx.reset();
    this.fy.reset();
  }
}

export function shouldSuppressLandingJitter(
  elapsedSinceDownMs: number,
  cumulativeMovePx: number,
  freezeWindowMs = 95,
  maxLandingDriftPx = 6
): boolean {
  return elapsedSinceDownMs <= freezeWindowMs && cumulativeMovePx <= maxLandingDriftPx;
}

export interface EdgeMotionResult {
  vxPxPerSec: number;
  vyPxPerSec: number;
  activeEdges: {
    left: boolean;
    right: boolean;
    top: boolean;
    bottom: boolean;
  };
}

export function computeAppleTrackpadDelta(
  dx: number,
  dy: number,
  dtMs: number,
  sensitivity = 1.6,
  accelerationEnabled = true
): RelativeMoveResult {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) {
    return { mx: 0, my: 0, speedPxPerMs: 0 };
  }
  const safeDt = Math.max(1, Number.isFinite(dtMs) ? dtMs : 16);
  const safeSens = Math.min(5.0, Math.max(0.3, Number.isFinite(sensitivity) ? sensitivity : 1.6));
  const speedPxPerMs = Math.hypot(dx, dy) / safeDt;

  let gain = 1.0;
  if (accelerationEnabled) {
    if (speedPxPerMs < 0.15) {
      gain = 0.6 + (speedPxPerMs / 0.15) * 0.35;
    } else if (speedPxPerMs < 0.85) {
      gain = 0.95 + Math.pow((speedPxPerMs - 0.15) / 0.7, 1.25) * 1.3;
    } else {
      gain = Math.min(4.2, 2.25 + Math.pow(speedPxPerMs - 0.85, 0.85) * 1.45);
    }
  }

  const scale = safeSens * gain;
  return { mx: dx * scale, my: dy * scale, speedPxPerMs };
}

export function computeEdgeMotionVelocity(
  normX: number,
  normY: number,
  marginRatio = 0.11,
  maxPxPerSec = 780
): EdgeMotionResult {
  const safeMargin = Math.min(0.3, Math.max(0.03, marginRatio));
  const cx = Math.min(1, Math.max(0, Number.isFinite(normX) ? normX : 0.5));
  const cy = Math.min(1, Math.max(0, Number.isFinite(normY) ? normY : 0.5));

  let vx = 0;
  let vy = 0;
  const activeEdges = { left: false, right: false, top: false, bottom: false };

  if (cx < safeMargin) {
    const depth = (safeMargin - cx) / safeMargin;
    vx = -maxPxPerSec * (0.28 + 0.72 * depth * depth);
    activeEdges.left = true;
  } else if (cx > 1 - safeMargin) {
    const depth = (cx - (1 - safeMargin)) / safeMargin;
    vx = maxPxPerSec * (0.28 + 0.72 * depth * depth);
    activeEdges.right = true;
  }

  if (cy < safeMargin) {
    const depth = (safeMargin - cy) / safeMargin;
    vy = -maxPxPerSec * (0.28 + 0.72 * depth * depth);
    activeEdges.top = true;
  } else if (cy > 1 - safeMargin) {
    const depth = (cy - (1 - safeMargin)) / safeMargin;
    vy = maxPxPerSec * (0.28 + 0.72 * depth * depth);
    activeEdges.bottom = true;
  }

  return { vxPxPerSec: vx, vyPxPerSec: vy, activeEdges };
}

export function stepScrollMomentum(
  velocityPxPerSec: number,
  dtMs: number,
  decayPerSec = 5.2,
  stopThresholdPxPerSec = 24
): { nextVelocity: number; dyPx: number; active: boolean } {
  if (!Number.isFinite(velocityPxPerSec) || Math.abs(velocityPxPerSec) < stopThresholdPxPerSec) {
    return { nextVelocity: 0, dyPx: 0, active: false };
  }
  const dtSec = Math.min(0.05, Math.max(0.001, dtMs / 1000));
  const dyPx = velocityPxPerSec * dtSec;
  const nextVelocity = velocityPxPerSec * Math.exp(-decayPerSec * dtSec);
  if (Math.abs(nextVelocity) < stopThresholdPxPerSec) {
    return { nextVelocity: 0, dyPx, active: false };
  }
  return { nextVelocity, dyPx, active: true };
}

export type TapGestureKind = 'none' | 'left_click' | 'double_click' | 'right_click';

export function classifyTapGesture(
  durationMs: number,
  totalDistancePx: number,
  barrelPressed: boolean,
  lastTapTimeMs: number | null,
  nowMs: number,
  maxTapDurationMs = 260,
  maxTapDriftPx = 10,
  doubleTapWindowMs = 340
): TapGestureKind {
  if (durationMs > maxTapDurationMs || totalDistancePx > maxTapDriftPx) {
    return 'none';
  }
  if (barrelPressed) return 'right_click';
  if (lastTapTimeMs !== null && nowMs - lastTapTimeMs <= doubleTapWindowMs) {
    return 'double_click';
  }
  return 'left_click';
}

export function computeScrollDelta(
  dyPx: number,
  scrollSensitivity = 1.0,
  naturalScroll = true
): { wheelDelta: number; scrollPx: number } {
  if (!Number.isFinite(dyPx) || dyPx === 0) {
    return { wheelDelta: 0, scrollPx: 0 };
  }
  const safeSens = Math.min(3.0, Math.max(0.3, scrollSensitivity));
  const direction = naturalScroll ? 1 : -1;
  return {
    wheelDelta: Math.round(dyPx * safeSens * 4.5 * direction),
    scrollPx: Math.round(dyPx * safeSens * 2.2 * (naturalScroll ? -1 : 1)),
  };
}

export function clampCursorPosition(
  x: number,
  y: number,
  width: number,
  height: number
): { x: number; y: number } {
  return {
    x: Math.min(Math.max(0, width), Math.max(0, x)),
    y: Math.min(Math.max(0, height), Math.max(0, y)),
  };
}

export function isPalmContact(
  pointerType: string,
  width: number,
  height: number,
  maxTouchSizePx = 42,
  penOnlyLock = false
): boolean {
  if (pointerType === 'pen') return false;
  if (penOnlyLock && pointerType === 'touch') return true;
  if (pointerType === 'touch') {
    return Math.max(width || 0, height || 0) >= maxTouchSizePx;
  }
  return false;
}

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(length = 6): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return out;
}

export function validateRoomCode(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code.trim().toUpperCase());
}
