"""Run via Blender 4.5 in background mode. See README.md for commands."""

import argparse
import sys
from math import cos, radians, sin
from pathlib import Path

import bpy
from mathutils import Euler, Quaternion

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(HERE))
from kit import SCENE, V, box, group, ink, lamp, make, pbr


def options():
    a = argparse.ArgumentParser()
    a.add_argument("name", default="study", nargs="?")
    a.add_argument("--width", type=int, default=1400)
    a.add_argument("--overscan", type=float, default=1.0)
    a.add_argument("--samples", type=int, default=6)
    a.add_argument("--room", choices=("studio", "warehouse"), default="studio")
    a.add_argument("--roll", type=float, default=-7.5)
    a.add_argument("--az", type=float, default=42.5)
    a.add_argument("--lens", type=float, default=31.0)
    a.add_argument("--height", type=float, default=0.18)
    a.add_argument("--aim", type=float, default=1.66)
    a.add_argument("--center", type=float, default=-0.742)
    a.add_argument("--shift", type=float, default=0.205)
    a.add_argument("--distance", type=float, default=8.05)
    a.add_argument("--aperture", type=float, default=0.85)
    a.add_argument("--hall", type=float, default=50.0)
    a.add_argument("--mist", type=float, default=0.012)
    a.add_argument("--sun", type=float, default=8.5)
    a.add_argument("--layer", choices=("beauty", "cast", "set"), default="beauty")
    a.add_argument("--speed", type=float, default=0.41)
    a.add_argument("--clean", action="store_true", help="Skip flying fragments and dust")
    a.add_argument("--save", action="store_true")
    a.add_argument("--cpu", action="store_true")
    a.add_argument("--exposure", type=float, default=0.0)
    a.add_argument("--look", default="AgX - Medium High Contrast")
    a.add_argument("--crop", type=float, nargs=4)
    a.add_argument("--out", type=Path, default=ROOT / ".local" / "keyart")
    return a.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])


def init(args):
    args.out.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    scene = SCENE
    scene.render.engine = "CYCLES"
    if not args.cpu:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for backend in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
            try:
                prefs.compute_device_type = backend
                prefs.get_devices()
            except TypeError:
                continue
            if any(d.type == backend for d in prefs.devices):
                for d in prefs.devices:
                    d.use = d.type == backend
                scene.cycles.device = "GPU"
                print("Cycles device", backend, flush=True)
                break
    scene.cycles.samples = args.samples
    scene.cycles.seed = 2186
    scene.cycles.max_bounces = 7
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 5
    scene.cycles.volume_bounces = 1
    scene.cycles.sample_clamp_indirect = 8.0
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.006 if args.samples >= 96 else 0.009
    scene.cycles.adaptive_min_samples = min(24, max(2, args.samples // 4))
    scene.render.resolution_x = round(args.width * args.overscan)
    scene.render.resolution_y = round(args.width * 0.48 * args.overscan)
    scene.render.resolution_percentage = 100
    if args.crop:
        scene.render.use_border = scene.render.use_crop_to_border = True
        x, y, w, h = args.crop
        scene.render.border_min_x = x
        scene.render.border_max_x = x + w
        scene.render.border_min_y = 1 - y - h
        scene.render.border_max_y = 1 - y
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_depth = "16"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.filepath = str(args.out / (args.name + ".png"))
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = args.look
    scene.view_settings.exposure = args.exposure
    world = bpy.data.worlds.new("North light")
    world.use_nodes = True
    env = world.node_tree.nodes["Background"]
    env.inputs["Color"].default_value = ink("a0b8ed")
    env.inputs["Strength"].default_value = 0.45
    scene.world = world


class Frame:
    def __init__(self, a):
        d = a.distance
        az = radians(a.az)
        self.pos = V((a.center - d * sin(az), -d * cos(az), a.height))
        target = V((a.center, 0.0, a.aim))
        self.rot = (target - self.pos).to_track_quat("-Z", "Y") @ Quaternion((0, 0, 1), radians(a.roll))
        data = bpy.data.cameras.new("Tilted dolly")
        data.lens = a.lens
        data.sensor_width = 36.0 * a.overscan
        data.sensor_fit = "HORIZONTAL"
        data.shift_x = 0.5 - (0.5 + a.shift) / a.overscan
        data.dof.use_dof = a.aperture > 0.0
        data.dof.aperture_fstop = max(0.01, a.aperture)
        data.dof.aperture_blades = 7
        data.dof.focus_distance = d - 0.34
        data.clip_end = 200.0
        SCENE.camera = make("Tilted dolly", data, self.pos, rot=self.rot)
        self.s = 36.0 / a.lens
        self.origin = 0.5 + a.shift

    def point(self, x, y, depth):
        return self.pos + self.rot @ V(((x - self.origin) * self.s, (0.5 - y) * 0.48 * self.s, -1)) * depth

    def pose(self, name, x, y, distance, roll=0.0, yaw=0.0, pitch=0.0, scale=None):
        # Local -Y is camera facing. Positive roll raises the right side.
        q = self.rot @ Quaternion((0, 0, 1), radians(roll)) @ Quaternion((1, 0, 0), radians(-90))
        q = q @ Euler((radians(pitch), 0.0, radians(yaw)), "XYZ").to_quaternion()
        return group(name, p=self.point(x, y, distance), rot=q, scale=scale)


def studio():
    box(None, "Painted concrete", (0, 0, -0.15), (90, 90, 0.3), pbr("Concrete", "425466", 0.33))
    lamp("Softbox", "AREA", (-5, -4, 7), "fff0cf", 930, (0, 0, 1), 5)
    lamp("Bounced fill", "AREA", (3, -5, 4), "b7d7ff", 650, (0, 0, 1.2), 4)
    lamp("Golden edge", "AREA", (3, 4, 6), "ffc265", 1800, (-1, 0, 1.5), 3)
    lamp("Strip reflection", "AREA", (-4, 2, 3), "fff4d9", 450, (-1, 0, 1), 1.0, 3.6)


def build():
    a = options()
    init(a)
    frame = Frame(a)
    import cargo
    import toys
    import vehicle

    tilt = group("Pivot", p=(-0.69, 0, 0.457), rot=(0, -5, 0))
    truck = group("Old Reliable", tilt, p=(0.69, 0, -0.457))
    vehicle.assemble(truck)
    cargo.load(truck)
    toys.driver(truck)
    toys.mayhem(frame)
    cargo.flight(frame)
    if not a.clean:
        import impact

        impact.build(frame, a.speed)
    cast = [o for o in bpy.data.objects if o.type in ("MESH", "CURVE")]
    if a.room == "warehouse":
        import warehouse

        hall = warehouse.build(frame, a, cast)
        scene = SCENE
        if a.layer == "cast":
            scene.render.film_transparent = True
            scene.render.image_settings.color_mode = "RGBA"
            objs = set(cast)
            for o in bpy.data.objects:
                if o.type in ("MESH", "CURVE") and o not in objs:
                    o.visible_camera = False
        if a.layer == "set":
            for o in cast:
                o.visible_camera = False
        if a.speed:
            scene.render.use_motion_blur = True
            scene.render.motion_blur_shutter = 1.0
            origin = hall.location.copy()
            wheels = [o for o in bpy.data.objects if o.name.startswith("Hub") and o.type == "EMPTY"]
            for j in (-1.0, 1.0):
                hall.location = origin + V((a.speed * j, 0.001, 0.0))
                hall.keyframe_insert("location", frame=2 + j)
                for wheel in wheels:
                    wheel.rotation_euler.z = (
                        j * a.speed * 0.315 * (-1 if wheel.parent.rotation_euler.x < 0 else 1)
                    )
                    wheel.keyframe_insert("rotation_euler", frame=2 + j)
            scene.frame_set(2)
    else:
        studio()
    print("objects:", len(bpy.data.objects), "materials:", len(bpy.data.materials), flush=True)
    if a.save:
        bpy.ops.wm.save_as_mainfile(filepath=str(a.out / (a.name + ".blend")))
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    build()
