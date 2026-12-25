// Bag links and the bag kept on this device. Shared by My Bag and Disc Archive; needs discs.js.
// Tests: tests/bag-store.test.mjs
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
