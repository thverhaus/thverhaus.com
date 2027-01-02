#!/usr/bin/env bash
# Keyrir appið í Android TV hermi. Vísir er ekki prófaður hér (aðeins með tilbúnum gögnum í ui.js).
set -x
cd -- "$(dirname -- "$0")"; mkdir -p ../../emu; O=$PWD/../../emu
python3 -m http.server 8000 >/dev/null 2>$O/map.log &
K() { for k in "$@"; do adb shell input keyevent $k; sleep 1; done; }
S() { adb exec-out screencap -p > $O/$1.png; }
adb install -r ../build/Glugginn-test.apk || exit 1
adb logcat -c
adb shell dumpsys package com.google.android.webview com.android.webview | grep -m3 versionName > $O/webview.txt
A=is.thverhaus.glugginn/.MainActivity
adb shell am start -n $A; sleep 15; S 1-heim
K DPAD_CENTER; sleep 8; S 2-mbl; K DPAD_DOWN DPAD_CENTER; sleep 20; S 3-frett; K DPAD_DOWN DPAD_DOWN; S 3b-frett; K BACK BACK
K DPAD_DOWN DPAD_CENTER; sleep 8; S 4-vedur; K DPAD_DOWN; S 4b-vedur; K BACK
adb shell am start -n $A --es testMap http://10.0.2.2:8000/map.html; sleep 8; S 5-kort
echo MARK-pan >> $O/map.log; K DPAD_RIGHT DPAD_UP
echo MARK-zoomin >> $O/map.log; K DPAD_CENTER DPAD_CENTER; sleep 2; S 5b-kort
echo MARK-zoomout >> $O/map.log; K DPAD_RIGHT DPAD_CENTER; sleep 2
echo MARK-click >> $O/map.log; K DPAD_RIGHT DPAD_CENTER DPAD_LEFT DPAD_CENTER; sleep 2; S 5c-kort
K BACK BACK; sleep 1; S 6-heim
K DPAD_RIGHT DPAD_CENTER; sleep 40; S 7-marinetraffic; K DPAD_CENTER DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_CENTER; sleep 25; S 7b-marinetraffic; K BACK BACK; sleep 2
adb shell dumpsys activity activities | grep -m2 -i resumed > $O/resumed.txt
adb logcat -d | grep -iE "AndroidRuntime|Glugginn|chromium|thverhaus" | tail -150 > $O/logcat.txt
exit 0
