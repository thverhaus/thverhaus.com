#!/usr/bin/env bash
# Sama og upprunalega build.sh, nema EKKI undirritað. Undirritun fer fram utan GitHub
# (lykillinn fer aldrei hingað). Niðurstaða: build/Hafid-mtv-unsigned.apk
set -euo pipefail
cd -- "$(dirname -- "$0")"
: "${ANDROID_JAR:?}" "${ANDROID_BUILD_TOOLS:?}" "${ECJ_JAR:?}"
rm -rf build && mkdir -p build/generated build/classes
"$ANDROID_BUILD_TOOLS/aapt" package -f -m -J build/generated -M AndroidManifest.xml -S res -A assets -I "$ANDROID_JAR" -F build/unsigned.apk
java -jar "$ECJ_JAR" -8 -bootclasspath "$ANDROID_JAR" -classpath libs/webkit-1.12.1.jar:libs/core-util-1.1.0.jar:libs/annotation-jvm-1.8.1.jar:libs/zxing-core-3.5.3.jar -d build/classes src/is/hafid/mtv/*.java build/generated/is/hafid/mtv/R.java
"$ANDROID_BUILD_TOOLS/d8" --lib "$ANDROID_JAR" --min-api 23 --output build build/classes/is/hafid/mtv/*.class libs/*.jar
(cd build && zip -q unsigned.apk classes.dex)
mv build/unsigned.apk build/Hafid-mtv-unsigned.apk
