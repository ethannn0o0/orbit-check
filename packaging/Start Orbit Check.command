#!/bin/sh
set -eu
unset CDPATH
exec "$(cd -P "$(dirname "$0")" && pwd)/orbit-check" desktop "$@"
