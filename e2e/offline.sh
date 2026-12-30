#!/bin/sh
# Runs a command without network: only the loopback interface exists. Extensions are
# third-party code, and the tests must not send telemetry or any other request.
# Usage: offline.sh <command> [arguments]
set -e
if [ -n "$CI" ]; then
  # GitHub's runners allow sudo, but not user namespaces for everyone, which bwrap needs.
  # The command itself runs as the user who called this script.
  # shellcheck disable=SC2016 # expanded by the inner shell
  exec sudo --preserve-env unshare --net -- env "PATH=$PATH" "HOME=$HOME" sh -c \
    'ip link set lo up && exec setpriv --reuid="$SUDO_UID" --regid="$SUDO_GID" --init-groups -- "$@"' sh "$@"
fi
exec bwrap --bind / / --dev-bind /dev /dev --proc /proc --unshare-net --die-with-parent "$@"
