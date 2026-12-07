#!/usr/bin/env bash
# Byggir Næturljós án Gradle (aapt + ecj + d8), eins og Hafið MTV. Niðurstaða: build/Naeturljos-unsigned.apk
set -euo pipefail
cd -- "$(dirname -- "$0")"
: "${ANDROID_JAR:?}" "${ANDROID_BUILD_TOOLS:?}" "${ECJ_JAR:?}"
rm -rf build && mkdir -p build/generated build/classes
"$ANDROID_BUILD_TOOLS/aapt" package -f -m -J build/generated -M AndroidManifest.xml -S res -A assets -I "$ANDROID_JAR" -F build/unsigned.apk
java -jar "$ECJ_JAR" -8 -nowarn -bootclasspath "$ANDROID_JAR" -d build/classes \
  src/is/thverhaus/naeturljos/*.java build/generated/is/thverhaus/naeturljos/R.java
"$ANDROID_BUILD_TOOLS/d8" --release --lib "$ANDROID_JAR" --min-api 23 --output build $(find build/classes -name '*.class')
(cd build && zip -q unsigned.apk classes.dex)
"$ANDROID_BUILD_TOOLS/zipalign" -f -p 4 build/unsigned.apk build/Naeturljos-unsigned.apk
