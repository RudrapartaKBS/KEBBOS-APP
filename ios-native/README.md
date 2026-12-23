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

The manual workflow uses Xcode automatic signing and an App Store Connect team API key with permission to manage signing resources and upload builds. Apple may create signing resources when the workflow runs. Store these values in a protected GitHub environment named testflight.

- APPLE_TEAM_ID
- ASC_KEY_ID
- ASC_ISSUER_ID
- ASC_API_KEY_BASE64 (base64 of the downloaded .p8 key)

Never commit credentials or share the private key in chat. Use the workflow's submit input only when ready to upload. The workflow must exist on the default branch to be manually dispatched from GitHub Actions; select the desired branch when running it. The run number is used as the build number. TestFlight processing happens in App Store Connect after upload.
