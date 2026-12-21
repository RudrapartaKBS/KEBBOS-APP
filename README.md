# Kebbo’s mobile builds

The pos-staging profile opens the shared POS customer ordering page at
https://kebbos-shared-pos-staging.up.railway.app/customer.
That page calls the same server's /api/customer endpoints. Orders are stored in the shared staging SQLite database and routed to the test kitchen. This environment is for testing only.

## Verify and build

```sh
node --test tests/posConnection.test.js
npm install
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile pos-staging
```

The staging profile produces an installable Android APK. For iOS device testing, configure Apple signing and build the production profile with a staging storefront URL in a separate testing environment, or configure an internal iOS distribution profile and registered devices. TestFlight requires an Apple Developer membership and App Store Connect signing.

## Production

Set EXPO_PUBLIC_KEBBOS_STOREFRONT_URL in the production EAS environment to the verified production HTTPS customer ordering URL. Production builds require this value. Do not point production builds to staging. Never put passwords or payment secrets in EXPO_PUBLIC variables.

```sh
npx eas-cli@latest build --platform ios --profile production
npx eas-cli@latest submit --platform ios --profile production --latest
npx eas-cli@latest build --platform android --profile production
```

The Android production build is an AAB for Google Play testing. Configure EAS project ownership, signing credentials and store records before submitting. Verify on actual iOS and Android devices, including payment return and session continuity. The separate preview profile uses demo content.
