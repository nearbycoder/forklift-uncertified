#!/usr/bin/env bash
# Blood keeps a content-addressed package store that expects a native Linux
# filesystem, so sources are staged in a temporary directory. Under WSL this
# also avoids compiling across the Windows mount.
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD
version=$(sed -n 's/.*toolchain: "\(.*\)".*/\1/p' workspace.blood)
command -v blood >/dev/null || export PATH="${BLOOD_HOME:-$HOME/.blood}/bin:$PATH"
if ! command -v blood >/dev/null || [[ "$(blood --version)" != "blood $version "* ]]; then
  echo "This workspace needs Blood $version. Run: sh tools/install-blood.sh" >&2
  exit 1
fi

work=$(mktemp -d "${TMPDIR:-/tmp}/forklift.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
cp -R workspace.blood package.lock engine game "$work/"
cd "$work"
blood pkg fetch
# Blood would keep a cache for this folder in ~/.cache/blood after it is gone.
here=(--db .blood)

command=${1:-build}
(( $# )) && shift
case "$command" in
  build)
    blood build game/shift --target wasm32-unknown-unknown --emit cdylib "${here[@]}" "$@" -o shift.wasm
    cp shift.wasm "$root/web/shift.wasm"
    printf 'web/shift.wasm: %d bytes\n' "$(stat -c %s "$root/web/shift.wasm")" ;;
  test)
    if (( ! $# )); then set -- engine/phys engine/fluid engine/input engine/interact game/haul game/jobs game/goods game/fleet game/depot game/crew; fi
    for package in "$@"; do echo "== $package"; blood test "$package" "${here[@]}"; done ;;
  check)
    for package in game/*; do blood check "$package" "${here[@]}"; done ;;
  *) echo 'Usage: tools/blood.sh [build | test [package...] | check]' >&2; exit 2 ;;
esac
