"""Build two unsigned NativeActivity diagnostics. Never sign or install them."""
import io
import os
from pathlib import Path
import platform
import struct
import subprocess
import sys
import xml.etree.ElementTree as xml
import zipfile
import zlib

from deps import fetch


HERE = Path(__file__).resolve().parent
OUT = Path("out/android")
NS = "http://schemas.android.com/apk/res/android"
xml.register_namespace("android", NS)
ANDROID = "{" + NS + "}"
PAGE = 16384


def package_tools():
    if "ANDROID_JAR" in os.environ:
        return os.environ.get("AAPT2", "aapt2"), os.environ["ANDROID_JAR"]
    if platform.machine() != "x86_64":
        raise RuntimeError("Set AAPT2 and ANDROID_JAR to local build tools and framework resources")
    # Standalone Apache-licensed AAPT2 from Maven and Robolectric's AOSP 16
    # framework build. Only two members of the 194 MiB JAR are needed. Each
    # span is the raw ZIP member's (offset after local header, compressed size).
    jar = fetch("https://dl.google.com/dl/android/maven2/com/android/tools/build/aapt2/"
                "8.13.2-14304508/aapt2-8.13.2-14304508-linux.jar",
                "839609d6d776d6dd60a02aa577d97193ce3e650cf1deaabf062321e23bbd6bf6")
    with zipfile.ZipFile(io.BytesIO(jar)) as tools:
        aapt = Path(tools.extract("aapt2")).resolve()
        aapt.chmod(0o755)
    url = ("https://repo.maven.apache.org/maven2/org/robolectric/android-all/"
           "16-robolectric-13921718-2/android-all-16-robolectric-13921718-2.jar")
    binary_xml = fetch(url, "b5ff8eeb90f9de20cdef7a397bbd443492962354980518dfe76f7bae42f0e2ad",
                       span=(6275, 57958))
    resources = fetch(url, "874d6209708eafe6700d096c98f520e5895a5830077677002625b44cdda106db",
                      span=(150484185, 17473064))
    with zipfile.ZipFile("framework.apk", "w") as apk:
        apk.writestr("AndroidManifest.xml", zlib.decompress(binary_xml, -15))
        apk.writestr("resources.arsc", resources)
    return aapt, "framework.apk"


def manifest(target, loader):
    root = xml.parse(HERE / "AndroidManifest.xml").getroot()
    root.set("package", root.get("package") + "." + target)
    app = root.find("application")
    for item in xml.fromstring(loader):
        if item.tag in ("queries", "uses-permission"):
            root.insert(-1, item)
    if target == "quest":
        feature = "android.hardware.vr.headtracking"
        version = "1"
        xml.SubElement(app, "meta-data", {ANDROID + "name": "com.oculus.supportedDevices",
                                           ANDROID + "value": "quest3|quest3s"})
        xml.SubElement(app.find("activity/intent-filter"), "category",
                       {ANDROID + "name": "com.oculus.intent.category.VR"})
    else:
        feature = "android.software.xr.api.openxr"
        version = "0x00010000"  # The probe uses only OpenXR 1.0 core calls.
        root.find("uses-sdk").set(ANDROID + "targetSdkVersion", "36")
        xml.SubElement(app, "property", {ANDROID + "name": "android.window.PROPERTY_XR_ACTIVITY_START_MODE",
                                         ANDROID + "value": "XR_ACTIVITY_START_MODE_FULL_SPACE_UNMANAGED"})
        xml.SubElement(app, "uses-native-library", {ANDROID + "name": "libopenxr.google.so",
                                                    ANDROID + "required": "false"})
    root.insert(-1, xml.Element("uses-feature", {ANDROID + "name": feature,
                                                 ANDROID + "required": "true", ANDROID + "version": version}))
    path = OUT / target / "AndroidManifest.xml"
    path.parent.mkdir()
    xml.indent(root)
    xml.ElementTree(root).write(path, encoding="utf-8", xml_declaration=True)
    return path


def add_library(apk, library):
    # Store each library uncompressed and page aligned for direct mapping.
    # Android's 0xd935 ZIP extra field holds the alignment followed by padding.
    name = "lib/arm64-v8a/" + library.name
    info = zipfile.ZipInfo(name)
    after_header = apk.fp.tell() + 30 + len(name) + 6
    pad = -after_header % PAGE
    info.extra = struct.pack("<HHH", 0xd935, 2 + pad, PAGE) + bytes(pad)
    apk.writestr(info, library.read_bytes())


def verify(path):
    with zipfile.ZipFile(path) as archive, path.open("rb") as raw:
        if archive.testzip():
            raise ValueError(f"Corrupt APK: {path}")
        libraries = {name for name in archive.namelist() if name.endswith(".so")}
        required = {"lib/arm64-v8a/" + lib for lib in ("libshift.so", "libopenxr_loader.so", "libforklift_probe.so")}
        if libraries != required:
            raise ValueError(f"Unexpected libraries: {libraries}")
        for entry in archive.infolist():
            library = entry.filename.endswith(".so")
            if entry.compress_type != zipfile.ZIP_STORED:
                if library:
                    raise ValueError(f"Compressed shared library: {entry.filename}")
                continue
            raw.seek(entry.header_offset + 26)
            name, extra = struct.unpack("<HH", raw.read(4))
            if (raw.tell() + name + extra) % (PAGE if library else 4):
                raise ValueError(f"Misaligned APK entry: {entry.filename}")


aar = fetch("https://repo.maven.apache.org/maven2/org/khronos/openxr/openxr_loader_for_android/"
            "1.1.65/openxr_loader_for_android-1.1.65.aar",
            "a298c326085b09181c85235fb04d37510939bd30938ed4322c093c09780e8643")
with zipfile.ZipFile(io.BytesIO(aar)) as loader:
    include = "prefab/modules/headers/include"
    for file in loader.namelist():
        if file.startswith(include + "/openxr/") and file.endswith(".h"):
            loader.extract(file)
    (OUT / "libopenxr_loader.so").write_bytes(loader.read("jni/arm64-v8a/libopenxr_loader.so"))
    loader_manifest = loader.read("AndroidManifest.xml")
    license_text = loader.read("META-INF/LICENSE")

subprocess.run([sys.argv[1], "--target=aarch64-linux-android28", "-std=c11", "-Wall", "-Wextra",
                "-Werror", "-O2", "-shared", "-fPIC", "-fvisibility=hidden", "-Iout", "-Iout/android",
                "-I" + include, HERE / "probe.c", "-Lout/android", "-lshift", "-lopenxr_loader",
                "-llog", "-landroid", "-Wl,-z,max-page-size=16384", "-Wl,--no-undefined",
                "-Wl,-soname,libforklift_probe.so", "-o", OUT / "libforklift_probe.so"], check=True)

aapt, framework = package_tools()
notices = {"OPENXR-LICENSE.txt": license_text, "BLOOD-XR-LICENSE.txt": Path("engine/LICENSE").read_bytes()}
sysroot = Path("lab/sysroot") if Path("lab/sysroot").is_dir() else Path(os.environ["ANDROID_NDK_HOME"])
for notice in sysroot.glob("NOTICE*"):
    if notice.is_file():
        notices[notice.name] = notice.read_bytes()
for target in ["quest", "androidxr"]:
    path = OUT / f"{target}-probe-unsigned.apk"
    subprocess.run([aapt, "link", "-I", framework, "--manifest", manifest(target, loader_manifest),
                    "-o", path], check=True)
    with zipfile.ZipFile(path, "a") as apk:
        # Keep the same fixed ZIP timestamp AAPT2 uses, even for extracted files.
        for name, data in sorted(notices.items()):
            apk.writestr(zipfile.ZipInfo("assets/" + name), data, compress_type=zipfile.ZIP_DEFLATED)
        for library in sorted(OUT.glob("*.so")):
            add_library(apk, library)
    verify(path)
    tree = subprocess.check_output([aapt, "dump", "xmltree", path, "--file", "AndroidManifest.xml"], text=True)
    required = ["org.khronos.openxr.runtime_broker", "org.khronos.openxr.intent.category.IMMERSIVE_HMD",
                "android.app.NativeActivity", "forklift_probe", f"dev.forkliftuncertified.probe.{target}"]
    required += (["quest3|quest3s", "com.oculus.intent.category.VR", "android.hardware.vr.headtracking"]
                 if target == "quest" else ["libopenxr.google.so", "android.software.xr.api.openxr",
                                           "XR_ACTIVITY_START_MODE_FULL_SPACE_UNMANAGED"])
    for item in required:
        if item not in tree:
            raise ValueError(f"{path} is missing manifest declaration {item}")
    metadata = subprocess.check_output([aapt, "dump", "badging", path], text=True)
    api = 34 if target == "quest" else 36
    compile_api = int(metadata.split("compileSdkVersion='")[1].split("'")[0])
    if compile_api < api or f"targetSdkVersion:'{api}'" not in metadata:
        raise ValueError(f"{path} requires target API {api} and compile API >= {api}")
    print(f"Checked unsigned OpenXR diagnostic {path} (compile API {compile_api}, target API {api})")
