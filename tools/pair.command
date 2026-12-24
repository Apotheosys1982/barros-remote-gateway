#!/bin/zsh
# Local initial enrollment only. Never retire existing credentials.
set -eu
cd "${0:A:h}/.."
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export GATEWAY_HOME="${GATEWAY_HOME:-$HOME/Library/Application Support/BARROS Gateway}"
node --input-type=module -e 'import {file,read,check} from "./server/store.mjs"; const s=read(file);check(!s.devices.some(d=>s.users.some(u=>u.role==="owner"&&d.user===u.id)))' || { echo "No unpaired installation found. Use the documented owner recovery process if needed."; exit 1; }
if launchctl print "gui/$(id -u)/com.barros.RemoteGateway" >/dev/null 2>&1; then
  node tools/macos.mjs stop
  sleep 2
fi
node tools/manage.mjs pair
node tools/macos.mjs start
open -a TextEdit "$GATEWAY_HOME/Pairing.txt"
