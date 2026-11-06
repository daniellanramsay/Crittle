// The maths of hand tracking (PLAN §6.1, §6.2): mirroring, conversion to video
// pixels, smoothing, mapping to the scene, the hand scale and the finger test.
// Pure: no DOM, timers, storage or Date.now(), and nothing here changes what it
// is given, so a recording replays exactly as the camera ran (PLAN §4.5 rule 5).
//
// A hand is 21 points. A raw hand holds [x, y, z] triples, normalised from 0 to
// 1 and unmirrored, as MediaPipe gives them and as recordings store them
// (PLAN §6.8). Everything else here works on { x, y } points in video pixels.

export const WRIST = 0;
export const THUMB_TIP = 4;
export const KNUCKLES = [5, 9, 13, 17];
export const MIDDLE_KNUCKLE = 9;
export const INDEX_TIP = 8;
export const JOINTS = { index: 6, middle: 10, ring: 14, pinky: 18 };
export const TIPS = { index: INDEX_TIP, middle: 12, ring: 16, pinky: 20 };

// Mirrors the hand, once, so moving right moves the cursor right (PLAN §6.1
// step 4), and converts it to video pixels. Distances are measured in pixels
// because normalised units stretch differently in x and y (step 7).
export function toPixels(hand, video) {
  return hand.map(([x, y]) => ({ x: (1 - x) * video.width, y: y * video.height }));
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function midpoint(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

// The hand scale s: wrist to middle-finger knuckle (PLAN §6.1 step 7). Every
// distance threshold is a multiple of it.
export function handScale(points) {
  return distance(points[WRIST], points[MIDDLE_KNUCKLE]);
}

// A finger is extended when the wrist-to-tip distance is more than ratio times
// the wrist-to-middle-joint distance (PLAN §6.2).
export function isExtended(points, finger, ratio) {
  const wrist = points[WRIST];
  return distance(wrist, points[TIPS[finger]]) > ratio * distance(wrist, points[JOINTS[finger]]);
}

// The average of the wrist and the four knuckles (PLAN §6.3).
export function palmCentre(points) {
  const palm = [WRIST, ...KNUCKLES].map((index) => points[index]);
  return {
    x: palm.reduce((sum, point) => sum + point.x, 0) / palm.length,
    y: palm.reduce((sum, point) => sum + point.y, 0) / palm.length,
  };
}

// One Euro filter, for one value (PLAN §6.1 step 5). memory is null at first,
// then what this returns: { x, dx, t }, where x is the smoothed value, dx its
// smoothed speed and t the time in seconds. It starts at the first value it
// sees. The speed raises the cut-off, so slow movement is smoothed hard and
// fast movement follows closely. Its starting values suit video pixels
// (DECISIONS §3).
export function filterValue(memory, value, seconds, { minCutoff, beta, dCutoff }) {
  if (memory === null) return { x: value, dx: 0, t: seconds };
  const elapsed = seconds - memory.t;
  if (elapsed <= 0) return memory; // nothing new at the same instant
  const speed = (value - memory.x) / elapsed;
  const dx = memory.dx + smoothing(dCutoff, elapsed) * (speed - memory.dx);
  const cutoff = minCutoff + beta * Math.abs(dx);
  return { x: memory.x + smoothing(cutoff, elapsed) * (value - memory.x), dx, t: seconds };
}

function smoothing(cutoff, elapsed) {
  const timeConstant = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + timeConstant / elapsed);
}

// One filter for each landmark and axis. Returns the new memory; read the
// smoothed points with smoothedPoints. A null memory starts every filter again.
export function smoothHand(memory, points, seconds, params) {
  return points.map(({ x, y }, index) => ({
    x: filterValue(memory?.[index].x ?? null, x, seconds, params),
    y: filterValue(memory?.[index].y ?? null, y, seconds, params),
  }));
}

export function smoothedPoints(memory) {
  return memory.map(({ x, y }) => ({ x: x.x, y: y.x }));
}

// A point in video pixels as a point in the scene (PLAN §6.1 step 6): the
// central part of the frame maps to the whole scene. Not clamped, so a pinch
// can carry its offset before the edge applies (PLAN §6.3).
export function toScene(point, video, { left, right, top, bottom }, scene) {
  return {
    x: ((point.x / video.width - left) / (right - left)) * scene.width,
    y: ((point.y / video.height - top) / (bottom - top)) * scene.height,
  };
}

export function clampToScene({ x, y }, scene) {
  return { x: Math.min(scene.width, Math.max(0, x)), y: Math.min(scene.height, Math.max(0, y)) };
}

// A recording in the PLAN §6.8 format. frames hold { t, hand }: t is ms since the
// recording started, and hand is raw, or null when no hand was found, so a
// replay exercises the whole pipeline.
export function buildRecording(frames, video, device) {
  return { format: 1, device, video: { width: video.width, height: video.height }, frames };
}

// Adds a cursor sample and drops those older than windowMs before it. Returns a
// new list; samples are { x, y, t } with t in ms.
export function addToTrail(trail, sample, windowMs) {
  return [...trail.filter(({ t }) => sample.t - t <= windowMs), sample];
}

// Speed along the trail in units per second, as touch measures it
// (DECISIONS §6), so repeated camera frames can't spike it.
export function trailSpeed(trail) {
  if (trail.length < 2) return 0;
  const elapsed = trail[trail.length - 1].t - trail[0].t;
  if (elapsed <= 0) return 0;
  let length = 0;
  for (let i = 1; i < trail.length; i += 1) length += distance(trail[i], trail[i - 1]);
  return (length / elapsed) * 1000;
}
