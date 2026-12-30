#!/usr/bin/env bash
# Installs the hardened test version on the running emulator, opens it cold,
# and uses it by touch. Scrambling and shrinking can break an app in ways its
# tests never see. The landing page has to show, and a private one must not.
set -euo pipefail
cd "$(dirname "$0")/../android"
app=io.github.juicycodejs.strings.staging
mkdir -p pictures
stop() { echo "::error::hardened Android app: $1"; exit 1; } # Its output has to reach the log even from inside $(...).
picture() { adb exec-out screencap -p > "pictures/$1.png"; }

# Finds words on the screen the way a screen reader would, and says where they
# are. A web page takes a moment to describe itself the first time it's asked.
find_words() {
  local screen spot
  for _ in $(seq 12); do
    adb shell uiautomator dump /sdcard/screen.xml > /dev/null 2>&1 || true
    screen=$(adb exec-out cat /sdcard/screen.xml 2> /dev/null | tr '>' '\n' || true)
    spot=$(grep -m1 -E "(text|content-desc)=\"$1" <<<"$screen" | grep -oE '\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]' | tr -c '0-9\n' ' ' || true)
    if [ -n "$spot" ]; then echo "$spot"; return; fi
    sleep 2
  done
  stop "couldn't find \"$1\" $2. The screen says: $(grep -oE '(text|content-desc)="[^"]+' <<<"$screen" | cut -d'"' -f2 | head -12 | paste -sd'|' || true)" >&2
}
tap() {
  local left top right bottom spot
  spot=$(find_words "$1" "$2") || exit 1
  read -r left top right bottom <<<"$spot"
  adb shell input tap $(((left + right) / 2)) $(((top + bottom) / 2))
}
see() { find_words "$1" "$2" > /dev/null || exit 1; }

adb install -r app/build/outputs/apk/staging/app-staging.apk > /dev/null || stop "wouldn't install"
adb shell am start -W -n "$app/io.github.juicycodejs.strings.MainActivity" | tee pictures/start.txt
see "It feels like one big knot" "after opening the app"; picture 1-landing
tap "Get help" "on the landing page"
see "Talk to a real person" "after tapping Get help"; sleep 1; picture 2-help
adb shell input keyevent BACK
see "It feels like one big knot" "after going back"
tap "Skip to the survey" "on the landing page"
see "Where are you" "after skipping to the survey"; sleep 1; picture 3-survey-is-black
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
