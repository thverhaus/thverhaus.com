#!/usr/bin/env bash
# Keyrir appið í Android TV hermi með alvöru gögnum. Vísir er aðeins prófaður með tilbúnum gögnum í ui.js.
set -x
cd -- "$(dirname -- "$0")"; mkdir -p ../../emu; O=$PWD/../../emu
python3 -m http.server 8000 >/dev/null 2>$O/map.log &
K() { for k in "$@"; do adb shell input keyevent $k; sleep 1; done; }
S() { adb exec-out screencap -p > $O/$1.png; }
adb install -r ../build/Glugginn-test.apk || exit 1
adb logcat -c
adb shell dumpsys package com.google.android.webview com.android.webview | grep -m3 versionName > $O/webview.txt
A=is.thverhaus.glugginn/.MainActivity
adb shell am start -n $A; sleep 15; S 01-heim
K DPAD_CENTER; sleep 8; S 02-mbl; K DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT; sleep 7; S 03-200milur; K DPAD_DOWN DPAD_CENTER; sleep 15; S 04-frett; K DPAD_DOWN DPAD_DOWN DPAD_DOWN; S 05-frett; K BACK BACK
K DPAD_RIGHT DPAD_RIGHT DPAD_CENTER; sleep 8; S 06-vedur; K DPAD_DOWN DPAD_DOWN; sleep 1; S 07-vedur; K DPAD_RIGHT; sleep 6; S 08-faskrudsfjordur
K DPAD_CENTER DPAD_DOWN; S 09-stadir; K DPAD_CENTER; sleep 3; S 10-lyklabord; adb shell input text djupivog; sleep 1; K ENTER; sleep 12; S 11-stadaleit; K DPAD_CENTER; sleep 2; S 12-stadir; K BACK BACK
K DPAD_DOWN DPAD_LEFT DPAD_CENTER; sleep 7; S 13-skjalftar; K DPAD_RIGHT DPAD_DOWN DPAD_DOWN; sleep 2; S 14-skjalftar; K BACK
K DPAD_LEFT DPAD_CENTER DPAD_DOWN DPAD_DOWN DPAD_CENTER; sleep 3; adb shell input text 'asgrimur%shalld'; sleep 1; K ENTER; sleep 45; S 15-skipaleit
K DPAD_CENTER; sleep 30; S 16-skip; K DPAD_DOWN DPAD_CENTER; sleep 2; S 17-uppahald; K DPAD_DOWN DPAD_DOWN DPAD_DOWN DPAD_CENTER; sleep 32; S 18-skip-kort
K DPAD_CENTER DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT; S 19-takkar; K DPAD_CENTER; sleep 1; S 20-vistad; K BACK BACK; sleep 1; S 21-skip
adb shell am start -n $A --es testMap http://10.0.2.2:8000/map.html; sleep 8
K DPAD_RIGHT DPAD_UP DPAD_CENTER DPAD_CENTER; sleep 2; K DPAD_RIGHT DPAD_CENTER; sleep 2; K DPAD_RIGHT DPAD_CENTER DPAD_LEFT DPAD_CENTER; sleep 2; S 22-kortaprof
adb logcat -d | grep -iE "AndroidRuntime|FATAL|Glugginn|chromium|thverhaus" | tail -200 > $O/logcat.txt
exit 0
