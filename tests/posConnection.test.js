const test = require("node:test");
const assert = require("node:assert/strict");
const { resolvePosStorefront, isStaffPath } = require("../posConnection");

test("uses the ordering page on a configured HTTPS storefront", () => {
  assert.equal(resolvePosStorefront("https://pos.example.com/"), "https://pos.example.com/order");
  assert.equal(resolvePosStorefront("https://pos.example.com/menu"), "https://pos.example.com/menu");
  assert.equal(resolvePosStorefront(""), null);
});

test("rejects insecure URLs and embedded credentials", () => {
  for (const url of ["http://pos.example.com", "https://user:pass@pos.example.com", "https://pos.example.com/order?token=secret"]) {
    assert.throws(() => resolvePosStorefront(url));
  }
});

test("keeps staff paths out of customer navigation", () => {
  assert.equal(isStaffPath("/admin/pos/kitchen-board"), true);
  assert.equal(isStaffPath("/staff"), true);
  assert.equal(isStaffPath("/order"), false);
});
