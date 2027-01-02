#!/usr/bin/env bash
set -x
O=$PWD/emu; mkdir -p $O; export O
python3 glugginn/qa/wx.py > $O/wx.txt 2>&1
K() { for k in "$@"; do adb shell input keyevent $k; sleep 1; done; }
adb install -r glugginn/build/Glugginn-test.apk || exit 1
adb shell am start -n is.thverhaus.glugginn/.MainActivity; sleep 12
K DPAD_CENTER; sleep 6; for i in 1 2 3; do K DPAD_CENTER; sleep 14; K BACK DPAD_DOWN; done
adb logcat -d | grep GLCAP > $O/cap.txt
exit 0
