# Branded native POS menu

Both native clients read the live staging customer API at
`https://kebbos-shared-pos-staging.up.railway.app/api/customer`.
Menu IDs, prices, categories, availability, options and store popularity come
from the POS. Order requests submit POS IDs and option IDs, and the POS
calculates the final price. The clients retain the existing idempotency key and
device session. No POS credentials are embedded.

The product photographs and wordmark are bundled from the existing Kebbo’s
website assets. A normalized product name selects a matching photograph.
Unmapped products show a photo-unavailable state. If a name changes, update
the photo mapping and rebuild. For a larger catalogue, add stable image keys
and descriptions to the POS API.

## Staging catalogue gaps

At inspection the staging API returned 30 products and one modifier (Oat milk
on Latte). The other products do not yet have POS options. Configure approved
options and prices in the POS menu editor, including meat, sauces, extras,
milk, coffee strength and ice where appropriate. The clients display options
returned for each item after refresh. Do not add client-only option IDs or
invent allergen information. Required groups and selection limits need a POS
schema and server validation extension before they can be enforced.

The website repository and shared staging POS currently have separate data
stores. Connecting their production catalogues and customer identities remains
a backend integration task. The app sends unpaid staging pickup orders only;
production payment, delivery and store release configuration remain pending.

## Verification

Run `node tests/branded-menu.mjs` from the repository root to check bundled
assets. The Branded native POS staging workflow builds and lints Android,
checks the staging API and builds the iOS simulator app without signing.
The Android artifact is a debug staging APK. A simulator build cannot be
installed through TestFlight. Signed TestFlight uploads require the existing
protected signing workflow and a new build number.
