#!/usr/bin/env bash
set -euo pipefail
adb install -r android-native/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -W -n com.kebbos.customer.native.staging/com.kebbos.customer.MainActivity
for attempt in $(seq 1 30); do
  adb shell uiautomator dump /sdcard/window.xml >/dev/null 2>&1 || true
  if adb shell cat /sdcard/window.xml | grep -q 'Search the menu'; then
    echo 'Native menu rendered on emulator'
    exit 0
  fi
  sleep 3
done
adb logcat -d -s AndroidRuntime:E || true
echo 'Native menu did not render' >&2
exit 1
