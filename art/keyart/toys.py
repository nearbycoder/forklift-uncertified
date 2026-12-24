"""A forklift operator and several highly trained assistants."""

import math
from math import cos, pi, sin, tau

from kit import Y, Z, ball, bead, box, disc, group, oval, pbr, profile, rings, tube

toy = pbr("Bath toy • egg yolk", "ffd00a", 0.336, 0.013, 0.235, sss=0.078)
wing = pbr("Flexible wings", "ffda1b", 0.345, 0.014, 0.19, sss=0.053)
bill = pbr("Tangerine", "ff6604", 0.265, coat=0.29, sss=0.059)
lower = pbr("Tangerine shadow", "f64804", 0.3, coat=0.23, sss=0.043)
eye = pbr("Espresso drop", "130d1a", 0.123, coat=0.63)
mouth = pbr("The sound of panic", "400c22", 0.475)
tongue = pbr("Tongue", "fc5371", 0.335, coat=0.1)
nostril = pbr("Nostrils", "912511", 0.316)
blush = pbr("Peach", "ff9651", 0.41, sss=0.08)
brows = pbr("Arched eyebrow", "392133", 0.41)
white = pbr("Reflective tape", "fffdec", 0.27, 0.1, emit="fff3e2", power=0.13)
tangerine = pbr("Hard hat • vermilion ABS", "ff5306", 0.253, 0.033, 0.34)
helmet_gloss = pbr("Hat ridge", "ff6803", 0.239, 0.021, 0.28)
helmet_shadow = pbr("Hat moulding", "ae2c08", 0.335, 0.03)
slate = pbr("Vulcanised rubber", "19202d", 0.49)
pupil = pbr("Catchlight", "ffffff", 0.15, emit="ffffff", power=1.86)
cone = pbr("Orange vinyl", "ff4800", 0.36, 0.021, 0.19)
dark_cone = pbr("Cone core", "702314", 0.53)


def body(root):
    # Build from breast to the upturned tail. Nest into the lower edge of the head.
    geom = [
        (-0.411, 0.011, 0.019, -0.097),
        (-0.407, 0.074, 0.072, -0.109),
        (-0.393, 0.13, 0.129, -0.113),
        (-0.365, 0.177, 0.176, -0.125),
        (-0.314, 0.234, 0.216, -0.139),
        (-0.241, 0.283, 0.243, -0.14),
        (-0.159, 0.318, 0.26, -0.139),
        (-0.06, 0.342, 0.265, -0.137),
        (0.035, 0.353, 0.261, -0.134),
        (0.121, 0.351, 0.248, -0.126),
        (0.207, 0.326, 0.23, -0.121),
        (0.286, 0.285, 0.205, -0.104),
        (0.349, 0.233, 0.174, -0.076),
        (0.402, 0.183, 0.146, -0.041),
        (0.449, 0.141, 0.129, 0.005),
        (0.477, 0.114, 0.11, 0.042),
        (0.499, 0.083, 0.09, 0.068),
        (0.516, 0.062, 0.065, 0.079),
        (0.529, 0.042, 0.047, 0.087),
        (0.537, 0.022, 0.026, 0.091),
        (0.539, 0.004, 0.008, 0.09),
    ]
    rows = []
    for x, w, h, z in geom:
        loop = []
        for i in range(64):
            a = tau * i / 64
            v = z + h * sin(a)
            if v < -0.325:
                v = -0.325 + (v + 0.325) * (1.0 - min(0.44, (-0.325 - v) * 6.0))
            loop.append((x, w * cos(a), v))
        rows.append(loop)
    rings(root, "Rotocast body", rows, toy)
    bead(root, "Bottom rim", (-0.014, 0, -0.357), 0.227, 0.0125, toy, scale=(1.15, 1.0, 1.0))


def feather(root, k, flying):
    if flying:
        w = group("Flailing wing", root, (0.055, 0.286 * k, -0.074), (-25 * k, -54.0, 5.0 * k))
    else:
        w = group("Wing", root, (0.095, 0.304 * k, -0.114), (-4 * k, -18, 0))
    oval(
        w,
        "Moulded wing",
        Z,
        [
            (-0.143, 0.025, 0.018, -0.041),
            (-0.139, 0.072, 0.029, -0.04),
            (-0.125, 0.123, 0.045, -0.031),
            (-0.098, 0.17, 0.065, -0.022),
            (-0.065, 0.196, 0.079, -0.006),
            (-0.014, 0.218, 0.088, 0.016),
            (0.028, 0.217, 0.087, 0.03),
            (0.064, 0.202, 0.075, 0.039),
            (0.096, 0.182, 0.059, 0.053),
            (0.118, 0.149, 0.045, 0.056),
            (0.132, 0.108, 0.031, 0.055),
            (0.14, 0.063, 0.018, 0.044),
            (0.143, 0.02, 0.008, 0.035),
        ],
        wing,
        n=44,
    )
    for j in (0, 1):
        z = 0.025 - j * 0.064
        tube(
            w,
            "Wing fold",
            [
                (0.013 + k * 0.012, k * 0.084, z - 0.016, 0.14),
                (0.092, k * 0.082, z, 1.0),
                (0.176, k * 0.065, z + 0.038, 0.78),
                (0.212, k * 0.047, z + 0.064, 0.14),
            ],
            0.009,
            wing,
        )


def cap(a):
    h = group("PPE", a, (0.011, 0, 0.174), (-7, 8, 4))
    # A projecting peak, pronounced centre ridge and a broken reflective band.
    oval(
        h,
        "Suspension",
        Z,
        [(-0.048, 0.276, 0.284), (-0.045, 0.291, 0.294), (-0.024, 0.296, 0.299), (-0.005, 0.301, 0.301)],
        slate,
    )
    oval(
        h,
        "Swept brim",
        Z,
        [
            (-0.029, 0.314, 0.31, -0.019),
            (-0.026, 0.365, 0.326, -0.049),
            (-0.024, 0.377, 0.333, -0.058),
            (-0.013, 0.384, 0.338, -0.059),
            (0.001, 0.378, 0.333, -0.059),
            (0.008, 0.362, 0.327, -0.045),
            (0.016, 0.319, 0.313, -0.002),
        ],
        tangerine,
        order=0.84,
    )
    dome = [
        (0.006, 0.313, 0.311),
        (0.012, 0.32, 0.318),
        (0.031, 0.319, 0.316),
        (0.038, 0.311, 0.311),
        (0.083, 0.305, 0.304),
        (0.139, 0.281, 0.281),
        (0.185, 0.245, 0.245),
        (0.218, 0.201, 0.201),
        (0.241, 0.137, 0.141),
        (0.254, 0.075, 0.069),
        (0.258, 0.006, 0.005),
    ]
    oval(h, "Hard hat shell", Z, dome, tangerine, n=72)
    oval(h, "Reflex band", Z, [(0.054, 0.313, 0.313), (0.092, 0.305, 0.305)], white, n=72)
    path = [
        (-0.291, 0.093),
        (-0.284, 0.149),
        (-0.263, 0.199),
        (-0.225, 0.233),
        (-0.165, 0.261),
        (-0.084, 0.273),
        (0.084, 0.273),
        (0.165, 0.261),
        (0.225, 0.233),
        (0.264, 0.199),
        (0.284, 0.149),
        (0.29, 0.093),
        (0.254, 0.075),
        (0.166, 0.202),
        (-0.1, 0.223),
        (-0.24, 0.152),
    ]
    profile(h, "Stiffener", path, 0, 0.083, helmet_gloss, 0.019, seg=5)
    for k in (-1, 1):
        for j in range(3):
            x = 0.001 + j * 0.047
            z = 0.144 - 0.005 * j
            y = math.sqrt(0.28**2 - x * x)
            box(
                h,
                "Vent",
                (x, k * y, z),
                (0.022, 0.016, 0.058),
                helmet_shadow,
                0.007,
                (-29 * k, 12.0, -k * 9 * j),
            )
        tube(
            h,
            "Side rib",
            [
                (-0.254, k * 0.154, 0.103, 0.45),
                (-0.19, k * 0.178, 0.165),
                (-0.089, k * 0.19, 0.214),
                (0.022, k * 0.195, 0.227),
                (0.126, k * 0.187, 0.204, 0.38),
            ],
            0.012,
            helmet_gloss,
        )
        box(h, "Clip", (0.124, 0.291 * k, 0.023), (0.078, 0.035, 0.067), tangerine, 0.01, (0, 0, -k * 24))
    # Recessed circular fastener at each side of the suspension.
    for k in (-1, 1):
        disc(h, "Suspension lock", (0.118, 0.31 * k, 0.021), 0.016, 0.011, slate, 0.002, rot=Y, n=20)


def face(a, panic):
    rows = []
    for j in range(45):
        alpha = (j / 44 - 0.5) * pi
        z = 0.294 * sin(alpha)
        c = max(0.006, cos(alpha))
        r = c * (1.0 - 0.108 * sin(alpha))
        rows.append((z, 0.304 * r, 0.31 * r, 0.012 * sin(alpha)))
    oval(a, "Cheeks", Z, rows, toy, n=64)
    for k in [-1, 1]:
        angle = 40.5 if panic else 43.0
        q = group("Face", a, (0, 0, 0.001), (0, 0, -k * angle))
        e = group("Button eye", q, (-0.289, 0, 0.027), (0, 7, 0))
        eye_size = 0.0575 if panic else 0.047
        ball(e, "Enamel", Z, (eye_size * 0.61, eye_size, eye_size * 1.147), eye, n=40)
        ball(
            e,
            "Key reflection",
            (-eye_size * 0.532, k * eye_size * 0.171, eye_size * 0.438),
            eye_size * 0.235,
            pupil,
            n=24,
        )
        ball(
            e,
            "Floor reflection",
            (-eye_size * 0.572, -k * eye_size * 0.34, -eye_size * 0.192),
            eye_size * 0.101,
            pupil,
            n=20,
        )
        if panic:
            tube(
                q,
                "Eyebrow",
                [
                    (-0.28, -0.041 * k, 0.114, 0.36),
                    (-0.282, -0.031 * k, 0.123, 0.94),
                    (-0.281, 0.001 * k, 0.122, 1.0),
                    (-0.285, 0.031 * k, 0.108, 0.94),
                    (-0.284, 0.054 * k, 0.089, 0.22),
                ],
                0.0115,
                brows,
            )
        ch = group("Blush", a, rot=(0, 0, -k * 59))
        ball(ch, "Dab", (-0.306, 0, -0.061), (0.008, 0.051, 0.025), blush, (0, -8, 0))
    beak = group("Bill", a, (-0.253, 0, -0.066), (0, 5 if panic else 3, 0))
    # Two custom lips, with a deep hollow and a rounded tongue between them.
    path = [
        (-0.05, 0.103, 0.028, -0.02),
        (-0.044, 0.145, 0.044, -0.043),
        (-0.034, 0.16, 0.063, -0.058),
        (-0.023, 0.171, 0.093, -0.073),
        (-0.01, 0.173, 0.116, -0.079),
        (0.001, 0.164, 0.124, -0.083),
        (0.016, 0.151, 0.118, -0.08),
        (0.028, 0.138, 0.093, -0.069),
        (0.042, 0.126, 0.074, -0.045),
        (0.062, 0.105, 0.055, -0.027),
        (0.084, 0.068, 0.041, -0.018),
        (0.089, 0.012, 0.006, -0.018),
    ]
    # Width lies across the face (Y), reach along X.
    oval(beak, "Upper bill", Z, [(z, y, x, o) for z, x, y, o in path], bill, n=56)
    gape = 0.067 if panic else 0.014
    ball(beak, "Inside", (-0.069, 0, -0.052 - gape * 0.22), (0.105, 0.134, 0.028 + gape * 0.48), mouth)
    jaw = group("Hinge", beak, (-0.027, 0, -0.052), (0, -18 if panic else -5, 0))
    oval(
        jaw,
        "Lower bill",
        Z,
        [
            (-0.068, 0.012, 0.045, -0.037),
            (-0.061, 0.062, 0.096, -0.033),
            (-0.049, 0.101, 0.137, -0.04),
            (-0.03, 0.122, 0.15, -0.044),
            (-0.016, 0.124, 0.152, -0.043),
            (-0.009, 0.113, 0.145, -0.042),
            (-0.006, 0.085, 0.11, -0.032),
        ],
        lower,
        n=48,
    )
    ball(jaw, "Tongue", (-0.087, 0, -0.001), (0.066, 0.09, 0.014), tongue, n=34)
    for k in (-1, 1):
        ball(
            beak, "Nostril", (-0.113, 0.055 * k, 0.0365), (0.013, 0.008, 0.004), nostril, (0, -21.0, k * 19.0)
        )


def duck(root, hardhat=False):
    body(root)
    for k in [-1, 1]:
        feather(root, k, hardhat and k == -1)
    a = group("Head", root, (-0.139, 0, 0.148), (1, 4, 14) if hardhat else (-4, 3, 8))
    face(a, hardhat)
    if hardhat:
        cap(a)


def driver(t):
    duck(group("Operator", t, (0.197, -0.391, 1.629), (0, -4, 14), 0.961), True)


def traffic_cone(frame):
    a = frame.pose("Cone", 0.884, 0.18, 6.12, roll=-105, yaw=32, pitch=27, scale=0.797)
    box(a, "Rubber base", (0, 0, -0.299), (0.529, 0.529, 0.073), slate, 0.029)
    box(a, "Foot", (0, 0, -0.335), (0.513, 0.513, 0.022), slate, 0.009)
    disc(a, "Flange", (0, 0, -0.263), 0.231, 0.035, cone, 0.012)
    oval(
        a,
        "Taper",
        Z,
        [
            (-0.28, 0.216),
            (-0.241, 0.212),
            (-0.223, 0.201),
            (0.369, 0.059),
            (0.405, 0.056),
            (0.434, 0.056),
            (0.443, 0.053),
            (0.446, 0.046),
            (0.438, 0.04),
            (0.399, 0.041),
            (0.369, 0.045),
            (-0.224, 0.187),
            (-0.28, 0.197),
        ],
        cone,
        n=56,
        closed=True,
    )
    disc(a, "Dark interior", (0, 0, 0.34), 0.056, 0.018, dark_cone, 0.003)
    for bottom, top in [(-0.109, -0.004), (0.099, 0.217)]:
        oval(a, "Reflector", Z, [(z, 0.2028 - (z + 0.223) * 0.24) for z in (bottom, top)], white, n=56)
    for i in (-1, 1):
        for j in (-1, 1):
            box(a, "Grips", (i * 0.194, j * 0.194, -0.346), (0.067, 0.067, 0.016), slate, 0.007)


def mayhem(frame):
    duck(frame.pose("Innocent bystander", 0.494, 0.521, 5.9, roll=19, yaw=35, pitch=19, scale=0.529))
    duck(frame.pose("Passenger", 0.732, 0.138, 6.9, roll=-24, yaw=142, pitch=-25, scale=0.605))
    duck(frame.pose("Unbuckled", 0.558, 0.858, 5.35, roll=12, yaw=149, pitch=9, scale=0.407))
    traffic_cone(frame)
