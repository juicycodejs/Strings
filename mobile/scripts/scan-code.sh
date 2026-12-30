#!/usr/bin/env bash
# Looks for known weak spots in the Kotlin, the Swift and the finished manifest.
# Build the release version first: its manifest includes what libraries add.
set -euo pipefail
cd "$(dirname "$0")/.."
stop() { echo "::error::code scan: $1"; exit 1; }
work=$(mktemp -d)
python3 -m venv "$work/tools" || stop "couldn't set up its tools"
"$work/tools/bin/pip" install --quiet --disable-pip-version-check mobsfscan==1.2.0 || stop "couldn't install its tools"
export PATH="$work/tools/bin:$PATH"

mkdir "$work/code"
manifest=android/app/build/intermediates/merged_manifests/release/processReleaseManifest/AndroidManifest.xml
[ -f "$manifest" ] || stop "no finished manifest. Run ./gradlew assembleRelease first"
cp -r "$manifest" android/app/src/main/java android/app/src/main/res/xml/network.xml ios/App/App/*.swift ios/App/App/Info.plist "$work/code"

mobsfscan --json --output "$work/found.json" "$work/code" > /dev/null 2>&1 || true
[ -s "$work/found.json" ] || stop "it gave no answer"
# Without its helper it reads no code at all, and reports that nothing's wrong.
problems=$(jq -r '.errors[] | tostring | .[0:300]' "$work/found.json"); [ -z "$problems" ] || stop "$problems"
found=$(jq -r '.results | to_entries[] | select(.value.metadata.severity != "INFO") | "\(.key): \(.value.metadata.description)"' "$work/found.json" | tr '\n' ' ')
[ -z "$found" ] || stop "$found"
echo "No weak spots found."
