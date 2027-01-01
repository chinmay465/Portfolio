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
for n in ET.parse(sys.argv[1]).iter("node"):
    if n.get("text") or n.get("content-desc"):
        print(n.get("bounds"), n.get("text") or n.get("content-desc"))
PY
}
finish() {
  code=$?
  shot 99-last
  adb logcat -d > "$OUT/logcat.txt" || true
  if [ "$code" != 0 ]; then
    echo "--- on screen"; screen_text 2> /dev/null
    echo "--- app log"
    grep -E " (ReactNativeJS|ExoPlayerImpl|NivantExport) *:" "$OUT/logcat.txt" | tail -40 | cut -c1-300 || true
    echo "--- crashes"
    adb logcat -b crash -d | head -120 | cut -c1-300
  fi
}
trap finish EXIT

# Real speech in real noise, looped to three minutes, 44.1 kHz so resampling is tested too.
curl -fsSL -o "$OUT/speech.wav" \
  https://github.com/k2-fsa/sherpa-onnx/releases/download/speech-enhancement-models/speech_with_noise.wav
# The picture has B-frames, as most videos do.
ffmpeg -v error -y -f lavfi -i testsrc2=s=640x360:r=25 -stream_loop -1 -i "$OUT/speech.wav" -t 180 \
  -c:v libx264 -preset veryfast -bf 2 -pix_fmt yuv420p -c:a aac -ar 44100 -ac 2 "$OUT/long.mkv"
# Half an hour, long enough for the fast model, with pixels that aren't square and no index.
ffmpeg -v error -y -f lavfi -i testsrc2=s=320x180:r=25 -stream_loop -1 -i "$OUT/speech.wav" -t 1800 -vf setsar=4/3 \
  -c:v libx264 -preset ultrafast -bf 2 -pix_fmt yuv420p -c:a aac -ar 48000 -ac 2 "$OUT/whole.mkv"
python3 e2e/break_mkv.py "$OUT/whole.mkv" "$OUT/odd.mkv"

adb install -r "$APK"
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS || true
adb shell mkdir -p /sdcard/Movies
for f in long odd; do adb push "$OUT/$f.mkv" "/sdcard/Movies/$f.mkv"; done
adb shell content call --method scan_volume --uri content://media --arg external_primary

# Opens a file from Movies the way "Open with" does, lets it play, then leaves and comes back.
open_and_pause() {
  ID=$(adb shell content query --uri content://media/external/video/media --projection _id:_display_name |
    grep "$1.mkv" | sed -E 's/.*_id=([0-9]+).*/\1/')
  adb shell am start -W -a android.intent.action.VIEW -n $PKG/.MainActivity --grant-read-uri-permission \
    -d "content://media/external/video/media/$ID" -t video/x-matroska
  sleep 12
  shot "$1-playing"
  in_front "playing $1"
  # Leaving the app has to pause the video.
  adb shell input keyevent KEYCODE_HOME
  sleep 3
  adb shell am start -W -n $PKG/.MainActivity
  sleep 5
  in_front "coming back to $1"
  PLAYERS=$(adb shell dumpsys audio | grep "AudioPlaybackConfiguration.*CONTENT_TYPE_MOVIE" || true)
  grep -q "state:paused" <<< "$PLAYERS" || { echo "Leaving the app didn't pause the video"; exit 1; }
}

# Taps the middle of the seek bar and expects the time there.
seek_to_middle() {
  tap "Position in video"
  sleep 4
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null
  adb pull /sdcard/ui.xml "$OUT/ui.xml" > /dev/null
  SCREEN=$(screen_text)
  grep -qE "$1" <<< "$SCREEN" || { echo "Seeking didn't reach the middle"; exit 1; }
}

# Saves the open file with the app in the background, and checks the copy.
save_and_check() {
  adb shell input swipe 540 2000 540 1000 300
  sleep 2
  tap "Save cleaned copy"
  sleep 4
  shot "$1-saving"
  adb shell input keyevent KEYCODE_HOME
  SAVED=""
  for _ in $(seq 1 240); do
    SAVED=$(adb shell content query --uri content://media/external/video/media --projection _display_name:is_pending |
      grep "$1 (Nivant)" | grep 'is_pending=0' || true)
    [ -n "$SAVED" ] && break
    LOG=$(adb logcat -d | grep -E "FATAL EXCEPTION|NivantExport: Save failed" || true)
    if [ -n "$LOG" ]; then echo "The save failed"; break; fi
    sleep 2
  done
  [ -n "$SAVED" ] || { echo "No saved copy"; adb logcat -d | grep -E "NivantExport|AndroidRuntime:.*(at |Exc)" | tail -60; exit 1; }
  adb logcat -d -s NivantExport NivantIndex
  adb shell am start -W -n $PKG/.MainActivity
  sleep 3
  shot "$1-saved"
  tap "Dismiss"
  adb pull "/sdcard/Movies/Nivant/$1 (Nivant).mp4" "$OUT/$1-copy.mp4"
  python3 e2e/check_copy.py "$OUT/$1.mkv" "$OUT/$1-copy.mp4"
}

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
  TOP=$(adb shell dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" || true)
  grep -q "$PKG" <<< "$TOP" ||
    { echo "The app is not in front after: $1"; exit 1; }
}

adb logcat -c
adb logcat -b crash -c
adb shell settings put global hide_error_dialogs 1
# The "Viewing full screen" tip, shown once per phone, would cover the button to leave it.
adb shell settings put secure immersive_mode_confirmations confirmed
adb shell am start -W -n $PKG/.MainActivity
sleep 6
shot 01-home
in_front home
open_and_pause long
seek_to_middle "1:(2[5-9]|3[0-5]) / 3:00"

# Waits until the app fills a screen of this size, e.g. 2400,1080 for landscape.
fills() {
  for _ in $(seq 1 15); do
    adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 || true
    adb pull /sdcard/ui.xml "$OUT/ui.xml" > /dev/null 2>&1 || true
    if grep -qE "package=\"$PKG\"[^>]*bounds=\"\[0,0\]\[$1\]\"" "$OUT/ui.xml"; then return 0; fi
    sleep 1
  done
  echo "The app doesn't fill $1 after: $2"
  exit 1
}
tap "Full screen"
fills 2400,1080 "Full screen"
sleep 2
shot 04-fullscreen
tap "Leave full screen"
fills 1080,2400 "Leave full screen"
sleep 2

save_and_check long

open_and_pause odd
seek_to_middle "1[45]:[0-9]{2} / 30:00"
# The fast model has to keep up with playback too: ten seconds later it should be ten further on.
adb shell input swipe 540 2000 540 1000 300
sleep 2
tap "Cleaning while playing: Fast"
adb shell input swipe 540 1100 540 2100 300
sleep 1
tap "Play"
sleep 12
adb shell input keyevent KEYCODE_HOME
sleep 3
adb shell am start -W -n $PKG/.MainActivity
sleep 4
adb shell uiautomator dump /sdcard/ui.xml > /dev/null
adb pull /sdcard/ui.xml "$OUT/ui.xml" > /dev/null
SCREEN=$(screen_text)
grep -E " / 30:00" <<< "$SCREEN" | head -1 || true
grep -qE "15:(0[6-9]|1[0-9]|2[0-5]) / 30:00" <<< "$SCREEN" || { echo "Playing with the fast model didn't keep up"; exit 1; }
save_and_check odd
adb logcat -d -s NivantExport | grep -q "1800.* the fast model" || { echo "The fast model wasn't used"; exit 1; }
if adb logcat -d | grep -A20 "FATAL EXCEPTION"; then exit 1; fi
