// How the builder fills a bag (index.html).
// Tests: tests/bag-fit.test.mjs
// Lookup table for 5-disc distribution across 5 stability tiers (vos/os/ne/us/vus)
// indexed by distance 100–500 in 25ft steps
const DIST_TABLE = [
  [0,0,1,1,3],[0,0,1,1,3],[0,0,1,2,2],[0,0,1,2,2],[0,0,2,1,2],
  [0,0,2,2,1],[0,1,1,1,2],[0,1,1,2,1],[0,1,2,1,1],[0,2,1,1,1],
  [0,2,1,1,1],[1,1,1,1,1],[1,1,1,1,1],[1,1,1,2,0],[1,1,2,1,0],
  [1,2,1,1,0],[1,2,1,1,0]
];

const PUTTER_TABLE = [
  { maxDist: 175, counts: [0, 0, 1, 1, 1] },
  { maxDist: 250, counts: [0, 1, 1, 0, 1] },
  { maxDist: Infinity, counts: [0, 1, 1, 1, 0] },
];

function getPutterDistribution(dist, n) {
  if (n <= 0) return { vos: 0, os: 0, ne: 0, us: 0, vus: 0 };
  if (n === 1) return { vos: 0, os: 0, ne: 1, us: 0, vus: 0 };

  const tier = PUTTER_TABLE.find(entry => dist <= entry.maxDist).counts;
  if (n === 3) {
    return { vos: tier[0], os: tier[1], ne: tier[2], us: tier[3], vus: tier[4] };
  }

  // For other putter counts, use the same proportions and round toward the center.
  const counts = tier.map(v => Math.floor(v / 3 * n));
  const rem = n - counts.reduce((a, b) => a + b, 0);
  const order = [2, 1, 3, 0, 4];
  for (let i = 0; i < rem; i++) {
    counts[order[i]]++;
  }
  return { vos: counts[0], os: counts[1], ne: counts[2], us: counts[3], vus: counts[4] };
}

function getDistribution(dist, n) {
  if (n <= 0) return { vos: 0, os: 0, ne: 0, us: 0, vus: 0 };
  if (n === 1) return { vos: 0, os: 0, ne: 1, us: 0, vus: 0 };

  const idx = Math.min(16, Math.max(0, Math.round((dist - 100) / 25)));
  const base = DIST_TABLE[idx];

  if (n === 5) return { vos: base[0], os: base[1], ne: base[2], us: base[3], vus: base[4] };

  // Scale proportionally from the 5-disc ratios, rounding to sum exactly to n
  const counts = base.map(v => Math.floor(v / 5 * n));
  const rem = n - counts.reduce((a, b) => a + b, 0);
  base.map((v, i) => ({ i, f: v / 5 * n - counts[i] }))
    .sort((a, b) => b.f - a.f)
    .slice(0, rem)
    .forEach(({ i }) => counts[i]++);

  return { vos: counts[0], os: counts[1], ne: counts[2], us: counts[3], vus: counts[4] };
}

// When a stability has no discs left, what stands in for it.
const STAND_INS = {
  'very overstable':  ['very overstable', 'overstable', 'neutral'],
  'overstable':       ['overstable', 'very overstable', 'neutral'],
  'neutral':          ['neutral', 'overstable', 'understable'],
  'understable':      ['understable', 'neutral'],
  'very understable': ['very understable', 'understable', 'neutral'],
};

// Bring one type to `n` discs by adding or removing only what it takes: `have` are its discs now,
// `pool` every disc of the type that may be used, `isKept(disc)` the ones that must stay.
// Fewer than `n` come back when the pool runs out.
function fitType(type, have, n, dist, pool, isKept) {
  const t = type === 'putter' ? getPutterDistribution(dist, n) : getDistribution(dist, n);
  const want = { 'very overstable': t.vos, 'overstable': t.os, 'neutral': t.ne, 'understable': t.us, 'very understable': t.vus };
  const bigArmPutter = type === 'putter' && dist >= 450; // a very overstable one is as good as an overstable one
  const stab = d => bigArmPutter && d.stability === 'very overstable' ? 'overstable' : d.stability;
  const over = (discs, s) => discs.filter(d => stab(d) === s).length - want[s];
  const bag = [...have];

  while (bag.length > n) {
    const loose = bag.filter(d => !isKept(d));
    if (!loose.length) break;
    // Drop from the stability with the most to spare; the last one added on a tie.
    const drop = loose.reduce((a, b) => over(bag, stab(b)) >= over(bag, stab(a)) ? b : a);
    bag.splice(bag.indexOf(drop), 1);
  }

  const left = s => pool.filter(d => !bag.includes(d) && (!s || d.stability === s));
  // What is missing, one entry per disc: biggest gap first, stabilities these brands don't have last.
  const missing = Object.keys(want)
    .map(s => ({ s, gap: -over(bag, s), none: !left(s).length }))
    .sort((a, b) => a.none - b.none || b.gap - a.gap)
    .flatMap(({ s, gap }) => Array(Math.max(0, gap)).fill(s));
  while (bag.length < n) {
    const s = missing.shift();
    const tries = s ? [...STAND_INS[s]] : [];
    if (bigArmPutter && s === 'overstable' && Math.random() < 0.5) tries.unshift('very overstable');
    const from = tries.map(left).find(p => p.length) || left();
    if (!from.length) break;
    bag.push(from[Math.floor(Math.random() * from.length)]);
  }
  return bag;
}
