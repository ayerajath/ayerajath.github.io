import test from 'node:test';
import assert from 'node:assert/strict';
import { cells, clean, decode, DEFAULT, encode, EXTRAS, BLOCKS, pack, PRESETS, surprise } from './recipe.js';
import { ROUNDS } from './rounds.js';
import { interpret } from './words.js';

const say = (text, from = DEFAULT) => interpret(text, from).recipe;

test('clean drops anything unknown and clamps numbers', () => {
  const r = clean({
    theme: '"><script>', font: 'url(evil)', accent: '1;color:red', gravity: 999, speed: NaN, size: '2',
    order: ['log', 'log', '<img>', 3], hidden: 'log', extra: 'x', __proto__: { a: 1 },
  });
  assert.deepEqual(r, { ...DEFAULT, gravity: 2, order: ['log'] });
  for (const junk of [null, 1, 'x', [], undefined]) assert.deepEqual(clean(junk), { ...DEFAULT });
});

test('links round-trip, and bad links are refused', () => {
  for (const r of [...PRESETS.map((p) => clean(p.bend)), surprise(), clean({})]) {
    assert.match(encode(r), /^[\w-]+$/);
    assert.deepEqual(decode(encode(r)), r);
  }
  for (const bad of ['', '!!', 'abc', btoa('[1]'), btoa('null'), 'a'.repeat(5000)]) assert.equal(decode(bad), null);
});

test('phrases combine', () => {
  const r = say('Make it a terminal with low gravity, hide the log and hide now, writing first');
  assert.equal(r.theme, 'terminal');
  assert.equal(r.gravity, 0.35);
  assert.deepEqual(r.hidden, ['log', 'now']);
  assert.equal(r.order[0], 'writing');
  assert.equal(say('make the films chase me').films, 'chase');
  assert.equal(say('giant panda').player, 2.2);
  assert.equal(say('bigger panda').size, 1);
  assert.equal(say('sans serif please').font, 'sans');
  assert.deepEqual(say('only writing').hidden, BLOCKS.filter((b) => b !== 'writing' && !EXTRAS.includes(b)));
  assert.deepEqual(say('show the log', clean({ hidden: ['log'] })).hidden, []);
});

test('unknown phrases change nothing; actions are recognised', () => {
  assert.equal(say('make it smell like coffee'), null);
  assert.equal(interpret('undo', DEFAULT).action, 'undo');
  assert.equal(interpret('reset', DEFAULT).action, 'reset');
  assert.equal(interpret('play with low gravity', DEFAULT).play, true);
});

test('extras can be added and taken off by phrase', () => {
  assert.deepEqual(say('add a film duel').added, ['duel']);
  assert.deepEqual(say('show me your films').added, ['films']);
  assert.deepEqual(say('let me draw something').added, ['doodle']);
  assert.equal(say('add a doodle').order[0], 'doodle');
  assert.deepEqual(say('make the films chase me').added, []);
  assert.deepEqual(say('hide the doodle', clean({ added: ['doodle'] })).added, []);
  assert.deepEqual(clean({ added: ['writing', 'x', 'duel'] }).added, ['duel']);
});

test('doodles survive packing, and only real ones get in', () => {
  const on = cells('').map((_, i) => i % 7 === 0);
  assert.deepEqual(cells(pack(on)), on);
  assert.equal(clean({ doodle: pack(on) }).doodle, pack(on));
  assert.deepEqual(decode(encode({ doodle: pack(on) })), clean({ doodle: pack(on) }));
  for (const bad of ['f', 'z'.repeat(48), '0'.repeat(48), 7, `${pack(on)}\n`]) assert.equal(clean({ doodle: bad }).doodle, '');
});

test('every preset and round is a valid recipe', () => {
  for (const { bend } of [...PRESETS, ...ROUNDS]) {
    const cleaned = clean(bend);
    for (const [k, v] of Object.entries(bend)) assert.deepEqual(cleaned[k], v, k);
  }
});
