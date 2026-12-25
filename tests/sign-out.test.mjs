// _performSignOut in supabase-config.js. Run: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../supabase-config.js', import.meta.url), 'utf8');

test("signing out leaves nothing of this account for the next login, but keeps the device's theme and its signed-out bag", () => {
  // Like localStorage: the saved keys are own enumerable properties, the methods aren't.
  const localStorage = Object.create({ removeItem(k) { delete this[k]; } });
  Object.assign(localStorage, {
    'sb-x-auth-token': '{}', bc_at: 'a', bc_rt: 'r',
    bagCreatorSettings: '{"dist":450}', bagCreatorState: '{}', bc_fc_assignments: '{"1":"FW-ne"}',
    bc_theme: 'light', bc_device_bag: '{"discs":["innova|putter|Aviar"]}',
  });
  const window = { location: {} };
  const client = { auth: { signOut: async () => {} } };
  vm.runInNewContext(`${src}\n_performSignOut(client, 'index.html')`, { localStorage, window, client });
  assert.deepEqual(Object.keys(localStorage), ['bc_theme', 'bc_device_bag']);
  assert.equal(window.location.href, 'index.html');
});
