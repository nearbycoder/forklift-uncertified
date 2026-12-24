#!/bin/sh
# Install the exact Blood release this workspace is locked to. Every download
# is checked against a pinned SHA-256 before it runs.
set -eu
version=0.0.19
commit=2d107f137191b2c89b36998034017627a48fbf34
script=2e2c0e901fda87443130bc45e69678974c581a466e645b441b3dc0d0dfe44ab8
case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) host=linux-x86_64 sum=1ed9c1a22f26a5de04901a0cd2ac4e5dc86fc74dc1151231d30cc01f88a1b9c8 ;;
  Linux-aarch64) host=linux-arm64 sum=248d179c4d42c238a05ab8508b5de2c9ee32782290532274e8056393e46d1e90 ;;
  Darwin-arm64) host=macos-arm64 sum=7cbb55dae59d7224e2d1fb1c6a204a4d360105c258f7a8a0e463637ced922128 ;;
  *) echo 'Blood 0.0.19 has no build for this machine. On Windows, run this in WSL.' >&2; exit 1 ;;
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
