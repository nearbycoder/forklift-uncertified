"""Old Reliable. Mechanical parts are in truck space unless noted."""

import math
from math import cos, pi, sin, tau
from types import SimpleNamespace

from kit import (
    X,
    Y,
    Z,
    ball,
    bead,
    beam,
    box,
    disc,
    grain,
    group,
    noise,
    oval,
    pbr,
    profile,
    put,
    ramp,
    rod,
    tube,
)
from mechanics import fastener, guide, leather, stripes, wheel_unit

yellow = pbr("Traffic yellow • baked enamel", "ffb000", 0.27, 0.20, 0.33)
gold = pbr("Edge yellow", "ffd023", 0.23, 0.22, 0.32)
ochre = pbr("Cutouts • ochre", "bf5a09", 0.32, 0.36, 0.18)
iron = pbr("Deep blue graphite", "202c3d", 0.29, 0.5, 0.15)
dark = pbr("Chassis", "101925", 0.35, 0.33)
rubber = pbr("Rubber", "121a25", 0.57)
tread = pbr("Tread", "1c2330", 0.58)
vinyl = pbr("Vinyl", "273141", 0.48)
steel = pbr("Steel", "a7b5c3", 0.24, 0.85)
gunmetal = pbr("Blue chrome", "526583", 0.27, 0.76)
black = pbr("Black trim", "080f1b", 0.36)
silver = pbr("Machined steel", "e4f0f8", 0.16, 0.81)
safety = pbr("Reflector", "ff5c00", 0.19, 0.2, 0.32, "ff4900", 1.5)
white = pbr("White reflector", "fffbe8", 0.26, 0.1, 0.1)
red = pbr("Brake light", "bc0d01", 0.18, 0.17, 0.34, "ff2104", 1.5)


coat = SimpleNamespace(
    black=black,
    dark=dark,
    gunmetal=gunmetal,
    iron=iron,
    ochre=ochre,
    rubber=rubber,
    safety=safety,
    silver=silver,
    steel=steel,
    tread=tread,
    vinyl=vinyl,
    yellow=yellow,
)


def chassis(t):
    box(t, "Underbody", (0.03, 0, 0.47), (2.24, 1.15, 0.54), dark, 0.14)
    # Wedge above the rear axle. Round the cast counterweight at the tail.
    oval(
        t,
        "Counterweight",
        (0.91, 0, 0),
        [
            (0.25, 0.47, 0.59),
            (0.26, 0.51, 0.62),
            (0.31, 0.56, 0.65),
            (0.49, 0.603, 0.69),
            (0.91, 0.634, 0.724),
            (0.99, 0.637, 0.722),
            (1.025, 0.626, 0.71),
            (1.047, 0.60, 0.675),
            (1.052, 0.55, 0.60),
        ],
        yellow,
        order=0.39,
    )
    box(t, "Rear bumper", (1.40, 0, 0.45), (0.26, 1.29, 0.30), iron, 0.10)
    box(t, "Upper housing", (0.48, 0, 0.92), (1.45, 1.37, 0.4), yellow, 0.085)
    box(t, "Hood gasket", (0.51, 0, 1.121), (1.30, 1.335, 0.073), dark, 0.036)
    box(t, "Operator deck", (0.48, 0, 1.154), (1.28, 1.31, 0.07), iron, 0.035)
    box(t, "Floor", (-0.43, 0, 0.61), (1.31, 1.38, 0.115), iron, 0.055)
    box(t, "Front apron", (-0.91, 0, 0.894), (0.50, 1.36, 0.36), yellow, 0.105)
    for k in [-1, 1]:
        profile(
            t,
            "Side valance",
            [
                (-0.41, 0.36),
                (0.54, 0.31),
                (0.76, 0.37),
                (0.81, 0.93),
                (0.25, 1.1),
                (-0.18, 1.06),
                (-0.25, 0.67),
                (-0.56, 0.63),
            ],
            0.595 * k,
            0.22,
            yellow,
            0.04,
        )
        profile(
            t,
            "Step surround",
            [(-0.36, 0.22), (0.45, 0.22), (0.57, 0.33), (0.50, 0.46), (-0.35, 0.46)],
            0.612 * k,
            0.24,
            iron,
            0.034,
        )
        box(t, "Footboard", (0.05, k * 0.70, 0.45), (0.65, 0.29, 0.068), dark, 0.025)
        box(t, "Sill", (0.01, k * 0.728, 0.597), (0.72, 0.08, 0.10), yellow, 0.022)
        arch = [
            (-1.246, 0.536),
            (-1.237, 0.899),
            (-1.078, 1.081),
            (-0.379, 1.081),
            (-0.154, 0.906),
            (-0.106, 0.535),
        ]
        arch += [(-0.69 + 0.523 * cos(j * pi / 26), 0.457 + 0.523 * sin(j * pi / 26)) for j in range(1, 26)]
        profile(t, "Front fender", arch, k * 0.654, 0.429, yellow, 0.019)
        arc = [
            (-0.69 + r * cos(j * pi / 30), 0.457 + r * sin(j * pi / 30))
            for r, steps in [(0.506, range(1, 30)), (0.524, range(29, 0, -1))]
            for j in steps
        ]
        profile(t, "Arch liner", arc, k * 0.666, 0.391, dark, 0.004, seg=3)
        box(t, "Rear wheel arch", (0.973, k * 0.649, 0.822), (1.02, 0.30, 0.112), iron, 0.052)
        box(t, "Side blister", (0.887, k * 0.650, 0.97), (1.152, 0.243, 0.307), yellow, 0.081)


def wheels(t):
    for x, r, w, cy in [(-0.69, 0.457, 0.364, 0.673), (0.92, 0.37, 0.337, 0.673)]:
        rod(t, "Axle", (x, -cy, r), (x, cy, r), 0.13, dark)
        for k in (-1, 1):
            wheel_unit(t, x, r, w, cy, k, coat)


def cab(t):
    # Roof rails and posts
    for k in (-1, 1):
        beam(t, "Rear post", (0.94, k * 0.581, 1.12), (0.772, k * 0.585, 2.35), 0.124, 0.125, iron, 0.025)
        beam(t, "Front post", (-1.00, k * 0.536, 0.98), (-0.847, k * 0.537, 2.35), 0.099, 0.104, iron, 0.018)
        box(t, "Roof rail", (0.016, k * 0.622, 2.36), (1.79, 0.117, 0.142), iron, 0.034)
    box(t, "Roof back", (0.824, 0, 2.36), (0.168, 1.265, 0.142), iron, 0.026)
    box(t, "Roof front", (-0.807, 0, 2.36), (0.168, 1.265, 0.142), iron, 0.026)
    for i in range(6):
        box(t, "Sun slat", (0, i * 0.191 - 0.478, 2.4), (1.56, 0.101, 0.066), iron, 0.018)
    box(t, "Roof cap", (0.001, 0, 2.434), (1.77, 1.365, 0.065), yellow, 0.032)
    # Operational controls
    box(t, "Seat base", (0.31, -0.04, 1.235), (0.72, 0.78, 0.15), vinyl, 0.074)
    box(t, "Seat back", (0.665, -0.04, 1.508), (0.189, 0.755, 0.735), vinyl, 0.091, (0, 10, 0))
    rod(t, "Wheel column", (-0.761, -0.104, 0.88), (-0.439, -0.104, 1.432), 0.058, iron, 0.007)
    bead(t, "Steering wheel", (-0.439, -0.104, 1.432), 0.213, 0.026, black, (0, 33, 0))
    for i in range(3):
        rod(
            t,
            "Lever",
            (-0.555 + i * 0.10, -0.437, 0.77),
            (-0.48 + i * 0.107, -0.437, 1.258 + i * 0.046),
            0.014,
            steel,
        )
        ball(t, "Lever knob", (-0.48 + i * 0.107, -0.437, 1.258 + i * 0.046), (0.037, 0.037, 0.056), black)


def mast(t):
    box(t, "Front crosspiece", (-1.14, 0, 0.304), (0.24, 1.319, 0.281), iron, 0.036)
    for k in (-1, 1):
        box(t, "Mast rail", (-1.193, k * 0.537, 1.482), (0.19, 0.147, 2.576), iron, 0.014)
        box(t, "Mast ram", (-1.23, k * 0.42, 1.641), (0.122, 0.106, 2.28), gunmetal, 0.012)
        box(t, "Mast rail bevel", (-1.22, k * 0.607, 1.482), (0.091, 0.024, 2.5), dark, 0.009)
        box(t, "Hydraulic", (-1.289, k * 0.395, 1.649), (0.059, 0.087, 2.132), steel, 0.012)
        disc(t, "Lift ram", (-1.11, k * 0.292, 0.951), 0.072, 1.316, dark, 0.018)
        disc(t, "Piston", (-1.11, k * 0.292, 2.15), 0.045, 1.117, silver, 0.004)
    box(t, "Head brace", (-1.183, 0, 2.707), (0.214, 1.23, 0.148), iron, 0.019)
    t = group("Lifting", t, p=(0, 0, 0.168))
    for z in (0.593, 0.987):
        box(t, "Carriage", (-1.367, 0, z), (0.17, 1.441, 0.253), iron, 0.029)
    box(t, "Load guard", (-1.367, 0, 1.738), (0.082, 1.451, 0.08), iron, 0.018)
    for i in range(7):
        box(t, "Guard bar", (-1.367, (i - 3) * 0.229, 1.392), (0.075, 0.046, 0.659), iron, 0.008)
    bank = group("Fork pivot", t, (0, 0, 0.68), (-5.55, 0, 0))
    forks = group("Forks", bank, (0, 0, -0.68))
    for k in (-1, 1):
        profile(
            forks,
            "Drop-forged fork",
            [
                (-1.404, 1.05),
                (-1.53, 1.05),
                (-1.53, 0.786),
                (-1.546, 0.74),
                (-1.586, 0.71),
                (-2.986, 0.71),
                (-3.023, 0.693),
                (-3.023, 0.667),
                (-2.52, 0.624),
                (-1.512, 0.606),
                (-1.455, 0.624),
                (-1.41, 0.678),
            ],
            k * 0.444,
            0.175,
            steel,
            0.011,
        )
        box(
            forks,
            "Wear strip",
            (-2.56, k * 0.444, 0.674),
            (0.678, 0.179, 0.019),
            gunmetal,
            0.005,
            (0, 1.5, 0),
        )


def assemble(t):
    textures()
    chassis(t)
    bodywork(t)
    wheels(t)
    cab(t)
    leather(t, coat)
    guide(t, coat)
    mast(t)
    lift_detail(t)
    cab_detail(t)


warning = pbr("Yellow retroreflective tape", "ffc21b", 0.3, 0.09, 0.1, emit="ffd231", power=0.05)
flasher = pbr("Flashing core", "ff7905", 0.261, 0.036, 0.12, emit="ff5d00", power=4.24, ior=1.29)
lens = pbr("Ribbed Fresnel", "d43a00", 0.301, 0.06, 0.16, emit="ff3a00", power=1.03, ior=1.25)
beam_light = pbr("Work light lens", "fff5d5", 0.15, 0.13, 0.31, emit="ffeccc", power=15.0)


def bodywork(t):
    for k in (-1, 1):
        # Side access panel and inset vent banks, rear fender, fasteners and bumper corners.
        box(t, "Hood seam", (0.887, k * 0.64, 0.969), (1.176, 0.234, 0.339), iron, 0.088)
        box(t, "Cooling louvre", (1.095, k * 0.773, 0.977), (0.438, 0.022, 0.183), ochre, 0.009)
        box(t, "Air inlet", (1.095, k * 0.785, 0.977), (0.417, 0.012, 0.16), dark, 0.006)
        for i in range(6):
            x = 0.928 + i * 0.067
            box(t, "Vent shadow", (x, k * 0.794, 0.981), (0.039, 0.022, 0.163), black, 0.009, (0, 18, 0))
            box(t, "Fin", (x + 0.022, k * 0.807, 0.981), (0.021, 0.021, 0.168), yellow, 0.008, (0, 18, 0))
        box(t, "Running lamp bezel", (1.38, k * 0.752, 0.968), (0.11, 0.082, 0.206), iron, 0.035)
        box(t, "Red reflector", (1.397, k * 0.79, 0.943), (0.087, 0.044, 0.102), red, 0.019)
        box(t, "Rear turn signal", (1.397, k * 0.79, 1.029), (0.086, 0.044, 0.052), safety, 0.017)
        for x in (0.434, 0.773):
            fastener(t, (x, k * 0.775, 1.044), coat, r=0.012)
        field = [(0.383, 0.906), (0.464, 1.026), (0.768, 1.026), (0.681, 0.906)]
        profile(t, "Side insignia", field, k * 0.774, 0.004, iron)
        for j in range(3):
            x = 0.402 + j * 0.089
            profile(
                t,
                "Chevron",
                [(x, 0.92), (x + 0.048, 0.92), (x + 0.115, 1.013), (x + 0.067, 1.013)],
                k * 0.777,
                0.003,
                warning,
            )
        box(t, "Bumper rail", (0.986, k * 0.771, 0.812), (1.032, 0.074, 0.077), iron, 0.033)
        # Two-stage step inset and reflector.
        profile(
            t,
            "Service outline",
            [(-0.251, 0.647), (0.337, 0.647), (0.177, 0.992), (-0.079, 0.992), (-0.303, 0.804)],
            k * 0.712,
            0.026,
            ochre,
            0.009,
        )
        profile(
            t,
            "Battery door",
            [(-0.222, 0.661), (0.312, 0.661), (0.163, 0.98), (-0.067, 0.98), (-0.278, 0.801)],
            k * 0.73,
            0.016,
            yellow,
            0.007,
        )
        box(t, "Hinge", (0.083, k * 0.741, 0.694), (0.194, 0.033, 0.045), iron, 0.008)
        for j in (-1, 1):
            disc(
                t,
                "Hinge pin",
                (0.082 + j * 0.077, k * 0.743, 0.693),
                0.018,
                0.051,
                gunmetal,
                0.003,
                rot=X,
                n=16,
            )
        box(t, "Latch", (0.051, k * 0.757, 0.923), (0.132, 0.036, 0.051), dark, 0.012)
        box(t, "Lift to release", (0.051, k * 0.776, 0.926), (0.093, 0.015, 0.021), gunmetal, 0.005)
        box(t, "Lower return", (0.111, k * 0.746, 0.551), (0.673, 0.089, 0.059), ochre, 0.021)
        box(t, "Kick plate", (0.161, k * 0.733, 0.342), (0.648, 0.111, 0.187), iron, 0.021)
        box(t, "Step", (0.132, k * 0.791, 0.39), (0.701, 0.185, 0.061), gunmetal, 0.018)
        box(t, "Pad", (0.132, k * 0.803, 0.422), (0.67, 0.15, 0.026), rubber, 0.009)
        for j in range(16):
            box(
                t,
                "Grip",
                (-0.165 + j * 0.0395, k * 0.816, 0.438),
                (0.021, 0.147, 0.011),
                dark,
                0.005,
                (0, 0, -14),
                seg=2,
            )
        for x in (-0.092, 0.368):
            fastener(t, (x, k * 0.795, 0.296), coat, r=0.013)
        # Fender edge trim, bolted plates, small wraparound signal.
        box(t, "Fender edge", (-0.728, k * 0.862, 1.076), (0.679, 0.034, 0.019), gold, 0.008)
        for x in (-1.151, -0.247):
            fastener(t, (x, k * 0.87, 0.82), coat, r=0.016)
        box(t, "Turn signal bezel", (-1.116, k * 0.868, 0.915), (0.116, 0.038, 0.067), dark, 0.017)
        box(t, "Reflector", (-1.116, k * 0.89, 0.916), (0.093, 0.023, 0.044), safety, 0.01)
        # Fender stripe, with a warm narrow pinline.
        profile(
            t,
            "Speed line",
            [(-1.083, 1.008), (-1.037, 1.055), (-0.438, 1.055), (-0.393, 1.011)],
            k * 0.87,
            0.002,
            iron,
        )
        for j in range(3):
            x = -0.636 + j * 0.059
            profile(
                t,
                "Cutout",
                [(x, 1.011), (x + 0.036, 1.011), (x + 0.011, 1.055), (x - 0.024, 1.055)],
                k * 0.873,
                0.002,
                gold,
            )
        box(t, "Step nose", (-0.09, k * 0.79, 0.549), (0.193, 0.108, 0.081), yellow, 0.014)
        box(t, "Undertray", (-0.636, k * 0.514, 0.309), (0.866, 0.105, 0.127), dark, 0.031)

    # Forged bumper below the mast. Black diagonals are local painted marks.
    box(t, "Bumper armour", (-1.264, 0, 0.335), (0.058, 1.054, 0.197), dark, 0.018)
    box(t, "Retroreflective band", (-1.296, 0, 0.341), (0.008, 0.898, 0.121), warning, 0.003)
    stripes(t, (-1.301, 0, 0.341), 0.892, 0.121, dark, angle=32, count=5, rot=(0, 0, -90))
    box(t, "Skid plate", (-1.274, 0, 0.233), (0.054, 1.168, 0.046), gunmetal, 0.013)
    for k in (-1, 1):
        fastener(t, (-1.3, 0.493 * k, 0.339), coat, axis=(0, -90, 0), r=0.024)


def lift_detail(t):
    for k in (-1, 1):
        box(t, "Flange of C rail", (-1.285, k * 0.529, 1.485), (0.038, 0.19, 2.57), iron, 0.009)
        box(t, "Rail track", (-1.292, k * 0.512, 1.563), (0.033, 0.113, 2.361), gunmetal, 0.005)
        box(t, "Mast seam", (-1.165, k * 0.612, 1.481), (0.036, 0.026, 2.496), iron, 0.005)
        box(t, "Flange of C rail", (-1.096, k * 0.541, 1.487), (0.033, 0.168, 2.54), iron, 0.008)
        box(t, "Track", (-1.121, k * 0.592, 1.512), (0.025, 0.031, 2.426), steel, 0.006)
        box(t, "Gusset", (-1.167, k * 0.628, 0.887), (0.232, 0.049, 0.428), iron, 0.018)
        for z in (0.755, 0.976):
            fastener(t, (-1.157, k * 0.654, z), coat, r=0.023)
        for z in (1.562, 2.358, 2.697):
            fastener(t, (-1.213, k * 0.625, z), coat, r=0.015)
        # Wire hoses with hydraulic fittings
        disc(t, "Packing collar", (-1.108, k * 0.288, 1.566), 0.083, 0.107, iron, 0.016)
        disc(t, "Wiper seal", (-1.108, k * 0.288, 1.621), 0.069, 0.037, steel, 0.011)
        tube(
            t,
            "Return hose",
            [
                (-1.302, k * 0.547, 0.466),
                (-1.461, k * 0.532, 0.597),
                (-1.457, k * 0.531, 1.128),
                (-1.302, k * 0.618, 1.302),
                (-1.169, k * 0.623, 1.524),
                (-1.169, k * 0.623, 2.41),
                (-1.19, k * 0.577, 2.648),
                (-1.18, k * 0.39, 2.668),
                (-1.122, k * 0.357, 2.471),
            ],
            0.015,
            black,
        )
        for z in (1.616, 1.657, 2.318, 2.36):
            disc(t, "Hose clip", (-1.168, k * 0.625, z), 0.02, 0.022, steel, 0.003, n=18)
        # Fork chains, pulleys and plated pins.
        disc(t, "Pulley", (-1.211, k * 0.36, 2.563), 0.129, 0.084, iron, 0.009, Y, n=46)
        for side in (-1, 1):
            disc(
                t, "Bearing", (-1.211, k * 0.36 + 0.048 * side, 2.563), 0.064, 0.012, gunmetal, 0.005, Y, n=30
            )
        box(t, "Lift chain", (-1.346, 0.335 * k, 1.898), (0.042, 0.051, 1.369), black, 0.007)
        for j in range(24):
            z = 1.269 + j * 0.055
            box(
                t,
                "Chain link",
                (-1.367, k * 0.336, z),
                (0.038, 0.056, 0.044),
                gunmetal if j % 2 == 0 else iron,
                0.006,
                seg=2,
            )
            disc(t, "Chain roller", (-1.373, k * 0.335, z), 0.012, 0.069, steel, 0.002, Y, n=12, seg=2)
        # Smaller protective sticker, grease ports and upper lock
        box(t, "Reflective label", (-1.238, k * 0.627, 2.046), (0.08, 0.01, 0.353), warning, 0.003)
        stripes(t, (-1.238, k * 0.633, 2.046), 0.34, 0.077, iron, angle=37, count=4, rot=(0, 90, 0))
        box(t, "Mast stop", (-1.159, k * 0.539, 2.792), (0.172, 0.157, 0.06), dark, 0.018)
        box(t, "Shoe", (-1.362, k * 0.706, 1.155), (0.178, 0.086, 0.232), gunmetal, 0.023)
        for z in (1.094, 1.206):
            fastener(t, (-1.36, k * 0.75, z), coat, r=0.021)

    box(t, "Upper guide", (-1.288, 0, 2.701), (0.066, 0.752, 0.117), dark, 0.011)
    box(t, "Recess", (-1.324, 0, 2.701), (0.02, 0.477, 0.076), gunmetal, 0.005)
    for i in range(6):
        box(t, "Slot", (-1.339, (i - 2.5) * 0.066, 2.705), (0.02, 0.035, 0.047), dark, 0.003)


def cab_detail(t):
    for k in (-1, 1):
        box(t, "Top trim", (0.026, k * 0.68, 2.388), (1.658, 0.018, 0.027), gunmetal, 0.006)
        box(t, "Rubber rail", (0.004, k * 0.666, 2.324), (1.708, 0.048, 0.068), black, 0.017)
        for x in (-0.733, -0.632, 0.65, 0.75):
            fastener(t, (x, k * 0.692, 2.337), coat, r=0.012)
        box(t, "Marker bezel", (0.634, k * 0.68, 2.388), (0.202, 0.031, 0.068), iron, 0.012)
        box(t, "Side marker", (0.635, k * 0.705, 2.386), (0.16, 0.025, 0.041), safety, 0.01)
        for j in range(3):
            box(t, "Side diode", (0.58 + 0.054 * j, k * 0.717, 2.386), (0.019, 0.012, 0.023), flasher, 0.005)
        # Roof mounted work lights
        a = group("Flood housing", t, (-0.817, k * 0.711, 2.222), (0, -5, -k * 24))
        box(a, "Aluminium casting", Z, (0.213, 0.249, 0.17), iron, 0.037)
        box(a, "LED bezel", (-0.099, 0, 0), (0.051, 0.22, 0.15), gunmetal, 0.025)
        box(a, "Recess", (-0.117, 0, 0), (0.027, 0.203, 0.135), black, 0.013)
        for i in range(3):
            for j in (-1, 1):
                disc(
                    a, "Reflector", (-0.133, (i - 1) * 0.063, j * 0.031), 0.03, 0.018, silver, 0.004, X, n=24
                )
                disc(
                    a,
                    "High beam",
                    (-0.142, (i - 1) * 0.063, j * 0.031),
                    0.024,
                    0.012,
                    beam_light,
                    0.004,
                    X,
                    n=24,
                )
        for i in range(5):
            box(a, "Heatsink", (-0.055 + i * 0.031, k * 0.119, 0), (0.018, 0.026, 0.118), dark, 0.007)
        fastener(t, (-0.849, k * 0.605, 2.148), coat, r=0.024)
        # Rear brace
        beam(t, "Brace", (0.908, k * 0.58, 1.183), (0.857, k * 0.581, 1.631), 0.143, 0.162, dark, 0.018)
        for z in (1.275, 1.536):
            fastener(t, (0.966 - 0.129 * (z - 1.165), k * 0.58, z), coat, axis=X, r=0.019)
        box(t, "Marker cap", (0.741, k * 0.604, 2.305), (0.159, 0.091, 0.067), iron, 0.022)
        tube(
            t,
            "Cable",
            [
                (0.872, k * 0.556, 1.19),
                (0.865, k * 0.56, 1.65),
                (0.779, k * 0.605, 2.213),
                (0.635, k * 0.601, 2.313),
                (0.261, k * 0.6, 2.32),
            ],
            0.012,
            dark,
        )
    # Roof beacon, base and amber fluted lens.
    b = group("Rotating beacon", t, (0.57, -0.438, 2.467))
    disc(b, "Foot", (0, 0, 0.023), 0.143, 0.061, dark, 0.019)
    disc(b, "Base", (0, 0, 0.061), 0.126, 0.063, iron, 0.012)
    disc(b, "Ring", (0, 0, 0.096), 0.127, 0.023, steel, 0.008)
    disc(b, "Seal", (0, 0, 0.108), 0.115, 0.024, black, 0.005)
    oval(
        b,
        "Fresnel lens",
        Z,
        [
            (0.118, 0.114),
            (0.137, 0.119),
            (0.26, 0.11),
            (0.287, 0.106),
            (0.298, 0.094),
            (0.305, 0.054),
            (0.307, 0.012),
        ],
        lens,
        n=60,
    )
    for j in range(5):
        bead(b, "Lens fluting", (0, 0, 0.134 + j * 0.031), 0.115 - j * 0.002, 0.007, lens, n=48, k=6)
    for i in range(16):
        th = i * tau / 16
        a = group("Rotator", b, rot=(0, 0, math.degrees(th)))
        box(
            a,
            "Flashing strip",
            (0.113, 0, 0.20),
            (0.011, 0.022, 0.118),
            flasher if i in (8, 9, 10, 11, 12) else lens,
            0.005,
            (0, -4, 0),
        )
    bead(b, "Lens trim", (0, 0, 0.283), 0.105, 0.006, flasher)
    # Dashboard glow bounced onto duck and seat.
    tube(
        t,
        "Lift handle",
        [
            (-0.946, -0.579, 1.247),
            (-1.001, -0.618, 1.316),
            (-0.963, -0.651, 1.616),
            (-0.914, -0.653, 1.793),
            (-0.88, -0.559, 1.812),
        ],
        0.021,
        yellow,
    )


def textures():
    for m, low, high, rough, amount, scale in [
        (yellow, "f99903", "ffbe17", 0.285, 0.18, 238.0),
        (iron, "172234", "2a3543", 0.311, 0.248, 182.0),
        (rubber, "0a1019", "222330", 0.544, 0.225, 277.0),
        (tread, "101519", "343641", 0.551, 0.315, 215.0),
        (gunmetal, "405065", "758493", 0.268, 0.15, 220.0),
        (steel, "9ba3ad", "c8d4d4", 0.242, 0.117, 139.0),
        (vinyl, "20242f", "30394b", 0.441, 0.25, 218.0),
    ]:
        paint = m.node_tree.nodes["Principled BSDF"]
        broad = noise(m, 5.0, 4.0, 0.59)
        put(paint, "Base Color", ramp(m, broad, [(0.23, low), (0.77, high)]))
        scratches = noise(m, 25.0, 3.0, 0.616, (0.75, 4.6, 25.0))
        put(
            paint,
            "Roughness",
            ramp(
                m,
                scratches,
                [(0.26, rough + 0.14), (0.48, rough - 0.022), (0.68, rough + 0.055), (0.76, rough + 0.21)],
            ),
        )
        grain(m, noise(m, scale, 2.4, 0.566), amount, 0.00047)
