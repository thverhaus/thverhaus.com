#!/usr/bin/env bash
# Prófar alvöru uppfærslu: útgáfa 0.0 (undirrituð með sama lykli) -> það sem er á thverhaus.com.
set -x
O=$PWD/emu; mkdir -p $O; P=is.thverhaus.glugginn
K() { for k in "$@"; do adb shell input keyevent $k; sleep 1; done; }
S() { adb exec-out screencap -p > $O/$1.png; }
V() { echo "$1 $(adb shell dumpsys package $P | grep -m1 versionName)" | tee -a $O/update.txt; }
for f in glugginn.apk glugginn/latest.json $(curl -s https://thverhaus.com/glugginn/latest.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["apkUrl"].split("com/")[1])'); do curl -sS -o /tmp/f -w "%{http_code} %{content_type} $f " https://thverhaus.com/$f; sha256sum < /tmp/f; done | tee $O/live.txt
adb install -r old/Glugginn-old.apk || exit 1
V fyrir
adb shell appops set $P REQUEST_INSTALL_PACKAGES allow
for i in $(seq 30); do adb shell ping -c1 -W2 thverhaus.com >/dev/null 2>&1 && break; sleep 2; done; adb shell ping -c1 thverhaus.com >> $O/update.txt 2>&1
adb shell am start -n $P/.MainActivity; sleep 12
K DPAD_DOWN DPAD_RIGHT DPAD_RIGHT DPAD_CENTER DPAD_DOWN DPAD_CENTER; sleep 8; S u1
tapon() { adb shell uiautomator dump /sdcard/u.xml >/dev/null; adb shell cat /sdcard/u.xml | python3 glugginn/qa/find.py "$1"; }
T() { c=$(tapon "$1"); echo "$1 -> $c" >> $O/update.txt; [ -n "$c" ] && adb shell input tap $c; }
K DPAD_CENTER; sleep 15; S u2
T 'install|update'; sleep 15; S u3; adb shell cat /sdcard/u.xml | head -c 6000 > $O/installer.xml
V eftir
adb shell am force-stop $P; adb shell am start -n $P/.MainActivity; sleep 12
K DPAD_DOWN DPAD_RIGHT DPAD_RIGHT DPAD_CENTER DPAD_DOWN DPAD_CENTER; sleep 8; S u4
# hætta, svo ekkert sitji eftir
adb logcat -d | grep -iE "AndroidRuntime|GlugginnUpdate" | tail -30 > $O/logcat.txt
exit 0
