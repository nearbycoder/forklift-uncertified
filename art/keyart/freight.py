"""Packing and pallet construction. The postage labels use abstract marks only."""

import random
from math import cos, pi, sin

from kit import Y, Z, box, disc, grain, group, noise, pbr, profile, put, ramp, tube


def corrugated(name, low, high):
    m = pbr(name, high, 0.577)
    main = m.node_tree.nodes["Principled BSDF"]
    co = noise(m, 31.0, 4.0, 0.62, stretch=(0.96, 1.0, 1.9))
    put(main, "Base Color", ramp(m, co, [(0.094, low), (0.868, high)]))
    fine = noise(m, 339.0, 2.0, 0.66, stretch=(0.61, 0.64, 1.2))
    grain(m, fine, 0.366, 0.00094)
    return m


def sawn(horizontal=True):
    m = pbr("Kiln dried pine", "d9aa67", 0.572)
    main = m.node_tree.nodes["Principled BSDF"]
    s = (0.62, 21.0, 19.0) if horizontal else (17.0, 0.72, 19.0)
    fac = noise(m, 4.59, 4.0, 0.55, stretch=s, dist=2.11)
    put(
        main,
        "Base Color",
        ramp(
            m,
            fac,
            [
                (0.14, "6c361f"),
                (0.317, "a46039"),
                (0.35, "bf7c49"),
                (0.502, "da9f65"),
                (0.612, "e7b980"),
                (0.638, "cd894d"),
                (0.815, "ffda9d"),
            ],
        ),
    )
    grain(m, fac, 0.38, 0.0037)
    return m


wood = sawn()
wood_y = sawn(False)
nail = pbr("Pallet nails", "564943", 0.43, 0.63)
stock = [
    corrugated("Kraft " + str(i), lo, hi)
    for i, (lo, hi) in enumerate(
        [
            ("8f4b28", "e9ab64"),
            ("aa5d31", "dc9b5c"),
            ("ae713c", "dba067"),
            ("884323", "c3854a"),
            ("a85d2e", "dda968"),
            ("c07838", "f3bd81"),
        ]
    )
]
tape = [pbr("Adhesive film", c, 0.309, 0.035, 0.19) for c in ("ad5d23", "d0934a", "be722f", "e6b26a")]
for m in tape:
    grain(m, noise(m, 32.0, 3.0, 0.59, stretch=(4.0, 2.0, 0.59)), 0.16, 0.00058)
paper = pbr("Label paper", "fff6e8", 0.538)
label_border = pbr("Label edge", "e5d4bc", 0.582)
fragile = pbr("Vermilion ink", "ba2010", 0.546)
light_ink = pbr("Reverse print", "fff1cb", 0.614)
postal = pbr("Indigo ink", "2b2631", 0.603)
faint = pbr("Ink wash", "705343", 0.604)
seam = pbr("Fold shadow", "78401e", 0.609)
fibre = pbr("Torn fibres", "e4ad64", 0.623)


def mark(root, x, z, points, material, y=-0.0017, scale=1.0):
    return profile(root, "Stencil", [(a * scale + x, b * scale + z) for a, b in points], y, 0.00053, material)


def glass(root, color):
    # Silhouette of a stemmed glass with a broken corner and a zigzag crack.
    mark(
        root,
        0,
        0,
        [
            (-0.272, 0.348),
            (-0.089, 0.348),
            (-0.041, 0.157),
            (-0.143, 0.131),
            (-0.024, -0.024),
            (-0.14, -0.008),
            (-0.222, 0.05),
            (-0.259, 0.139),
        ],
        color,
    )
    mark(
        root,
        0,
        0,
        [
            (0.003, 0.348),
            (0.268, 0.348),
            (0.262, 0.169),
            (0.226, 0.058),
            (0.143, -0.011),
            (0.038, -0.037),
            (0.038, -0.257),
            (0.181, -0.293),
            (0.181, -0.343),
            (-0.181, -0.343),
            (-0.181, -0.293),
            (-0.038, -0.257),
            (-0.038, -0.034),
            (0.003, -0.034),
            (-0.044, 0.092),
            (0.052, 0.118),
        ],
        color,
    )


def arrows(root, color):
    for x in (-0.193, 0.193):
        mark(
            root,
            x,
            0,
            [
                (-0.072, -0.235),
                (0.072, -0.235),
                (0.072, 0.106),
                (0.176, 0.106),
                (0, 0.342),
                (-0.176, 0.106),
                (-0.072, 0.106),
            ],
            color,
        )
    mark(root, 0, 0, [(-0.357, -0.355), (0.357, -0.355), (0.357, -0.286), (-0.357, -0.286)], color)


def umbrella(root, color):
    points = [(0.349 * cos(i * pi / 22), 0.023 + 0.236 * sin(i * pi / 22)) for i in range(23)]
    for j in range(3):
        points += [
            (-0.232 + 0.232 * j - 0.116 * cos(i * pi / 9), 0.023 + 0.049 * sin(i * pi / 9)) for i in range(10)
        ]
    mark(root, 0, 0, points, color)
    tube(
        root,
        "Umbrella handle",
        [
            (0, -0.003, 0.294),
            (0, -0.003, -0.238),
            (-0.056, -0.003, -0.31),
            (-0.122, -0.003, -0.284),
            (-0.139, -0.003, -0.226),
        ],
        0.026,
        color,
    )


def handling(a, x, z, size, style, reverse=False, angle=0):
    g = group("Handling mark", a, (x, -0.0009, z), (0, angle, 0), size)
    color = light_ink if reverse else (fragile if style == 0 else postal)
    if reverse:
        box(g, "Ink block", (0, 0.0001, 0), (0.956, 0.002, 0.956), fragile)
    else:
        for k in (-1, 1):
            box(g, "Ink border", (0.449 * k, -0.001, 0), (0.049, 0.001, 0.942), color)
            box(g, "Ink border", (0, -0.001, 0.449 * k), (0.942, 0.001, 0.049), color)
    (glass, arrows, umbrella)[style](g, color)


def waybill(a, x, z, w, angle, seed):
    g = group("Thermal label", a, (x, -0.0016, z), (0, angle, 0), w)
    box(g, "Edge", (0, 0, 0), (1.0, 0.005, 0.631), label_border)
    box(g, "Face", (0, -0.003, 0), (0.993, 0.006, 0.622), paper)

    # Short codes and blocks are bars, never glyphs.
    def rect(u, v, w, h, c=postal):
        box(g, "Ink", (u, -0.007, v), (w, 0.001, min(h, 0.58)), c)

    rect(-0.346, 0.18, 0.223, 0.159)
    rect(0.31, 0.183, 0.27, 0.119, fragile)
    rect(-0.015, 0.212, 0.273, 0.038)
    rect(-0.042, 0.145, 0.216, 0.021, faint)
    rect(0, 0.039, 0.939, 0.018)
    r = random.Random(61 + seed)
    u = -0.451
    for i in range(39):
        w = r.choice((0.006, 0.008, 0.012, 0.018, 0.025, 0.035))
        if u + w > 0.455:
            break
        rect(u + w * 0.5, -0.138, w, r.choice((0.136, 0.183, 0.199)))
        u += w + r.choice((0.009, 0.015, 0.019, 0.021))


def strip(a, x, z_top, length, width, mat, seed):
    # Slightly torn end and a fold where the tape meets the corner.
    r = random.Random(seed + 729)
    t = group("Loose tape", a, (x, -0.00012, z_top))
    path = [(-width * 0.5, 0), (width * 0.5, 0)]
    for i in range(11):
        path.append((width * (0.5 - i * 0.1), -length + r.uniform(-0.005, 0.005)))
    profile(t, "Torn edge", path, -0.00062, 0.0011, mat)
    for k in (-1, 1):
        box(
            t,
            "Crease",
            (k * width * 0.489, -0.00156, -length * 0.49),
            (0.0013, 0.0008, length * 0.974),
            fibre,
        )
    box(t, "Fold", (0, -0.0016, -0.009), (width, 0.0008, 0.002), seam)
    for j in range(2):
        x1 = r.uniform(-0.4, 0.4) * width
        mark(t, x1, -0.006, [(0, 0), (0.003, 0), (0.008, -r.uniform(0.016, 0.049))], fibre, y=-0.00175)


def parcel(t, pos, d, rot=Z, j=0):
    x, y, z = d
    a = group("Fragile • parcel " + str(j), t, pos, rot)
    mat = stock[j % len(stock)]
    box(a, "Corrugate", Z, (x, y, z - 0.009), mat, 0.013)
    for k in (-1, 1):
        # Distinct end flaps create a narrow seam on top and under the box.
        for side in (-1, 1):
            box(
                a,
                "Flap",
                (side * x * 0.25, 0, k * (z * 0.5 - 0.0045)),
                (x * 0.5 - 0.003, y - 0.005, 0.009),
                mat,
                0.004,
            )
        box(a, "Fold", (0, 0, k * (z * 0.5 - 0.002)), (0.012, y - 0.006, 0.0043), seam, 0.001)
    r = random.Random(41 * j + 26)
    adhesive = tape[(j + 1) % 4]
    w = min(x * 0.205, 0.153)
    # Strapping over the seam and down a face. Vary the length on each box.
    for k in (-1, 1):
        box(a, "Tape", (0, 0, k * (z * 0.5 + 0.00095)), (w, y - 0.001, 0.0027), adhesive, 0.0013)
        box(a, "Crease", (0, 0, k * (z * 0.5 + 0.00245)), (0.0026, y - 0.004, 0.0006), seam)
    for i in range(4):
        if i >= 2 and j not in (4, 5):
            break
        u, v = (x, y) if i % 2 == 0 else (y, x)
        g = group("Carton face", a, rot=(0, 0, -90 * i))
        g = group("Print and adhesive", g, (0, -0.5 * v, 0))
        for k in (-1, 1):
            box(g, "Edge fold", (0, -0.00015, k * (z * 0.5 - 0.015)), (u - 0.022, 0.0007, 0.0032), seam)
        if i % 2 == 0:
            coverage = 0.993 if j in (1, 3, 5) else 0.303 + r.random() * 0.175
            strip(g, 0, z * 0.5, z * coverage, w, adhesive, j + i)
            if coverage < 0.8:
                box(g, "Lower tape", (0, -0.0008, -z * 0.399), (w, 0.00158, z * 0.202), adhesive)
            box(
                g,
                "Liner",
                (0, -0.00187, z * 0.5 - z * coverage * 0.459),
                (0.002, 0.00083, z * coverage * 0.9),
                seam,
            )
            waybill(
                g, (-0.276 if j % 2 else 0.267) * u, 0.048 * z, min(0.351 * u, 0.487 * z), r.uniform(-6, 6), j
            )
            handling(
                g,
                (0.267 if j % 2 else -0.277) * u,
                0.038 * z,
                min(0.268 * u, 0.537 * z),
                0 if j in (1, 2, 4, 5) else 1,
                j in (1, 4),
                r.uniform(-4, 4),
            )
        else:
            # Front-facing broad shipping panel. Keep symbols clear of the corners.
            handling(
                g,
                0.149 * u,
                0.032 * z,
                min(0.336 * u, 0.65 * z),
                0 if j % 2 else 1,
                j in (3, 5),
                r.uniform(-2, 2),
            )
            if j % 2:
                waybill(g, -0.243 * u, -0.082 * z, min(0.327 * u, 0.439 * z), r.uniform(-7, 7), j + 1)
            else:
                handling(g, -0.249 * u, -0.049 * z, min(0.21 * u, 0.37 * z), 2, False)
    return a


def pallet(t):
    a = group("Pallet", t, (-2.002, 0, 0.993), rot=(-2.3, 4.0, 0), scale=(0.86, 0.89, 1))
    for k in (-1, 0, 1):
        prof = [
            (-0.556, -0.001),
            (-0.556, 0.119),
            (0.556, 0.119),
            (0.556, -0.001),
            (0.467, -0.001),
            (0.438, 0.026),
            (0.116, 0.026),
            (0.09, -0.001),
            (-0.09, -0.001),
            (-0.116, 0.026),
            (-0.438, 0.026),
            (-0.467, -0.001),
        ]
        profile(a, "Notched stringer", prof, k * 0.624, 0.104, wood, 0.005)
        box(a, "Bottom board", (0, k * 0.624, -0.018), (1.109, 0.114, 0.033), wood, 0.005)
    for i in range(7):
        x = (i - 3) * 0.163
        box(
            a, "Deck board", (x, 0, 0.138), (0.144, 1.397, 0.043), wood_y, 0.005, rot=(0, 0, (-1) ** i * 0.11)
        )
        for k in (-1, 1):
            for j in (-1, 1):
                disc(a, "Nail", (x + j * 0.034, k * 0.625, 0.16), 0.0067, 0.0019, nail, n=10)
        for y in (-0.55, 0.55, 0):
            disc(a, "Nail", (x, y, -0.0347), 0.0067, 0.0024, nail, n=10)
    # Circular mill stamps and end-grain scuffs on the visible rail.
    for x in (-0.493, 0, 0.493):
        for z in (0.031, 0.086):
            disc(a, "Steel pin", (x, -0.678, z), 0.0085, 0.004, nail, 0.0009, Y, n=12)
    r = random.Random(273)
    for j in range(19):
        x = r.uniform(-0.545, 0.455)
        z = r.uniform(-0.023, 0.14)
        if 0.006 < z < 0.04 or z > 0.108:
            continue
        length = r.uniform(0.033, 0.132)
        profile(
            a,
            "Splinter",
            [(x, z), (x + length, z + 0.002), (x + length * 0.224, z + 0.004)],
            -0.677,
            0.0007,
            (seam if j % 3 == 0 else fibre),
        )
    return a


def stack(t):
    pallet(t)
    b = group("Load", t, (-2.008, 0.005, 1.153), (-1.9, 3, -2), (0.86, 0.89, 0.822))
    parcel(b, (0.011, -0.328, 0.245), (1.019, 0.653, 0.49), j=1)
    parcel(b, (-0.008, 0.347, 0.249), (1.017, 0.676, 0.498), j=2)
    parcel(b, (-0.073, 0.005, 0.834), (0.967, 1.208, 0.522), (3, -4, 12), j=3)
    parcel(b, (-0.227, -0.036, 1.548), (0.773, 0.806, 0.598), (-4, -21, -18), j=4)


def airborne(frame):
    parcel(
        frame.pose("Tumbling package", 0.607, 0.156, 8.6, roll=-33, yaw=28, pitch=-26, scale=0.5),
        Z,
        (0.721, 0.548, 0.62),
        j=5,
    )
    parcel(
        frame.pose("Tumbling package", 0.915, 0.445, 9.51, roll=22, yaw=-31, pitch=31, scale=0.605),
        Z,
        (0.92, 0.651, 0.83),
        j=4,
    )
