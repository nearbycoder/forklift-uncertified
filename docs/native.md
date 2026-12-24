# Forklift Uncertified on Quest and Android XR

**Use the web build to play.** Open the game over trusted HTTPS in [Meta Quest
Browser][meta-web] on Quest 3 or 3S, or [Chrome on Android XR][axr-web]. Request VR from
the page with a user gesture. The browser needs to report support for
`immersive-vr`. Android XR Chrome asks for 3D mapping and camera tracking
permission, with separate prompts for additional features such as hand tracking.
Start with paired controllers. Check hands separately wherever the game offers
hand controls.

**The native builds are developer diagnostics.** There is an arm64 game library,
a headless replay program, and an optional pair of unsigned APKs that inspect
OpenXR on a device. The APKs print to logcat and close. They never enter an XR
session or draw the game. No physical headset, headset frame rate, store
approval or native gameplay has been verified here.

| Question | Evidence |
| --- | --- |
| Can the same Blood code run outside WebAssembly? | The replay checks the actual game ABI on Linux and optionally Android arm64 under QEMU. |
| Can the Android libraries be packaged? | The optional build links the Khronos Android loader and generates distinct Quest and Android XR manifests. It checks ELF and APK alignment. |
| Does the headset expose the expected runtime, views and graphics APIs? | Run the device diagnostic below. QEMU user mode cannot answer this. |
| Is the headset experience comfortable and playable? | Test the WebXR game on each target. A native renderer and session host are still required for a playable native version. |

## Reproduce the native checks

From the repository root on x86-64 Linux or Ubuntu under WSL, use Blood
0.0.19, Node 22.7 or later, Clang with LLD and `wasm-ld`, a C11 compiler,
GNU binutils and Bash. The script copies the Blood workspace to a fresh
Linux temporary directory. Keep `TMPDIR` on Linux storage under WSL to avoid
Windows mount metadata affecting Blood's package checks. Only the requested
outputs are copied back to the ignored `build/native/` directory.

```sh
# WebAssembly reference and local Linux replay
bash native/check.sh

# Instrument the Linux C host and check for leaked allocations
FORKLIFT_SANITIZE=1 CC=gcc bash native/check.sh

# Also cross-compile and run the Android arm64 command under QEMU
bash native/check.sh --qemu

# Also assemble both unsigned OpenXR diagnostics
bash native/check.sh --qemu --probe

# Alternatively, use an existing Linux Android NDK in ANDROID_NDK_HOME
# This cross-compiles the Android artifacts and runs only the Linux replay.
bash native/check.sh --android
```

From PowerShell the full lab command is
`wsl.exe -d Ubuntu --exec bash native/check.sh --qemu --probe`.
The `--android` path accepts `--probe` as well. Prefer a current NDK with
Clang 19 or newer. Blood 0.0.19 can emit rotate intrinsics that older Clang
versions reject. The local tests used Ubuntu Clang 21.1.8 with the lab
sysroot. The separate installed-NDK path has not been exercised here.

* `--qemu` needs Python 3.9+, `debugfs` from e2fsprogs and, unless
  `qemu-aarch64` is on PATH, `dpkg-deb`. It checks and extracts selected
  C headers, API 28 linker stubs and runtime objects from
  [Chromium's open-source NDK mirror][sysroot]. It runs the resulting
  Android executable using [AOSP's arm64 Bionic runtime][bionic] from the
  Android 15 source tag. The fallback QEMU is an extracted Ubuntu x86-64
  package. There is no SDK manager, package installation or image mount.
* A warning about `/linkerconfig/ld.config.txt` is expected under QEMU.
  It has Android's linker and core libraries without a booted Android system.
  The process must still exit successfully and print two Android replay
  `PASS` lines.
  This checks CPU code and the Android userspace ABI. It cannot measure
  headset speed or exercise Android lifecycle callbacks, graphics or OpenXR.
* `--probe` uses Python 3.9+ and the [Khronos 1.1.65 loader AAR][loader],
  including its headers, permissions and runtime discovery queries. It uses
  the Apache-licensed [standalone AAPT2][aapt] and two files from
  [Robolectric's Android 16 framework build][framework] via HTTP range
  requests. Set `ANDROID_JAR` and `AAPT2` to absolute paths to use local
  API 36 or newer framework resources and build tools instead. It checks
  the compiled manifests for target API 34 on Quest and 36 on Android XR
  and requires a compile API at least as high as the target.
* With `--qemu --probe`, [five callback tests](../native/probe_test.c) run
  against the real arm64 game library and simulated Android and OpenXR
  services. They cover a normal launch, a loader error, no available HMD,
  no GLES extension and a failed JVM attachment. They check that a second
  resume starts no extra worker and that the activity finishes once. The
  test doubles are excluded from both APKs.
* The first full lab run downloads about 58 MiB into the ignored
  `.local/native-lab/` cache. Override with an absolute `FORKLIFT_LAB` path.
  The script checks SHA-256 digests before use, including on cache hits.
  For Gitiles archives with variable timestamps it checks the selected
  filenames and file contents. A warm cache permits offline reruns once Blood's
  locked math dependency is available. No key, device or account is needed.

### What the replay checks

[record.mjs](../native/record.mjs) boots a fresh WebAssembly build of
`game/shift` through the web host's `Experience` for each synthetic trace.
It checks the JavaScript ABI constants against [the Blood contract](../engine/abi/abi.blood).
The compiler generates the C prototypes. [replay.c](../native/replay.c) links
to the corresponding `libshift.so`, enters the Blood thread, boots, processes
the same inputs, frees the state and leaves the thread.

Each trace has 180 stereo frames. One sets the Quest device hint at 90 Hz,
the other Android XR at 72 Hz. Both move the head and controllers, grip
the wheel and lift lever, exercise sticks and buttons, lose and recover
tracking, then pause and resume. Android XR also changes to synthetic
tracked hands with 25 joints and a pinch. The Quest trace boots the default
shift with the stock 16-word configuration and 1,024-word input. The Android
XR trace selects site 1, seed 42 and a customized truck using the 40-word
configuration and 4,096-word [shift extension](../game/shift/bridge.blood),
including telemetry. Either headset can use either layout. These rates
are test inputs. No device has to support either exact rate.

The runner compares configuration, frame counters, visible instances, draws,
event words, environment, rewritten head pose and both view/projection
matrices byte for byte. It also compares the vertex/index counts, vertex data,
indices and materials requested by the Wasm host's upload callbacks, including
stream updates. It checks mesh indices and draw ranges and fails at the first
mismatching field and word, a runtime trap, a malformed trace or an invalid
count. The replay compares event records without decoding files, triggering
physical vibration, persisting saves or playing sound.

Read `build/native/abi-report.json` for the Wasm SHA-256, peak instance, draw
and triangle counts, declared shader types, material flags, texture IDs,
event kinds and per-hand haptic counts. Paused frames are reported only with
the extended telemetry. Rendering costs depend on the actual graphics
pipeline and hardware.

The optional Linux sanitizer run needs a C compiler with AddressSanitizer,
LeakSanitizer and UBSan support. It instruments the host and intercepts
allocations made by the library. The generated Blood code itself is built
normally. Keep `std.hot.box_drop<State>(h)` in `bxr_free`. The
[Blood 0.0.19 implementation][hot] leaves the cell and handle reserved after
`box_take`, which is meant to be paired with `box_put`. On the larger
development fixture this leaked 4,040 bytes per boot. A 100-cycle
boot/free test with `box_drop` reported no leaks.

### Measured development snapshot

On 2026-12-24 UTC, `game/shift` (Wasm SHA-256 prefix `b0d669b6358a0c2f`)
matched all 360 Wasm frames on both sanitized Linux x86-64 and Android
arm64 under QEMU 10.2.1 with
Bionic. Each profile reported 146 meshes, 43 materials and texture IDs
1 through 5. The extended trace recorded ten paused frames.

| Synthetic input | Peak visible instances | Peak draws | Peak triangles | Haptic requests, left / right |
| --- | ---: | ---: | ---: | ---: |
| Quest, default shift | 2,873 | 126 | 123,960 | 2 / 2 |
| Android XR, site 1 | 2,970 | 112 | 106,748 | 3 / 2 |

The arm64 game library was 1,320,440 bytes. Both unsigned APKs compiled
against API 36 and passed archive and 16 KiB alignment checks. The five
mocked callback cases passed. Two separate builds of this snapshot produced
identical Wasm, traces, arm64 binaries, unsigned APKs and reports on this
toolchain. The game was still changing during this run. Use the generated
report for the current checkout. The two scenes and simulated inputs differ,
so these counts cannot be used to compare device speeds.

Before the game was available, temporary fixtures also passed the two
replays. An altered instance word, a truncated trace, trailing data and a
4 KiB-aligned Android test executable were rejected. The fixtures are
excluded from this project.

## Check a physical device

Keep a separate result for Quest 3, Quest 3S and each Android XR model.
Record the build revision, device, OS, browser or runtime version, input
devices, refresh rate, permission choices and any failure logs.

### 1. Play the WebXR build

1. Open the HTTPS game in the headset browser, enter VR and check that both
   eyes show the cab with correct scale and depth. Recenter while seated.
2. Look over each shoulder and down the mast. Check for reversed stereo,
   missing geometry at the edge of one eye, jumping viewpoints or clipped UI.
3. Drive, steer, brake, lift a pallet, turn with the load and set it down.
   Check left and right grips, triggers, sticks, menu access and any haptics.
   Test controller loss, hands where supported, and permission denial.
4. Pause, open system UI, resume, leave VR and re-enter. Check that no input
   stays held, time does not jump and progress survives the intended reload.
5. Repeat a busy delivery for at least ten minutes. Record missed frames,
   sustained refresh rate and thermal slowdown with the platform's profiler.
   For reference, a 72 Hz frame allows 13.89 ms and a 90 Hz frame 11.11 ms.
   Stop if motion causes discomfort. Desktop and QEMU timing cannot substitute
   for this test.

### 2. Replay the Android binary over adb

On a developer-enabled arm64 device you control, choose the serial explicitly.
Run from Bash after either Android build. No APK installation is needed.

```sh
set -euo pipefail
adb devices
export ANDROID_SERIAL=YOUR_DEVICE_SERIAL
cd build/native
remote=$(adb shell mktemp -d /data/local/tmp/forklift.XXXXXXXX | tr -d '\r')
test -n "$remote"
adb push android/replay android/libshift.so quest.bin android-xr.bin "$remote/"
adb shell "cd '$remote' && chmod 755 replay && ./replay quest.bin && ./replay android-xr.bin"
```

Expect two `PASS` lines. Keep the four files together so the loader can find
`libshift.so` beside the executable. The temporary directory contains only
this run's diagnostic files and can be removed afterwards. A device policy
that blocks execution under `/data/local/tmp` prevents this particular test.

### 3. Check the OpenXR loader and headset

Use the matching unsigned APK produced by `--probe`. Sign a **local test copy**
with your own Android diagnostic keystore. Keep credentials and signed files
out of source control. The following Bash example assumes a single authorized
device selected with `ANDROID_SERIAL` and Android Build Tools on PATH. Run it
from the repository root.

```sh
set -euo pipefail
cd build/native/android
target=quest    # use androidxr on Android XR
apk="$target-probe-unsigned.apk"
zipalign -c -P 16 4 "$apk"
apksigner sign --ks "$TEST_KEYSTORE" --out "$target-probe.apk" "$apk"
apksigner verify --verbose "$target-probe.apk"
adb install -r "$target-probe.apk"
adb shell am start -W -n "dev.forkliftuncertified.probe.$target/android.app.NativeActivity"
adb logcat -d -s ForkliftProbe:I AndroidRuntime:E
```

Look for fresh `Game boot and free OK`, runtime name and version, HMD model,
position and orientation tracking, recommended eye sizes,
`Opaque stereo available=1`, supported GLES and Vulkan ranges and
`OpenXR preflight complete`. The activity closes itself. If no line appears,
inspect Android's linker and ActivityManager logs. If a call fails, save its
name and numeric `XrResult`. Extension advertisement alone cannot verify
permission grants or tracked inputs. The probe requests no hand data.

## From a diagnostic to native VR

The [upstream native host][upstream] replays input. This project also
builds [a NativeActivity probe](../native/probe.c) that initializes the loader
with the Java VM and activity, creates an OpenXR instance, queries the HMD,
stereo views, blend modes and optional GLES and Vulkan requirements, and
destroys the instance. It uses the OpenXR 1.0 core subset shared by both
targets with `XR_KHR_opengl_es_enable` and `XR_KHR_vulkan_enable2` where
advertised.

The game also relies on host-provided textures. [The cab materials](../game/shift/props.blood)
reserve ID 2 for contact shadows, 3 for the screen feed, 4 for the cab
overlay and 5 for the controls. [The depot](../game/depot/kit.blood) uses
the font atlas, beams and worn surfaces. [The truck](../game/fleet/shop.blood)
uses baked lighting in its mesh UVs. A native host needs to generate or load
those textures and implement material behavior such as rounded vertices,
additive blending and depth-write flags. For selectable shifts, pass the
40-word configuration described in [the game entry point](../game/shift/entry.blood).

| Platform | Launch and distribution details |
| --- | --- |
| Quest 3 and 3S | [Meta's OpenXR guide][meta-xr] requires Khronos Android loader 1.0.34 or newer and documents its OS compatibility. The [Quest manifest][meta-manifest] declares 6DoF head tracking, `quest3\|quest3s`, the Oculus VR category and Khronos immersive HMD category. |
| Android XR | [Google's setup guide][axr-start] calls for unmanaged Full Space, the immersive HMD category and `libopenxr.google.so` in the application. The probe requires `android.software.xr.api.openxr` version 1.0. Android XR supports [OpenXR 1.1 and enumerated extensions][axr-ext]. Check [Play distribution requirements][axr-store] separately. |

The next milestone is a stereo clear on each physical headset. Then connect
the game in this order.

1. Handle activity pause/resume, session state changes and lost devices.
   Create a graphics binding, session, reference spaces and swapchains.
   Implement `xrWaitFrame`, `xrBeginFrame` and `xrEndFrame`, including frames
   with no submitted layers. Locate views at the predicted display time.
2. Fill the ABI in right-handed metres, +Y up and −Z forward. Supply inverse
   view matrices and asymmetric projections with GL depth. Preserve the
   runtime poses for compositor submission and draw with the game-rewritten
   views. Map actions, grip and aim spaces, haptics and tracking loss.
   For `XR_EXT_hand_tracking`, skip the OpenXR palm to map the 26 joints to
   WebXR's 25 starting at the wrist. Handle runtime permissions separately.
3. Upload revised meshes and materials, batch instance draws and render the
   game, text, lighting and overlays into each acquired swapchain image. GLES
   can reuse parts of the WebGL shader design. [Meta recommends Vulkan][meta-gl]
   for future support. Convert projection depth at the renderer boundary.
4. Implement file loading and completion callbacks, texture and media decoding,
   spatial audio, persistence, focus handling and lifecycle recovery. Profile
   both devices, check [16 KiB page support][pages] in the signed packages
   and validate the full [OpenXR frame and input contract][spec].

For a lower-cost Quest installation, [Meta documents an immersive WebXR
PWA][meta-pwa] via [its Bubblewrap fork][meta-pack]. That route needs a
public HTTPS manifest, a signed package, verified Digital Asset Links at
`/.well-known/assetlinks.json` and a launch flow that requests immersion
from the app launch. It still runs web code. [Android XR Chrome's WebXR
support][axr-web] does not establish immersive launch from a packaged browser
window. Verify that independently before planning distribution around it.

[sysroot]: https://chromium.googlesource.com/android_ndk/+/310956bd122ec2b96049f8d7398de6b717f3452e/README.chromium
[bionic]: https://android.googlesource.com/platform/prebuilts/runtime/+/android-15.0.0_r1/mainline/runtime/apex/
[loader]: https://repo.maven.apache.org/maven2/org/khronos/openxr/openxr_loader_for_android/1.1.65/
[aapt]: https://dl.google.com/dl/android/maven2/com/android/tools/build/aapt2/8.13.2-14304508/aapt2-8.13.2-14304508.pom
[framework]: https://repo.maven.apache.org/maven2/org/robolectric/android-all/16-robolectric-13921718-2/android-all-16-robolectric-13921718-2.pom
[upstream]: https://github.com/nearbycoder/blood-xr/blob/d506d07a329da6260f1853dfb70d683c4990aae4/native/host.c
[hot]: https://github.com/anomalyco/blood/blob/v0.0.19/std/hot.blood#L662-L675
[meta-web]: https://developers.meta.com/vr/documentation/web/webxr-overview/
[meta-xr]: https://developers.meta.com/vr/documentation/native/android/mobile-openxr/
[meta-manifest]: https://developers.meta.com/vr/resources/publish-mobile-manifest/
[meta-gl]: https://developers.meta.com/vr/documentation/native/android/os-vulkan-opengl/
[meta-pwa]: https://developers.meta.com/vr/documentation/web/pwa-webxr/
[meta-pack]: https://developers.meta.com/vr/documentation/web/pwa-packaging/
[axr-start]: https://developer.android.com/develop/xr/openxr/get-started
[axr-ext]: https://developer.android.com/develop/xr/openxr/extensions
[axr-store]: https://developer.android.com/develop/xr/package-and-distribute
[axr-web]: https://developer.android.com/develop/xr/web
[pages]: https://developer.android.com/guide/practices/page-sizes
[spec]: https://registry.khronos.org/OpenXR/specs/1.1/html/xrspec.html
