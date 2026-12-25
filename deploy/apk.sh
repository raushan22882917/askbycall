#!/bin/sh
# Copies the Android test app to the server. Usage: deploy/apk.sh user@server
set -eu
cd "$(dirname "$0")/.."
apk=mobile/android/app/build/outputs/apk/release/app-release.apk
scp "$apk" "$1:/opt/askbycall/files/askbycall.apk.new"
ssh "$1" 'cd /opt/askbycall/files && chmod 644 askbycall.apk.new && mv askbycall.apk.new askbycall.apk && ls -l askbycall.apk'
