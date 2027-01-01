#!/usr/bin/env bash
# Tries the built APK on a running emulator: opens a long MKV, plays it, saves a cleaned copy,
# then checks the copy. Usage: e2e/device.sh <apk>. Needs adb, ffmpeg and python3.
set -euo pipefail
APK=$1
PKG=com.chinmay465.nivant
OUT=e2e/device
mkdir -p "$OUT"
shot() { adb exec-out screencap -p > "$OUT/$1.png" || true; }
screen_text() {
  python3 - "$OUT/ui.xml" <<'PY' || echo "(no readable screen)"
import sys, xml.etree.ElementTree as ET
print(" | ".join(t for n in ET.parse(sys.argv[1]).iter("node") for t in [n.get("text") or n.get("content-desc")] if t))
PY
}
finish() {
  code=$?
  shot 99-last
  adb logcat -d > "$OUT/logcat.txt" || true
  if [ "$code" != 0 ]; then
    echo "--- on screen"; screen_text 2> /dev/null
    echo "--- app log"
    grep -E " (ReactNativeJS|ExoPlayerImpl|Transformer|MediaCodec|ExportService|TransformerInternal|CCodec) *:" "$OUT/logcat.txt" | tail -40 | cut -c1-300 || true
    echo "--- crashes"
    adb logcat -b crash -d | head -120 | cut -c1-300
  fi
}
trap finish EXIT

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
    adb shell rm -f /sdcard/ui.xml
    LAST_DUMP=$(adb shell uiautomator dump /sdcard/ui.xml 2>&1 || true)
    adb pull /sdcard/ui.xml "$OUT/ui.xml" > /dev/null 2>&1 || true
    if XY=$(python3 e2e/find_node.py "$OUT/ui.xml" "$1"); then
      # shellcheck disable=SC2086
      adb shell input tap $XY
      return 0
    fi
    sleep 1
  done
  echo "Never saw: $1 (last screen read: $LAST_DUMP)"
  return 1
}

in_front() { # the app must still be running and on top
  adb shell dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" | grep -q "$PKG" ||
    { echo "The app is not in front after: $1"; exit 1; }
}

adb logcat -c
adb logcat -b crash -c
adb shell settings put global hide_error_dialogs 1
adb shell am start -W -n $PKG/.MainActivity
sleep 6
shot 01-home
in_front home
adb shell am start -W -a android.intent.action.VIEW -n $PKG/.MainActivity --grant-read-uri-permission \
  -d "content://media/external/video/media/$ID" -t video/x-matroska
sleep 12
shot 02-playing
in_front playing
adb shell dumpsys media.audio_flinger | grep -i "$PKG" | head -3 || true

# Leaving the app has to pause the video.
adb shell input keyevent KEYCODE_HOME
sleep 3
adb shell am start -W -n $PKG/.MainActivity
sleep 5
in_front "coming back"
adb shell dumpsys audio | grep "AudioPlaybackConfiguration.*CONTENT_TYPE_MOVIE" | grep -q "state:paused" ||
  { echo "Leaving the app didn't pause the video"; exit 1; }
# The screen can only be read once nothing on it changes, and the player's controls refresh every
# second. A tap on the corner of the video hides them.
adb shell input tap 150 420
sleep 2
shot 02-paused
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
