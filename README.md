# Kebbo's mobile testing builds

Expo React Native shell for the hosted Kebbo's customer preview. The current hosted experience uses demo orders and rewards. A separate POS-connected mode uses the Laravel storefront and its server-side checkout. See below for deployment requirements. Internet access is required.

## Android and iOS

Open this folder in VS Code with Node.js 20 or newer and npm installed.

```sh
npm install
npx eas-cli@latest login
npx eas-cli@latest init
```

Link an Expo project owned by your team. If EAS cannot update the dynamic app config, use the project UUID shown by EAS and set `EAS_PROJECT_ID` in your terminal or in a local ignored `.env` file. You can also link an existing project with `npx eas-cli@latest init --id PROJECT_UUID`. Set `EXPO_PUBLIC_KEBBOS_APP_URL` only if using a different HTTPS deployment. Do not commit credentials.

## POS-connected builds

The POS-connected mode opens the Laravel storefront's /order page. The same server owns the menu, cart, account, checkout and order tracking. The customer can navigate to the website on that same origin. The separate hosted preview remains a demo.

```sh
node --test tests/posConnection.test.js
npx eas-cli@latest build --platform android --profile pos-staging
```

The pos-staging profile targets https://kebbos-pos-staging.up.railway.app/order. This deployment has an access gate. An installable app needs a customer-accessible HTTPS staging storefront or a supported staging sign-in setup. Do not embed access passwords in the app. The build does not bypass the gate.

For production, set EXPO_PUBLIC_KEBBOS_STOREFRONT_URL in the production EAS environment to the public HTTPS Laravel storefront URL. A root URL opens /order. Production builds require this value and show a configuration error if missing. Never put secrets in EXPO_PUBLIC variables.

The POS repository has a separate proposed change that routes pay-on-collection orders and confirmed card payments to the kitchen ticket service. It must be reviewed, tested and deployed on the server. Products need valid POS station assignments. Routing failures are logged and staff can use the existing manual routing action. Verify checkout, payment return, ticket routing and cancellation on staging before any production rollout.

## Website connection

The app opens the Kebbo's website from the customer preview's Account page using Visit Kebbo's website. The website opens inside the app with a button to return to the app. Set `EXPO_PUBLIC_KEBBOS_WEBSITE_URL` to use a different HTTPS website.

The demo preview and the separate preview website keep separate browser storage. For shared orders, deploy the Laravel storefront as the customer website and configure the app to use that same origin. The demo preview does not submit real orders.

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
