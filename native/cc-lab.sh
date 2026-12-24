#!/usr/bin/env bash
# BLOOD_CC for the small API 28 C sysroot extracted by lab.py. The compiler
# and linker are the local Linux tools. This is only for the arm64 replay.
set -eu
if [[ $1 == --version ]]; then exec clang --version; fi
sysroot=${FORKLIFT_SYSROOT:?Run through native/check.sh --qemu}
common=(--target=aarch64-linux-android28 --sysroot="$sysroot" -isystem "$sysroot/usr/include/aarch64-linux-android")
for arg in "$@"; do
    if [[ $arg == -c ]]; then exec clang "${common[@]}" "$@"; fi
done
exec clang "${common[@]}" -fuse-ld=lld -nodefaultlibs "$@" -L"$sysroot/usr/lib/aarch64-linux-android/28" \
    -Wl,--exclude-libs,ALL "$sysroot/libclang_rt.builtins-aarch64-android.a" -lc -ldl -lm
