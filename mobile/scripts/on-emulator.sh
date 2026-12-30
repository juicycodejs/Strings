#!/usr/bin/env bash
# Everything that needs an Android phone. Both parts always run, so that one
# failure doesn't hide another.
cd "$(dirname "$0")/../android" || exit 1
failed=0
./gradlew --no-daemon connectedDebugAndroidTest || failed=1
bash ../scripts/pictures-android.sh || failed=1
exit $failed
