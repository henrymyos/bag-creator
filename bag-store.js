// Bag links, disc search, and where a bag is kept: this device or the account.
// Shared by My Bag and Disc Archive; needs discs.js, and supabase-config.js for the account part.
// Tests: tests/bag-store.test.mjs
const BRAND_LABEL = { innova:'Innova', discraft:'Discraft', trilogy:'Trilogy', mvp:'MVP', discmania:'Discmania', prodigy:'Prodigy' };
function discKey(d) { return `${d.brand}|${d.type}|${d.name}`; }

// Stored keys back to discs. Unknown keys (a renamed or dropped disc) are skipped.
function keysToDiscs(keys) {
  return (keys || []).flatMap(key => {
    const d = DISCS.find(d => discKey(d) === key);
    return d ? [d] : [];
  });
}

function encodeBag(bag) {
  return bag.map(d => DISCS.indexOf(d)).filter(i => i !== -1).join('-');
}
function decodeBag(str) {
  try {
    // New format: hyphen-separated indices
    if (/^\d[\d-]*$/.test(str)) {
      return str.split('-').map(i => DISCS[parseInt(i)]).filter(Boolean);
    }
    // Legacy base64 format, still used by the builder's ?add=
    return keysToDiscs(JSON.parse(atob(str)));
  } catch { return []; }
}

// Same discs, in any order: an old bookmark of your own bag is still your bag.
function sameDiscs(a, b) {
  const sorted = bag => bag.map(discKey).sort().join('\n');
  return sorted(a) === sorted(b);
}

// The signed-out bag: { discs: [discKey], fcPositions: { index: arrowKey } }, the shape account bags use.
const DEVICE_BAG_KEY = 'bc_device_bag';
function readDeviceBag() {
  let b = null;
  try { b = JSON.parse(localStorage.getItem(DEVICE_BAG_KEY)); } catch {}
  return { ...b, discs: Array.isArray(b?.discs) ? b.discs : [], fcPositions: b?.fcPositions || {} };
}
// False when the browser refuses (storage full or blocked), so the page can say so.
function writeDeviceBag(bag) {
  try {
    if (bag.discs.length) localStorage.setItem(DEVICE_BAG_KEY, JSON.stringify(bag));
    else localStorage.removeItem(DEVICE_BAG_KEY);
    return true;
  } catch { return false; }
}

// Every word must be in the name or the brand, in any order. Spaces and punctuation in the
// name don't count, so "MD 3" finds MD3 and "mx3" finds MX-3.
function discMatches(d, query) {
  const squash = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const name = squash(d.name), brand = squash(BRAND_LABEL[d.brand] || d.brand);
  return query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).every(w => name.includes(w) || brand.includes(w));
}

// `ids` with the ones in `moved` put in that order, in the places they already held.
function applyOrder(ids, moved) {
  const next = [...moved];
  return ids.map(id => moved.includes(id) ? next.shift() : id);
}

// The account's row (table `bags`) as a list of bags. Rows from before several bags hold one.
function accountBags(row) {
  const p = row?.prefs || {};
  const list = Array.isArray(p.bags) && p.bags.length ? p.bags : [{ discs: row?.bag, fcPositions: p.fcPositions }];
  const bags = list.map((b, i) => ({
    id: b.id || 'b' + (i + 1),
    name: b.name || 'My Bag',
    discs: Array.isArray(b.discs) ? b.discs : [],
    fcPositions: b.fcPositions || {},
  }));
  return { bags, activeBagId: (bags.find(b => b.id === p.activeBagId) || bags[0]).id };
}

// Read the account's row, null when there is none. Throws when it can't be read, so nobody saves over it.
async function fetchBagRow(userId) {
  const token = _getNavAuthToken();
  if (!token) throw new Error('no auth token');
  const res = await fetch(`${SUPABASE_URL}/rest/v1/bags?user_id=eq.${encodeURIComponent(userId)}&select=bag,prefs&limit=1`,
    { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json())[0] ?? null;
}

// Save every bag. Returns null, or what went wrong.
async function saveBagRow(userId, prefs, bags, activeBagId) {
  const token = _getNavAuthToken();
  if (!token) return 'No auth token — please sign out and back in';
  const active = bags.find(b => b.id === activeBagId);
  const body = JSON.stringify({
    user_id: userId,
    bag: active?.discs || [],
    prefs: { ...prefs, bags, activeBagId, fcPositions: active?.fcPositions || {} },
  });
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/bags?on_conflict=user_id`, {
      method: 'POST',
      signal: ctrl.signal,
      keepalive: body.length < 60000, // finishes after the page closes; browsers refuse it over 64 KB
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body,
    });
    return res.ok ? null : `HTTP ${res.status}: ${await res.text()}`;
  } catch (e) {
    return e.name === 'AbortError' ? 'Request timed out' : e.message;
  } finally { clearTimeout(tid); }
}
