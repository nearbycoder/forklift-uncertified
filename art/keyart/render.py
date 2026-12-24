"""Rebuild Forklift Uncertified's web artwork with local Blender and Python."""

import argparse
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORK = HERE.parents[1] / ".local" / "keyart"
CAMERA = [
    "--room",
    "warehouse",
    "--overscan",
    "1.2",
    "--sun",
    "4.4",
    "--mist",
    ".013",
    "--speed",
    ".163",
    "--exposure",
    "-.48",
    "--hall",
    "49",
    "--look",
    "AgX - High Contrast",
]


def blender_path(requested):
    if requested:
        return str(Path(requested).expanduser().resolve(strict=True))
    installed = shutil.which("blender")
    portable = sorted(WORK.glob("blender-4.5.*/blender.exe"))
    if portable:
        return str(portable[-1])
    if installed:
        return installed
    raise SystemExit("Provide --blender with the path to Blender 4.5 LTS.")


def build(blender, name, args):
    log = WORK / (name + ".log")
    cmd = [
        blender,
        "-b",
        "--factory-startup",
        "--python-exit-code",
        "1",
        "-P",
        str(HERE / "build.py"),
        "--",
        name,
        *CAMERA,
        *args,
    ]
    print("Building", name, "in", WORK, flush=True)
    with log.open("wb") as stream:
        proc = subprocess.run(cmd, check=False, stdout=stream, stderr=subprocess.STDOUT)
    if proc.returncode:
        print(log.read_text(encoding="utf-8", errors="replace")[-2500:], file=sys.stderr)
        raise SystemExit(f"Blender failed. The full log is at {log}")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--blender", help="Path to the Blender 4.5 executable")
    mode = p.add_mutually_exclusive_group()
    mode.add_argument("--deliver", action="store_true", help="Render the final WebPs into web/media")
    mode.add_argument(
        "--scene", action="store_true", help="Save an editable scene and a single reference frame"
    )
    p.add_argument("--finish-only", action="store_true", help="Reuse an existing pair of plates")
    p.add_argument("--cpu", action="store_true", help="Disable GPU rendering")
    args = p.parse_args()
    WORK.mkdir(exist_ok=True, parents=True)
    if args.scene and args.finish_only:
        p.error("--scene requires Blender to run")
    stem = "master" if args.deliver else "study"
    size = ["--width", "5000", "--samples", "256"] if args.deliver else ["--width", "1750", "--samples", "20"]
    if args.cpu:
        size.append("--cpu")
    if not args.finish_only:
        blender = blender_path(args.blender)
        if args.scene:
            build(blender, "uncertified", [*size, "--save"])
            return
        for layer in ("cast", "set"):
            build(blender, stem + layer, [*size, "--layer", layer])
    cmd = [sys.executable, str(HERE / "finish.py"), stem, "--overscan", "1.2"]
    if args.deliver:
        cmd.append("--deliver")
    subprocess.run(cmd, check=True)


if __name__ == "__main__":
    main()
