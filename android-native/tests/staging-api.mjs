import assert from 'node:assert/strict';

const origin = process.env.POS_ORIGIN || 'https://kebbos-shared-pos-staging.up.railway.app';
const response = await fetch(origin + '/api/customer/menu', { signal: AbortSignal.timeout(30000) });
assert.equal(response.status, 200, 'POS menu is reachable');
const data = await response.json();
assert(data.stores.some(s => s.status === 'open'), 'An open pickup store exists');
assert(data.menu.length > 0, 'Menu contains items');
assert.equal(new Set(data.menu.map(i => i.id)).size, data.menu.length, 'Item IDs are unique');
for (const item of data.menu) {
  assert(Number.isInteger(item.id) && Number.isInteger(item.price) && item.price >= 0);
  assert(Array.isArray(item.options));
  for (const option of item.options) assert(Number.isInteger(option.id) && Number.isInteger(option.price));
}
const protectedOrders = await fetch(origin + '/api/customer/orders', { signal: AbortSignal.timeout(30000) });
assert.equal(protectedOrders.status, 401, 'Orders require a customer session');
console.log('Staging POS read-only checks passed:', data.menu.length, 'items');
