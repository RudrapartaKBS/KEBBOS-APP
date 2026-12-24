# Kebbo's customer mobile app

This repository builds the **customer ordering app** for iOS and Android. It is separate from the Kebbo's POS and staff tools.

## What is in the app

- Live customer menu and available pickup locations from the shared POS customer API
- Search and category filters, product photos, menu options, bag quantities and pickup orders
- Customer order history and clearly labelled preview rewards
- Staging mode: orders are sent to the staging kitchen service; no payment is collected

## Run in Expo Go

1. Install Node.js LTS and Android Studio (Android) or Xcode (iOS on macOS).
2. From this repository, run `npm install`.
3. Run `npx expo start`, then open the project with Expo Go or a simulator.

Set `EXPO_PUBLIC_KEBBOS_POS_URL` only if you need to point at another customer API. The default is the Kebbo's staging API.

## Build an Android APK

Run `npm run build:android:apk`. The EAS `preview` profile produces an installable APK.

## Build for TestFlight

Run `npm run build:ios:testflight`. EAS requires the existing Expo project and Apple signing credentials. This produces an iOS store build; submit it through App Store Connect when it is ready.

## Current backend limits

The deployed customer menu endpoint supplies menu prices, categories, options and store availability. It does not yet return uploaded item photos or descriptions, so the app uses the existing Kebbo's preview menu photos as visual fallbacks. Photos and descriptions will become POS-managed when those fields are added to the deployed customer API.

The app does not include POS screens, staff sign-in, payment collection or live loyalty redemption.
