# Kebbo's Android native staging client

The menu, product customisation, bag and order history are native Android views written in Java. The client talks directly to the shared POS customer API over HTTPS. It contains no WebView or JavaScript runtime. Category illustrations are drawn locally and are not product photographs.

## Build

Use JDK 17, Android SDK 35, build-tools 35.0.0 and Gradle 8.13.

```sh
gradle -p android-native :app:assembleDebug
```

The APK is at android-native/app/build/outputs/apk/debug/app-debug.apk. The GitHub Actions workflow also builds, lints, verifies the signature and installs and launches the app on an Android emulator. Its read-only API smoke test checks the staging menu and protected orders endpoint.

## Testing

The staging application ID is com.kebbos.customer.native.staging. It can coexist with the previous WebView staging app. Debug signatures may differ between builds; uninstall the earlier native staging build if Android reports a signature conflict. Uninstalling removes its local session and bag.

The app needs internet access. Pickup orders are sent to the shared staging POS only after confirmation. The native client currently sends unpaid test orders and does not collect card payments. The POS validates prices, options and store availability. Customer history is tied to the device session.

## Production

Release builds have no configured POS URL or signing key. Configure a production API origin, payment flow, stable signing and store distribution before release. Keep signing secrets out of Git. The existing iOS project is unchanged.
