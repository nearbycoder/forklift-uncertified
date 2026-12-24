"""Small mesh vocabulary used by the sculpture, set and prop departments.
All lengths are metres. We model with the truck's nose along local -X."""

import math
from functools import lru_cache
from math import cos, pi, radians, sin, tau

import bpy
from mathutils import Euler, Quaternion
from mathutils import Vector as V

SCENE = bpy.context.scene
LAYER = bpy.context.collection
X = (0.0, 90.0, 0.0)
Y = (90.0, 0.0, 0.0)
Z = (0.0, 0.0, 0.0)


def rgb(h):
    if isinstance(h, str):
        vals = [int(h[j : j + 2], 16) / 255 for j in (0, 2, 4)]
        return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in vals)
    return tuple(h)


def ink(h):
    return (*rgb(h), 1.0)


def link(a, b):
    a.id_data.links.new(a, b)


def put(node, socket, value):
    if isinstance(value, bpy.types.NodeSocket):
        link(value, node.inputs[socket])
    else:
        node.inputs[socket].default_value = value
    return node


def shader(tree, kind, **values):
    n = tree.nodes.new("ShaderNode" + kind)
    for socket, v in values.items():
        put(n, socket, v)
    return n


def pbr(name, color, rough=0.4, metal=0, coat=0.0, emit=None, power=1.0, sss=0.0, ior=1.49):
    m = bpy.data.materials.new(name)
    m.diffuse_color = ink(color)
    m.use_nodes = True
    s = m.node_tree.nodes["Principled BSDF"]
    for prop, val in [
        ("Base Color", ink(color)),
        ("Roughness", rough),
        ("Metallic", metal),
        ("Coat Weight", coat),
        ("Coat Roughness", 0.2),
        ("IOR", ior),
        ("Subsurface Weight", sss),
        ("Subsurface Scale", 0.03),
    ]:
        put(s, prop, val)
    if emit is not None:
        put(s, "Emission Color", ink(emit))
        put(s, "Emission Strength", power)
        if hasattr(m, "cycles"):
            m.cycles.emission_sampling = "NONE"
    return m


def noise(m, scale, details=3.0, rough=0.52, stretch=None, space="Object", dist=0.0):
    nt = m.node_tree
    co = shader(nt, "TexCoord").outputs[space]
    if stretch is not None:
        mult = shader(nt, "VectorMath")
        mult.operation = "MULTIPLY"
        put(mult, 0, co)
        put(mult, 1, stretch)
        co = mult.outputs[0]
    n = shader(nt, "TexNoise", Vector=co, Scale=scale, Detail=details, Roughness=rough, Distortion=dist)
    return n.outputs[0]


def ramp(m, fac, stops):
    n = shader(m.node_tree, "ValToRGB", Fac=fac)
    rr = n.color_ramp.elements
    rr.remove(rr[1])
    for i, (p, value) in enumerate(stops):
        el = rr.new(p) if i else rr[0]
        el.position = p
        el.color = ink((value,) * 3 if isinstance(value, (int, float)) else value)
    return n.outputs[0]


def grain(m, height, amount=0.22, depth=0.001):
    s = m.node_tree.nodes["Principled BSDF"]
    n = shader(m.node_tree, "Bump", Height=height, Strength=amount, Distance=depth)
    put(s, "Normal", n.outputs[0])
    return m


def rotation(o, rot):
    if isinstance(rot, Quaternion):
        o.rotation_mode = "QUATERNION"
        o.rotation_quaternion = rot
    elif isinstance(rot, Euler):
        o.rotation_euler = rot
    else:
        o.rotation_euler = tuple(radians(a) for a in rot)
    return o


def make(name, data=None, p=Z, parent=None, rot=Z, scale=None):
    ob = bpy.data.objects.new(name, data)
    LAYER.objects.link(ob)
    if parent is not None:
        ob.parent = parent
    ob.location = p
    rotation(ob, rot)
    if scale is not None:
        ob.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    return ob


def group(name, parent=None, p=Z, rot=Z, scale=None):
    return make(name, None, p, parent, rot, scale)


def geometry(name, vs, fs, mat, smooth=False):
    geo = bpy.data.meshes.new(name)
    geo.from_pydata(vs, [], fs)
    if mat is not None:
        geo.materials.append(mat)
    if smooth:
        geo.shade_smooth()
    geo.update()
    return geo


def bevel(obj, b, seg=4):
    if b > 0.00001:
        mesh = obj.data
        mesh.shade_smooth()
        mod = obj.modifiers.new("Soft edge", "BEVEL")
        mod.width = b
        mod.segments = seg
        mod.limit_method = "ANGLE"
        mod.angle_limit = 0.40
        mod.use_clamp_overlap = True
        mod.harden_normals = True
        mod.miter_outer = "MITER_ARC"
        mod = obj.modifiers.new("Plane normals", "WEIGHTED_NORMAL")
        mod.keep_sharp = True
        mod.weight = 75
    return obj


def mesh(parent, name, vs, fs, mat, p=Z, rot=Z, b=0.0, seg=4, smooth=False):
    return bevel(make(name, geometry(name, vs, fs, mat, smooth), p, parent, rot), b, seg)


@lru_cache(None)
def cube_geo(d, mat):
    x, y, z = (q * 0.5 for q in d)
    vs = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    fs = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return geometry("Cuboid", vs, fs, mat)


def box(parent, name, p, d, mat, b=0.0, rot=Z, seg=4):
    return bevel(make(name, cube_geo(tuple(d), mat), p, parent, rot), b, seg)


def beam(parent, name, a, b, w, h, mat, radius=0.0, twist=0.0):
    v = V(b) - V(a)
    q = v.to_track_quat("Z", "Y") @ Quaternion((0, 0, 1), radians(twist))
    return box(parent, name, (V(a) + V(b)) * 0.5, (w, h, v.length), mat, radius, q)


def profile(parent, name, path, y, width, mat, b=0.0, rot=Z, offset=Z, seg=4):
    """Solid with sides parallel to Y, cut to a path in the XZ plane."""
    n = len(path)
    path = list(path)
    if sum(a[0] * f[1] - f[0] * a[1] for a, f in zip(path, path[1:] + path[:1])) < 0:
        path.reverse()
    vs = [(x, y + j * width * 0.5, z) for j in (-1, 1) for x, z in path]
    fs = [list(range(n)), list(reversed(range(n, 2 * n)))]
    fs += [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    return mesh(parent, name, vs, fs, mat, offset, rot, b, seg)


def signed(t, n):
    return math.copysign(abs(t) ** n, t)


def rings(parent, name, rows, mat, p=Z, rot=Z, closed=False, smooth=True, b=0.0, seg=4):
    n, m = len(rows[0]), len(rows)
    vs = [v for row in rows for v in row]
    fs = []
    for k in range(m if closed else m - 1):
        a, c = k * n, ((k + 1) % m) * n
        fs.extend((a + i, a + (i + 1) % n, c + (i + 1) % n, c + i) for i in range(n))
    if not closed:
        fs.extend([tuple(reversed(range(n))), tuple(range((m - 1) * n, m * n))])
    return mesh(parent, name, vs, fs, mat, p, rot, b, seg, smooth)


def oval(parent, name, p, levels, mat, rot=Z, n=64, order=1.0, closed=False):
    """Sections are (z, x-radius, y-radius, x-offset, y-offset, exponent)."""
    rows = []
    for level in levels:
        z, rx = level[:2]
        ry = level[2] if len(level) > 2 else rx
        ox = level[3] if len(level) > 3 else 0.0
        oy = level[4] if len(level) > 4 else 0.0
        power = level[5] if len(level) > 5 else order
        rows.append(
            [
                (signed(cos(tau * i / n), power) * rx + ox, signed(sin(tau * i / n), power) * ry + oy, z)
                for i in range(n)
            ]
        )
    return rings(parent, name, rows, mat, p, rot, closed)


@lru_cache(None)
def disc_geo(radius, height, mat, n, cap):
    vs = [
        (radius * cos(tau * i / n), radius * sin(tau * i / n), z)
        for z in (-height * 0.5, height * 0.5)
        for i in range(n)
    ]
    fs = [(i, (i + 1) % n, (i + 1) % n + n, n + i) for i in range(n)]
    if cap:
        fs.extend([tuple(reversed(range(n))), tuple(range(n, 2 * n))])
    return geometry("Billet", vs, fs, mat)


def disc(parent, name, p, r, d, mat, b=0.0, rot=Z, n=48, seg=3):
    return bevel(make(name, disc_geo(r, d, mat, n, True), p, parent, rot), b, seg)


def rod(parent, name, a, b, radius, mat, edge=0.0, n=24):
    v = V(b) - V(a)
    return disc(parent, name, (V(a) + V(b)) * 0.5, radius, v.length, mat, edge, v.to_track_quat("Z", "Y"), n)


@lru_cache(None)
def ball_geo(mat, n, lat):
    vs = [(0.0, 0.0, -1.0)]
    for j in range(1, lat):
        u = pi * (j / lat - 0.5)
        vs += [(cos(u) * cos(tau * i / n), cos(u) * sin(tau * i / n), sin(u)) for i in range(n)]
    vs.append((0.0, 0.0, 1.0))
    fs = [(0, 1 + (i + 1) % n, i + 1) for i in range(n)]
    for j in range(lat - 2):
        a = 1 + j * n
        fs.extend((a + i, a + (i + 1) % n, a + n + (i + 1) % n, a + n + i) for i in range(n))
    a = 1 + (lat - 2) * n
    fs.extend((a + i, a + (i + 1) % n, len(vs) - 1) for i in range(n))
    return geometry("Ellipsoid", vs, fs, mat, True)


def ball(parent, name, p, size, mat, rot=Z, n=32, lat=None):
    return make(name, ball_geo(mat, n, lat or n // 2), p, parent, rot, size)


@lru_cache(None)
def wheel_geo(radius, r, mat, n, k):
    vs = [
        (
            (radius + r * cos(tau * j / k)) * cos(tau * i / n),
            (radius + r * cos(tau * j / k)) * sin(tau * i / n),
            r * sin(tau * j / k),
        )
        for j in range(k)
        for i in range(n)
    ]
    fs = [
        (j * n + i, j * n + (i + 1) % n, ((j + 1) % k) * n + (i + 1) % n, ((j + 1) % k) * n + i)
        for j in range(k)
        for i in range(n)
    ]
    return geometry("Bead", vs, fs, mat, True)


def bead(parent, name, p, radius, r, mat, rot=Z, n=56, k=10, scale=None):
    return make(name, wheel_geo(radius, r, mat, n, k), p, parent, rot, scale)


def tube(parent, name, path, radius, mat, rot=Z, p=Z, smooth=True, close=False, res=8, sides=3):
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions = "3D"
    c.resolution_u = res
    c.bevel_depth = radius
    c.bevel_resolution = sides
    c.use_fill_caps = True
    s = c.splines.new("BEZIER" if smooth else "POLY")
    s.use_cyclic_u = close
    if smooth:
        s.bezier_points.add(len(path) - 1)
        for bp, v in zip(s.bezier_points, path):
            bp.co = v[:3]
            bp.handle_left_type = bp.handle_right_type = "AUTO"
            if len(v) > 3:
                bp.radius = v[3]
    else:
        s.points.add(len(path) - 1)
        for bp, v in zip(s.points, path):
            bp.co = (*v[:3], 1.0)
            if len(v) > 3:
                bp.radius = v[3]
    c.materials.append(mat)
    return make(name, c, p, parent, rot)


def lamp(name, kind, p, color, power, target=None, size=1.0, wide=0.0, cone=1.0):
    light = bpy.data.lights.new(name, kind)
    light.energy = power
    light.color = rgb(color)
    if kind == "AREA":
        light.shape = "RECTANGLE" if wide else "DISK"
        light.size = size
        if wide:
            light.size_y = wide
    elif kind == "SUN":
        light.angle = radians(size)
    else:
        light.shadow_soft_size = size
        if kind == "SPOT":
            light.spot_size = radians(cone)
            light.spot_blend = 0.34
    o = make(name, light, p)
    if target is not None:
        rotation(o, (V(target) - V(p)).to_track_quat("-Z", "Y"))
    return o
