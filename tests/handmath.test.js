// The maths of hand tracking (PLAN §6.1, §6.2): the filter on made-up data,
// mirroring, scene mapping at the corners and outside the region, the hand
// scale, the extended-finger rule and the speed along a trail.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  toPixels, distance, midpoint, handScale, isExtended, palmCentre,
  filterValue, smoothHand, smoothedPoints, toScene, clampToScene, addToTrail, trailSpeed,
} from '../src/input/handmath.js';

const FILTER = { minCutoff: 1.0, beta: 0.007, dCutoff: 1.0 };
const REGION = { left: 0.15, right: 0.85, top: 0.10, bottom: 0.80 };
const SCENE = { width: 1000, height: 700 };
const VIDEO = { width: 640, height: 480 };

function near(actual, expected, message, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: ${actual}, expected ${expected}`);
}

// Runs the filter over a list of values at 30 readings a second.
function filtered(values) {
  let memory = null;
  return values.map((value, index) => {
    memory = filterValue(memory, value, index / 30, FILTER);
    return memory.x;
  });
}

test('the filter starts at the first value', () => {
  assert.equal(filtered([123])[0], 123);
});

test('a steady input stays steady', () => {
  for (const output of filtered(Array(60).fill(320))) near(output, 320, 'steady');
});

test('a noisy still hand comes out much steadier than it went in', () => {
  const noise = [1.5, -1.2, 0.8, -1.5, 1.1, -0.7, 1.4, -1.3, 0.9, -1.1];
  const inputs = Array.from({ length: 60 }, (_, index) => 320 + noise[index % noise.length]);
  const outputs = filtered(inputs).slice(30);
  const spread = Math.max(...outputs) - Math.min(...outputs);
  assert.ok(spread < 0.6, `the output moved ${spread} px, against 3 px of noise`);
});

test('a step input follows quickly', () => {
  const inputs = [...Array(30).fill(100), ...Array(30).fill(400)];
  const outputs = filtered(inputs);
  // A 300 px jump is most of the way there within 0.2 s.
  assert.ok(outputs[36] > 300, `after 0.2 s it reached ${outputs[36]}`);
  assert.ok(outputs[59] > 395, `after 1 s it reached ${outputs[59]}`);
});

test('the filter uses the real time between readings, not the number of them', () => {
  const quick = filterValue(filterValue(null, 0, 0, FILTER), 100, 0.01, FILTER);
  const slow = filterValue(filterValue(null, 0, 0, FILTER), 100, 1, FILTER);
  assert.ok(slow.x > quick.x, 'more time between readings follows further');
});

test('the filter ignores a reading at the same instant, and never changes its memory', () => {
  const memory = Object.freeze({ x: 10, dx: 2, t: 5 });
  assert.equal(filterValue(memory, 99, 5, FILTER), memory);
  const next = filterValue(memory, 99, 5.1, FILTER);
  assert.notEqual(next, memory);
  assert.equal(memory.x, 10);
});

test('each landmark and axis has its own filter, and a null memory starts them again', () => {
  const first = smoothHand(null, [{ x: 10, y: 20 }, { x: 30, y: 40 }], 0, FILTER);
  assert.deepEqual(smoothedPoints(first), [{ x: 10, y: 20 }, { x: 30, y: 40 }]);
  const second = smoothHand(first, [{ x: 10, y: 120 }, { x: 30, y: 40 }], 0.1, FILTER);
  const [moved, still] = smoothedPoints(second);
  assert.ok(moved.y > 20 && moved.y < 120, `y followed part of the way: ${moved.y}`);
  assert.equal(moved.x, 10);
  assert.deepEqual(still, { x: 30, y: 40 });
  assert.deepEqual(smoothedPoints(smoothHand(null, [{ x: 500, y: 500 }], 9, FILTER)), [{ x: 500, y: 500 }]);
});

test('mirroring happens once, and the hand comes out in video pixels', () => {
  const [left, right] = toPixels([[0.25, 0.5, 0.1], [0.75, 0.25, 0]], VIDEO);
  assert.deepEqual(left, { x: 480, y: 240 }); // x becomes 1 − x
  assert.deepEqual(right, { x: 160, y: 120 });
});

test('moving your hand right, which is left in the unmirrored video, moves the cursor right', () => {
  const [before] = toPixels([[0.6, 0.5, 0]], VIDEO);
  const [after] = toPixels([[0.4, 0.5, 0]], VIDEO);
  assert.ok(toScene(after, VIDEO, REGION, SCENE).x > toScene(before, VIDEO, REGION, SCENE).x);
});

test('the corners of the region map to the corners of the scene', () => {
  const at = (x, y) => toScene({ x: x * VIDEO.width, y: y * VIDEO.height }, VIDEO, REGION, SCENE);
  const topLeft = at(0.15, 0.10);
  near(topLeft.x, 0, 'left');
  near(topLeft.y, 0, 'top');
  const bottomRight = at(0.85, 0.80);
  near(bottomRight.x, 1000, 'right');
  near(bottomRight.y, 700, 'bottom');
  const centre = at(0.5, 0.45);
  near(centre.x, 500, 'centre x');
  near(centre.y, 350, 'centre y');
});

test('points outside the region clamp to the edge of the scene', () => {
  const outside = toScene({ x: 0, y: VIDEO.height }, VIDEO, REGION, SCENE);
  assert.ok(outside.x < 0 && outside.y > 700, 'toScene itself does not clamp');
  assert.deepEqual(clampToScene(outside, SCENE), { x: 0, y: 700 });
  assert.deepEqual(clampToScene({ x: 1200, y: -50 }, SCENE), { x: 1000, y: 0 });
  assert.deepEqual(clampToScene({ x: 400, y: 300 }, SCENE), { x: 400, y: 300 });
});

test('the hand scale is the wrist to the middle knuckle, the same at any distance from the wrist', () => {
  const points = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }));
  points[0] = { x: 100, y: 300 };
  points[9] = { x: 130, y: 260 };
  assert.equal(handScale(points), 50);
});

test('distances and midpoints work in the units they are given', () => {
  assert.equal(distance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
  assert.deepEqual(midpoint({ x: 0, y: 10 }, { x: 4, y: 20 }), { x: 2, y: 15 });
});

test('the palm centre is the average of the wrist and the four knuckles', () => {
  const points = Array.from({ length: 21 }, () => ({ x: 999, y: 999 }));
  points[0] = { x: 0, y: 0 };
  points[5] = { x: 10, y: 0 };
  points[9] = { x: 20, y: 0 };
  points[13] = { x: 30, y: 0 };
  points[17] = { x: 40, y: 50 };
  assert.deepEqual(palmCentre(points), { x: 20, y: 10 });
});

test('a finger is extended when the tip is more than 1.15 times as far as the middle joint', () => {
  const points = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }));
  points[6] = { x: 0, y: 100 }; // index middle joint
  points[8] = { x: 0, y: 116 }; // just over
  assert.equal(isExtended(points, 'index', 1.15), true);
  points[8] = { x: 0, y: 114 }; // just under
  assert.equal(isExtended(points, 'index', 1.15), false);
  points[8] = { x: 0, y: 80 }; // curled back
  assert.equal(isExtended(points, 'index', 1.15), false);
  points[18] = { x: 100, y: 0 }; // each finger has its own joint and tip
  points[20] = { x: 130, y: 0 };
  assert.equal(isExtended(points, 'pinky', 1.15), true);
});

test('the trail keeps the last window of samples and never changes the one it is given', () => {
  const trail = Object.freeze([{ x: 0, y: 0, t: 0 }, { x: 5, y: 0, t: 60 }]);
  const next = addToTrail(trail, { x: 10, y: 0, t: 120 }, 100);
  assert.deepEqual(next.map(({ t }) => t), [60, 120]);
  assert.equal(trail.length, 2);
});

test('speed along a trail is in units per second', () => {
  assert.equal(trailSpeed([]), 0);
  assert.equal(trailSpeed([{ x: 0, y: 0, t: 0 }]), 0);
  assert.equal(trailSpeed([{ x: 0, y: 0, t: 0 }, { x: 30, y: 40, t: 100 }]), 500);
});

test('a repeated camera frame does not spike the speed', () => {
  // A hand moving at 500 units/s, seen by detections twice as fast as the
  // camera, so every other position repeats (DECISIONS §3).
  const trail = [0, 1, 2, 3, 4, 5, 6].map((step) => ({
    x: Math.floor(step / 2) * 16.5, y: 0, t: step * 16.5,
  }));
  near(trailSpeed(trail), 500, 'speed', 1);
});
