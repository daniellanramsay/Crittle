// The gesture rules on hand-built frames (PLAN §6.3, §6.4; DECISIONS §3). Every
// state is frozen as it goes in, so any rule that changed a state it was given
// would throw: gestures.js stays pure (PLAN §4.5 rule 5).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../src/config.js';
import { advance, classify, createGestureState, toEvents } from '../src/input/gestures.js';
import { toScene, clampToScene } from '../src/input/handmath.js';

const VIDEO = { width: 640, height: 480 };
const SCALE = 80; // the made-up hand's s, in video pixels
const EVERY_MS = 33; // about 30 detections a second

// The made-up hand, in mirrored video pixels from the wrist, fingers up.
const KNUCKLES = { 5: [-28, -76], 9: [0, -80], 13: [22, -76], 17: [42, -66] };
const FINGERS = {
  index: { joint: 6, tip: 8, jointAt: [-30, -110], tipAt: [-32, -150] },
  middle: { joint: 10, tip: 12, jointAt: [0, -118], tipAt: [0, -165] },
  ring: { joint: 14, tip: 16, jointAt: [24, -112], tipAt: [26, -150] },
  pinky: { joint: 18, tip: 20, jointAt: [46, -96], tipAt: [50, -125] },
};
const THUMB_OPEN = [-110, -60];

// A raw hand, as MediaPipe gives it: normalised and unmirrored.
// curled: fingers folded in. touch: { finger, gap } puts the thumb that many s
// from that fingertip, bending the finger towards it unless it's the index.
function rawHand({ x = 320, y = 320, curled = [], touch = null } = {}) {
  const points = Array.from({ length: 21 }, () => [0, 0]);
  for (const [index, at] of Object.entries(KNUCKLES)) points[index] = at;
  for (const [name, finger] of Object.entries(FINGERS)) {
    points[finger.joint] = finger.jointAt;
    points[finger.tip] = curled.includes(name) ? [finger.jointAt[0], -85] : finger.tipAt;
  }
  points[4] = THUMB_OPEN;
  if (touch) {
    const finger = FINGERS[touch.finger];
    if (touch.finger !== 'index') points[finger.tip] = [finger.jointAt[0], -105];
    const [tipX, tipY] = points[finger.tip];
    points[4] = [tipX - touch.gap * SCALE, tipY];
  }
  return points.map(([dx, dy]) => [1 - (x + dx) / VIDEO.width, (y + dy) / VIDEO.height, 0]);
}

// PLAN §6.3's starting values for the tap rules the brief lists. config.js holds
// the values tuned on Daniella's recordings (DECISIONS §5).
const STARTING = structuredClone(config);
STARTING.gestures.tap.maxMs = 450;
STARTING.gestures.tap.indexFar = 0.45;
const LONGEST = config.gestures.tap.maxMs;

const open = (where) => rawHand(where);
const pointing = (where) => rawHand({ ...where, curled: ['middle', 'ring', 'pinky'] });
const relaxed = (where) => rawHand({ ...where, curled: ['ring', 'pinky'] });
const pinched = (where, gap = 0.1) => rawHand({ ...where, touch: { finger: 'index', gap } });
const touching = (finger, gap = 0.1, where) => rawHand({ ...where, touch: { finger, gap } });

function freeze(value) {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
}

// Runs frames, given as [how many, hand] pairs, through advance. Returns every
// step: { t, state, events }.
function play(script, { hitTest = () => null, cfg = config, start = createGestureState(), every = EVERY_MS, from = 1000 } = {}) {
  let state = start;
  let t = from;
  const steps = [];
  for (const [count, hand] of script) {
    for (let i = 0; i < count; i += 1) {
      freeze(state);
      const result = advance(state, { t, hand, video: VIDEO }, hitTest, cfg);
      state = result.state;
      steps.push({ t, state, events: result.events });
      t += every;
    }
  }
  return steps;
}

const last = (steps) => steps[steps.length - 1];
const allEvents = (steps) => steps.flatMap(({ events }) => events);
const named = (steps, type) => allEvents(steps).filter((event) => event.type === type);
const trickEvents = (steps) => allEvents(steps).filter(({ type }) => type.startsWith('trick:'));

// A tap: the hand open, the thumb on the finger for contactMs, then open again.
// Steps of 10 ms, so a tap's length is exact.
function tapScript(finger, contactMs, { gap = 0.1 } = {}) {
  return [[40, open()], [contactMs / 10, touching(finger, gap)], [30, open()]];
}
const fine = (script, options) => play(script, { every: 10, ...options });

test('an open hand becomes a palm, and a pointing hand a point', () => {
  assert.equal(last(play([[5, open()]])).state.pose, 'palm');
  assert.equal(last(play([[8, pointing()]])).state.pose, 'point');
});

test('a hand in no pose has a palm-centre cursor and stays "none"', () => {
  const steps = play([[6, relaxed()]]);
  assert.equal(last(steps).state.pose, 'none');
  assert.ok(last(steps).state.cursor, 'a relaxed hand still has a cursor');
  const palm = last(play([[6, open()]])).state.cursor;
  assert.deepEqual(last(steps).state.cursor, palm);
});

test('the cursor follows the palm, and moving right moves it right', () => {
  const left = last(play([[6, open({ x: 250 })]])).state.cursor;
  const right = last(play([[6, open({ x: 400 })]])).state.cursor;
  assert.ok(right.x > left.x, `${right.x} should be right of ${left.x}`);
});

test('confirmation needs 3 detections', () => {
  const steps = play([[6, open()], [1, relaxed()]]);
  assert.equal(last(steps).state.pose, 'palm', 'one detection changes nothing');
  assert.equal(last(play([[6, open()], [2, relaxed()]])).state.pose, 'palm', 'nor do two');
  assert.equal(last(play([[6, open()], [3, relaxed()]])).state.pose, 'none', 'three do');
});

test('confirmation needs the detections in a row', () => {
  const steps = play([[6, open()], [2, relaxed()], [1, open()], [2, relaxed()]]);
  assert.equal(last(steps).state.pose, 'palm');
});

test('a point also needs its 150 ms hold', () => {
  const quick = fine([[10, open()], [14, pointing()]]); // 3 detections pass, but only 130 ms
  assert.equal(last(quick).state.pose, 'palm');
  const held = fine([[10, open()], [16, pointing()]]);
  assert.equal(last(held).state.pose, 'point');
});

test('a pinch starts after 120 ms below 0.30 s', () => {
  const quick = fine([[10, open()], [12, pinched()]]); // 110 ms between first and last
  assert.equal(last(quick).state.pose, 'palm');
  const held = fine([[10, open()], [13, pinched()]]); // 120 ms
  assert.equal(last(held).state.pose, 'pinch');
});

test('a thumb between 0.30 s and 0.45 s starts no pinch', () => {
  const steps = fine([[10, open()], [40, pinched({}, 0.35)]]);
  assert.notEqual(last(steps).state.pose, 'pinch');
});

test('a pinch ends above 0.45 s, and holds between 0.30 s and 0.45 s', () => {
  const pinch = [[6, open()], [8, pinched()]];
  assert.equal(last(play([...pinch, [10, pinched({}, 0.4)]])).state.pose, 'pinch');
  assert.notEqual(last(play([...pinch, [3, pinched({}, 0.5)]])).state.pose, 'pinch');
});

test('one bad frame does not end a pinch', () => {
  const pinch = [[6, open()], [8, pinched()]];
  const steps = play([...pinch, [1, open()], [1, pinched()], [2, open()], [1, pinched()]],
    { hitTest: () => 'food' });
  assert.equal(last(steps).state.pose, 'pinch');
  assert.equal(named(steps, 'grab:end').length, 0);
});

test('a hand opening through different shapes still ends the pinch after 3 detections', () => {
  const steps = play([[6, open()], [8, pinched()], [1, open()], [1, relaxed()], [1, open()]],
    { hitTest: () => 'food' });
  assert.notEqual(last(steps).state.pose, 'pinch');
  assert.equal(named(steps, 'grab:end').length, 1);
});

test('a hand that opens from a pinch straight into a point still needs the point hold', () => {
  const steps = play([[6, open()], [8, pinched()], [3, pointing()]]);
  assert.equal(last(steps).state.pose, 'none', 'the pinch is over');
  assert.equal(last(play([[6, open()], [8, pinched()], [6, pointing()]])).state.pose, 'point');
});

test('the pose priority is pinch, then point, then open palm', () => {
  // Pointing, with the thumb on the index tip, is a pinch.
  const steps = fine([[10, pointing()], [14, rawHand({ curled: ['middle', 'ring', 'pinky'], touch: { finger: 'index', gap: 0.1 } })]]);
  assert.equal(last(steps).state.pose, 'pinch');
});

test('a pinch over an item sends grab:start, then grab:move, then grab:end', () => {
  const moved = pinched({ x: 350, y: 300 });
  const steps = play([[6, open()], [8, pinched()], [4, moved], [4, open({ x: 350, y: 300 })]],
    { hitTest: () => 'food' });
  const order = allEvents(steps).map(({ type }) => type).filter((type) => type.startsWith('grab:'));
  assert.equal(order[0], 'grab:start');
  assert.equal(order[order.length - 1], 'grab:end');
  assert.ok(order.slice(1, -1).every((type) => type === 'grab:move') && order.length > 2, order.join());
  const [start] = named(steps, 'grab:start');
  assert.equal(start.item, 'food');
  assert.ok(Number.isFinite(start.x) && Number.isFinite(start.y));
  const [end] = named(steps, 'grab:end');
  assert.ok(Number.isFinite(end.x) && Number.isFinite(end.y));
});

test('a pinch over the cat or empty space grabs nothing', () => {
  for (const target of ['cat', null]) {
    const steps = play([[6, open()], [8, pinched()], [5, open()]], { hitTest: () => target });
    assert.equal(allEvents(steps).filter(({ type }) => type.startsWith('grab:')).length, 0);
  }
});

test('a grab uses the item the hit test names at the cursor', () => {
  const seen = [];
  const hitTest = (x, y) => {
    seen.push({ x, y });
    return 'water';
  };
  const steps = play([[6, open()], [8, pinched()]], { hitTest });
  assert.equal(named(steps, 'grab:start')[0].item, 'water');
  assert.ok(seen.length > 0);
});

test('the cursor stays where it is when a pinch starts', () => {
  const where = { x: 300, y: 280 };
  const steps = play([[10, open(where)], [10, pinched(where)]], { hitTest: () => 'food' });
  const before = steps.findLast(({ state }) => state.pose === 'palm').state.cursor;
  const grab = steps.find(({ events }) => events.some(({ type }) => type === 'grab:start'));
  const { x, y } = grab.events.find(({ type }) => type === 'grab:start');
  assert.ok(Math.hypot(x - before.x, y - before.y) < 1, `the grab landed ${Math.hypot(x - before.x, y - before.y)} units away`);
  // Without the fix the grab would land at the fingertips, far from the palm.
  const fingertips = clampToScene(toScene({ x: 300 - 32, y: 280 - 150 }, VIDEO, config.gestures.region, config.scene), config.scene);
  assert.ok(Math.hypot(fingertips.x - before.x, fingertips.y - before.y) > 100, 'the two really are far apart');
});

test('after that the cursor moves as far as the fingertips move', () => {
  const start = { x: 300, y: 280 };
  const end = { x: 340, y: 300 };
  // Long holds, so the smoothed points have settled at each end of the move.
  const settled = [[10, open(start)], [90, pinched(start)]];
  const atStart = last(play(settled, { hitTest: () => 'food' })).state.cursor;
  const atEnd = last(play([...settled, [90, pinched(end)]], { hitTest: () => 'food' })).state.cursor;
  const { region } = config.gestures;
  const expectedX = (40 / VIDEO.width / (region.right - region.left)) * config.scene.width;
  const expectedY = (20 / VIDEO.height / (region.bottom - region.top)) * config.scene.height;
  assert.ok(Math.abs(atEnd.x - atStart.x - expectedX) < 2, `x moved ${atEnd.x - atStart.x}, expected ${expectedX}`);
  assert.ok(Math.abs(atEnd.y - atStart.y - expectedY) < 2, `y moved ${atEnd.y - atStart.y}, expected ${expectedY}`);
});

test('opening the fingers does not drag what they hold', () => {
  const where = { x: 300, y: 280 };
  const steps = play([[10, open(where)], [90, pinched(where)], [4, open(where)]], { hitTest: () => 'food' });
  const held = steps[99].state.cursor;
  const [release] = named(steps, 'grab:end');
  assert.ok(Math.hypot(release.x - held.x, release.y - held.y) < 1, `it moved ${Math.hypot(release.x - held.x, release.y - held.y)} units`);
});

test('one bad frame does not move the pinched cursor either', () => {
  const where = { x: 300, y: 280 };
  const steps = play([[10, open(where)], [90, pinched(where)], [1, open(where)]], { hitTest: () => 'food' });
  assert.deepEqual(last(steps).state.cursor, steps[99].state.cursor);
});

test('a pinched cursor still stops at the edge of the scene', () => {
  const steps = play([[10, open({ x: 300, y: 280 })], [10, pinched({ x: 300, y: 280 })], [40, pinched({ x: 640, y: 480 })]]);
  const { x, y } = last(steps).state.cursor;
  assert.ok(x >= 0 && x <= 1000 && y >= 0 && y <= 700, `${x}, ${y}`);
});

test('a point sends wand:move while it lasts and wand:end when the pose ends', () => {
  const steps = play([[6, open()], [8, pointing()], [6, pointing({ x: 360 })], [4, open()]]);
  const moves = named(steps, 'wand:move');
  assert.ok(moves.length >= 2, `${moves.length} wand moves`);
  assert.ok(Number.isFinite(moves[0].x) && Number.isFinite(moves[0].y));
  assert.equal(named(steps, 'wand:end').length, 1);
  const types = allEvents(steps).map(({ type }) => type);
  assert.ok(types.indexOf('wand:move') < types.indexOf('wand:end'));
});

test('the wand sits at the index fingertip', () => {
  const steps = play([[10, pointing({ x: 300, y: 280 })]]);
  const tip = clampToScene(toScene({ x: 300 - 32, y: 280 - 150 }, VIDEO, config.gestures.region, config.scene), config.scene);
  assert.ok(Math.hypot(last(steps).state.cursor.x - tip.x, last(steps).state.cursor.y - tip.y) < 1);
});

test('an open palm over the cat at 80 units/s or more sends pet:stroke with its speed', () => {
  const frames = [[6, open({ x: 300 })]];
  for (let step = 1; step <= 12; step += 1) frames.push([1, open({ x: 300 + step * 8 })]);
  const steps = play(frames, { hitTest: () => 'cat' });
  const strokes = named(steps, 'pet:stroke');
  assert.ok(strokes.length > 0, 'it strokes');
  for (const { speed, x, y } of strokes) {
    assert.ok(speed >= 80, `speed ${speed}`);
    assert.ok(Number.isFinite(x) && Number.isFinite(y));
  }
});

test('a still palm over the cat sends no stroke', () => {
  assert.equal(named(play([[30, open()]], { hitTest: () => 'cat' }), 'pet:stroke').length, 0);
});

test('a moving palm away from the cat sends no stroke', () => {
  const frames = [[6, open({ x: 300 })]];
  for (let step = 1; step <= 12; step += 1) frames.push([1, open({ x: 300 + step * 8 })]);
  assert.equal(named(play(frames, { hitTest: () => null }), 'pet:stroke').length, 0);
});

test('a jump between poses never reads as a fast swipe', () => {
  // The wand to a palm moves the cursor at once; speed restarts with the pose.
  const steps = play([[10, pointing()], [12, open()]], { hitTest: () => 'cat' });
  assert.equal(named(steps, 'pet:stroke').length, 0);
  for (const { state } of steps.slice(-9)) assert.ok(state.speed < 80, `speed ${state.speed}`);
});

test('with the starting values, a 60 ms tap and a 450 ms tap count', () => {
  for (const contactMs of [60, 450]) {
    const steps = fine(tapScript('middle', contactMs), { cfg: STARTING });
    assert.deepEqual(trickEvents(steps).map(({ type }) => type), ['trick:sitpretty'], `${contactMs} ms`);
  }
});

test('with the starting values, a 40 ms tap and a 500 ms tap do not', () => {
  for (const contactMs of [40, 500]) {
    assert.equal(trickEvents(fine(tapScript('middle', contactMs), { cfg: STARTING })).length, 0, `${contactMs} ms`);
  }
});

test('with the tuned values, slow taps like Daniella\'s count, up to the longest', () => {
  for (const contactMs of [500, 950, LONGEST]) {
    assert.equal(trickEvents(fine(tapScript('ring', contactMs))).length, 1, `${contactMs} ms`);
  }
  assert.equal(trickEvents(fine(tapScript('ring', LONGEST + 50))).length, 0, 'just too long');
});

test('a tap needs the other two tap fingers straight', () => {
  // A relaxed hand: ring and pinky curled, the thumb on the middle tip.
  const curled = rawHand({ curled: ['ring', 'pinky'], touch: { finger: 'middle', gap: 0.1 } });
  const steps = fine([[40, open()], [15, curled], [30, open()]]);
  assert.equal(trickEvents(steps).length, 0);
  assert.ok(steps.every(({ state }) => state.contact === null), 'no contact starts either');
});

test('a finger curling part-way through spoils the tap', () => {
  const curling = rawHand({ curled: ['pinky'], touch: { finger: 'middle', gap: 0.1 } });
  const steps = fine([[40, open()], [8, touching('middle')], [3, curling], [8, touching('middle')], [30, open()]]);
  assert.equal(trickEvents(steps).length, 0);
});

test('with the tuned values, the index 0.4 s away no longer blocks a tap', () => {
  const nearIndex = touching('middle');
  const [thumbX, thumbY] = nearIndex[4];
  nearIndex[8] = [thumbX + 0.05, thumbY, 0]; // 32 px, 0.40 s
  const script = [[40, open()], [15, nearIndex], [30, open()]];
  assert.equal(trickEvents(fine(script)).length, 1, 'tuned: 0.35 s');
  assert.equal(trickEvents(fine(script, { cfg: STARTING })).length, 0, 'starting value: 0.45 s');
});

test('each finger sends its own trick', () => {
  const trickOf = (finger) => trickEvents(fine(tapScript(finger, 150))).map(({ type }) => type);
  assert.deepEqual(trickOf('middle'), ['trick:sitpretty']);
  assert.deepEqual(trickOf('ring'), ['trick:highfive']);
  assert.deepEqual(trickOf('pinky'), ['trick:spin']);
});

test('a quick tap at 30 detections a second is not lost: distances are unsmoothed', () => {
  // 3 detections in contact, about 100 ms, with fingertip points 0.2 s apart.
  const steps = play([[10, open()], [3, touching('ring', 0.2)], [10, open()]]);
  assert.deepEqual(trickEvents(steps).map(({ type }) => type), ['trick:highfive']);
});

test('after a tap, a 600 ms cooldown blocks the next one', () => {
  const tap = [[15, touching('middle')], [30, open()]]; // 150 ms, then 300 ms open
  const steps = fine([[40, open()], ...tap, ...tap]);
  assert.equal(trickEvents(steps).length, 1, 'the second tap came 450 ms after the first');
});

test('the next tap counts once the cooldown is over', () => {
  const steps = fine([[40, open()], [15, touching('middle')], [70, open()], [15, touching('middle')], [10, open()]]);
  assert.equal(trickEvents(steps).length, 2);
});

test('a contact that starts during the cooldown never counts, even if it ends after it', () => {
  const steps = fine([[40, open()], [15, touching('middle')], [50, open()], [20, touching('middle')], [10, open()]]);
  assert.equal(trickEvents(steps).length, 1);
});

test('the index near the thumb blocks a tap', () => {
  // The thumb on the middle tip, with the index close by.
  const near = (gap) => {
    const hand = touching('middle', gap);
    const [thumbX, thumbY] = hand[4];
    hand[8] = [thumbX + 0.02, thumbY, 0]; // 13 px, about 0.16 s
    return hand;
  };
  const steps = fine([[40, open()], [15, near(0.1)], [30, open()]]);
  assert.equal(trickEvents(steps).length, 0);
});

test('the index coming near part-way through a contact spoils the tap', () => {
  const spoiled = touching('middle');
  const [thumbX, thumbY] = spoiled[4];
  spoiled[8] = [thumbX + 0.02, thumbY, 0];
  const steps = fine([[40, open()], [8, touching('middle')], [3, spoiled], [8, touching('middle')], [30, open()]]);
  assert.equal(trickEvents(steps).length, 0);
});

test('the pose and the cursor hold during a tap contact', () => {
  const where = { x: 300, y: 300 };
  const steps = fine([[40, open(where)], [15, touching('ring', 0.1, where)]]);
  const held = steps.slice(-15);
  const before = steps[steps.length - 16].state;
  assert.equal(before.pose, 'palm');
  for (const { state } of held) {
    assert.equal(state.pose, 'palm');
    assert.deepEqual(state.cursor, before.cursor);
    assert.ok(state.contact, 'a contact is in progress');
  }
});

test('a thumb on a curled finger during wand play is no tap, and the wand stays', () => {
  const hand = (finger) => rawHand({ curled: ['middle', 'ring', 'pinky'], touch: finger ? { finger, gap: 0.1 } : null });
  const steps = fine([[30, hand()], [15, hand('middle')], [10, hand()]]);
  assert.equal(named(steps, 'wand:end').length, 0);
  assert.equal(last(steps).state.pose, 'point');
  assert.equal(trickEvents(steps).length, 0);
});

// Longer than the longest tap, in 10 ms frames.
const RESTING = (LONGEST + 300) / 10;

test('a resting thumb holds the hand no longer than the longest tap', () => {
  const steps = fine([[40, open()], [RESTING, touching('middle')]]);
  assert.equal(trickEvents(steps).length, 0);
  assert.equal(last(steps).state.contact, null, 'the hold has ended');
  assert.notEqual(last(steps).state.pose, 'palm', 'the pose is free to change');
});

test('a resting thumb must open before that finger can tap again', () => {
  const steps = fine([[40, open()], [RESTING, touching('middle')], [20, touching('middle', 0.35)], [15, touching('middle')], [30, open()]]);
  assert.equal(trickEvents(steps).length, 0, 'it never opened past 0.45 s');
  const reopened = fine([[40, open()], [RESTING, touching('middle')], [30, open()], [15, touching('middle')], [30, open()]]);
  assert.equal(trickEvents(reopened).length, 1);
});

test('a resting thumb does not move on and hold the hand again on the next finger', () => {
  const both = touching('middle');
  const [thumbX, thumbY] = both[4];
  both[16] = [thumbX + 0.03, thumbY, 0]; // the ring tip just as near, a touch further
  const steps = fine([[40, open()], [RESTING, both]]);
  const contacts = steps.filter(({ state }) => state.contact).length;
  assert.ok(contacts <= LONGEST / 10 + 1, `${contacts} detections, about 10 ms each`);
});

test('a hand that arrives with the thumb already touching starts no contact', () => {
  const steps = fine([[10, touching('middle')], [30, open()]]);
  assert.equal(trickEvents(steps).length, 0);
});

test('with the thumb near two fingers, the nearest one counts', () => {
  const nearRing = touching('ring', 0.05);
  const [thumbX, thumbY] = nearRing[4];
  nearRing[12] = [thumbX + 0.03, thumbY, 0]; // the middle tip, 0.24 s away
  // Its middle joint nearer the wrist too, so the middle finger still counts as
  // straight, as a tap needs (DECISIONS §3); only the tip sits by the thumb.
  nearRing[10] = [1 - 320 / VIDEO.width, (320 - 80) / VIDEO.height, 0];
  const steps = fine([[40, open()], [15, nearRing], [30, open()]]);
  assert.deepEqual(trickEvents(steps).map(({ type }) => type), ['trick:highfive']);
});

test('a contact moves to a nearer finger as the thumb travels past', () => {
  const passing = touching('middle', 0.1);
  const onRing = touching('ring', 0.05);
  const steps = fine([[40, open()], [6, passing], [12, onRing], [30, open()]]);
  assert.deepEqual(trickEvents(steps).map(({ type }) => type), ['trick:highfive']);
});

test('only one tap fires for one contact', () => {
  assert.equal(trickEvents(fine(tapScript('pinky', 200))).length, 1);
});

test('no tap can start while a pinch is active', () => {
  const pinchThenTouch = pinched();
  const [thumbX, thumbY] = pinchThenTouch[4];
  pinchThenTouch[12] = [thumbX + 0.03, thumbY, 0]; // the middle tip right by the thumb
  const steps = fine([[40, open()], [40, pinched()], [15, pinchThenTouch], [40, pinched()], [30, open()]]);
  assert.equal(trickEvents(steps).length, 0);
});

test('no tap fires while an item is held', () => {
  const steps = fine([[40, open()], [40, pinched()], [30, pinched({}, 0.4)], [15, touching('middle')], [30, pinched({}, 0.4)]],
    { hitTest: () => 'food' });
  assert.equal(trickEvents(steps).length, 0);
});

test('letting go of a pinch never fires a tap', () => {
  // The middle tip stays by the thumb through the pinch and as it opens.
  const closing = pinched();
  const [thumbX, thumbY] = closing[4];
  closing[12] = [thumbX + 0.03, thumbY, 0];
  const opening = rawHand({ touch: { finger: 'middle', gap: 0.1 } });
  const steps = fine([[40, open()], [40, closing], [10, opening], [30, open()]]);
  assert.equal(trickEvents(steps).length, 0);
});

test('a tap never pinches and never grabs', () => {
  for (const finger of ['middle', 'ring', 'pinky']) {
    const steps = fine(tapScript(finger, 300), { hitTest: () => 'food' });
    assert.equal(steps.some(({ state }) => state.pose === 'pinch'), false);
    assert.equal(named(steps, 'grab:start').length, 0);
  }
});

test('a pinch never fires a tap', () => {
  const steps = fine([[40, open()], [40, pinched()], [40, open()]], { hitTest: () => 'food' });
  assert.equal(trickEvents(steps).length, 0);
});

test('no-hand begins after 300 ms, and sends cursor:hide once', () => {
  const steps = play([[6, open()], [20, null]]);
  const lostAt = steps.find(({ events }) => events.some(({ type }) => type === 'cursor:hide'));
  const seenAt = steps[5].t;
  assert.ok(lostAt.t - seenAt >= 300 && lostAt.t - seenAt < 340, `lost ${lostAt.t - seenAt} ms after`);
  assert.equal(named(steps, 'cursor:hide').length, 1);
  assert.equal(last(steps).state.present, false);
  assert.equal(last(steps).state.cursor, null);
});

test('a hand that comes back within 300 ms keeps its pose, and nothing is lost', () => {
  const steps = play([[6, open()], [8, pinched()], [5, null], [3, pinched()]], { hitTest: () => 'food' });
  assert.equal(named(steps, 'cursor:hide').length, 0);
  assert.equal(last(steps).state.pose, 'pinch');
  assert.equal(last(steps).state.held, 'food');
});

test('no hand during frames sends no stale strokes', () => {
  const frames = [[6, open({ x: 300 })]];
  for (let step = 1; step <= 12; step += 1) frames.push([1, open({ x: 300 + step * 8 })]);
  const moving = play(frames, { hitTest: () => 'cat' });
  const steps = play([[5, null]], { hitTest: () => 'cat', start: last(moving).state, from: last(moving).t + EVERY_MS });
  assert.equal(named(steps, 'pet:stroke').length, 0);
});

test('losing the hand while holding an item sends only cursor:hide, and clears what is held', () => {
  const steps = play([[6, open()], [8, pinched()], [20, null]], { hitTest: () => 'food' });
  assert.equal(named(steps, 'grab:end').length, 0, 'the item floats back; it is not released at the mouth');
  assert.equal(named(steps, 'cursor:hide').length, 1);
  assert.equal(last(steps).state.held, null);
});

test('losing the hand while pointing sends cursor:hide', () => {
  const steps = play([[8, pointing()], [20, null]]);
  assert.equal(named(steps, 'cursor:hide').length, 1);
  assert.equal(last(steps).state.pose, 'none');
});

test('nothing is sent while no hand has been seen', () => {
  assert.equal(allEvents(play([[10, null]])).length, 0);
});

test('a returning hand starts from where it is, not where it left', () => {
  const steps = play([[6, open({ x: 200 })], [20, null], [1, open({ x: 450 })]]);
  const fresh = last(play([[1, open({ x: 450 })]])).state.cursor;
  assert.deepEqual(last(steps).state.cursor, fresh);
});

test('a returning hand must confirm its pose again', () => {
  const steps = play([[8, pointing()], [20, null], [1, pointing()]]);
  assert.equal(last(steps).state.pose, 'none');
});

test('a gap in the frames: 300 ms of silence counts as no hand when the next frame is empty', () => {
  // The game loop feeds an empty frame when detections stop (DECISIONS §3).
  const before = play([[6, open()], [8, pinched()]], { hitTest: () => 'food' });
  const { state, t } = last(before);
  const result = advance(state, { t: t + 301, hand: null, video: VIDEO }, () => 'food', config);
  assert.deepEqual(result.events, [{ type: 'cursor:hide' }]);
  assert.equal(result.state.held, null);
});

test('cursor:move goes out while the hand moves, in scene units', () => {
  const moves = named(play([[1, open({ x: 300 })], [1, open({ x: 320 })]]), 'cursor:move');
  assert.equal(moves.length, 2);
  for (const { x, y } of moves) assert.ok(x >= 0 && x <= 1000 && y >= 0 && y <= 700);
});

test('the same frames always give the same result, and no state is changed', () => {
  const script = [[6, open()], [8, pinched()], [6, open()], [8, pointing()], [15, touching('ring')], [8, open()], [20, null]];
  const first = play(script, { hitTest: () => 'water' });
  const second = play(script, { hitTest: () => 'water' });
  assert.deepEqual(second.map(({ state, events }) => ({ state, events })), first.map(({ state, events }) => ({ state, events })));
});

test('classify and toEvents work on their own, as the brief describes them', () => {
  const start = freeze(createGestureState());
  const frame = { t: 1000, hand: open(), video: VIDEO };
  const next = classify(frame, start, 1000, config);
  assert.equal(next.present, true);
  assert.equal(next.pose, 'none', 'a new pose needs confirming');
  assert.equal(next.readings.s, SCALE);
  const events = toEvents(start, next, () => null, config);
  assert.deepEqual(events.map(({ type }) => type), ['cursor:move']);
});

test('the readings give s and each thumb distance in units of s', () => {
  const { readings } = last(play([[2, touching('ring', 0.25)]])).state;
  assert.equal(readings.s, SCALE);
  assert.ok(Math.abs(readings.distances.ring - 0.25) < 1e-9, `${readings.distances.ring}`);
  assert.ok(readings.distances.index > 0.45);
});

test('the thresholds come from the config, so the sliders change them live', () => {
  const tighter = structuredClone(config);
  tighter.gestures.pinch.start = 0.05;
  const steps = fine([[10, open()], [30, pinched({}, 0.1)]], { cfg: tighter });
  assert.notEqual(last(steps).state.pose, 'pinch');
});
