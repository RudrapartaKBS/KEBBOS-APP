# Kebbo’s Android staging app

This Java Android app uses the device WebView. It loads the shared POS customer page, which calls the same origin's customer API. No React Native runtime or processor-specific native libraries are bundled. Internet access and an up-to-date Android System WebView are required.

## Build
Install JDK 17, Android SDK platform 35, build-tools 35.0.0, and Gradle 8.13.

From the repository root:
```sh
gradle -p android-native :app:assembleDebug
```
The APK is at android-native/app/build/outputs/apk/debug/app-debug.apk. The GitHub Actions workflow also builds and verifies it.

## Testing
The debug package is com.kebbos.customer.staging so it can coexist with the earlier com.kebbos.customer app. Debug signing keys differ across machines and CI runs. If an update reports a signature conflict, uninstall the staging app first. Uninstalling removes its local session.

The staging URL is configured in app/build.gradle. Orders and payments are for staging testing only. Release builds intentionally have no customer URL or signing configuration. Configure a verified production origin and a protected release signing key before producing a store build. Keep signing keys and passwords out of Git.

Run the plain Java navigation tests with JDK 17:
```sh
mkdir -p /tmp/kebbos-test
javac -d /tmp/kebbos-test app/src/main/java/com/kebbos/customer/NavigationPolicy.java tests/NavigationPolicyTest.java
java -cp /tmp/kebbos-test NavigationPolicyTest
```
