// Who owns a grab or wand when touch or mouse and hands work at the same time
// (PLAN §6.7; DECISIONS §3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInputGate } from '../src/events.js';

function setUp() {
  const sent = [];
  const gate = createInputGate((name, payload) => sent.push(payload ? [name, payload] : [name]));
  return { sent, hand: gate('hand'), pointer: gate('pointer'), names: () => sent.map(([name]) => name) };
}

test('with no grab or wand, every event gets through from either input', () => {
  const { hand, pointer, names } = setUp();
  hand('cursor:move', { x: 1, y: 2 });
  pointer('cursor:move', { x: 3, y: 4 });
  hand('pet:stroke', { x: 1, y: 2, speed: 100 });
  pointer('cursor:hide');
  hand('cursor:hide');
  hand('trick:spin');
  assert.deepEqual(names(), ['cursor:move', 'cursor:move', 'pet:stroke', 'cursor:hide', 'cursor:hide', 'trick:spin']);
});

test('payloads go through unchanged', () => {
  const { hand, sent } = setUp();
  hand('grab:start', { item: 'food', x: 670, y: 310 });
  assert.deepEqual(sent, [['grab:start', { item: 'food', x: 670, y: 310 }]]);
});

test('a second grab is refused while the first lasts', () => {
  const { hand, pointer, names } = setUp();
  hand('grab:start', { item: 'food', x: 0, y: 0 });
  pointer('grab:start', { item: 'water', x: 0, y: 0 });
  pointer('grab:move', { x: 5, y: 5 });
  pointer('grab:end', { x: 5, y: 5 });
  assert.deepEqual(names(), ['grab:start']);
});

test('the same is true the other way round', () => {
  const { hand, pointer, names } = setUp();
  pointer('grab:start', { item: 'food', x: 0, y: 0 });
  hand('grab:start', { item: 'water', x: 0, y: 0 });
  hand('grab:move', { x: 5, y: 5 });
  hand('grab:end', { x: 5, y: 5 });
  pointer('grab:end', { x: 9, y: 9 });
  assert.deepEqual(names(), ['grab:start', 'grab:end']);
});

test('the owner of a grab keeps moving and releasing it', () => {
  const { hand, names } = setUp();
  hand('grab:start', { item: 'food', x: 0, y: 0 });
  hand('grab:move', { x: 1, y: 1 });
  hand('grab:end', { x: 2, y: 2 });
  assert.deepEqual(names(), ['grab:start', 'grab:move', 'grab:end']);
});

test('a mouse leaving, or a finger lifting, does not drop a bowl held by hand', () => {
  const { hand, pointer, names } = setUp();
  hand('grab:start', { item: 'food', x: 0, y: 0 });
  pointer('cursor:hide');
  assert.deepEqual(names(), ['grab:start']);
  hand('grab:move', { x: 1, y: 1 });
  assert.deepEqual(names(), ['grab:start', 'grab:move']);
});

test('an arm leaving the camera does not drop a bowl being dragged by finger', () => {
  const { hand, pointer, names } = setUp();
  pointer('grab:start', { item: 'water', x: 0, y: 0 });
  hand('cursor:hide');
  pointer('grab:end', { x: 480, y: 395 });
  assert.deepEqual(names(), ['grab:start', 'grab:end']);
});

test('the hand that owns a grab can lose it, which ends the ownership', () => {
  const { hand, pointer, names } = setUp();
  hand('grab:start', { item: 'food', x: 0, y: 0 });
  hand('cursor:hide');
  pointer('grab:start', { item: 'water', x: 0, y: 0 });
  assert.deepEqual(names(), ['grab:start', 'cursor:hide', 'grab:start']);
});

test('ownership ends when the grab ends, so the other input can grab next', () => {
  const { hand, pointer, names } = setUp();
  hand('grab:start', { item: 'food', x: 0, y: 0 });
  hand('grab:end', { x: 0, y: 0 });
  pointer('grab:start', { item: 'water', x: 0, y: 0 });
  assert.deepEqual(names(), ['grab:start', 'grab:end', 'grab:start']);
});

test('the wand belongs to the input that brought it out, until it ends', () => {
  const { hand, pointer, names } = setUp();
  pointer('wand:move', { x: 0, y: 0 });
  hand('wand:move', { x: 9, y: 9 });
  hand('wand:end');
  hand('cursor:hide');
  pointer('wand:move', { x: 1, y: 1 });
  pointer('wand:end');
  assert.deepEqual(names(), ['wand:move', 'wand:move', 'wand:end']);
  hand('wand:move', { x: 2, y: 2 });
  assert.equal(names().length, 4, 'the hand can take over once the wand has ended');
});

test('a grab and a wand are refused to the other input alike', () => {
  const { hand, pointer, names } = setUp();
  hand('wand:move', { x: 0, y: 0 });
  pointer('grab:start', { item: 'food', x: 0, y: 0 });
  assert.deepEqual(names(), ['wand:move']);
});

test('strokes, tricks and cursor moves always get through', () => {
  const { hand, pointer, names } = setUp();
  pointer('grab:start', { item: 'food', x: 0, y: 0 });
  hand('pet:stroke', { x: 0, y: 0, speed: 200 });
  hand('trick:highfive');
  hand('cursor:move', { x: 0, y: 0 });
  assert.deepEqual(names(), ['grab:start', 'pet:stroke', 'trick:highfive', 'cursor:move']);
});
