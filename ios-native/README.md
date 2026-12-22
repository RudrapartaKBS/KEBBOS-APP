# Kebbos iOS staging

This SwiftUI client calls the shared staging POS customer API. It includes store selection, menu search and categories, item options, a persistent bag and order history. Test pickup orders are submitted only after confirmation. Card payments and production accounts are not implemented. The UI uses SF Symbols as category illustrations.

## Simulator

On macOS with Xcode and XcodeGen installed, run from the repository root:

```sh
swift ios-native/scripts/make-icon.swift ios-native/Assets.xcassets/AppIcon.appiconset/AppIcon.png
cd ios-native
xcodegen generate
open Kebbos.xcodeproj
```

The iOS native staging workflow builds an unsigned simulator app on a macOS runner. The bundle ID is com.kebbos.mobile. Simulator builds cannot be installed through TestFlight.

## TestFlight signing

The manual Kebbos TestFlight workflow requires an Apple Distribution certificate with its private key exported as a password-protected P12 and an App Store distribution provisioning profile for com.kebbos.mobile. The profile must include the matching certificate. Store the following in a protected GitHub environment named testflight, using GitHub's secret entry interface.

- APPLE_TEAM_ID
- IOS_DISTRIBUTION_P12_BASE64
- IOS_DISTRIBUTION_PASSWORD
- IOS_PROVISIONING_PROFILE_BASE64
- ASC_KEY_ID, ASC_ISSUER_ID and ASC_API_KEY_BASE64 for upload

The App Store Connect API key needs permission to upload this app. Never commit credentials or share them in chat. Set the workflow's submit input to true only when ready to upload. A new build number is required for every upload. The workflow must exist on the default branch to be manually dispatched from GitHub's Actions page; select the desired branch when running it. TestFlight processing happens in App Store Connect after upload.
