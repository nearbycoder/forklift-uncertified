#!/usr/bin/env bash
# Run on Linux (including WSL). All compilation happens on a Linux filesystem.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
usage() {
    echo 'Usage: bash native/check.sh [--android | --qemu] [--probe]' >&2
    exit 2
}
if (( $# > 0 )); then
    [[ $1 == --android || $1 == --qemu ]] || usage
    (( $# == 1 )) || [[ $# == 2 && $2 == --probe ]] || usage
fi
command -v blood >/dev/null || export PATH="$HOME/.blood/bin:$PATH"
[[ -f "$root/game/shift/package.blood" ]] || { echo 'Missing game/shift/package.blood' >&2; exit 1; }
if [[ ${1:-} == --android ]]; then
    cc_android="${ANDROID_NDK_HOME:?Set ANDROID_NDK_HOME to an existing Linux NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin/clang"
    [[ -x "$cc_android" ]] || { echo "Missing $cc_android" >&2; exit 1; }
    cc_android=$(realpath "$cc_android")
fi

work=$(mktemp -d "$(realpath "${TMPDIR:-/tmp}")/forklift-native.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
cd "$work"
cp -R "$root"/{workspace.blood,package.lock,engine,game} .
mkdir -p out/linux
# Blood would keep a cache for this folder in ~/.cache/blood after it is gone.
here=(--db .blood)
blood build game/shift "${here[@]}" --emit cdylib --target wasm32-unknown-unknown -o out/shift.wasm
blood build game/shift "${here[@]}" --emit cdylib --emit-header out/linux/shift.h -o out/linux/libshift.so
(cd out && node "$root/native/record.mjs")

build_host() {
    local dir=$1 compiler=$2
    shift 2
    "$compiler" -std=c11 -Wall -Wextra -Werror -O2 -Iout -I"out/$dir" "$root/native/replay.c" \
        -L"out/$dir" -lshift -Wl,-rpath,\$ORIGIN "$@" -o "out/$dir/replay"
}
flags=()
if [[ ${FORKLIFT_SANITIZE:-0} == 1 ]]; then
    flags=(-g -O1 -fno-omit-frame-pointer "-fsanitize=address,undefined")
    export ASAN_OPTIONS=detect_leaks=1:halt_on_error=1 UBSAN_OPTIONS=halt_on_error=1
fi
build_host linux "${CC:-cc}" "${flags[@]}"
echo 'Linux replay'
for trace in out/*.bin; do out/linux/replay "$trace"; done

if [[ -n ${1:-} ]]; then
    export FORKLIFT_LAB="${FORKLIFT_LAB:-$root/.local/native-lab}"
    if [[ $1 == --qemu ]]; then
        export FORKLIFT_SYSROOT="$work/lab/sysroot"
        python3 -B "$root/native/lab.py"
        cc_android="$work/cc-lab"
        install -m 755 "$root/native/cc-lab.sh" "$cc_android"
    fi
    mkdir -p out/android
    BLOOD_CC="$cc_android" blood build game/shift "${here[@]}" --target android-arm64 --emit cdylib \
        --emit-header out/android/shift.h -o out/android/libshift.so
    build_host android "$cc_android" --target=aarch64-linux-android28 -fPIE -pie -Wl,-z,max-page-size=16384
    if [[ ${2:-} == --probe ]]; then
        python3 -B "$root/native/probe.py" "$cc_android"
        LC_ALL=C readelf --dyn-syms -W out/android/libforklift_probe.so |
            grep -E 'GLOBAL +DEFAULT +[0-9]+ +ANativeActivity_onCreate$' >/dev/null
    fi
    for file in out/android/*.so out/android/replay; do
        LC_ALL=C readelf -hW "$file" | grep -E 'Machine:.*AArch64' >/dev/null
        mapfile -t alignments < <(LC_ALL=C readelf -lW "$file" | awk '$1 == "LOAD" { print $NF }')
        (( ${#alignments[@]} > 0 )) || { echo "Missing ELF load segments in $file" >&2; exit 1; }
        for alignment in "${alignments[@]}"; do
            (( alignment >= 16384 )) || { echo "Bad load alignment in $file: $alignment" >&2; exit 1; }
        done
        printf '%s: %d bytes, AArch64, 16 KiB ELF alignment verified\n' "$file" "$(stat -c %s "$file")"
    done
    if [[ $1 == --qemu ]]; then
        echo 'Android arm64 replay in QEMU with AOSP Bionic'
        android_run() {
            lab/qemu-aarch64 -L "$work/lab/android" \
                -E "LD_LIBRARY_PATH=$work/lab/android/system/lib64" "$@"
        }
        for trace in out/*.bin; do android_run out/android/replay "$trace"; done
        if [[ ${2:-} == --probe ]]; then
            "$cc_android" -std=c11 -Wall -Wextra -Werror -O2 -fPIE -pie -Iout -Iout/android \
                -Iprefab/modules/headers/include "$root/native/probe_test.c" -Lout/android -lshift \
                -Wl,-rpath,\$ORIGIN/out/android -o test-probe
            android_run ./test-probe
        fi
    else
        echo 'Cross-build complete. Android execution requires a device or --qemu.'
    fi
fi

dest="$root/build/native"
mkdir -p "$dest"
cp -R out/. "$dest/"
echo "Wrote replay artifacts under $dest"
