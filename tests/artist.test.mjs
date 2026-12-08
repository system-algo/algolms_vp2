import test from 'node:test';
import assert from 'node:assert/strict';
import * as artist from '../src/activities/artistLevels.js';

// Grading of VP2_M2L3_2 Artist happens in Supabase (public.check_vp2_artist_answer,
// answer keys in public.activity_answer_keys). These tests cover only what is
// left in the client: display data and the command expansion used to animate
// the pen.
const { ARTIST_LEVELS, artistCommands, applyArtistCommand } = artist;

let n = 0;
const hat = { type: 'start_hat', id: 'hat' };
const move = (distance, direction = 'forward') => ({ id: `b${n++}`, type: 'artist_move', params: { direction, distance } });
const turn = (angle, direction = 'right') => ({ id: `b${n++}`, type: 'artist_turn', params: { direction, angle } });
const repeat = (times, children) => ({ id: `b${n++}`, type: 'repeat', params: { times }, children });

test('there are five Artist drawing levels with a guide picture and start heading', () => {
  assert.equal(ARTIST_LEVELS.length, 5);
  for (const level of ARTIST_LEVELS) {
    assert.ok(Array.isArray(level.guide) && level.guide.length > 0);
    assert.equal(typeof level.heading, 'number');
    assert.equal(typeof level.title, 'string');
  }
});

test('the client no longer ships a grader', () => {
  assert.equal(artist.artistDrawingMatches, undefined);
  assert.equal(artist.artistDraw, undefined);
  assert.equal(ARTIST_LEVELS.some((level) => 'target' in level), false);
});

test('repeat blocks are expanded into commands', () => {
  const commands = artistCommands([hat, repeat(3, [turn(120, 'left'), move(100)])]);
  assert.equal(commands.length, 6);
  assert.deepEqual(commands.slice(0, 2).map(({ type, direction, value }) => ({ type, direction, value })), [
    { type: 'turn', direction: 'left', value: 120 },
    { type: 'move', direction: 'forward', value: 100 },
  ]);
});

test('blocks that are not under When Start clicked are ignored', () => {
  assert.deepEqual(artistCommands([move(100), hat]), []);
});

test('invalid repeat counts are rejected', () => {
  assert.throws(() => artistCommands([hat, repeat(0, [move(100)])]));
  assert.throws(() => artistCommands([hat, repeat(1000, [move(100)])]));
});

test('pen moves and turns with y pointing down and right turns clockwise', () => {
  let pen = { x: 0, y: 0, angle: 0 };
  pen = applyArtistCommand(pen, { type: 'turn', direction: 'right', value: 90 });
  pen = applyArtistCommand(pen, { type: 'move', direction: 'forward', value: 100 });
  assert.equal(Math.round(pen.x), 0);
  assert.equal(Math.round(pen.y), 100);
  pen = applyArtistCommand(pen, { type: 'move', direction: 'backward', value: 50 });
  assert.equal(Math.round(pen.y), 50);
});
