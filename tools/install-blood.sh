#!/bin/sh
# Install the exact Blood release this workspace is locked to. Every download
# is checked against a pinned SHA-256 before it runs.
set -eu
version=0.0.28
commit=c3b7430d145ebedb7248e0b92a86780d14c8c211
script=29e42b571c5a519500dd65a94a285d20ade25f9a953f78c935f139309b526251
case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) host=linux-x86_64 sum=6722f48ec0407017595c0539682077132385607710f1657e3766884a6483365b ;;
  Linux-aarch64) host=linux-arm64 sum=657610f36a2c0b04148a651f2f1308f58ef304e11f2991a4b7e0ad2207db1bce ;;
  Darwin-arm64) host=macos-arm64 sum=67037f4b13d6e8eacfd9f320dac2a02f9f6fe393263bed06d02ba281db2d9ee1 ;;
  *) echo 'Blood 0.0.28 has no build for this machine. On Windows, run this in WSL.' >&2; exit 1 ;;
esac
root=${BLOOD_HOME:-$HOME/.blood}
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT INT TERM
archive=blood-$version-$host.tar.gz
curl -fsSL -o "$work/install.sh" "https://raw.githubusercontent.com/anomalyco/blood/$commit/tools/install/install.sh"
curl -fsSL -o "$work/$archive" "https://github.com/anomalyco/blood/releases/download/v$version/$archive"
printf '%s  %s\n%s  %s\n' "$script" install.sh "$sum" "$archive" > "$work/SHA256SUMS.txt"
cd "$work"
if command -v sha256sum >/dev/null; then sha256sum -c SHA256SUMS.txt; else shasum -a 256 -c SHA256SUMS.txt; fi
sh install.sh --version "$version" --root "$root" --archive "$archive" --checksums SHA256SUMS.txt
"$root/bin/blood" --version
echo "Add $root/bin to PATH."
