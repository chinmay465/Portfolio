#!/usr/bin/env bash
# Fails if the built APK could go online. Without the INTERNET permission Android refuses every
# connection the app, or any library in it, might try.
set -euo pipefail
APK=$1
AAPT=$(ls "$ANDROID_HOME"/build-tools/*/aapt2 | sort -V | tail -1)
PERMISSIONS=$("$AAPT" dump permissions "$APK")
echo "$PERMISSIONS"
# The list has to be readable for the check to mean anything.
grep -q 'FOREGROUND_SERVICE' <<< "$PERMISSIONS" || { echo "Couldn't read the permissions"; exit 1; }
if grep -E 'permission\.(INTERNET|ACCESS_NETWORK_STATE|ACCESS_WIFI_STATE|CHANGE_NETWORK_STATE|BLUETOOTH|NEARBY_WIFI_DEVICES)' <<< "$PERMISSIONS"; then
  echo "The APK asks for network access. Nivant must work offline."
  exit 1
fi
echo "No network permission: the app can't send anything anywhere."
