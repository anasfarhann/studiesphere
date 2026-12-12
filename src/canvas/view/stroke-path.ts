import { getStroke } from "perfect-freehand";
import { strokeWidth } from "../model/stroke-style";
import type { Point, StrokeEl } from "../model/types";

export type PathFactory = () => Path2D;

const defaultFactory: PathFactory = () => new Path2D();

/** Upper bound (world units) on the smoothing window; see smoothPoints and smoothingRadius. */
export const SMOOTH_RADIUS = 4;
/** Sparse input widens the window to cover its neighbours, but never past this (keeps shape corners). */
export const SMOOTH_RADIUS_MAX = 8;
/** The smoothing window spans this many steps of the input's position grid (see smoothingRadius). */
export const GRID_STEPS = 10;
/** Pencil strokes recorded before the input fix stored this placeholder where the Pencil reported 0. */
const PLACEHOLDER_PRESSURE = 0.5;
/** A sample equal to one of the last few kept samples is a replay (iPad Safari repeats coalesced events). */
const REPLAY_WINDOW = 4;

/**
 * Light low-pass over a stroke's points: each point becomes the weighted mean (triangle weights) of the
 * points within `radius` of it, measured along the stroke (widened to twice the local point spacing, up
 * to SMOOTH_RADIUS_MAX, so sparse samples still get neighbours). Removes the pixel staircase and jitter that
 * touch and Pencil input carry (iOS can report whole-pixel positions), which otherwise shows up as a
 * beaded, jagged outline. Points farther apart than `radius` do not mix, so snapped shapes keep their
 * corners; endpoints stay exact. O(n · neighbours); allocates one new array.
 */
export function smoothPoints(points: Point[], radius = SMOOTH_RADIUS, maxRadius = SMOOTH_RADIUS_MAX): Point[] {
  const n = points.length;
  if (n < 3 || radius <= 0) return points;
  // Cumulative arc length, so the window is measured along the stroke, not straight-line.
  const arc = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    arc[i] = arc[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  }
  const out: Point[] = new Array(n);
  out[0] = points[0];
  out[n - 1] = points[n - 1];
  for (let i = 1; i < n - 1; i++) {
    // Shrink the window near the ends so the average stays centred and endpoints are not pulled inward.
    const gap = Math.max(arc[i] - arc[i - 1], arc[i + 1] - arc[i]);
    const wide = Math.max(radius, Math.min(maxRadius, 2 * gap));
    const r = Math.min(wide, arc[i], arc[n - 1] - arc[i]);
    let x = points[i][0], y = points[i][1], z = points[i][2], w = 1;
    for (let j = i - 1; j >= 0 && arc[i] - arc[j] < r; j--) {
      const k = 1 - (arc[i] - arc[j]) / r;
      x += points[j][0] * k; y += points[j][1] * k; z += points[j][2] * k; w += k;
    }
    for (let j = i + 1; j < n && arc[j] - arc[i] < r; j++) {
      const k = 1 - (arc[j] - arc[i]) / r;
      x += points[j][0] * k; y += points[j][1] * k; z += points[j][2] * k; w += k;
    }
    out[i] = [x / w, y / w, z / w];
  }
  return out;
}

/**
 * Repairs what the input layer got wrong before drawing:
 * - iPad Safari can hand the same coalesced samples to two pointer events, so the stroke steps back and forth
 *   (A, B, A, B, ...). Perfect-freehand reads each reversal as a sharp corner and draws a round cap there,
 *   which showed as dots and lumps. A sample identical to one of the last few kept ones carries no new
 *   information, so it is dropped.
 * - With real pressure, the Pencil reports 0 on its first or last samples; older strokes stored 0.5 there
 *   (several times the usual light writing pressure), which drew a blob at the stroke's end. Those samples
 *   take the pressure of their nearest real neighbour. A stroke where every sample is 0.5 (a snapped
 *   shape) is left as it is, and one with no real reading at all draws at 0.5.
 * Allocates a new array only when something changes.
 */
export function cleanPoints(points: Point[], realPressure: boolean): Point[] {
  const kept: Point[] = [];
  for (const p of points) {
    let replay = false;
    for (let k = kept.length - 1; k >= 0 && k >= kept.length - REPLAY_WINDOW; k--) {
      const q = kept[k];
      if (q[0] === p[0] && q[1] === p[1] && q[2] === p[2]) {
        replay = true;
        break;
      }
    }
    if (!replay) kept.push(p);
  }
  if (!realPressure) return kept.length === points.length ? points : kept;
  const valid = (z: number) => z > 0 && z !== PLACEHOLDER_PRESSURE;
  const first = kept.findIndex((p) => valid(p[2]));
  if (first < 0) {
    // No real reading at all (a stylus without pressure): draw at the placeholder weight.
    if (!kept.some((p) => p[2] <= 0)) return kept.length === points.length ? points : kept;
    return kept.map((p): Point => (p[2] <= 0 ? [p[0], p[1], PLACEHOLDER_PRESSURE] : p));
  }
  let last = kept[first][2];
  let changed = kept.length !== points.length;
  const out = kept.map((p): Point => {
    if (valid(p[2])) {
      last = p[2];
      return p;
    }
    changed = true;
    return [p[0], p[1], last];
  });
  return changed ? out : points;
}

/**
 * Smoothing window for a stroke, from the grid its positions sit on. iOS reports whole screen pixels, so a
 * stroke drawn at zoom z steps in multiples of 1/z world units; a window of a few steps removes that
 * staircase at any zoom without rounding off small handwriting (a fixed 4-unit window mangled letters
 * written zoomed in, where a whole letter can be 15 units tall). Never more than SMOOTH_RADIUS.
 */
export function smoothingRadius(points: Point[], size: number): number {
  let step = Infinity;
  for (let i = 1; i < points.length; i++) {
    const dx = Math.abs(points[i][0] - points[i - 1][0]);
    const dy = Math.abs(points[i][1] - points[i - 1][1]);
    if (dx > 1e-6 && dx < step) step = dx;
    if (dy > 1e-6 && dy < step) step = dy;
  }
  const floor = size * 0.1;
  if (!Number.isFinite(step)) return Math.min(SMOOTH_RADIUS, Math.max(floor, GRID_STEPS));
  return Math.min(SMOOTH_RADIUS, Math.max(floor, GRID_STEPS * step));
}

/** Polygon outline of a stroke in world coordinates, at its drawn width (see strokeWidth). */
export function strokeOutline(el: StrokeEl): number[][] {
  const points = cleanPoints(el.points, !el.simulatePressure);
  const radius = smoothingRadius(points, strokeWidth(el));
  return getStroke(smoothPoints(points, radius, 2 * radius), {
    size: strokeWidth(el),
    thinning: 0.6,
    smoothing: 0.5,
    streamline: 0.5,
    simulatePressure: el.simulatePressure,
  });
}

/** Pen strokes with real (Pencil) pressure are drawn as swept ink; see inkPath. */
export function usesInk(el: StrokeEl): boolean {
  return el.tool === "pen" && !el.simulatePressure;
}

/** Ink radius at pressure p, as a share of the pen size: the same weight the outline pen had (0.2 + 0.6p). */
export const INK_MIN = 0.2;
export const INK_GAIN = 0.6;

/**
 * Per-point ink radius: pressure averaged along the stroke over about one pen width (Pencil pressure
 * flickers sample to sample, which read as a wobbly edge), then mapped to INK_MIN + INK_GAIN * p of the size.
 */
export function inkRadii(points: Point[], size: number): number[] {
  const n = points.length;
  const arc = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    arc[i] = arc[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  }
  const window = size;
  const out = new Array<number>(n);
  let lo = 0;
  let hi = 0;
  for (let i = 0; i < n; i++) {
    while (arc[i] - arc[lo] > window) lo++;
    while (hi + 1 < n && arc[hi + 1] - arc[i] <= window) hi++;
    let sum = 0;
    let w = 0;
    for (let j = lo; j <= hi; j++) {
      const k = 1 - Math.abs(arc[j] - arc[i]) / (window + 1e-9);
      sum += Math.min(1, Math.max(0, points[j][2])) * k;
      w += k;
    }
    const p = w > 0 ? sum / w : 0.5;
    out[i] = size * (INK_MIN + INK_GAIN * p);
  }
  return out;
}

/**
 * Pen ink as the area a round nib sweeps along the stroke: a disc at every (cleaned, smoothed) sample and
 * the band between each pair of neighbouring discs, all wound the same way so a nonzero fill draws their
 * union. Unlike an outline polygon this has no corner cases: ends are round caps, turns are round joins,
 * a slow or still Pencil cannot fold the outline into lumps, and a tiny hook at pen-up stays inside the
 * end disc instead of drawing a dot.
 */
export function inkPath(el: StrokeEl, create: PathFactory = defaultFactory): Path2D {
  const size = strokeWidth(el);
  const cleaned = cleanPoints(el.points, true);
  const radius = smoothingRadius(cleaned, size);
  const smoothed = smoothPoints(cleaned, radius, 2 * radius);
  const points = trimHooks(smoothed, HOOK_RADII * size * (INK_MIN + INK_GAIN * 0.15));
  const radii = inkRadii(points, size);
  const path = create();
  const n = points.length;
  if (n === 0) return path;
  const disc = (x: number, y: number, r: number) => {
    path.moveTo(x + r, y);
    path.arc(x, y, r, 0, Math.PI * 2);
  };
  // Samples closer than this to the last drawn one add nothing visible.
  let px = points[0][0];
  let py = points[0][1];
  let pr = radii[0];
  disc(px, py, pr);
  for (let i = 1; i < n; i++) {
    const [x, y] = points[i];
    const r = radii[i];
    const d = Math.hypot(x - px, y - py);
    if (i < n - 1 && d < 0.15 * Math.min(r, pr)) continue;
    if (d > Math.abs(r - pr)) {
      // Outer tangents of the two discs: normals n = a·u ± b·u⊥ with a = (r0 - r1) / d.
      const ux = (x - px) / d;
      const uy = (y - py) / d;
      const a = (pr - r) / d;
      const b = Math.sqrt(Math.max(0, 1 - a * a));
      const n1x = a * ux - b * uy, n1y = a * uy + b * ux;
      const n2x = a * ux + b * uy, n2y = a * uy - b * ux;
      const q: Array<[number, number]> = [
        [px + pr * n1x, py + pr * n1y],
        [x + r * n1x, y + r * n1y],
        [x + r * n2x, y + r * n2y],
        [px + pr * n2x, py + pr * n2y],
      ];
      // Same winding as the discs (positive shoelace area in canvas coordinates), so nonzero fill unites them.
      let area = 0;
      for (let k = 0; k < 4; k++) area += q[k][0] * q[(k + 1) % 4][1] - q[(k + 1) % 4][0] * q[k][1];
      if (area < 0) q.reverse();
      path.moveTo(q[0][0], q[0][1]);
      for (let k = 1; k < 4; k++) path.lineTo(q[k][0], q[k][1]);
      path.closePath();
    }
    disc(x, y, r);
    px = x;
    py = y;
    pr = r;
  }
  return path;
}

/** A pen-down or pen-up flick no longer than this many ink radii is trimmed; see trimHooks. */
export const HOOK_RADII = 0.6;
/** ...when it turns more than this far from the stroke's direction (cosine of the angle, here 60°). */
const HOOK_COS = 0.5;
/** Hook lengths tried, as shares of the longest, longest first. */
const HOOK_STEPS = [1, 0.7, 0.5, 0.35];

/** Point at arc length `s` along the polyline (with `arc` its cumulative lengths), linearly interpolated. */
function pointAt(points: Point[], arc: Float64Array, s: number): Point {
  let i = 1;
  while (i < points.length - 1 && arc[i] < s) i++;
  const a = points[i - 1];
  const b = points[i];
  const t = arc[i] > arc[i - 1] ? Math.min(1, Math.max(0, (s - arc[i - 1]) / (arc[i] - arc[i - 1]))) : 0;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/**
 * Drops the small flick a Pencil often makes as it lands or lifts (a millimetre-long hook at an angle to the
 * stroke): GoodNotes-style ink does not show it. Only a final or first stretch no longer than `hook` that
 * turns more than 60° from the stretch before it is removed, and only on strokes long enough that the rest
 * is unaffected; the cut end keeps an interpolated point, so the stroke ends exactly where the hook began.
 */
export function trimHooks(points: Point[], hook: number): Point[] {
  const n = points.length;
  if (n < 4 || hook <= 0) return points;
  const arc = new Float64Array(n);
  for (let i = 1; i < n; i++) arc[i] = arc[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  const L = arc[n - 1];
  if (L < 6 * hook) return points;
  const turns = (a: Point, b: Point, c: Point) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
    const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
    if (lu < 1e-9 || lv < 1e-9) return false;
    return (ux * vx + uy * vy) / (lu * lv) < HOOK_COS;
  };
  // Longest hook that turns: try a few lengths up to `hook`, keep the first cut found from the longest.
  let start = 0;
  let end = L;
  for (const f of HOOK_STEPS) {
    const h = hook * f;
    if (turns(pointAt(points, arc, L - 3 * h), pointAt(points, arc, L - h), points[n - 1])) { end = L - h; break; }
  }
  for (const f of HOOK_STEPS) {
    const h = hook * f;
    if (turns(points[0], pointAt(points, arc, h), pointAt(points, arc, 3 * h))) { start = h; break; }
  }
  if (start === 0 && end === L) return points;
  const out: Point[] = [];
  if (start > 0) out.push(pointAt(points, arc, start));
  for (let i = 0; i < n; i++) if (arc[i] > start && arc[i] < end) out.push(points[i]);
  if (end < L) out.push(pointAt(points, arc, end));
  else out.push(points[n - 1]);
  return out;
}

/** The fill path for any stroke: swept ink for Pencil pen strokes, the smoothed outline for everything else. */
export function strokePath(el: StrokeEl, create: PathFactory = defaultFactory): Path2D {
  return usesInk(el) ? inkPath(el, create) : outlineToPath(strokeOutline(el), create);
}

/** Smooth closed path through the outline's midpoints. */
export function outlineToPath(outline: number[][], create: PathFactory = defaultFactory): Path2D {
  const path = create();
  const n = outline.length;
  if (n === 0) return path;
  if (n < 3) {
    path.moveTo(outline[0][0], outline[0][1]);
    for (let i = 1; i < n; i++) path.lineTo(outline[i][0], outline[i][1]);
    path.closePath();
    return path;
  }
  const mid = (a: number[], b: number[]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const [sx, sy] = mid(outline[n - 1], outline[0]);
  path.moveTo(sx, sy);
  for (let i = 0; i < n; i++) {
    const p = outline[i];
    const [mx, my] = mid(p, outline[(i + 1) % n]);
    path.quadraticCurveTo(p[0], p[1], mx, my);
  }
  path.closePath();
  return path;
}
