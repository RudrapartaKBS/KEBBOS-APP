# Kebbo's mobile testing builds

Expo React Native shell for the hosted Kebbo's customer preview. The current hosted experience uses demo orders and rewards. Connecting the live POS, payments and customer accounts remains separate work. Internet access is required.

## Android and iOS

Open this folder in VS Code with Node.js 20 or newer and npm installed.

```sh
npm install
npx eas-cli@latest login
npx eas-cli@latest init
```

Link an Expo project owned by your team. If EAS cannot update the dynamic app config, use the project UUID shown by EAS and set `EAS_PROJECT_ID` in your terminal or in a local ignored `.env` file. You can also link an existing project with `npx eas-cli@latest init --id PROJECT_UUID`. Set `EXPO_PUBLIC_KEBBOS_APP_URL` only if using a different HTTPS deployment. Do not commit credentials.

## Website connection

The app opens the Kebbo's website from the customer preview's Account page using Visit Kebbo's website. The website opens inside the app with a button to return to the app. Set `EXPO_PUBLIC_KEBBOS_WEBSITE_URL` to use a different HTTPS website.

The app preview and website currently keep separate browser storage. Shared carts, customer sessions, orders and rewards require a common server integration. The current preview does not submit real orders to the POS.

Android installable APK

```sh
npx eas-cli@latest build --platform android --profile preview
```

iOS App Store Connect build for TestFlight

```sh
npx eas-cli@latest build --platform ios --profile production
npx eas-cli@latest submit --platform ios --profile production --latest
```

Apple Developer Program membership, an App Store Connect app record matching `com.kebbos.customer`, and valid signing credentials are required. Configure these in EAS/Apple when prompted. After processing, add the build to a TestFlight group in App Store Connect. External testing may require Beta App Review.

Google Play testing uses the production Android App Bundle

```sh
npx eas-cli@latest build --platform android --profile production
```

Upload the resulting AAB to a Google Play testing track. The preview APK can be installed directly on Android.

## GitHub Actions

The manual Build mobile apps workflow supports Android APK and store builds. Set the repository variable `EAS_PROJECT_ID` and secret `EXPO_TOKEN` in GitHub Actions settings. Configure signing credentials in the linked EAS project first. Run the workflow from Actions. It builds only and does not automatically submit or release to either store.

The bundle identifiers are proposed defaults. Confirm availability in Apple and Google developer accounts before the first store build.
