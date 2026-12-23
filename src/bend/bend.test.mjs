import test from 'node:test';
import assert from 'node:assert/strict';
import { BLOCKS, clean, decode, DEFAULT, encode, PRESETS, surprise } from './recipe.js';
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
  assert.deepEqual(say('only writing').hidden, BLOCKS.filter((b) => b !== 'writing'));
  assert.deepEqual(say('show the log', clean({ hidden: ['log'] })).hidden, []);
});

test('unknown phrases change nothing; actions are recognised', () => {
  assert.equal(say('make it smell like coffee'), null);
  assert.equal(interpret('undo', DEFAULT).action, 'undo');
  assert.equal(interpret('reset', DEFAULT).action, 'reset');
  assert.equal(interpret('play with low gravity', DEFAULT).play, true);
});
