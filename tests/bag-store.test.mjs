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
  const page = vm.runInNewContext(`${src}\n({ DISCS, discKey, encodeBag, decodeBag, sameDiscs, readDeviceBag, writeDeviceBag, discMatches, applyOrder, accountBags })`, { localStorage, atob });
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

test('search ignores spaces and punctuation, takes words in any order, and knows the brand', () => {
  const { DISCS, discMatches } = load();
  const find = q => plain(DISCS.filter(d => discMatches(d, q)).map(d => d.name));
  assert.ok(find('MD 3').includes('MD3'));
  assert.ok(find('Teebird 3').includes('Teebird3'));
  assert.ok(find('mx3').includes('MX-3'));
  for (const q of ['Innova Roc', 'roc  innova']) {
    assert.ok(find(q).includes('Roc'));
    assert.ok(DISCS.filter(d => discMatches(d, q)).every(d => d.brand === 'innova'));
  }
  assert.equal(find('  ').length, DISCS.length);
  assert.deepEqual(find('discraft teebird'), []);
});

test('reordering one type leaves the places of the other types alone', () => {
  const { applyOrder } = load();
  assert.deepEqual(plain(applyOrder(['p1', 'd1', 'p2', 'd2', 'p3'], ['p3', 'p1', 'p2'])), ['p3', 'd1', 'p1', 'd2', 'p2']);
});

test('an account row reads as bags, old single-bag rows and missing ones too', () => {
  const { accountBags } = load();
  const old = plain(accountBags({ bag: ['a'], prefs: { fcPositions: { 0: 'x' } } }));
  assert.deepEqual(old, { bags: [{ id: 'b1', name: 'My Bag', discs: ['a'], fcPositions: { 0: 'x' } }], activeBagId: 'b1' });
  assert.deepEqual(plain(accountBags(null)).bags[0].discs, []);
  const two = { prefs: { activeBagId: 'b7', bags: [{ id: 'b2', name: 'A', discs: [] }, { id: 'b7', name: 'B', discs: ['c'] }] } };
  assert.equal(accountBags(two).activeBagId, 'b7');
  two.prefs.activeBagId = 'gone';
  assert.equal(accountBags(two).activeBagId, 'b2');
});
