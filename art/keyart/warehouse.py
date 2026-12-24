"""Warehouse 14. Its own axes keep the long rack runs and trusses aligned."""

from collections import defaultdict
from random import Random

import bpy
from kit import (
    SCENE,
    V,
    box,
    grain,
    group,
    ink,
    lamp,
    mesh,
    noise,
    pbr,
    put,
    ramp,
    shader,
)

cobalt = pbr("Powder coat • royal blue", "155593", 0.351, 0.36)
blue = pbr("Powder coat • daylight", "217dc1", 0.345, 0.34)
blue_dark = pbr("Deep recess", "122843", 0.47, 0.4)
orange = pbr("Rack orange", "ee5718", 0.348, 0.26)
orange_edge = pbr("Rack lip", "ff862a", 0.393, 0.25)
rust = pbr("Dark oxide", "782f22", 0.46, 0.33)
zinc = pbr("Galvanized steel", "55718b", 0.437, 0.54)
corrugated = pbr("Corrugated iron", "5a7287", 0.436, 0.49)
girder = pbr("Roof beam", "243e55", 0.472, 0.475)
web = pbr("Flange", "405f78", 0.412, 0.413)
wall = pbr("Blue slate", "476479", 0.608, 0.124)
wall_dark = pbr("Wall reveal", "23374b", 0.515, 0.345)
weld = pbr("Socket", "1a2935", 0.512, 0.353)
rubber = pbr("Rubber buff", "101923", 0.601)
pine = pbr("Pallet slats", "b28862", 0.635)
guard = pbr("Corner protection", "ffa90d", 0.365, 0.228)
white = pbr("Reflective", "eff4d8", 0.43)
tape = pbr("Tape", "d9a469", 0.356)
brown_tape = pbr("Tape", "865533", 0.398)
cartons = [
    pbr("Distant carton", s, 0.664)
    for s in ["b67846", "b27241", "da9e63", "8f562d", "c5915e", "d6a572", "a16438", "ebc16f"]
]
bins = [pbr("Bulk case", s, 0.39, 0.09) for s in ["3885ab", "18456d", "b23e2b", "376278", "cfcebb", "16857f"]]
window = pbr("Skylight", "b9ebff", 0.215, emit="90daff", power=4.2)
glass = pbr("Clear morning", "ffefca", 0.228, emit="ffe2ae", power=9.0)
strip = pbr("Fluorescent", "caf9ff", 0.259, emit="c6ecff", power=6.0)
spot = pbr("Sodium fixture", "ffb04c", 0.32, emit="ff9c36", power=8.0)
dock = pbr("Daylight", "ffeabc", 0.5, emit="ffebbf", power=5.0)


class SetPiece:
    """Batch background beams, cases, and bolts by material.
    A rack has several thousand parts but only needs a few meshes."""

    def __init__(self, name, parent):
        self.parts = defaultdict(lambda: ([], []))
        self.name = name
        self.parent = parent

    def add(self, p, d, mat, rotation=None):
        vs, fs = self.parts[mat]
        x, y, z = d[0] * 0.5, d[1] * 0.5, d[2] * 0.5
        i = len(vs)
        verts = (
            (-x, -y, -z),
            (x, -y, -z),
            (x, y, -z),
            (-x, y, -z),
            (-x, -y, z),
            (x, -y, z),
            (x, y, z),
            (-x, y, z),
        )
        if rotation:
            m = rotation.to_matrix()
            loc = V(p)
            vs.extend(tuple(loc + m @ V(v)) for v in verts)
        else:
            a, b, c = p
            vs.extend((a + u, b + v, c + w) for u, v, w in verts)
        fs.extend(
            (
                (i + 3, i + 2, i + 1, i),
                (i + 4, i + 5, i + 6, i + 7),
                (i, i + 1, i + 5, i + 4),
                (i + 1, i + 2, i + 6, i + 5),
                (i + 2, i + 3, i + 7, i + 6),
                (i + 3, i, i + 4, i + 7),
            )
        )

    def beam(self, a, b, w, h, mat):
        v = V(b) - V(a)
        self.add((V(a) + V(b)) * 0.5, (w, h, v.length), mat, v.to_track_quat("Z", "Y"))

    def bake(self):
        return [
            mesh(self.parent, self.name + " / " + mat.name, vs, fs, mat)
            for mat, (vs, fs) in self.parts.items()
        ]


def floor(hall):
    concrete = pbr("Power-floated concrete", "475467", 0.218, 0.312)
    bs = concrete.node_tree.nodes["Principled BSDF"]
    base = noise(concrete, 1.17, 6.0, 0.562, dist=0.35)
    put(
        bs,
        "Base Color",
        ramp(concrete, base, [(0.127, "1b2a37"), (0.361, "25374b"), (0.603, "47576a"), (0.783, "727e81")]),
    )
    scuff = noise(concrete, 3.25, 5.3, 0.624, (3.14, 0.66, 1.0), dist=0.74)
    put(
        bs,
        "Roughness",
        ramp(
            concrete, scuff, [(0.237, 0.077), (0.352, 0.126), (0.554, 0.205), (0.645, 0.315), (0.772, 0.461)]
        ),
    )
    grain(concrete, noise(concrete, 81.0, 3.1, 0.536), 0.39, 0.00187)
    box(hall, "Concrete floor", (0, 17.0, -0.105), (74.0, 88.0, 0.21), concrete)
    yellow = pbr("Worn safety paint", "ffae04", 0.382, 0.073)
    paint = yellow.node_tree.nodes["Principled BSDF"]
    patches = noise(yellow, 11.0, 5.0, 0.671, (3.0, 0.64, 1.0), dist=1.0)
    put(
        paint,
        "Base Color",
        ramp(
            yellow,
            patches,
            [(0.193, "454644"), (0.312, "646a6a"), (0.352, "dc8c16"), (0.469, "ffa810"), (0.76, "ffd536")],
        ),
    )
    grain(yellow, noise(yellow, 38.0, 3.2, 0.612), 0.18, 0.002)
    bay = SetPiece("Lane markers", hall)
    for x in (-1.476, 0.50):
        bay.add((x, 18.0, 0.001), (0.106, 47.0, 0.0018), yellow)
        bay.add((x + 0.138, 18.0, 0.001), (0.023, 47.0, 0.0018), white)
        for j in range(27):
            bay.add((x - 0.127, 1.72 * j, 0.001), (0.032, 0.91, 0.0018), yellow)
    for i in range(14):
        bay.add((0, 3.51 * i + 0.3, 0.0001), (33.0, 0.019, 0.0002), rubber)
    for i in range(-4, 5):
        bay.add((4.0 * i - 0.36, 19.0, 0.0001), (0.014, 43.0, 0.0002), rubber)
    for i in range(7):
        y = i * 5.79 + 0.37
        for side in (-1, 1):
            bay.add((side * 3.79 - 0.75, y, 0.001), (0.972, 0.082, 0.0018), yellow)
    bay.bake()


def package_unit(s, r, u, v, z, dw, dh, style):
    depth = 1.075
    # Pallet runners and deck, then several cartons, totes or a wrapped case.
    for off in (-0.44, 0.0, 0.44):
        s.add((u + off, v, z + 0.045), (0.09, dw, 0.091), pine)
    s.add((u, v, z + 0.106), (depth + 0.056, dw + 0.033, 0.048), pine)
    s.add((u, v, z + 0.013), (depth + 0.056, dw + 0.023, 0.025), pine)
    if style == 0:
        mat = r.choice(cartons)
        s.add((u, v, z + 0.134 + dh * 0.5), (depth, dw, dh), mat)
        for off in (-0.353, 0.353):
            s.add((u, v + dw * off, z + 0.139 + dh * 0.5), (depth + 0.011, 0.021, dh + 0.014), weld)
        s.add((u, v, z + 0.12 + dh * 0.51), (depth + 0.008, dw + 0.012, 0.083), brown_tape)
        s.add((u, v - 0.256, z + 0.13 + dh * 0.667), (depth + 0.021, 0.208, 0.165), white)
        return
    if style == 1:
        mat = r.choice(bins)
        for j in range(3):
            height = dh / 3.0
            s.add((u, v, z + 0.13 + (j + 0.5) * height), (depth, dw, height - 0.014), mat)
            s.add((u, v, z + 0.128 + (j + 0.92) * height), (depth + 0.036, dw + 0.052, 0.051), mat)
            s.add((u, v, z + 0.134 + (j + 0.646) * height), (depth + 0.004, 0.176, 0.053), weld)
        return
    ny = r.choice((2, 2, 3))
    nz = r.choice((2, 2, 3, 4))
    for j in range(ny):
        mat = r.choice(cartons)
        for k in range(nz):
            if k == nz - 1 and r.random() < 0.18:
                continue
            zz = z + 0.13 + dh * ((k + 0.5) / nz)
            vv = v - dw * 0.5 + dw * ((j + 0.5) / ny)
            sx, sy, sz = depth * r.uniform(0.936, 1.0), dw / ny - 0.014, dh / nz - 0.012
            s.add((u, vv, zz), (sx, sy, sz), mat)
            if r.random() < 0.66:
                s.add((u, vv, zz), (sx + 0.007, 0.078, sz + 0.005), r.choice((brown_tape, tape)))
            if r.random() < 0.46:
                s.add((u, vv + sy * 0.276, zz + 0.062), (sx + 0.011, sy * 0.256, sz * 0.233), white)


def rack(hall, u, v0, span, side, seed, nlevels=5):
    r = Random(seed)
    s = SetPiece("Pallet rack", hall)
    pitch = 3.39
    height = 1.817
    top = nlevels * height - 0.2
    # Two rolled steel channels connected by alternately inclined struts.
    for j in range(span + 1):
        v = v0 + pitch * j
        for rail in (-1, 1):
            x = u + 0.623 * rail
            s.add((x, v, top * 0.5), (0.133, 0.156, top), cobalt)
            s.add((x + side * 0.068, v, top * 0.5), (0.019, 0.091, top), blue)
            s.add((x, v - 0.079, top * 0.5), (0.058, 0.006, top), blue_dark)
            s.add((x, v, 0.06), (0.298, 0.284, 0.12), zinc)
            for i in range(int(top / 0.134)):
                s.add((x + 0.08 * rail, v, 0.104 + i * 0.134), (0.011, 0.033, 0.061), blue_dark)
        for i in range(nlevels * 2 - 1):
            sign = 1 if i % 2 else -1
            z = i * height * 0.5 + 0.205
            s.beam((u + sign * 0.606, v, z), (u - sign * 0.606, v, z + height * 0.5), 0.061, 0.058, web)
        if j % 2 == 0 or j == span:
            s.add((u + 0.747 * side, v, 0.354), (0.159, 0.269, 0.708), guard)
            for i in range(3):
                s.add((u + 0.839 * side, v, 0.124 + i * 0.184), (0.043, 0.277, 0.084), weld)
    for j in range(span):
        v = v0 + pitch * (j + 0.5)
        for l in range(nlevels):
            z = 0.246 + height * l
            for rail in (-1, 1):
                x = u + 0.63 * rail
                s.add((x, v, z), (0.126, pitch - 0.063, 0.181), orange)
                s.add((x + rail * 0.067, v, z + 0.073), (0.029, pitch - 0.072, 0.036), orange_edge)
                s.add((x + rail * 0.066, v, z - 0.07), (0.026, pitch - 0.066, 0.026), rust)
                for k in (-1, 1):
                    s.add((x + rail * 0.033, v + k * 1.642, z), (0.181, 0.192, 0.307), orange)
                    for k2 in (-1, 1):
                        s.add((x + rail * 0.134, v + k * 1.642, z + k2 * 0.091), (0.028, 0.031, 0.034), zinc)
                if rail == side:
                    s.add((x + rail * 0.083, v + 0.073, z), (0.02, 0.276, 0.109), white)
                    s.add((x + rail * 0.096, v + 0.04, z), (0.01, 0.114, 0.053), zinc)
            s.add((u, v, z - 0.01), (1.296, pitch - 0.126, 0.06), wall_dark)
            for k in range(2):
                if r.random() > 0.865:
                    continue
                parcel_h = r.uniform(0.832, 1.36)
                package_unit(
                    s,
                    r,
                    u,
                    v + (-0.797 + k * 1.597),
                    z + 0.088,
                    r.uniform(1.26, 1.444),
                    parcel_h,
                    r.choice((0, 0, 1, 2, 2, 3, 3, 4)),
                )
    s.bake()


def roof(hall):
    s = SetPiece("Roof structure", hall)
    # Long bays with alternating glazing, ribbed roofing and built-up columns.
    for k in range(-4, 5):
        x = k * 3.56
        for j in range(8):
            y = 1.0 + j * 6.0
            opening = (k in (-2, 0, 1) and j in (1, 2, 3, 4, 5, 6)) or (k == 2 and j in (1, 2))
            if opening:
                s.add((x, y, 10.948), (3.32, 5.819, 0.049), window if k < 0 else glass)
                for i in (-2, -1, 0, 1, 2):
                    s.add((x, y + i * 1.08, 10.86), (3.406, 0.043, 0.087), girder)
                s.add((x, y, 10.824), (0.076, 5.9, 0.088), girder)
            else:
                s.add((x, y, 10.91), (3.56, 6.01, 0.132), corrugated)
                for i in range(13):
                    s.add((x - 1.638 + i * 0.274, y, 10.788), (0.085, 6.0, 0.117), zinc)
        s.add((x - 1.759, 22.0, 10.74), (0.203, 50.0, 0.268), girder)
        s.add((x - 1.759, 22.0, 10.557), (0.286, 50.0, 0.069), web)
    for j in range(9):
        y = j * 6.0 - 2.0
        for z in (9.524, 10.613):
            s.add((0, y, z), (31.8, 0.174, 0.124), girder)
            s.add((0, y, z - 0.075), (31.8, 0.259, 0.048), web)
        for k in range(-12, 13):
            x = 1.221 * k
            a, b = (9.51, 10.601) if k % 2 == 1 else (10.601, 9.51)
            s.beam((x, y, a), (x + 1.221, y, b), 0.097, 0.118, web)
            if k % 4 == 0:
                s.add((x, y, 10.075), (0.084, 0.15, 1.069), girder)
            if k % 7 == 0 and k:
                s.add((x, y, 4.818), (0.25, 0.335, 9.64), girder)
                s.add((x, y - 0.184, 4.82), (0.346, 0.056, 9.641), zinc)
    # Power bus, cable trays, sprinklers and suspended strips.
    for k in range(-2, 3):
        x = 1.55 + k * 4.97
        s.add((x, 22.0, 9.28), (0.213, 48.0, 0.092), wall_dark)
        s.add((x + 0.17, 22.0, 9.32), (0.052, 48.0, 0.071), orange)
        for j in range(9):
            y = 2.96 + j * 5.21
            for q in (-1, 1):
                s.add((x, y + q * 0.737, 8.987), (0.024, 0.025, 0.612), web)
            s.add((x, y, 8.659), (0.334, 1.99, 0.104), web)
            s.add((x, y, 8.59), (0.268, 1.939, 0.036), strip)
    s.bake()


def shell(hall):
    r = Random(892)
    s = SetPiece("Loading dock", hall)
    for side in (-1, 1):
        x = side * 15.14
        s.add((x, 21.0, 5.3), (0.334, 50.0, 11.0), wall)
        for i in range(24):
            v = 2 * i - 0.9
            s.add((x - side * 0.231, v, 5.3), (0.223, 0.159, 11.0), girder)
            for j in (0, 1, 2):
                s.add((x - side * 0.401, v + 0.95, 6.855 + j * 1.211), (0.081, 1.802, 1.128), glass)
    s.add((0, 45.24, 5.4), (33.0, 0.324, 11.0), wall_dark)
    for j in range(-14, 15):
        x = j * 1.061
        for k in range(4):
            s.add((x, 45.0, 5.83 + k * 1.19), (0.993, 0.112, 1.1), glass if (k + j) % 4 else window)
        if j % 4 == 0:
            s.add((x, 44.86, 5.526), (0.283, 0.254, 11.0), girder)
    for j in range(-3, 4):
        x = j * 4.45
        s.add((x, 44.77, 2.123), (3.929, 0.544, 4.245), rubber)
        s.add((x, 44.455, 2.056), (3.607, 0.128, 4.1), dock if j == 0 else corrugated)
        for i in range(13):
            if j == 0 and i < 10:
                continue
            s.add((x, 44.372, 4.04 - i * 0.317), (3.594, 0.05, 0.035), zinc)
        s.add((x, 44.241, 4.419), (1.432, 0.223, 0.15), strip)
        for k in (-1, 1):
            s.add((x + 1.969 * k, 43.287, 0.662), (0.164, 0.224, 1.324), guard)
            s.add((x + 1.969 * k, 43.287, 1.114), (0.171, 0.231, 0.153), rubber)
        if j != 0 and r.random() < 0.86:
            package_unit(s, r, x, 42.531, 0, 1.58, 1.29, r.choice((0, 1, 2)))
    s.bake()


def panes():
    # These panes read as bright sky and let the directional light into the building.
    for mat in (glass, window, dock):
        t = mat.node_tree
        trans = shader(t, "BsdfTransparent")
        lp = shader(t, "LightPath")
        mx = shader(t, "MixShader")
        put(mx, 0, lp.outputs["Is Shadow Ray"])
        put(mx, 1, t.nodes["Principled BSDF"].outputs[0])
        put(mx, 2, trans.outputs[0])
        put(t.nodes["Material Output"], "Surface", mx.outputs[0])


def dust(hall, density):
    m = bpy.data.materials.new("Dust in sun")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes["Principled BSDF"])
    s = shader(nt, "VolumeScatter", Color=ink("fff3d8"), Density=density, Anisotropy=0.39)
    put(nt.nodes["Material Output"], "Volume", s.outputs[0])
    box(hall, "Dust", (0, 27.05, 5.89), (28.0, 35.6, 11.8), m)


def lighting(hall, args, cast):
    talent = bpy.data.collections.new("Picture lights")
    for o in cast:
        talent.objects.link(o)
    for o in bpy.data.objects:
        if o.name.startswith(("Concrete floor", "Lane markers")):
            talent.objects.link(o)
    p = hall.location.copy()
    rot = hall.rotation_euler.to_matrix()

    def local(v):
        return p + rot @ V(v)

    def area(name, pos, target, power, tint, sx, sy=0.0, fog=0.0):
        o = lamp(name, "AREA", local(pos), tint, power, local(target), sx, sy)
        if name not in ("Sky vault", "Clerestory", "Blue hour", "Rack edge"):
            o.light_linking.receiver_collection = talent
        o.data.volume_factor = fog
        return o

    hero = (-1.0, 8.0, 1.44)
    area("Warm morning key", (-3.29, 3.55, 5.98), hero, 720, "ffdfb7", 4.32)
    area("Blue fill", (1.782, 4.64, 3.475), hero, 411, "a6d6ff", 3.4, 4.0)
    area("Rear edge", (1.754, 11.481, 4.804), (-0.605, 8.1, 1.74), 1810, "ffac4c", 2.36, 2.78, 0.12)
    area("Cool strip", (-3.837, 9.317, 3.743), (-1.147, 7.45, 1.36), 567, "a6eaff", 1.27, 3.5)
    area("Bounce", (-0.944, 2.211, 1.637), hero, 94, "b4d0ff", 3.87, 1.07)
    area("Sky vault", (-2.35, 16.93, 9.16), (-1.33, 14.859, 1.1), 746, "acd8ff", 5.32, 6.1, 0.21)
    area("Clerestory", (2.5, 34.9, 7.22), (-1.341, 24.0, 2.0), 1188, "ffbc6d", 4.52, 5.44, 0.341)
    area("Blue hour", (-2.59, 8.219, 6.428), (-5.285, 8.824, 3.45), 113, "5d9bff", 4.25, 3.48)
    area("Rack edge", (1.58, 17.925, 6.87), (4.08, 13.643, 4.0), 310, "749cff", 2.55, 3.48)
    sun = lamp("Sun", "SUN", local((4.3, 17.72, 10.89)), "ffc574", args.sun, local(hero), 3.2)
    sun.data.volume_factor = 0.685
    sun.light_linking.receiver_collection = talent
    haze = bpy.data.collections.new("Light shafts")
    for o in bpy.data.objects:
        if o.name.startswith("Dust in sun") or o.name == "Dust":
            haze.objects.link(o)
    for i, (orig, target, power, angle) in enumerate(
        [
            ((2.92, 16.24, 9.21), (-2.92, 10.93, 0.22), 4612, 12),
            ((1.73, 15.41, 9.16), (-3.59, 10.27, 0.1), 4325, 5),
            ((0.44, 17.98, 9.24), (-5.6, 12.56, 0.5), 3280, 17),
        ]
    ):
        o = lamp("Sun shaft", "SPOT", local(orig), "ffd390", power, local(target), 0.214, cone=angle)
        o.data.spot_blend = 0.511
        o.light_linking.receiver_collection = haze
    SCENE.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.432


def build(frame, args, cast):
    hall = group("Warehouse", p=(frame.pos.x, frame.pos.y, 0), rot=(0, 0, -args.hall))
    panes()
    floor(hall)
    rack(hall, -5.211, -1.43, 5, 1, 360)
    rack(hall, -5.211, 19.08, 7, 1, 741)
    rack(hall, 3.514, 3.744, 5, -1, 808)
    rack(hall, 3.514, 24.122, 5, -1, 444)
    rack(hall, -10.199, 3.521, 11, 1, 81)
    rack(hall, 9.89, 4.58, 11, -1, 275)
    roof(hall)
    shell(hall)
    if args.mist:
        dust(hall, args.mist)
    lighting(hall, args, cast)
    return hall
