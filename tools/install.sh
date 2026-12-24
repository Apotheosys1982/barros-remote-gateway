#!/bin/sh
set -eu
umask 077
# Use from a reviewed release directory. Never download or run a remote installer.
node -e "const [a,b]=process.versions.node.split('.').map(Number); if(a<22 || a===22&&b<18)process.exit(1)"
command -v npm >/dev/null
npm ci --prefer-offline --no-fund --no-audit
npm run build
npm test
node tools/check-demo.mjs
echo 'Gateway installed. Keep the data folder separate. See INSTALLATION.md.'
