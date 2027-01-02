#!/usr/bin/env bash
# Prófar alvöru uppfærslu: útgáfa 0.0 (undirrituð með sama lykli) -> það sem er á thverhaus.com.
set -x
O=$PWD/emu; mkdir -p $O; P=is.thverhaus.glugginn
K() { for k in "$@"; do adb shell input keyevent $k; sleep 1; done; }
S() { adb exec-out screencap -p > $O/$1.png; }
V() { echo "$1 $(adb shell dumpsys package $P | grep -m1 versionName)" | tee -a $O/update.txt; }
for f in glugginn.apk glugginn/latest.json glugginn/releases/Glugginn-0.1.apk; do curl -sS -o /tmp/f -w "%{http_code} %{content_type} $f " https://thverhaus.com/$f; sha256sum < /tmp/f; done | tee $O/live.txt
adb install -r old/Glugginn-old.apk || exit 1
V fyrir
adb shell appops set $P REQUEST_INSTALL_PACKAGES allow
adb shell am start -n $P/.MainActivity; sleep 12
K DPAD_DOWN DPAD_DOWN DPAD_RIGHT DPAD_CENTER; sleep 8; S u1
tapon() { adb shell uiautomator dump /sdcard/u.xml >/dev/null; adb shell cat /sdcard/u.xml | python3 -c "
import re,sys
x=sys.stdin.read()
for n in re.findall(r'<node[^>]*>',x):
  t=re.search(r' text=\"([^\"]*)\"',n).group(1)
  if re.fullmatch(r'$1',t,re.I):
    a=list(map(int,re.findall(r'\d+',re.search(r'bounds=\"([^\"]*)\"',n).group(1))));print((a[0]+a[2])//2,(a[1]+a[3])//2);break"; }
T() { c=$(tapon "$1"); echo "$1 -> $c" >> $O/update.txt; [ -n "$c" ] && adb shell input tap $c; }
T 'Uppfæra'; sleep 15; S u2
T 'install|update'; sleep 15; S u3
V eftir
adb shell am force-stop $P; adb shell am start -n $P/.MainActivity; sleep 12
K DPAD_DOWN DPAD_DOWN DPAD_RIGHT DPAD_CENTER; sleep 8; S u4
adb logcat -d | grep -iE "AndroidRuntime|GlugginnUpdate" | tail -30 > $O/logcat.txt
exit 0
