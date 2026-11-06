// What the camera corner says (PLAN §6.6), including both iPad cases after
// Don't Allow: Try again either asks again and carries on, or fails straight
// away and says how to get the prompt back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cameraMessage } from '../src/ui/hud.js';

const say = (camera) => cameraMessage({ refusals: 0, onIPad: false, startingTracking: false, ...camera });

test('nothing shows with the camera off, or on and tracking', () => {
  assert.equal(say({ state: 'off' }), '');
  assert.equal(say({ state: 'on' }), '');
});

test('it says when the camera or the hand tracking is starting', () => {
  assert.equal(say({ state: 'starting' }), 'Starting camera…');
  assert.equal(say({ state: 'on', startingTracking: true }), 'Starting hand tracking…');
});

test('a failed camera says so, on both devices', () => {
  assert.equal(say({ state: 'failed' }), "Camera didn't start");
  assert.equal(say({ state: 'failed', onIPad: true }), "Camera didn't start");
});

test('one refusal is only a failure: Try again may still bring the prompt', () => {
  assert.equal(say({ state: 'failed', refusals: 1, onIPad: true }), "Camera didn't start");
});

test('a Try again refused straight away on the iPad says to close and reopen the app', () => {
  const message = say({ state: 'failed', refusals: 2, onIPad: true });
  assert.match(message, /close the app fully and open it again/);
  assert.match(message, /prompt back/);
});

test('on the laptop it points to the browser instead, because reopening would not help', () => {
  const message = say({ state: 'failed', refusals: 2, onIPad: false });
  assert.match(message, /site settings/);
  assert.doesNotMatch(message, /close the app/);
});

test('a camera that then starts shows nothing, whatever came before', () => {
  assert.equal(say({ state: 'on', refusals: 2, onIPad: true }), '');
});
