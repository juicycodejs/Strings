#!/usr/bin/env bash
# Installs the hardened test version on the running emulator, opens it cold,
# and takes a few pictures. Private screens must come out black.
set -euo pipefail
cd "$(dirname "$0")/../android"
app=io.github.juicycodejs.strings.staging
mkdir -p pictures
picture() { adb exec-out screencap -p > "pictures/$1.png"; }
tap() { # Finds words on the screen, the way a screen reader would.
  adb shell uiautomator dump /sdcard/screen.xml > /dev/null
  local at; at=$(adb exec-out cat /sdcard/screen.xml | tr '>' '\n' | grep -m1 -E "(text|content-desc)=\"$1" | grep -oE '\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]' | tr -c '0-9\n' ' ')
  read -r left top right bottom <<<"$at"
  adb shell input tap $(((left + right) / 2)) $(((top + bottom) / 2))
}
adb install -r app/build/outputs/apk/staging/app-staging.apk
adb shell am start -W -n "$app/io.github.juicycodejs.strings.MainActivity" | tee pictures/start.txt
sleep 6; picture 1-landing
tap "Get help"; sleep 3; picture 2-help
adb shell input keyevent BACK; sleep 2
tap "Skip to the survey"; sleep 3; picture 3-survey-must-be-black
adb shell pidof "$app"
