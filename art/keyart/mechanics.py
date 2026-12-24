"""Tyres, rims, small hardware and markings for the vehicle."""

import math
from math import cos, pi, radians, sin, tan, tau

from kit import Y, Z, ball, bead, box, disc, group, oval, profile, rod, tube


def wheel_unit(t, x, r, width, half_track, k, mat):
    spin = group("Wheel • spin", t, (x, k * half_track, r), (90 if k < 0 else -90, 0, 0))
    a = group("Hub", spin, scale=(r, r, width))
    oval(
        a,
        "Solid pneumatic",
        Z,
        [
            (-0.494, 0.59),
            (-0.493, 0.699),
            (-0.46, 0.857),
            (-0.41, 0.922),
            (-0.328, 0.953),
            (-0.30, 0.96),
            (0.27, 0.959),
            (0.343, 0.95),
            (0.398, 0.93),
            (0.447, 0.895),
            (0.477, 0.845),
            (0.487, 0.8),
            (0.5, 0.718),
            (0.493, 0.629),
            (0.462, 0.574),
            (0.43, 0.535),
            (-0.43, 0.535),
        ],
        mat.rubber,
        n=96,
        closed=True,
    )
    # Staggered chevron blocks wrap from the driving face over each shoulder.
    for i in range(32):
        turn = math.degrees(i * tau / 32)
        for side in (-1, 1):
            lug = group("Tread lug", a, rot=(0, 0, turn + side * 0.6))
            box(
                lug,
                "Cleat",
                (0.957, 0, side * 0.194),
                (0.084, 0.126, 0.432),
                mat.tread,
                0.023,
                (-side * 7, 0, 0),
                seg=3,
            )
            box(
                lug,
                "Return",
                (0.927, 0.022, side * 0.379),
                (0.083, 0.127, 0.15),
                mat.tread,
                0.016,
                (-side * 8, side * 25, 0),
                seg=3,
            )
    for z, rad, d in [
        (0.492, 0.791, 0.01),
        (0.499, 0.773, 0.006),
        (0.498, 0.629, 0.013),
        (0.504, 0.604, 0.009),
    ]:
        bead(a, "Sidewall relief", (0, 0, z), rad, d, mat.rubber, n=92, k=6)
    for i in range(24):
        mark = group("Raised tyre mark", a, rot=(0, 0, i * 15))
        box(
            mark,
            "Moulded dash",
            (0.707, 0, 0.499),
            (0.047, 0.008, 0.008),
            mat.rubber,
            0.003,
            (0, 0, -17),
            seg=2,
        )
    # Rolled rim, dish, black recesses, valve and plated lugs.
    oval(
        a,
        "Powder-coated steel",
        Z,
        [
            (-0.356, 0.524),
            (0.472, 0.546),
            (0.482, 0.571),
            (0.5, 0.591),
            (0.522, 0.592),
            (0.545, 0.58),
            (0.556, 0.56),
            (0.554, 0.524),
            (0.524, 0.501),
            (0.493, 0.497),
            (0.457, 0.488),
            (0.424, 0.469),
            (0.409, 0.438),
            (0.412, 0.402),
            (0.45, 0.37),
            (0.511, 0.347),
            (0.534, 0.326),
            (0.54, 0.20),
            (0.538, 0.142),
        ],
        mat.yellow,
        n=84,
    )
    bead(a, "Machined lip", (0, 0, 0.538), 0.58, 0.011, mat.steel, n=88, k=8)
    bead(a, "Rolled lip", (0, 0, 0.522), 0.509, 0.008, mat.ochre, n=88, k=8)
    for i in range(8):
        th = tau * i / 8
        px, py = 0.286 * cos(th), 0.286 * sin(th)
        disc(a, "Compression washer", (px, py, 0.55), 0.059, 0.032, mat.ochre, 0.008, n=20, seg=2)
        disc(a, "Lug nut", (px, py, 0.584), 0.046, 0.063, mat.steel, 0.006, rot=(0, 0, i * 12), n=6, seg=2)
        disc(a, "Stud", (px, py, 0.62), 0.019, 0.013, mat.gunmetal, 0.003, n=12, seg=2)
        th += pi / 8
        ball(
            a,
            "Dish opening",
            (0.429 * cos(th), 0.429 * sin(th), 0.411),
            (0.044, 0.079, 0.018),
            mat.black,
            (0, 0, math.degrees(th)),
            n=20,
        )
    disc(a, "Axle flange", (0, 0, 0.565), 0.207, 0.079, mat.gunmetal, 0.014, n=60)
    disc(a, "Hubcap", (0, 0, 0.627), 0.178, 0.134, mat.iron, 0.032, n=60, seg=5)
    bead(a, "Hub seam", (0, 0, 0.643), 0.173, 0.008, mat.silver, n=54, k=6)
    disc(a, "Pressed cap", (0, 0, 0.692), 0.121, 0.019, mat.gunmetal, 0.008, n=56)
    disc(a, "Grease cap", (0, 0, 0.701), 0.101, 0.026, mat.dark, 0.010, n=48)
    rod(a, "Valve", (0.05, 0.487, 0.434), (0.05, 0.485, 0.568), 0.016, mat.rubber)
    disc(a, "Valve cap", (0.05, 0.485, 0.57), 0.019, 0.027, mat.iron, 0.003, n=12)
    return spin


def fastener(t, p, mat, axis=Y, r=0.014):
    a = group("Fastener", t, p, axis)
    disc(a, "Washer", Z, r * 1.27, r * 0.41, mat.gunmetal, r * 0.094, n=18, seg=2)
    disc(a, "Bolt", (0, 0, r * 0.3), r, r * 0.65, mat.steel, r * 0.089, n=6, seg=2)
    disc(a, "Socket", (0, 0, r * 0.62), r * 0.41, r * 0.05, mat.iron, 0.0, n=6)


def stripes(root, p, length, h, color, angle=31.0, count=4, rot=Z):
    """Clip a series of diagonal stencils to a flat local XZ rectangle."""
    a = group("Warning markings", root, p, rot)
    run = tan(radians(angle)) * h
    stride = (length + abs(run)) / (count + 0.5)
    for i in range(count + 1):
        x = -length * 0.5 - max(0, run) + stride * i
        points = [
            (x, -h * 0.5),
            (x + stride * 0.5, -h * 0.5),
            (x + stride * 0.5 + run, h * 0.5),
            (x + run, h * 0.5),
        ]
        for scale in (-1, 1):
            clean = []
            for j in range(len(points)):
                v1, v2 = points[j - 1], points[j]
                b = scale * length * 0.5
                inside1 = v1[0] * scale <= length * 0.5
                inside2 = v2[0] * scale <= length * 0.5
                if inside1 != inside2:
                    t = (b - v1[0]) / (v2[0] - v1[0])
                    clean.append((b, v1[1] + t * (v2[1] - v1[1])))
                if inside2:
                    clean.append(v2)
            points = clean
        if len(points) >= 3:
            profile(a, "Diagonal", points, 0.0, 0.0016, color)


def leather(t, mat):
    # Seat piping, pads and the belt return.
    for k in (-1, 1):
        box(t, "Side support", (0.301, k * 0.346 - 0.048, 1.295), (0.637, 0.124, 0.125), mat.black, 0.06)
        box(
            t,
            "Back bolster",
            (0.60, k * 0.326 - 0.048, 1.573),
            (0.193, 0.143, 0.578),
            mat.black,
            0.071,
            (0, 12, 0),
        )
    box(t, "Back shell", (0.75, -0.049, 1.545), (0.092, 0.746, 0.69), mat.black, 0.043, (0, 12, 0))
    box(t, "Grab loop", (0.847, -0.049, 1.704), (0.144, 0.29, 0.104), mat.iron, 0.045, (0, 12, 0))
    for i in range(5):
        box(
            t,
            "Padded seam",
            (0.56, -0.042, 1.412 + i * 0.091),
            (0.09, 0.543, 0.081),
            mat.vinyl,
            0.034,
            (0, 12, 0),
        )
    box(t, "Latch", (0.413, -0.514, 1.324), (0.119, 0.079, 0.149), mat.dark, 0.016, (0, 15, 0))
    box(t, "Safety release", (0.43, -0.516, 1.403), (0.086, 0.058, 0.027), mat.safety, 0.01, (0, 15, 0))
    tube(
        t,
        "Seat channel",
        [
            (x, y, 1.23)
            for x, y in [
                (0.012, -0.438),
                (0.57, -0.434),
                (0.684, -0.382),
                (0.684, 0.278),
                (0.59, 0.34),
                (-0.009, 0.34),
            ]
        ],
        0.007,
        mat.gunmetal,
    )


def guide(t, mat):
    # Driver interface. Include hydraulic spools, switches and a handbrake.
    hub = group("Steering", t, (-0.439, -0.104, 1.432), (0, 33, 0))
    for i in range(3):
        spoke = group("Spoke", hub, rot=(0, 0, 90 + 120 * i))
        box(spoke, "Soft pad", (0.113, 0, 0), (0.168, 0.046, 0.035), mat.iron, 0.014)
        box(spoke, "Alloy inlay", (0.117, 0, 0.016), (0.134, 0.024, 0.009), mat.gunmetal, 0.004)
    disc(hub, "Boss", Z, 0.079, 0.082, mat.black, 0.023)
    disc(hub, "Horn", (0, 0, 0.046), 0.057, 0.023, mat.vinyl, 0.009)
    disc(hub, "Spinner", (0.068, -0.201, 0.025), 0.019, 0.08, mat.steel, 0.004)
    ball(hub, "Palm grip", (0.068, -0.201, 0.075), (0.038, 0.038, 0.037), mat.black)
    box(t, "Cluster", (-0.667, -0.131, 1.157), (0.24, 0.58, 0.196), mat.dark, 0.054, (0, -12, 0))
    box(t, "Control panel", (-0.408, -0.445, 1.004), (0.373, 0.25, 0.187), mat.iron, 0.041)
    for j in range(3):
        x = -0.503 + j * 0.106
        for q in range(3):
            disc(
                t, "Gaiter", (x, -0.437, 1.105 + q * 0.019), 0.043 - 0.005 * q, 0.028, mat.rubber, 0.007, n=24
            )
        disc(
            t,
            "Detent",
            (-0.488 + j * 0.107, -0.437, 1.217 + j * 0.046),
            0.024,
            0.018,
            mat.safety if j == 0 else mat.gunmetal,
            0.003,
            n=20,
        )
    rod(t, "Brake", (0.154, -0.558, 0.701), (0.061, -0.564, 1.061), 0.018, mat.steel)
    rod(t, "Grip", (0.087, -0.564, 0.98), (0.042, -0.564, 1.137), 0.03, mat.black, 0.011)
