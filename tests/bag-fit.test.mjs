// How the builder fills and changes a bag (bag-fit.js). Run: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = ['discs.js', 'bag-fit.js'].map(f => readFileSync(new URL('../' + f, import.meta.url), 'utf8')).join('\n');
const { DISCS, fitType } = vm.runInNewContext(`${src}\n({ DISCS, fitType })`);
const TYPES = ['putter', 'midrange', 'fairway', 'distance'];
const poolOf = type => DISCS.filter(d => d.type === type);
const none = () => false;
const DISTANCES = [100, 175, 250, 300, 375, 450, 500];

test('a new bag has the asked number of different discs, at every distance and count', () => {
  for (const type of TYPES) for (const dist of DISTANCES) for (let n = 0; n <= 12; n++) {
    const bag = fitType(type, [], n, dist, poolOf(type), none);
    assert.equal(bag.length, n);
    assert.equal(new Set(bag).size, n);
    assert.ok(bag.every(d => d.type === type));
  }
});

test('five discs follow the stability table for the distance', () => {
  const count = (bag, s) => bag.filter(d => d.stability === s).length;
  const bag = fitType('distance', [], 5, 100, poolOf('distance'), none); // [0,0,1,1,3]
  assert.deepEqual([count(bag, 'neutral'), count(bag, 'understable'), count(bag, 'very understable')], [1, 1, 3]);
});

test('one more adds one disc, one fewer takes one away, and the rest stay', () => {
  for (const type of TYPES) for (const dist of DISTANCES) for (let n = 1; n < 12; n++) {
    const bag = fitType(type, [], n, dist, poolOf(type), none);
    const more = fitType(type, bag, n + 1, dist, poolOf(type), none);
    assert.ok(more.length === n + 1 && bag.every(d => more.includes(d)));
    const fewer = fitType(type, bag, n - 1, dist, poolOf(type), none);
    assert.ok(fewer.length === n - 1 && fewer.every(d => bag.includes(d)));
  }
});

test('a bag that already fits is left alone', () => {
  const bag = fitType('fairway', [], 5, 300, poolOf('fairway'), none);
  assert.deepEqual([...fitType('fairway', bag, 5, 300, poolOf('fairway'), none)], [...bag]);
});

test('kept discs are never the ones dropped', () => {
  const bag = fitType('midrange', [], 8, 300, poolOf('midrange'), none);
  const keep = [bag[0], bag[3], bag[7]];
  const fewer = fitType('midrange', bag, 3, 300, poolOf('midrange'), d => keep.includes(d));
  assert.deepEqual(new Set(fewer), new Set(keep));
});

test('a brand with too few discs gives what it has instead of hanging', () => {
  const pool = poolOf('putter').slice(0, 4);
  assert.equal(fitType('putter', [], 9, 300, pool, none).length, 4);
  assert.equal(fitType('putter', [], 9, 300, [], none).length, 0);
});
