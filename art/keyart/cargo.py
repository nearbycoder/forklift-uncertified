"""Dessert, in three increasingly unstable tiers."""

import math
import random
from math import cos, pi, sin, tau

import freight
from kit import Z, ball, bead, disc, grain, group, noise, pbr, profile, rings, tube

pink = [pbr("Fondant", c, 0.387, coat=0.08, sss=0.085) for c in ("fc417f", "ff729e", "ff85ad")]
stripe = pbr("Marzipan ribbon", "d51c53", 0.321, coat=0.1, sss=0.069)
icing = pbr("Buttercream", "fff7ea", 0.395, sss=0.086)
butter = pbr("Vanilla piping", "ffecd7", 0.457, sss=0.097)
berry = pbr("Berry glaze", "dc012b", 0.229, coat=0.37, sss=0.073)
rose = pbr("Sugar flowers", "ff385e", 0.338, coat=0.12, sss=0.05)
sugar = pbr("Sugar pearls", "fffdf4", 0.24, 0.086, 0.31, sss=0.069)
gilt = pbr("Gilt cake board", "edab41", 0.281, 0.601, 0.28)
green = pbr("Stem", "506932", 0.341)
for m in pink + [icing]:
    grain(m, noise(m, 192.0, 3.0, 0.62), 0.195, 0.00046)


def load(t):
    freight.stack(t)


def heart(t, p, size, mat, rot=Z):
    g = group("Candy heart", t, p, rot, size)
    pts = [
        (sin(th) ** 3, (13 * cos(th) - 5 * cos(2 * th) - 2 * cos(3 * th) - cos(4 * th) + 2.24) / 16)
        for th in [i * tau / 52 for i in range(52)]
    ]
    profile(g, "Sugar", pts, 0, 0.339, mat, 0.087, seg=5)
    return g


def swirl(t, p, r, mat, rotation=Z):
    n = 30
    rows = []
    for h, radius, offset, turn in [
        (0, 0.73, 0, 0),
        (0.16, 0.98, 0, 0.29),
        (0.43, 0.93, 0, 0.53),
        (0.66, 0.782, 0.018, 0.71),
        (0.90, 0.544, 0.033, 0.92),
        (1.12, 0.273, 0.123, 1.09),
        (1.32, 0.104, 0.285, 1.35),
        (1.42, 0.013, 0.392, 1.61),
    ]:
        row = []
        for j in range(n):
            a = tau * j / n
            v = radius * (1.0 + 0.167 * sin(6 * a))
            row.append(((v * cos(a + turn) + offset) * r, v * sin(a + turn) * r, h * r))
        rows.append(row)
    rings(t, "Piped swirl", rows, mat, p, rotation)


def glaze(t, r, z, count, index):
    # A continuous poured surface. The lower lip rolls into irregular long drops.
    rows = []
    n = count * 18
    rng = random.Random(813 + index)
    heights = [rng.uniform(0.029, 0.129) for _ in range(count)]
    for rr, offset, weight in [
        (-0.018, -0.012, 1.0),
        (0.001, -0.02, 1.0),
        (0.012, -0.014, 0.94),
        (0.017, -0.006, 0.78),
        (0.019, 0.00, 0.47),
        (0.018, 0.012, 0.17),
        (0.009, 0.029, 0.0),
        (-0.013, 0.041, 0.0),
        (-0.06, 0.047, 0.0),
        (-r + 0.01, 0.048, 0.0),
    ]:
        row = []
        for i in range(n):
            a = tau * i / n
            j = i / 18.0
            cell = round(j) % count
            falloff = 0.5 + 0.5 * cos((j - round(j)) * tau)
            amount = heights[cell] * falloff**2.15
            radius = r + rr + 0.004 * cos(a * 7 + index) + amount * 0.053 * weight
            row.append(
                (
                    radius * cos(a),
                    radius * sin(a),
                    z + offset - weight * (0.011 + amount + 0.004 * sin(a * 5 - index)),
                )
            )
        rows.append(row)
    rings(t, "Dripping icing", rows, icing)


def tier(root, p, i, rot):
    t = group("Tier", root, p, rot)
    h = [0.266, 0.235, 0.218][i]
    r = [0.48, 0.351, 0.227][i]
    count = [12, 9, 6][i]
    disc(t, "Rose fondant", (0, 0, 0), r, h, pink[i], 0.021, n=100, seg=5)
    disc(t, "Strawberry ribbon", (0, 0, -h * 0.5 + 0.043), r + 0.002, 0.044, stripe, 0.005, n=88)
    bead(t, "Ribbon edge", (0, 0, -h * 0.5 + 0.064), r, 0.0033, gilt, n=80, k=6)
    glaze(t, r, h * 0.5 - 0.022, count + 3, i)
    for j in range(count):
        a = tau * j / count
        x, y = cos(a), sin(a)
        ball(t, "Cherry", (x * (r - 0.032), y * (r - 0.032), h * 0.5 + 0.046), 0.037, berry, n=22)
        b = a + pi / count
        swirl(
            t,
            ((r - 0.035) * cos(b), (r - 0.035) * sin(b), h * 0.5 + 0.02),
            0.052,
            icing,
            (0, 0, math.degrees(a)),
        )
        # Tapered buttercream swags anchored by red candy hearts.
        path = []
        for k in range(9):
            th = a + k / 8 * tau / count
            path.append(
                (
                    (r + 0.008) * cos(th),
                    (r + 0.008) * sin(th),
                    0.015 - 0.069 * (sin(k * pi / 8) ** 0.73),
                    0.77 + 0.26 * sin(k * pi / 8),
                )
            )
        tube(t, "Swag", path, 0.009, butter, sides=2, res=3)
        if j % 2 == 0:
            heart(t, ((r + 0.01) * x, (r + 0.01) * y, 0.013), 0.035, rose, (0, 0, math.degrees(a) + 90))
        else:
            ball(t, "Pink pearl", ((r + 0.012) * x, (r + 0.012) * y, 0.013), 0.023, sugar, n=20)
    for j in range(count * 5):
        a = tau * j / (count * 5)
        ball(
            t,
            "Pearl",
            ((r + 0.006) * cos(a), (r + 0.006) * sin(a), -h * 0.5 + 0.018),
            (0.026, 0.026, 0.024),
            sugar,
            n=14,
        )
    return t


def cake(frame):
    a = frame.pose("Four-Ever", 0.497, 0.18, 6.62, roll=37, pitch=14, scale=0.674)
    disc(a, "Cake board", (0, 0, -0.422), 0.54, 0.042, gilt, 0.011, n=112)
    disc(a, "Vanilla trim", (0, 0, -0.394), 0.53, 0.031, butter, 0.012, n=110)
    bead(a, "Rim", (0, 0, -0.416), 0.54, 0.0033, sugar, n=80, k=6)
    tier(a, (0, 0, -0.257), 0, (0, 0, -1))
    tier(a, (-0.02, 0.008, 0.015), 1, (-1, -5, 3))
    top = tier(a, (-0.076, 0.013, 0.276), 2, (4, -12, -7))
    disc(top, "Sugar stem", (0, 0, 0.199), 0.015, 0.143, gilt, 0.005, n=20)
    heart(top, (0, 0, 0.331), 0.133, berry, (3, 1, 4))
    swirl(top, (0.006, -0.04, 0.143), 0.073, butter)
    # Loose fruit and frosting are frozen in flight behind the tipping layers.
    for x, y, z, size in [
        (0.356, -0.111, 0.30, 0.032),
        (0.259, 0.004, 0.464, 0.022),
        (0.408, -0.06, 0.375, 0.021),
        (0.53, -0.05, 0.309, 0.048),
        (0.449, 0.01, 0.164, 0.025),
        (0.66, 0.018, 0.185, 0.023),
        (0.369, -0.058, 0.088, 0.044),
    ]:
        ball(a, "Lost topping", (x, y, z), size, berry if size > 0.03 else icing, n=18)
    return a


def flight(frame):
    cake(frame)
    freight.airborne(frame)
