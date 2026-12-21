// Public storefront URL only. Never put POS or payment credentials in the app.
function resolvePosStorefront(value) {
  if (!value || !value.trim()) return null;
  const url = new URL(value.trim());
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
    throw new Error("POS storefront must be a clean HTTPS URL.");
  }
  if (url.pathname === "/") url.pathname = "/order";
  return url.toString();
}

function isStaffPath(pathname) {
  return /^\/(admin|staff|pos)(\/|$)/i.test(pathname);
}

module.exports = { resolvePosStorefront, isStaffPath };
