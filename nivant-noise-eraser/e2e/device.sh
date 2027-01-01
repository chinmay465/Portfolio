#!/usr/bin/env bash
# Tries the built APK on a running emulator: opens a long MKV, plays it, saves a cleaned copy,
# then checks the copy. Usage: e2e/device.sh <apk>. Needs adb, ffmpeg and python3.
set -euo pipefail
APK=$1
PKG=com.chinmay465.nivant
OUT=e2e/device
mkdir -p "$OUT"
shot() { adb exec-out screencap -p > "$OUT/$1.png" || true; }
trap 'shot 99-last; adb logcat -d > "$OUT/logcat.txt" || true' EXIT

# Real speech in real noise, looped to three minutes, 44.1 kHz so resampling is tested too.
curl -fsSL -o "$OUT/speech.wav" \
  https://github.com/k2-fsa/sherpa-onnx/releases/download/speech-enhancement-models/speech_with_noise.wav
ffmpeg -v error -y -f lavfi -i testsrc2=s=640x360:r=25 -stream_loop -1 -i "$OUT/speech.wav" -t 180 \
  -c:v libx264 -preset ultrafast -pix_fmt yuv420p -c:a aac -ar 44100 -ac 2 "$OUT/long.mkv"

adb install -r "$APK"
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS || true
adb shell mkdir -p /sdcard/Movies
adb push "$OUT/long.mkv" /sdcard/Movies/long.mkv
adb shell content call --method scan_volume --uri content://media --arg external_primary
ID=$(adb shell content query --uri content://media/external/video/media --projection _id:_display_name |
  grep long.mkv | sed -E 's/.*_id=([0-9]+).*/\1/' | head -1)
echo "Media id: $ID"

tap() { # tap the first element whose text or description contains $1, waiting up to $2 seconds
  for _ in $(seq 1 "${2:-30}"); do
    adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 || true
    adb pull /sdcard/ui.xml "$OUT/ui.xml" > /dev/null 2>&1 || true
    if XY=$(python3 e2e/find_node.py "$OUT/ui.xml" "$1"); then
      # shellcheck disable=SC2086
      adb shell input tap $XY
      return 0
    fi
    sleep 1
  done
  echo "Never saw: $1"
  return 1
}

adb logcat -c
adb shell am start -W -n $PKG/.MainActivity
sleep 6
shot 01-home
adb shell am start -W -a android.intent.action.VIEW -n $PKG/.MainActivity --grant-read-uri-permission \
  -d "content://media/external/video/media/$ID" -t video/x-matroska
sleep 12
shot 02-playing
adb shell dumpsys media.audio_flinger | grep -i "$PKG" | head -3 || true

tap "Save cleaned copy"
sleep 5
shot 03-saving
# Saving has to go on without the app in front.
adb shell input keyevent KEYCODE_HOME

SAVED=""
for _ in $(seq 1 300); do
  SAVED=$(adb shell content query --uri content://media/external/video/media --projection _display_name:is_pending |
    grep 'Nivant' | grep 'is_pending=0' || true)
  [ -n "$SAVED" ] && break
  if adb logcat -d | grep -q "FATAL EXCEPTION"; then echo "The app crashed"; break; fi
  sleep 2
done
[ -n "$SAVED" ] || { echo "No saved copy"; adb logcat -d | tail -200; exit 1; }
adb shell am start -W -n $PKG/.MainActivity
sleep 3
shot 04-saved

adb pull "/sdcard/Movies/Nivant/long (Nivant).mp4" "$OUT/copy.mp4"
python3 e2e/check_copy.py "$OUT/long.mkv" "$OUT/copy.mp4"
if adb logcat -d | grep -A20 "FATAL EXCEPTION"; then exit 1; fi
