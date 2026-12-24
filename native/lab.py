"""Prepare a disposable Android C toolchain and userspace for check.sh --qemu.

Only the pinned archives persist. No package installation, SDK manager, device,
system configuration, mounting an image or running code from an APK.
"""
import io
from pathlib import Path
import platform
import shutil
import subprocess
import tarfile
import zipfile

from deps import CACHE, fetch

SYSROOT = Path("lab/sysroot")
SYSROOT.mkdir(parents=True)
CHROMIUM = "https://chromium.googlesource.com/android_ndk"
REV = "310956bd122ec2b96049f8d7398de6b717f3452e"
TOOLS = "toolchains/llvm/prebuilt/linux-x86_64"
LIB = "usr/lib/aarch64-linux-android/28"
AOSP = "https://android.googlesource.com/platform/prebuilts/runtime/+/android-15.0.0_r1"


def sysroot_tree(folder, digest, select):
    files = fetch(f"{CHROMIUM}/+archive/{REV}/{TOOLS}/sysroot/{folder}.tar.gz", digest,
                  archive=True, select=select)
    for name, content in files.items():
        dest = SYSROOT / folder / name
        dest.parent.mkdir(exist_ok=True, parents=True)
        dest.write_bytes(content)


sysroot_tree("usr/include", "2df39aae5af808d3c99f6ea4d7b250676ac09e2196e25e5894b3a36d579b76a2",
             lambda name: not name.startswith("c++/"))
sysroot_tree(LIB, "c23a2a864aa6dab61af3bfacd72c792dab2582615dcf56ee8ccd4fcca6ddd018",
             lambda name: name in {"crtbegin_dynamic.o", "crtbegin_so.o", "crtend_android.o",
                                   "crtend_so.o", "libc.so", "libdl.so", "libm.so", "liblog.so",
                                   "libandroid.so", "libEGL.so", "libGLESv3.so"})
builtins = "libclang_rt.builtins-aarch64-android.a"
for name, digest in [
    (f"{TOOLS}/lib64/clang/12.0.5/lib/linux/{builtins}",
     "2fd93bd27cc658c78a2a80b8eca228e931b928e35f5f8106130331cfaf8eeddc"),
    ("NOTICE", "51530e281959faa10a578d5cd35546aec27ecf5e10353e27be836923e4b80ccc"),
    ("NOTICE.toolchain", "bd3d008a7be4a88c6093704691f4de1e39108c810d2bfa7da4b642f067eba9bc"),
]:
    content = fetch(f"{CHROMIUM}/+/{REV}/{name}?format=TEXT", digest)
    (SYSROOT / Path(name).name).write_bytes(content)

# Extract Bionic and linker64 from an open-source runtime image, read-only.
apex = fetch(f"{AOSP}/mainline/runtime/apex/com.android.runtime-arm64.apex?format=TEXT",
             "83bf0dce249728dae48149b80d28b48115c54adad95a352120d58a6ac669d1fc")
with zipfile.ZipFile(io.BytesIO(apex)) as bundle:
    bundle.extract("apex_payload.img", "lab")
system = Path("lab/android/system")
for name in ["bin/linker64", "lib64/bionic/libc.so", "lib64/bionic/libm.so", "lib64/bionic/libdl.so"]:
    dest = system / name.replace("/bionic/", "/")
    dest.parent.mkdir(exist_ok=True, parents=True)
    subprocess.run(["debugfs", "-R", f"dump /{name} {dest}", "lab/apex_payload.img"],
                   check=True, capture_output=True)
    if not dest.is_file():
        raise RuntimeError(f"Failed to extract {name} using debugfs")
(system / "bin/linker64").chmod(0o755)

qemu = Path("lab/qemu-aarch64")
installed = shutil.which("qemu-aarch64")
if installed:
    qemu.symlink_to(Path(installed).resolve())
elif platform.machine() == "x86_64":
    # Fallback for a clean x86-64 WSL distro. Extract the static QEMU binary
    # from a verified Ubuntu package, without running any package scripts.
    digest = "9205611f2873513ac528f87a5acbcd3b47bd51b22f6a76126b2a1d10962cdda4"
    fetch("https://snapshot.ubuntu.com/ubuntu/20261222T000000Z/pool/universe/q/qemu/"
          "qemu-user_10.2.1+ds-1ubuntu3.4_amd64.deb", digest)
    with subprocess.Popen(["dpkg-deb", "--fsys-tarfile", CACHE / digest], stdout=subprocess.PIPE) as proc:
        with tarfile.open(fileobj=proc.stdout, mode="r|") as tar:
            for item in tar:
                if item.name == "./usr/bin/qemu-aarch64" and item.isfile():
                    qemu.write_bytes(tar.extractfile(item).read())
        proc.stdout.read()
        if proc.wait() != 0:
            raise RuntimeError("Could not extract qemu-aarch64")
    qemu.chmod(0o755)
else:
    raise RuntimeError("This host needs qemu-aarch64 on PATH")
