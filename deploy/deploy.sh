#!/bin/sh
# Builds on this computer and updates AskByCall on the server. Usage: deploy/deploy.sh user@server
# It touches only /opt/askbycall. The secrets already on the server stay as they are.
set -eu
cd "$(dirname "$0")/.."
npm run build
box=$(mktemp -d); trap 'rm -rf "$box"' EXIT
mkdir -p "$box/app/scripts"
cp -R .next/standalone/. "$box/app/"
cp -R .next/static "$box/app/.next/static"
cp -R db "$box/app/"
cp scripts/migrate.mjs scripts/give-line.mjs "$box/app/scripts/"
cp deploy/Dockerfile "$box/app/"
cp deploy/compose.yml "$box/"
rm -f "$box"/app/.env*
rm -rf "$box/app/files" # The Android app has its own script, deploy/apk.sh.
COPYFILE_DISABLE=1 tar -C "$box" -czf - app compose.yml | ssh "$1" 'set -e; cd /opt/askbycall; mkdir -p files; chmod 755 files; rm -rf app.new; mkdir app.new; tar -xzf - -C app.new --no-same-owner; rm -rf app.old; mv app app.old; mv app.new/app app; mv app.new/compose.yml compose.yml; rmdir app.new; chmod -R a+rX app; docker compose up -d --build --wait'
