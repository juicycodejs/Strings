#!/usr/bin/env bash
# Installs the hardened test version on the running emulator, opens it cold,
# and uses it by touch. Scrambling and shrinking can break an app in ways its
# tests never see. The landing page has to show, and a private one must not.
set -euo pipefail
cd "$(dirname "$0")/../android"
app=io.github.juicycodejs.strings.staging
mkdir -p pictures
stop() { echo "::error::hardened Android app: $1"; exit 1; }
picture() { adb exec-out screencap -p > "pictures/$1.png"; }

# Finds words on the screen the way a screen reader would, and taps them. A web
# page takes a moment to describe itself the first time it's asked.
tap() {
  local screen at left top right bottom
  for _ in $(seq 12); do
    adb shell uiautomator dump /sdcard/screen.xml > /dev/null 2>&1 || true
    screen=$(adb exec-out cat /sdcard/screen.xml 2> /dev/null | tr '>' '\n' || true)
    at=$(grep -m1 -E "(text|content-desc)=\"$1" <<<"$screen" | grep -oE '\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]' | tr -c '0-9\n' ' ' || true)
    if [ -n "$at" ]; then
      read -r left top right bottom <<<"$at"
      adb shell input tap $(((left + right) / 2)) $(((top + bottom) / 2))
      return
    fi
    sleep 2
  done
  stop "couldn't find \"$1\". The screen says: $(grep -oE '(text|content-desc)="[^"]+' <<<"$screen" | cut -d'"' -f2 | head -12 | paste -sd'|' || true)"
}

adb install -r app/build/outputs/apk/staging/app-staging.apk > /dev/null || stop "wouldn't install"
adb shell am start -W -n "$app/io.github.juicycodejs.strings.MainActivity" | tee pictures/start.txt
sleep 6; picture 1-landing
tap "Get help"; sleep 3; picture 2-help
adb shell input keyevent BACK; sleep 2
tap "Skip to the survey"; sleep 3; picture 3-survey-is-black
adb shell pidof "$app" > /dev/null || stop "it closed by itself"

python3 - <<'P' || stop "the pictures aren't right"
from PIL import Image
black = {}
for name in ("1-landing", "2-help", "3-survey-is-black"):
    dots = Image.open(f"pictures/{name}.png").convert("RGB").resize((90, 200)).tobytes()
    black[name] = sum(dots[i:i + 3] == b"\0\0\0" for i in range(0, len(dots), 3)) / (90 * 200)
print({name: f"{share:.0%} black" for name, share in black.items()})
assert black["1-landing"] < 0.5 and black["2-help"] < 0.5, "a page that may be seen is hidden"
assert black["3-survey-is-black"] > 0.9, "a private page can be seen in a screenshot"
for name in ("1-landing", "2-help"): # Behind the clock, and just below it.
    picture = Image.open(f"pictures/{name}.png").convert("RGB")
    behind, below = (picture.getpixel((picture.width // 2, round(picture.height * y))) for y in (0.015, 0.065))
    assert all(abs(a - b) < 10 for a, b in zip(behind, below)), f"{name}: the strip behind the clock is {behind} and the sky is {below}"
P
echo "The hardened app opens, works by touch, and hides what's private."
