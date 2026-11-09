// Palm, pinch, point and thumb taps (PLAN §6.3, §6.4). Pure: no DOM, timers,
// storage or Date.now(), and every function takes a state and returns a new one
// without changing the one it was given (PLAN §4.5 rule 5).
//
//   classify(frame, previous, now, cfg)  the new gesture state
//   toEvents(previous, next, hitTest, cfg)  what changed, as vocabulary events
//   advance(previous, frame, hitTest, cfg)  both, plus what is held
//
// hands.js and the replay tests call only advance, so a recording runs exactly
// the code the camera runs.
//
// frame: { t, hand, video }. t is in ms, in the browser's own time, so Pause and
// 60× never change how hands feel (DECISIONS §3). hand is the raw 21 points, or
// null when no hand was found. video is { width, height }.
//
// Two detectors run side by side (PLAN §6.4). The pose detector picks palm,
// pinch, point or none. The tap detector watches the thumb against the middle,
// ring and pinky tips. Every distance uses unsmoothed points: smoothing loses
// quick taps, and the thresholds and hold times already handle jitter. The
// smoothed points drive the cursor only (DECISIONS §3).
import {
  toPixels, distance, midpoint, handScale, isExtended, palmCentre,
  smoothHand, smoothedPoints, toScene, clampToScene, addToTrail, trailSpeed,
  THUMB_TIP, TIPS,
} from './handmath.js';

const TAP_FINGERS = ['middle', 'ring', 'pinky'];
const TRICKS = { middle: 'trick:sitpretty', ring: 'trick:highfive', pinky: 'trick:spin' };
const ITEMS = ['food', 'water', 'treat'];

export function createGestureState() {
  return {
    present: false, // a hand is in play: seen, and not yet lost for noHandMs
    pose: 'none', // 'palm', 'pinch', 'point' or 'none'
    candidate: null, // { pose, since, count }: a new pose waiting to be confirmed
    cursor: null, // { x, y } in scene units, while a hand is in play
    pinchOffset: null, // { x, y }: keeps the cursor still as a pinch starts (PLAN §6.3)
    trail: [], // recent cursor samples, for speed; restarts at each pose change
    speed: 0, // units per second
    lastHandAt: -Infinity,
    contact: null, // { finger, since }: a thumb contact in progress
    armed: { middle: false, ring: false, pinky: false }, // which fingers can start a contact
    cooldownUntil: -Infinity,
    taps: [], // fingers tapped in this detection
    held: null, // the item this hand is carrying
    smooth: null, // the filters' memory
    readings: null, // { s, distances } for the developer panel
  };
}

// One detection. A hand that isn't seen keeps its pose and cursor until it has
// been gone for noHandMs, so a dropped frame never drops a bowl.
export function classify(frame, previous, now, cfg) {
  const { gestures } = cfg;
  if (!frame.hand) {
    if (previous.present && now - previous.lastHandAt >= gestures.noHandMs) return lostHand(previous);
    return { ...previous, taps: [], candidate: null, speed: 0 };
  }

  const points = toPixels(frame.hand, frame.video);
  const scale = handScale(points);
  const distances = {};
  for (const finger of Object.keys(TIPS)) {
    distances[finger] = distance(points[THUMB_TIP], points[TIPS[finger]]) / scale;
  }
  const smooth = smoothHand(previous.smooth, points, now / 1000, gestures.filter);
  const straight = {};
  for (const finger of TAP_FINGERS) straight[finger] = isExtended(points, finger, gestures.extendedRatio);
  const taps = watchThumb(previous, distances, straight, now, gestures);
  const { pose, candidate } = taps.contact
    ? { pose: previous.pose, candidate: null } // a contact holds the pose (PLAN §6.4)
    : choosePose(previous, points, distances, now, gestures);
  // The cursor holds still during a contact, and while a pinch is ending: the
  // fingers are already opening then, which must not drag what they hold.
  const holding = (taps.contact || (pose === 'pinch' && candidate)) && previous.cursor;
  const place = holding
    ? { cursor: previous.cursor, pinchOffset: previous.pinchOffset }
    : placeCursor(previous, pose, smoothedPoints(smooth), frame.video, cfg);
  // Speed restarts at each pose change: a new pose moves the cursor at once,
  // which must not read as a fast swipe (PLAN §6.3).
  const trail = addToTrail(
    pose === previous.pose ? previous.trail : [],
    { ...place.cursor, t: now },
    cfg.pointer.speedWindowMs,
  );

  return {
    ...previous,
    ...taps,
    ...place,
    present: true,
    pose,
    candidate,
    trail,
    speed: trailSpeed(trail),
    lastHandAt: now,
    smooth,
    readings: { s: scale, distances },
  };
}

// The hand has gone: everything starts again, except the cooldown and the time
// it was last seen.
function lostHand(previous) {
  return { ...createGestureState(), lastHandAt: previous.lastHandAt, cooldownUntil: previous.cooldownUntil };
}

// The tap detector (PLAN §6.3, §6.4). Returns { contact, armed, cooldownUntil,
// taps }. A finger is armed once the thumb is clear of it, so a thumb that is
// already resting there can't start a contact. Anything that spoils a contact
// disarms the finger until the thumb has opened past tap.end again.
//
// A tap is made with an open hand: the other two tap fingers stay straight
// throughout. A hand curling into a point, or a thumb resting on a curled
// finger, has them curled, which is how Daniella's recordings told her real
// taps from accidental ones (DECISIONS §3). straight says which are straight.
function watchThumb(previous, distances, straight, now, { tap }) {
  const carrying = previous.pose === 'pinch' || previous.held !== null;
  const cooling = now < previous.cooldownUntil;
  const armed = { ...previous.armed };
  for (const finger of TAP_FINGERS) {
    if (carrying) armed[finger] = false; // a contact from during a pinch never counts
    else if (distances[finger] > tap.end) armed[finger] = true;
    else if (cooling && distances[finger] < tap.start) armed[finger] = false;
  }
  const indexFar = distances.index > tap.indexFar;
  const othersStraight = (finger) => TAP_FINGERS.every((other) => other === finger || straight[other]);
  const result = { contact: previous.contact, armed, cooldownUntil: previous.cooldownUntil, taps: [] };

  if (previous.contact) {
    const finger = touchedFinger(previous.contact.finger, distances, tap);
    const lasted = now - previous.contact.since;
    if (!othersStraight(finger)) {
      // The hand is closing, not tapping.
      disarmNearby(armed, distances, tap);
      result.contact = null;
    } else if (distances[finger] > tap.end && indexFar) {
      result.contact = null;
      if (lasted >= tap.minMs && lasted <= tap.maxMs) {
        result.taps = [finger];
        result.cooldownUntil = now + tap.cooldownMs;
      }
    } else if (carrying || !indexFar || lasted > tap.maxMs) {
      // The index came near, so it is becoming a pinch; or it has lasted too
      // long to be a tap, and a thumb resting here must not hold the hand.
      disarmNearby(armed, distances, tap);
      result.contact = null;
    } else {
      result.contact = { ...previous.contact, finger };
    }
    return result;
  }

  if (!carrying && !cooling && indexFar) {
    const touching = TAP_FINGERS.filter((finger) => (
      armed[finger] && distances[finger] < tap.start && othersStraight(finger)
    ));
    if (touching.length > 0) {
      const nearest = touching.reduce((best, finger) => (distances[finger] < distances[best] ? finger : best));
      result.contact = { finger: nearest, since: now };
    }
  }
  return result;
}

// Neighbouring tips sit close together, so the thumb can be near two at once:
// a contact moves to another finger only if that one is nearer and also
// touching (DECISIONS §3).
function touchedFinger(current, distances, tap) {
  return TAP_FINGERS.reduce((best, finger) => (
    distances[finger] < tap.start && distances[finger] < distances[best] ? finger : best
  ), current);
}

// Every finger still near the thumb has to open past tap.end before it can
// start a contact, or a resting thumb would just move on to the next finger.
function disarmNearby(armed, distances, tap) {
  for (const finger of TAP_FINGERS) if (distances[finger] <= tap.end) armed[finger] = false;
}

// The pose detector: what the hand looks like now, then the rule that a new
// pose must be seen in confirmDetections detections in a row, and held for its
// hold time, before it replaces the current one (PLAN §6.4). A pinch's end goes
// through the same rule, so one bad frame can't drop a bowl.
function choosePose(previous, points, distances, now, gestures) {
  const wanted = poseOf(previous.pose, points, distances, gestures);
  if (wanted === previous.pose) return { pose: wanted, candidate: null };
  // A hand opening from a pinch passes through several shapes, and any of them
  // counts towards ending the pinch.
  const leaving = previous.pose === 'pinch';
  const candidate = previous.candidate && (leaving || previous.candidate.pose === wanted)
    ? { ...previous.candidate, pose: wanted, count: previous.candidate.count + 1 }
    : { pose: wanted, since: now, count: 1 };
  if (candidate.count < gestures.confirmDetections) return { pose: previous.pose, candidate };
  if (now - candidate.since >= holdMs(wanted, gestures)) return { pose: wanted, candidate: null };
  // The pinch is over, even if the next pose still needs its hold time.
  return { pose: leaving ? 'none' : previous.pose, candidate };
}

function holdMs(pose, { pinch, point }) {
  if (pose === 'pinch') return pinch.holdMs;
  return pose === 'point' ? point.holdMs : 0;
}

// Priority: pinch, then point, then open palm (PLAN §6.4). A pinch starts below
// pinch.start and lasts until above pinch.end.
function poseOf(current, points, distances, { pinch, extendedRatio }) {
  if (current === 'pinch' ? distances.index <= pinch.end : distances.index < pinch.start) return 'pinch';
  if (!isExtended(points, 'index', extendedRatio)) return 'none';
  const others = TAP_FINGERS.map((finger) => isExtended(points, finger, extendedRatio));
  if (others.every((extended) => !extended)) return 'point';
  return others.every(Boolean) ? 'palm' : 'none';
}

// Where the cursor goes (PLAN §6.3). A pinch starts from wherever the cursor
// already is and then moves as far as the fingertips move, so it lands where it
// was aimed (DECISIONS §3). A relaxed hand uses the palm centre.
function placeCursor(previous, pose, smoothed, video, cfg) {
  const inScene = (point) => toScene(point, video, cfg.gestures.region, cfg.scene);
  if (pose === 'pinch') {
    const fingertips = inScene(midpoint(smoothed[THUMB_TIP], smoothed[TIPS.index]));
    const from = previous.cursor ?? fingertips;
    const pinchOffset = previous.pose === 'pinch' && previous.pinchOffset
      ? previous.pinchOffset
      : { x: from.x - fingertips.x, y: from.y - fingertips.y };
    const cursor = clampToScene({ x: fingertips.x + pinchOffset.x, y: fingertips.y + pinchOffset.y }, cfg.scene);
    return { cursor, pinchOffset };
  }
  const point = pose === 'point' ? smoothed[TIPS.index] : palmCentre(smoothed);
  return { cursor: clampToScene(inScene(point), cfg.scene), pinchOffset: null };
}

// What changed between two states, as vocabulary events with the payloads
// touch sends (PLAN §4.5 rule 1; DECISIONS §3). hitTest(x, y) comes from
// scene.js. The hand's own grab, wand and hand-loss events all pass through
// events.js's ownership check.
export function toEvents(previous, next, hitTest, cfg) {
  if (previous.present && !next.present) return [{ type: 'cursor:hide' }];
  if (!next.present) return [];
  const events = [];
  const { x, y } = next.cursor;
  const moved = previous.cursor?.x !== x || previous.cursor?.y !== y;
  const pinched = next.pose === 'pinch' && previous.pose !== 'pinch';
  const released = previous.pose === 'pinch' && next.pose !== 'pinch';

  if (moved) events.push({ type: 'cursor:move', x, y });
  if (released && previous.held) {
    events.push({ type: 'grab:end', ...previous.cursor });
  } else if (pinched) {
    const target = hitTest(x, y);
    if (ITEMS.includes(target)) events.push({ type: 'grab:start', item: target, x, y });
  } else if (next.pose === 'pinch' && previous.held && moved) {
    events.push({ type: 'grab:move', x, y });
  }

  if (next.pose === 'point') {
    if (moved || previous.pose !== 'point') events.push({ type: 'wand:move', x, y });
  } else if (previous.pose === 'point') {
    events.push({ type: 'wand:end' });
  }

  const stroking = next.pose === 'palm' && next.speed >= cfg.behaviour.strokeSpeed.min;
  if (stroking && hitTest(x, y) === 'cat') events.push({ type: 'pet:stroke', x, y, speed: next.speed });

  for (const finger of next.taps) events.push({ type: TRICKS[finger] });
  return events;
}

// One step of the pipeline: state in, state out. classify has to know what is
// held, and only toEvents does the hit test, so the result of each grab is
// folded back into the state here.
export function advance(previous, frame, hitTest, cfg) {
  const next = classify(frame, previous, frame.t, cfg);
  const events = toEvents(previous, next, hitTest, cfg);
  return { state: { ...next, held: heldAfter(next.held, events) }, events };
}

function heldAfter(held, events) {
  let item = held;
  for (const event of events) {
    if (event.type === 'grab:start') item = event.item;
    else if (event.type === 'grab:end' || event.type === 'cursor:hide') item = null;
  }
  return item;
}
