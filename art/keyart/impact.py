"""Practical flying debris. Every flake occupies real space around the forks."""

from math import cos, radians, sin
from random import Random

import bpy
from kit import V, ball, mesh, pbr, profile
from mathutils import Quaternion

ivory = pbr("Ticket stock", "fffae5", 0.43, 0.015, 0.05)
seal = pbr("Box tape curls", "d77528", 0.29, 0.113, 0.28)
knot = pbr("Wood chip", "c28447", 0.517)
kraft = pbr("Corrugated shard", "cb8746", 0.522)
orange = pbr("Seal scrap", "ff6521", 0.279, 0.136, 0.12)
red = pbr("Vermilion scrap", "d0352a", 0.333, 0.038, 0.1)
teal = pbr("Glazed china", "4bbcd3", 0.175, 0.443, 0.372)
blue = pbr("Glazed china", "1468a7", 0.202, 0.28, 0.352)
gold = pbr("Gold foil", "ffb432", 0.242, 0.422, 0.33)
specular = pbr("Porcelain edge", "fffad8", 0.16, 0.44, 0.15, emit="ffe4a1", power=0.347)
spark = pbr("Orange sparks", "ff810a", 0.23, 0.061, 0.22, emit="ff5b03", power=3.46)
fire = pbr("Hot glints", "ffde72", 0.18, 0.11, 0.1, emit="ffaf31", power=5.01)
dust = pbr("Backlit mote", "f6c78a", 0.5, emit="ffc776", power=1.29)
faint = pbr("Backlit mote", "d1a77d", 0.453, emit="ffc291", power=0.435)
silver = pbr("Clear edge", "e9f7ff", 0.26, 0.201, 0.3, emit="e0f8ff", power=0.675)


def ticket(parent, width, height, rng, mat=ivory):
    # Folded slips, chads, and strips, with their edges curling in flight.
    vs = []
    fs = []
    sag = rng.uniform(-0.23, 0.23)
    phase = rng.uniform(-2.0, 3.0)
    bent = rng.uniform(-0.18, 0.18)
    for j in range(9):
        t = j / 8
        v = (t - 0.5) * height
        rad = phase + 4.7 * t
        for k in (-1, 1):
            x = k * 0.5 * width
            y = (
                sag * sin(rad) + bent * (t - 0.5) ** 2 + 0.032 * abs(0.38 - t)
            ) * height + k * 0.13 * width * sin(rad)
            vs.append((x, y, v + 0.027 * k * width * cos(rad)))
        if j > 0:
            i = j * 2
            fs.append((i - 2, i - 1, i + 1, i))
    o = mesh(parent, "Fluttering paper", vs, fs, mat, smooth=True)
    mod = o.modifiers.new("Paper edge", "SOLIDIFY")
    mod.thickness = 0.0017
    o.visible_shadow = False
    return o


def shard(parent, size, rng, mat):
    w = size * rng.uniform(0.19, 0.67)
    h = size * rng.uniform(0.061, 0.18)
    p = [
        (-size * 0.5, -w * 0.38),
        (-size * 0.37, w * 0.47),
        (size * 0.046, w * 0.57),
        (size * 0.5, w * rng.uniform(-0.18, 0.34)),
        (size * 0.152, -w * 0.47),
    ]
    o = profile(parent, "Shard", p, 0, h, mat, b=0.043 * w, seg=2)
    o.visible_shadow = False
    if mat in (teal, blue, specular, silver):
        o.data.materials.append(specular)
        for face in o.data.polygons:
            if face.index > 1 and face.index % 3:
                face.material_index = 1


def drift(parent, frame, dx, dy, roll=0.0):
    initial = parent.location.copy()
    start = parent.rotation_quaternion.copy()
    for k in (-1, 1):
        parent.location = initial + frame.rot @ V((k * dx, k * dy, 0))
        parent.keyframe_insert("location", frame=2 + k)
        if roll:
            parent.rotation_quaternion = start @ Quaternion((0, 1, 0), radians(roll * k))
            parent.keyframe_insert("rotation_quaternion", frame=2 + k)


def scraps(frame, rng, speed):
    # Keep the driver and front wheel clear of foreground debris.
    ribbons = [
        (0.432, 0.377, 6.61, 31, 0.176, 0.101, ivory),
        (0.414, 0.675, 5.41, -53, 0.144, 0.071, seal),
        (0.553, 0.078, 8.15, 50, 0.091, 0.062, ivory),
        (0.619, 0.252, 7.91, 42, 0.128, 0.052, gold),
        (0.679, 0.098, 8.29, -32, 0.138, 0.062, ivory),
        (0.778, 0.211, 6.77, 61, 0.103, 0.038, kraft),
        (0.847, 0.068, 8.32, -42, 0.193, 0.113, ivory),
        (0.961, 0.323, 6.7, 23, 0.137, 0.057, orange),
        (0.974, 0.571, 5.64, -39, 0.21, 0.118, ivory),
        (0.945, 0.731, 7.32, 64, 0.153, 0.067, seal),
        (0.997, 0.731, 8.2, -65, 0.148, 0.102, ivory),
        (0.875, 0.811, 7.02, -83, 0.141, 0.054, kraft),
        (0.636, 0.809, 6.31, 63, 0.096, 0.044, ivory),
        (0.39, 0.752, 4.7, 44, 0.193, 0.078, kraft),
        (1.038, 0.494, 6.1, 46, 0.242, 0.135, seal),
        (0.331, 0.341, 6.96, 44, 0.155, 0.074, knot),
    ]
    for x, y, d, a, h, w, mat in ribbons:
        if frame.point(x, y, d).z < 0.04:
            continue
        p = frame.pose(
            "Flying wrapping",
            x,
            y,
            d,
            roll=a,
            yaw=rng.choice((-1, 1)) * rng.uniform(3, 43),
            pitch=rng.uniform(-41, 41),
        )
        ticket(p, w, h, rng, mat)
        if speed:
            drift(p, frame, 0.028 * (x - 0.62) + rng.uniform(-0.005, 0.005), rng.uniform(-0.008, 0.008), 5.0)
    for i in range(86):
        x, y, w, h = rng.choice(
            [
                (0.818, 0.107, 0.194, 0.123),
                (0.5, 0.375, 0.076, 0.139),
                (0.626, 0.101, 0.114, 0.104),
                (0.957, 0.45, 0.111, 0.26),
                (0.976, 0.65, 0.138, 0.232),
                (0.864, 0.824, 0.186, 0.072),
                (0.532, 0.776, 0.123, 0.082),
                (0.463, 0.595, 0.075, 0.172),
            ]
        )
        u, v = x + rng.uniform(-w, w), y + rng.uniform(-h, h)
        d = rng.uniform(5.32, 9.87)
        if frame.point(u, v, d).z < 0.041 or (d < 8.58 and 0.62 < u < 0.9 and 0.248 < v < 0.75):
            continue
        m = rng.choice([ivory, knot, kraft, kraft, red, orange, teal, blue, teal, silver, specular, gold])
        p = frame.pose(
            "Flying shard",
            u,
            v,
            d,
            roll=rng.uniform(-95, 95),
            yaw=rng.uniform(-65, 65),
            pitch=rng.uniform(-41, 41),
        )
        shard(p, rng.uniform(0.028, 0.119), rng, m)
        if speed and i % 2:
            drift(p, frame, (u - 0.69) * 0.112, rng.uniform(-0.023, 0.029), 12.0)
        if (
            (u < 0.433 and v > 0.38 and m in (blue, teal, red))
            or (0.739 < u < 0.831 and v > 0.582)
            or (0.651 < u < 0.72 and v > 0.712)
            or (0.852 < u < 0.917 and v > 0.61)
            or (0.497 < u < 0.61 and 0.29 < v < 0.48)
        ):
            for child in p.children:
                child.hide_render = True


def grit(frame, rng):
    # Stretched dust and sparks catch the sunrise, strongest in the wake of the truck.
    for i in range(625):
        if i < 165:
            x = rng.uniform(0.367, 1.098)
            y = rng.uniform(-0.064, 1.022)
            d = rng.uniform(9.41, 14.4)
            size = rng.triangular(0.0025, 0.018, 0.0043)
            m = rng.choice((faint, faint, dust, dust, silver))
            stretch = rng.uniform(1.0, 2.97)
            tilt = rng.uniform(-0.69, 0.68)
        elif i < 397:
            x, y, sx, sy = rng.choice(
                [
                    (0.562, 0.212, 0.148, 0.143),
                    (0.803, 0.145, 0.182, 0.144),
                    (0.913, 0.553, 0.115, 0.198),
                    (0.544, 0.688, 0.122, 0.176),
                    (0.433, 0.47, 0.061, 0.221),
                ]
            )
            x += rng.uniform(-sx, sx)
            y += rng.uniform(-sy, sy)
            d = rng.uniform(4.271, 10.134)
            if 0.61 < x < 0.905 and 0.247 < y < 0.727 and d < 8.7:
                continue
            size = rng.triangular(0.0022, 0.012, 0.0035)
            m = rng.choice((faint, dust, dust, silver, fire, spark))
            stretch = rng.uniform(1.0, 3.16)
            tilt = rng.uniform(-1.27, 1.29)
        else:
            x = rng.uniform(0.695, 1.091)
            y = 0.86 - 0.241 * (x - 0.714) - (0.76 * abs(x - 0.716) + 0.024) * rng.random() ** 1.83
            d = rng.uniform(6.132, 10.462)
            if x < 0.912 and d < 8.981:
                continue
            size = rng.triangular(0.0017, 0.009, 0.0027)
            m = rng.choice((faint, dust, dust, dust, silver, fire, spark, spark))
            stretch = rng.uniform(1.0, 5.25)
            tilt = rng.uniform(-0.14, 0.65)
        p = frame.point(x, y, d)
        if p.z < size or x < 0.368 or (0.718 < x < 0.917 and 0.609 < y < 0.837 and d < 8.65):
            continue
        q = frame.rot @ Quaternion((0, 0, 1), tilt)
        o = ball(None, "Flying dust", p, (size * stretch, size, size), m, q, n=8, lat=5)
        o.visible_shadow = False
    # Out-of-focus motes near the lens.
    for j in range(19):
        x = rng.uniform(0.345, 1.125)
        y = rng.uniform(0.013, 0.98)
        if 0.49 < x < 0.92 and 0.188 < y < 0.863:
            continue
        d = rng.uniform(1.862, 4.48)
        p = frame.point(x, y, d)
        if p.z < 0.0:
            continue
        o = ball(
            None,
            "Foreground bokeh",
            p,
            rng.uniform(0.002, 0.01),
            rng.choice((fire, silver, dust, spark)),
            n=12,
        )
        o.visible_shadow = False


def build(frame, speed):
    scraps(frame, Random(21441), speed)
    grit(frame, Random(55639))
    if speed:
        for name, dx, dy, spin in [
            ("Tumbling package", 0.007, 0.005, 1.4),
            ("Tumbling package.001", 0.008, -0.005, -1.36),
            ("Passenger", 0.003, 0.005, 1.0),
            ("Cone", 0.009, -0.005, 1.58),
            ("Innocent bystander", -0.003, 0.002, -0.4),
            ("Unbuckled", 0.004, 0.001, -0.45),
        ]:
            ob = bpy.data.objects.get(name)
            if ob:
                drift(ob, frame, dx, dy, spin)
