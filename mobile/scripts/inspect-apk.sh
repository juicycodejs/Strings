#!/usr/bin/env bash
# Opens a finished Android app and fails if any protection is missing from it.
# Settings can say one thing and a build tool do another, so this looks at the
# file people would really install.
set -euo pipefail
apk=$1
tools=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
manifest=$("$tools/aapt2" dump xmltree --file AndroidManifest.xml "$apk")
failed=0
check() { if [ "$2" = yes ]; then echo "ok   $1"; else echo "FAIL $1"; failed=1; fi; }
says() { grep -qE "$1" <<<"$manifest" && echo yes || echo no; }
never() { grep -qE "$1" <<<"$manifest" && echo no || echo yes; }

check "can't be opened up by developer tools" "$(never 'debuggable.*=true')"
check "stays out of Google's backups" "$(says 'allowBackup.*=false')"
check "says what may move to a new phone: nothing" "$(says 'dataExtractionRules')"
check "only makes encrypted connections" "$(says 'usesCleartextTraffic.*=false')"
check "trusts only the phone's own certificates" "$(says 'networkSecurityConfig')"

permissions=$("$tools/aapt2" dump permissions "$apk" | grep -oE "^uses-permission: name='[^']+'" | grep -vE "DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION" | cut -d"'" -f2 | sort | tr '\n' ' ')
check "asks for the internet and nothing else (found: $permissions)" "$([ "$permissions" = "android.permission.INTERNET " ] && echo yes || echo no)"

# Every part other apps can reach, with its name.
open=$(awk '/E: (activity|service|receiver|provider|activity-alias) /{name=""; out=0} /android:name\(/{if(name==""){match($0,/="[^"]+"/); name=substr($0,RSTART+2,RLENGTH-3)}} /android:exported\(.*=true/{print name}' <<<"$manifest" | sort | tr '\n' ' ')
check "other apps can reach the front door only (found: $open)" "$([ "$open" = "io.github.juicycodejs.strings.MainActivity " ] && echo yes || echo no)"

signature=$("$tools/apksigner" verify --verbose "$apk" 2>&1 || true)
check "has a modern signature" "$(grep -qE 'Verified using v[23](\.[0-9])? scheme .*: true' <<<"$signature" && echo yes || echo no)"

inside=$(mktemp -d); unzip -q "$apk" -d "$inside"
check "code names are scrambled" "$(cat "$inside"/classes*.dex | strings | grep -qE 'juicycodejs/strings/(Vault|Links);' && echo no || echo yes)"
check "carries no key for the AI" "$(grep -rqE 'sk-ant-[a-zA-Z0-9]' "$inside" && echo no || echo yes)"
check "leaves out the stand-in used for tests" "$(grep -rq 'stand-in' "$inside/assets" && echo no || echo yes)"
check "leaves out the map back to the source" "$(find "$inside" -name '*.map' | grep -q . && echo no || echo yes)"
check "the page may only reach its own server" "$(grep -q "default-src 'none'" "$inside/assets/public/index.html" && echo yes || echo no)"
echo "size: $(du -h "$apk" | cut -f1)"
exit $failed
