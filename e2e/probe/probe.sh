#!/bin/sh
# Runs probe.ts without network and without access to the home directory: extensions are
# third-party code and must not send anything. Usage: probe.sh <id> [arguments of probe.ts]
set -e
root=$(cd "$(dirname "$0")/../.." && pwd)
node=$(dirname "$(dirname "$(command -v node)")")
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
if [ -n "$PROBE_INPUT" ]; then
  cp "$PROBE_INPUT" "$scratch/input.json"
fi
bwrap --ro-bind / / --dev /dev --proc /proc --tmpfs /home --bind "$scratch" /tmp --tmpfs /run \
  --ro-bind "$root" "$root" --ro-bind "$node" "$node" \
  --unshare-net --unshare-pid --unshare-ipc --die-with-parent --clearenv \
  --setenv PATH "$node/bin:/usr/bin:/bin" --setenv HOME /tmp ${PROBE_LOGS:+--setenv PROBE_LOGS 1} \
  --chdir "$root" node --no-warnings --import ./test/vscode-host/register.ts e2e/probe/probe.ts "$@"
