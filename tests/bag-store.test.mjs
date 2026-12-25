// Bag links and the device bag (bag-store.js). Run: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = ['discs.js', 'bag-store.js'].map(f => readFileSync(new URL('../' + f, import.meta.url), 'utf8')).join('\n');
function load() {
  const saved = {};
  const localStorage = {
    getItem: k => saved[k] ?? null,
    setItem(k, v) { if (localStorage.full) throw new Error('QuotaExceededError'); saved[k] = v; },
    removeItem: k => { delete saved[k]; },
  };
  const page = vm.runInNewContext(`${src}\n({ DISCS, discKey, encodeBag, decodeBag, sameDiscs, readDeviceBag, writeDeviceBag })`, { localStorage, atob });
  return { ...page, saved, localStorage };
}
const plain = v => JSON.parse(JSON.stringify(v)); // copy out of the vm realm for deepEqual

test('a share link gives back the same discs in the same order, duplicates included', () => {
  const { DISCS, encodeBag, decodeBag, discKey } = load();
  const bag = [40, 3, 3, 200, 0].map(i => DISCS[i]);
  assert.equal(encodeBag(bag), '40-3-3-200-0');
  assert.deepEqual(plain(decodeBag(encodeBag(bag)).map(discKey)), bag.map(discKey));
});

test('the older base64 link and the builder handoff still open', () => {
  const { DISCS, decodeBag, discKey } = load();
  const keys = DISCS.map(discKey); // btoa throws on a non-ASCII name, so this covers the whole catalog
  assert.deepEqual(plain(decodeBag(btoa(JSON.stringify(keys))).map(discKey)), plain(keys));
});

test('an unreadable link is an empty bag, not an error', () => {
  const { decodeBag } = load();
  for (const bad of ['zzz', '%%%', '99999', '1a2', btoa('{}'), btoa('[5]')]) assert.equal(decodeBag(bad).length, 0, bad);
});

test('your own bag is recognised in any order, but one disc more is another bag', () => {
  const { DISCS, sameDiscs } = load();
  const [a, b, c] = DISCS;
  assert.ok(sameDiscs([a, b, b], [b, a, b]));
  assert.ok(!sameDiscs([a, b], [a, b, b]));
  assert.ok(!sameDiscs([a, b], [a, c]));
});

test('the device bag survives a reload, and an empty one leaves nothing behind', () => {
  const page = load();
  const bag = { discs: ['innova|putter|Aviar', 'innova|putter|Aviar'], fcPositions: { 1: 'Putt-NE' } };
  assert.equal(page.writeDeviceBag(bag), true);
  assert.deepEqual(plain(page.readDeviceBag()), bag);
  page.writeDeviceBag({ discs: [], fcPositions: {} });
  assert.deepEqual(Object.keys(page.saved), []);
});

test('damaged or blocked storage reads as an empty bag and reports a failed save', () => {
  const page = load();
  page.saved.bc_device_bag = '{oops';
  assert.deepEqual(plain(page.readDeviceBag()), { discs: [], fcPositions: {} });
  page.localStorage.full = true;
  assert.equal(page.writeDeviceBag({ discs: ['x'], fcPositions: {} }), false);
});
