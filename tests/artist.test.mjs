import test from 'node:test';
import assert from 'node:assert/strict';
import { ARTIST_LEVELS, artistDraw, artistDrawingMatches } from '../src/activities/artistLevels.js';

let n = 0;
const hat = { type: 'start_hat', id: 'hat' };
const move = (distance, direction = 'forward') => ({ id: `b${n++}`, type: 'artist_move', params: { direction, distance } });
const turn = (angle, direction = 'right') => ({ id: `b${n++}`, type: 'artist_turn', params: { direction, angle } });
const repeat = (times, children) => ({ id: `b${n++}`, type: 'repeat', params: { times }, children });
const solves = (level, program) => artistDrawingMatches(artistDraw([hat, ...program], level), level);

const SOLUTIONS = [
  [repeat(4, [move(100), turn(90)]), move(100), turn(90), move(100), repeat(4, [move(50), turn(90, 'left')])],
  [repeat(3, [turn(120, 'left'), move(100)])],
  [repeat(3, [move(100), turn(120, 'left')]), turn(120, 'left'), repeat(3, [move(100), turn(120)])],
  [repeat(4, [move(100), turn(90)]), turn(60, 'left'), move(100), turn(120), move(100)],
  [repeat(6, [move(50), turn(120, 'left'), move(50), move(50, 'backward'), turn(60)])],
];

test('there are five Artist drawing levels', () => assert.equal(ARTIST_LEVELS.length, 5));

SOLUTIONS.forEach((program, level) => {
  test(`level ${level + 1}: reference solution is accepted`, () => assert.equal(solves(level, program), true));
  test(`level ${level + 1}: other levels' solutions are rejected`, () => {
    SOLUTIONS.forEach((other, i) => { if (i !== level) assert.equal(solves(level, other), false, `solution ${i + 1}`); });
  });
});

test('incomplete or extra drawings are rejected', () => {
  assert.equal(solves(0, [repeat(4, [move(100), turn(90)])]), false);
  assert.equal(solves(1, [repeat(3, [turn(120, 'left'), move(100)]), move(20)]), false);
  assert.equal(solves(1, []), false);
});

test('blocks that are not under When Start clicked are ignored', () => {
  assert.deepEqual(artistDraw([move(100), hat], 0), []);
});
