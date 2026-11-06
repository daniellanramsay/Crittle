// Real hand movements, replayed through the full pipeline (PLAN §6.8; Phase 2
// brief). Each recording in tests/fixtures/ must give its expected result. They
// stay on the laptop by default (D9), so a missing one is skipped with a message
// naming the file, never silently. Never loosen a test to fit a bad recording:
// record it again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { config } from '../src/config.js';
import { advance, createGestureState } from '../src/input/gestures.js';
import { buildRecording } from '../src/input/handmath.js';

const FIXTURES = new URL('./fixtures/', import.meta.url);
const MOSTLY = 0.8; // of the frames with a hand (DECISIONS §6)
const NO_HAND = { from: 300, before: 400 }; // ms after the last frame with a hand (DECISIONS §6)

// Replays a recording with its own timestamps, never the wall clock. Every pinch
// lands on an item, so grabs are exercised too. Returns what the brief's table
// asks about.
function replay({ video, frames }) {
  const seen = {
    frames: 0, poses: {}, pinchStarts: 0, pinchEnds: 0, taps: { middle: 0, ring: 0, pinky: 0 }, hides: [],
  };
  let state = createGestureState();
  let lastHandAt = null;
  for (const { t, hand } of frames) {
    const before = state.pose;
    const result = advance(state, { t, hand, video }, () => 'food', config);
    state = result.state;
    if (hand) {
      seen.frames += 1;
      seen.poses[state.pose] = (seen.poses[state.pose] ?? 0) + 1;
      lastHandAt = t;
    }
    if (state.pose === 'pinch' && before !== 'pinch') seen.pinchStarts += 1;
    if (state.pose !== 'pinch' && before === 'pinch') seen.pinchEnds += 1;
    for (const finger of state.taps) seen.taps[finger] += 1;
    if (result.events.some(({ type }) => type === 'cursor:hide')) seen.hides.push(t - lastHandAt);
  }
  return seen;
}

const share = (seen, pose) => (seen.poses[pose] ?? 0) / seen.frames;
const tapCount = ({ taps }) => taps.middle + taps.ring + taps.pinky;

// One test for each recording; it skips, naming the file, if the file is missing.
function recording(file, check) {
  const path = new URL(file, FIXTURES);
  const missing = existsSync(path) ? false : `tests/fixtures/${file} is missing: record it in the developer panel's Hands tab`;
  test(`recording ${file}`, { skip: missing }, () => {
    check(replay(JSON.parse(readFileSync(path, 'utf8'))));
  });
}

function mostly(seen, pose) {
  assert.ok(share(seen, pose) >= MOSTLY, `${pose} in ${Math.round(share(seen, pose) * 100)}% of frames: ${JSON.stringify(seen.poses)}`);
}

function noPinches(seen) {
  assert.equal(seen.pinchStarts, 0, 'pinches');
}

function noTaps(seen) {
  assert.deepEqual(seen.taps, { middle: 0, ring: 0, pinky: 0 });
}

function fiveTaps(finger) {
  return (seen) => {
    assert.equal(seen.taps[finger], 5, `${finger} taps: ${JSON.stringify(seen.taps)}`);
    assert.equal(tapCount(seen), 5, `other taps: ${JSON.stringify(seen.taps)}`);
    noPinches(seen);
  };
}

recording('gesture-palm.json', (seen) => {
  mostly(seen, 'palm');
  noTaps(seen);
  noPinches(seen);
});

recording('gesture-pinch.json', (seen) => {
  assert.equal(seen.pinchStarts, 3, 'pinch starts');
  assert.equal(seen.pinchEnds, 3, 'pinch ends');
  noTaps(seen);
});

recording('gesture-point.json', (seen) => {
  mostly(seen, 'point');
  noTaps(seen);
  noPinches(seen);
});

recording('gesture-tap-middle.json', fiveTaps('middle'));
recording('gesture-tap-ring.json', fiveTaps('ring'));
recording('gesture-tap-pinky.json', fiveTaps('pinky'));

recording('gesture-nohand.json', (seen) => {
  assert.equal(seen.hides.length, 1, `no-hand periods: ${seen.hides.length}`);
  const [after] = seen.hides;
  assert.ok(after >= NO_HAND.from && after < NO_HAND.before, `it began ${after} ms after the hand left`);
});

recording('gesture-mixed.json', noTaps);

// The recorder's format, proved without any recording: what the Hands tab writes
// is what this file reads, so a recording session can't be wasted on a bad file.
test('a recording survives being written to a file and replays', () => {
  const hand = Array.from({ length: 21 }, (_, index) => [0.5 + index * 0.001, 0.6 - index * 0.01, 0]);
  const frames = [
    { t: 0, hand }, { t: 33, hand }, { t: 66, hand: null }, { t: 99, hand },
    ...Array.from({ length: 20 }, (_, index) => ({ t: 132 + index * 33, hand: null })),
  ];
  const file = JSON.stringify(buildRecording(frames, { width: 640, height: 480 }, 'laptop'));
  const read = JSON.parse(file);
  assert.equal(read.format, 1);
  assert.equal(read.device, 'laptop');
  assert.deepEqual(read.video, { width: 640, height: 480 });
  assert.deepEqual(read.frames[0].hand[3], hand[3]);
  assert.equal(read.frames[2].hand, null);
  const seen = replay(read);
  assert.equal(seen.frames, 3);
  assert.equal(seen.hides.length, 1);
  assert.ok(seen.hides[0] >= NO_HAND.from && seen.hides[0] < NO_HAND.before, `${seen.hides[0]} ms`);
});
