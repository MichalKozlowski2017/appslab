"""The balcony: railing, awning, a bench with pots, what grows in them, a hammock, and the tools used there."""
import math

import numpy as np

from kit import *  # noqa: F403

WIDE = 3.26
SNOW = "#fbfdff"
LEAF, LEAF_LIGHT, SOIL = "#6fb07a", "#a5d68f", "#9a6a4a"


def leaf_shape(ln, w, bend=0.5, rows=6, fold=0.012):
    """A leaf that grows from the origin upwards and leans towards +z. Two-sided."""
    verts = []
    for j in range(rows + 1):
        t = j / rows
        half = w * math.sin(min(1, t * 1.02) ** 0.8 * math.pi) + 0.002
        a = t * bend * 1.5
        for s, lift in ((-1, fold), (0, 0), (1, fold)):
            verts.append((s * half, ln * t * math.cos(a * 0.6), ln * t * math.sin(a * 0.7) + lift * math.sin(t * 3)))
    front = [(j * 3 + k, j * 3 + k + 1, j * 3 + k + 4, j * 3 + k + 3) for j in range(rows) for k in range(2)]
    v = np.array(verts)
    return join([Shape(v, front), Shape(v - (0, 0, 0.003), [f[::-1] for f in front])])


def flower(p, x, y, z, r, petals, heart="#ffd05a", n=6, node=None, tilt=-25):
    for i in range(n):
        a = i * 2 * math.pi / n
        p.add(egg(r * 0.42, r * 0.62, r * 0.16, 7, 4).move(0, r * 0.6, 0).turn(z=math.degrees(a)).turn(x=tilt).move(x, y, z), petals, node=node, ao=0, crease=180)
    p.add(egg(r * 0.36, r * 0.36, r * 0.24, 8, 5).turn(x=tilt).move(x, y, z + r * 0.06), heart, node=node, ao=0, crease=180)


def snow_on_rail(p, posts):
    """A thick soft layer with bumps, caps on the posts and a string of lights below."""
    rng = np.random.default_rng(4)
    p.add(slab(WIDE, 0.05, 0.135, 0.06, 0.022, 4, 2).move(0, 0.915, 0), SNOW, ao=0.2)
    for i in range(26):
        x = (i + 0.5) / 26 * WIDE - WIDE / 2
        p.add(egg(0.085, 0.03 + 0.016 * rng.random(), 0.07, 10, 6).move(x, 0.95, 0.004), SNOW, ao=0, crease=180)
    for x in posts:
        p.add(egg(0.068, 0.05, 0.068, 14, 8).move(x, 1.0, 0), SNOW, ao=0, crease=180)
    bulbs = ("#ff7f7a", "#ffd05a", "#7fd0a8", "#8fb8f0", "#f59fd0")
    p.pivot("glow", 0.2, 0.8, 0.075)
    n = 30
    for i in range(n):
        x = (i + 0.5) / n * WIDE - WIDE / 2
        y = 0.8 - 0.07 * math.sin((x / WIDE * 4 % 1) * math.pi)
        p.add(egg(0.021, 0.028, 0.021, 10, 7).move(x, y, 0.075), bulbs[i % 5], True, node="glow", ao=0)
        p.add(box(WIDE / n * 1.05, 0.008, 0.008, 0.003, 1).move(x, y + 0.03, 0.07), "#5f8f6a", ao=0)


def winter_box(p, cx):
    """Little firs in the snow, with red berries."""
    p.add(slab(0.68, 0.05, 0.15, 0.05, 0.02, 4, 2).move(cx, 0.85, 0.14), SNOW, ao=0.2)
    for i, (dx, h) in enumerate(((-0.25, 0.17), (-0.09, 0.22), (0.08, 0.18), (0.24, 0.23))):
        for k in range(3):
            r, y = 0.075 - k * 0.018, 0.87 + k * h * 0.27
            p.add(lathe([(0, y + h * 0.42), (0.012, y + h * 0.4, 0.01), (r, y, 0.012), (r * 0.7, y - 0.006), (0, y)], 12, 1).move(cx + dx, 0, 0.14), "#7fbf92", ao=0.15)
            p.add(lathe([(0, y + h * 0.43), (0.014, y + h * 0.41, 0.01), (r * 0.8, y + h * 0.14, 0.014), (0, y + h * 0.12)], 12, 1).move(cx + dx, 0, 0.14), SNOW, ao=0)
    for i in range(7):
        p.add(egg(0.02, 0.02, 0.02, 10, 7).move(cx - 0.29 + i * 0.097, 0.892, 0.205), "#f0605a", True, ao=0)


def autumn_box(p, cx):
    """Round chrysanthemums and a pumpkin."""
    rng = np.random.default_rng(int(cx * 10 + 40))
    for i in range(8):
        x = cx - 0.3 + i * 0.062
        p.add(egg(0.064, 0.056, 0.06, 9, 6).move(x, 0.885 + 0.02 * rng.random(), 0.14), ("#7f9f5a", "#b4c46f"), ao=0.4, crease=180)
    for i in range(8):
        tone = ("#f08a3c", "#ffc24d", "#d95f55")[i % 3]
        x, y, z = cx - 0.3 + i * 0.062, 0.93 + 0.035 * rng.random(), 0.17 + 0.04 * rng.random()
        flower(p, x, y, z, 0.04, tone, "#ffe08a", 9)
    for k in range(8):
        a = k * math.pi / 4
        p.add(egg(0.05, 0.062, 0.05, 12, 8).move(cx + 0.27 + 0.034 * math.cos(a), 0.925, 0.15 + 0.034 * math.sin(a)), "#f5903d", ao=0.3, crease=180)
    p.add(box(0.02, 0.045, 0.02, 0.006, 1).move(cx + 0.27, 0.975, 0.15), "#8a9a55", ao=0)

def snow_cat(p, x, y):
    """A kitten of snow sits on the rail."""
    cold = ("#e6effa", SNOW)
    p.add(egg(0.098, 0.085, 0.085, 24, 16).move(x, y + 0.07, 0), cold, ao=0.3, crease=180)
    p.add(egg(0.092, 0.074, 0.076, 24, 16).move(x, y + 0.195, 0.006), cold, ao=0.2, crease=180)
    for side in (-1, 1):
        p.add(egg(0.03, 0.05, 0.022, 12, 8, 0.2).turn(z=-side * 20).move(x + side * 0.058, y + 0.262, 0), SNOW, ao=0, crease=180)
        p.add(egg(0.016, 0.03, 0.01, 10, 6, 0.2).turn(z=-side * 20).move(x + side * 0.057, y + 0.258, 0.018), "#ffc2cc", ao=0, crease=180)
        p.add(egg(0.0115, 0.014, 0.007, 12, 8).turn(y=side * 24).move(x + side * 0.034, y + 0.2, 0.077), "#3b2a33", True, ao=0, crease=180)
        p.add(egg(0.013, 0.008, 0.005, 10, 6).turn(y=side * 38).move(x + side * 0.056, y + 0.178, 0.068), "#ffb3bf", ao=0, crease=180)
        p.add(egg(0.026, 0.022, 0.03, 12, 8).move(x + side * 0.038, y + 0.018, 0.07), SNOW, ao=0, crease=180)
        for k in (-1, 1):
            p.add(tube([(x + side * 0.05, y + 0.183 + k * 0.004, 0.078), (x + side * 0.112, y + 0.186 + k * 0.014, 0.06)], 0.0022, 5), "#9a6a4a", ao=0)
    p.add(egg(0.009, 0.007, 0.012, 10, 6).move(x, y + 0.184, 0.084), "#ff8f4a", ao=0, crease=180)
    p.add(ring(0.067, 0.018, 28, 10).scale(1, 1, 0.92).move(x, y + 0.133, 0.002), "#ff7d6b", ao=0)
    p.add(box(0.034, 0.075, 0.014, 0.006, 1).turn(z=8).move(x + 0.045, y + 0.055, 0.084), "#ff7d6b", ao=0)


def drifts(p):
    """Snow the wind left along the railing and in the corners."""
    rng = np.random.default_rng(9)
    for i in range(15):
        x = (i + 0.5) / 15 * WIDE - WIDE / 2
        corner = abs(x) / (WIDE / 2)
        p.add(egg(0.17 + 0.05 * rng.random(), 0.035 + 0.09 * corner ** 5 + 0.015 * rng.random(), 0.1 + 0.16 * corner ** 4, 16, 9).move(x, 0.004, 0.1), SNOW, ao=0.25, crease=180)
    for x, z, r in ((-1.2, 0.62, 0.1), (0.34, 0.46, 0.12), (0.5, 0.54, 0.07), (1.22, 0.75, 0.13), (1.36, 0.6, 0.09), (-1.38, 0.86, 0.08)):
        p.add(egg(r, 0.012, r * 0.62, 18, 6).move(x, 0.002, z), SNOW, ao=0, crease=180)


def fallen_leaves(p):
    rng = np.random.default_rng(12)
    tones = ("#f08a3c", "#ffc24d", "#d95f55", "#c98a3f", "#f6a94a")
    for i in range(70):
        heap = i < 34
        x = 1.28 + 0.15 * rng.normal() if heap else (rng.random() - 0.5) * 3.0
        z = 0.24 + 0.08 * rng.normal() if heap else 0.15 + 0.7 * rng.random() ** 1.6
        y = 0.01 + (0.1 * rng.random() * max(0, 1 - abs(x - 1.28) / 0.26) if heap else 0)
        size = 0.034 + 0.016 * rng.random()
        p.add(egg(size * 0.62, size, 0.005, 8, 5, 0.4).turn(x=90 + (rng.random() - 0.5) * 40).turn(y=360 * rng.random()).move(min(x, 1.55), y, max(z, 0.1)), tones[i % 5], ao=0, crease=180)


def cat_lantern(p, x, y):
    """A pumpkin with ears and a face that shines."""
    p.pivot("glow", x, y + 0.09, 0.1)
    for k in range(10):
        a = k * math.pi / 5
        p.add(egg(0.052, 0.082, 0.052, 14, 9).move(x + 0.052 * math.cos(a), y + 0.08, 0.05 * math.sin(a)), ("#e67a2a", "#ff9f48"), ao=0.35, crease=180)
    p.add(tube([(x, y + 0.15, 0), (x + 0.006, y + 0.185, 0), (x + 0.022, y + 0.2, 0)], 0.011, 8), "#8a9a55", ao=0)
    for side in (-1, 1):
        p.add(egg(0.032, 0.052, 0.022, 12, 8, 0.2).turn(z=-side * 24).move(x + side * 0.062, y + 0.16, 0), "#ff9f48", ao=0, crease=180)
        p.add(egg(0.0165, 0.02, 0.008, 12, 8).turn(y=side * 24).move(x + side * 0.038, y + 0.098, 0.098), "#ffe27a", True, node="glow", ao=0, crease=180)
        p.add(tube([(x, y + 0.062, 0.106), (x + side * 0.014, y + 0.052, 0.105), (x + side * 0.03, y + 0.06, 0.101)], 0.005, 6), "#ffe27a", node="glow", ao=0)
    p.add(egg(0.009, 0.007, 0.006, 10, 6).move(x, y + 0.074, 0.105), "#ffe27a", True, node="glow", ao=0, crease=180)

def pinwheel(p, x, y):
    """Turns in the wind: the game spins every node called drum."""
    p.add(tube([(x, y - 0.03, 0), (x, y + 0.24, 0)], 0.009, 8), MILK, ao=0)
    p.pivot("drum", x, y + 0.23, 0.02)
    for i, tone in enumerate(("#ff8f9c", "#ffd05a", "#7fd0a8", "#8fb8f0", "#c3a5ee", "#ffab6b")):
        sail = egg(0.034, 0.055, 0.011, 16, 10, 0.55).turn(y=28).move(0.016, 0.062, 0.004)
        p.add(sail.turn(z=i * 60).move(x, y + 0.23, 0.022), tone, node="drum", ao=0, crease=180)
    p.add(egg(0.017, 0.017, 0.012, 14, 8).move(x, y + 0.23, 0.038), "#fffaf2", True, node="drum", ao=0, crease=180)


def railing(season="summer"):
    p = Prop("railing" if season == "summer" else f"railing-{season}", wall=True)
    p.add(box(WIDE, 0.07, 0.11, 0.03, 2).move(0, 0.86, 0), WOOD)
    p.add(box(WIDE, 0.06, 0.07, 0.02, 1).move(0, 0.08, 0), MILK)
    for i in range(-2, 3):
        x = i * WIDE / 4 * 0.985
        p.add(box(0.09, 0.88, 0.09, 0.03, 1).move(x, 0, 0), MILK)
        p.add(egg(0.06, 0.06, 0.06, 14, 10).move(x, 0.965, 0), MILK, True, ao=0)
    if season == "winter":
        snow_on_rail(p, [i * WIDE / 4 * 0.985 for i in range(-2, 3)])
        snow_cat(p, 0.32, 0.95)
        drifts(p)
    if season == "summer":
        pinwheel(p, 0.32, 0.928)
    if season == "autumn":
        cat_lantern(p, 0.32, 0.928)
        fallen_leaves(p)
    n = 20
    for i in range(n):
        x = (i + 0.5) / n * WIDE - WIDE / 2
        if min(abs(x - k * WIDE / 4 * 0.985) for k in range(-2, 3)) < 0.07:
            continue
        p.add(lathe([(0, 0.12), (0.018, 0.12), (0.018, 0.3), (0.034, 0.42, 0.03), (0.018, 0.56), (0.018, 0.87), (0, 0.87)], 8, 1).move(x, 0, 0), MILK)
    # Boxes of flowers hang on the rail.
    for cx, tones in ((-0.95, ("#ff8f9c", "#ffc1cc")), (1.0, ("#b9a4e6", "#fff3d8"))):
        p.add(slab(0.72, 0.17, 0.18, 0.05, 0.02, 4, 2).move(cx, 0.69, 0.14), "#7fc8bd")
        if season != "summer":
            (winter_box if season == "winter" else autumn_box)(p, cx)
            continue
        rng = np.random.default_rng(int(cx * 10 + 20))
        for i in range(9):
            x = cx - 0.31 + i * 0.0775
            p.add(egg(0.07, 0.06, 0.065, 9, 6).move(x, 0.88 + 0.02 * rng.random(), 0.14 + 0.04 * (rng.random() - 0.5)), (LEAF, LEAF_LIGHT), ao=0.4, crease=180)
        for i in range(6):
            flower(p, cx - 0.28 + i * 0.112, 0.925 + 0.035 * rng.random(), 0.2 + 0.03 * rng.random(), 0.042, tones[i % 2])
    return p


def awning():
    """Striped cloth on the wall above. y = 0 is the lower edge of its scalloped front."""
    p = Prop("awning", floor=False)
    stripes = 10
    w = WIDE / stripes
    for i in range(stripes):
        x = -WIDE / 2 + (i + 0.5) * w
        color = "#ff9f8d" if i % 2 else "#fff6ea"
        top = Shape([(x - w / 2, 0.62, -0.5), (x + w / 2, 0.62, -0.5), (x + w / 2, 0.17, 0.3), (x - w / 2, 0.17, 0.3)], [(0, 3, 2, 1), (0, 1, 2, 3)])
        p.add(top, color, ao=0, edge=0)
        a = np.linspace(0, math.pi, 9)
        edge = np.concatenate([np.array([[w / 2, 0.16], [-w / 2, 0.16]]), np.stack([-w / 2 * np.cos(a), 0.075 - 0.075 * np.sin(a)], -1)])
        p.add(badge(edge[::-1], 0.012, 0.003, back=True).move(x, 0.01, 0.3), color, ao=0)
    p.add(tube([(-WIDE / 2, 0.175, 0.3), (WIDE / 2, 0.175, 0.3)], 0.02, 10), WOOD, ao=0)
    return p


def plant_bench():
    p = Prop("plant-bench")
    for z in (-0.1, 0.1):
        p.add(slab(1.62, 0.045, 0.18, 0.05, 0.015, 4, 2).move(0, 0.55, z), WOOD)
    for x in (-0.66, 0.66):
        for z in (-0.12, 0.12):
            p.add(tube([(x, 0.55, z), (x * 1.06, 0.0, z * 1.2)], 0.026, 9), WOOD_DEEP)
        p.add(box(0.05, 0.05, 0.28, 0.015, 1).move(x, 0.49, 0), WOOD_DEEP)
    p.add(box(1.3, 0.04, 0.05, 0.015, 1).move(0, 0.27, 0), WOOD_DEEP)
    # A crate with bulbs and little tools below.
    p.add(slab(0.4, 0.15, 0.24, 0.03, 0.012, 3, 1).move(-0.34, 0.0, 0.02), HONEY_LIGHT)
    for i in range(5):
        p.add(egg(0.04, 0.045, 0.04, 9, 7, 0.6).move(-0.48 + i * 0.07, 0.16, 0.02 + 0.03 * (i % 2)), ["#e9b7a0", "#c9a2d6"][i % 2], crease=180)
    return p


def pot(name, tone, rim):
    """Stands on y = 0; the soil is at y = 0.2."""
    p = Prop(name)
    b = p.add(lathe([(0, 0), (0.115, 0, 0.02), (0.158, 0.17, 0.015), (0.178, 0.175, 0.01), (0.178, 0.232, 0.014), (0.15, 0.232, 0.008), (0.146, 0.19), (0, 0.19)], 28, 2), tone, True)
    face = Prop("face")
    cat_face(face, 0, 0.1, 0, 0.21, sleepy=True)
    for q in face.parts:
        p.add(stick(q["s"], b), q["c"][0], ao=0)
    p.add(lathe([(0.152, 0.176), (0.181, 0.176, 0.006), (0.181, 0.23, 0.012), (0.152, 0.23, 0.006)], 28, 2), rim, True, ao=0.3)
    p.add(lathe([(0, 0.19), (0.146, 0.192), (0.08, 0.212), (0, 0.216)], 18, 1).warp(lambda x, y, z: (x, y + 0.005 * np.sin(x * 70) * np.cos(z * 65), z)), SOIL, crease=180)
    return p


def sprout():
    p = Prop("sprout", floor=False)
    p.add(tube(spline([(0, 0, 0), (0.004, 0.05, 0), (0, 0.1, 0.004)], 3), 0.009, 7), LEAF_LIGHT)
    for s in (-1, 1):
        p.add(egg(0.05, 0.012, 0.03, 12, 7).move(0.045, 0, 0).turn(z=24).turn(y=0 if s > 0 else 180).move(0, 0.098, 0), (LEAF, LEAF_LIGHT), ao=0, crease=180)
    return p


def grass():
    """Cat grass: a thick tuft of blades."""
    p = Prop("grass", floor=False)
    rng = np.random.default_rng(4)
    for i in range(38):
        r = 0.115 * math.sqrt((i + 0.5) / 38)
        a = i * 2.4
        ln = 0.3 + 0.13 * rng.random() - r * 0.5
        blade = leaf_shape(ln, 0.011, 0.25 + r * 4, 5, 0.004).turn(y=math.degrees(-a) + 90).move(r * math.cos(a), 0, r * math.sin(a))
        p.add(blade, lambda v, c=rgb(["#7cc36f", "#93d47e", "#68b368"][i % 3]), c2=rgb("#c4ec9f"): c + (c2 - c) * np.clip(v[:, 1:2] / 0.4, 0, 1), ao=0.6, edge=0, crease=180)
    p.pivot("bloom", 0, 0.3, 0)
    for i in range(7):
        a = i * 2.4
        x, z = 0.07 * math.cos(a), 0.07 * math.sin(a)
        p.add(tube([(x, 0.1, z), (x * 1.5, 0.44, z * 1.5)], 0.005, 5), "#b9dc8a", node="bloom", ao=0)
        for k in range(4):
            p.add(egg(0.014, 0.024, 0.014, 7, 5).move(x * 1.5 + (0.011 if k % 2 else -0.011), 0.43 + k * 0.022, z * 1.5), "#f0dc8c", node="bloom", ao=0, crease=180)
    return p


def catnip():
    p = Prop("catnip", floor=False)
    rng = np.random.default_rng(8)
    tips = []
    for i in range(8):
        a = i * 2.4
        r = 0.02 + 0.085 * (i / 8)
        h = 0.33 - 0.09 * (i / 8)
        top = (r * 2.0 * math.cos(a), h, r * 2.0 * math.sin(a))
        p.add(tube([(r * 0.6 * math.cos(a), 0, r * 0.6 * math.sin(a)), top], 0.008, 6), LEAF, ao=0.5)
        tips.append(top)
        for k in range(4):
            t = 0.3 + k * 0.22
            for s in (0, 180):
                lf = egg(0.048 - k * 0.005, 0.009, 0.034 - k * 0.004, 7, 4).move(0.046 - k * 0.004, 0, 0).turn(z=18).turn(y=s + k * 90 + i * 30)
                p.add(lf.move(top[0] * t * 0.9, h * t, top[2] * t * 0.9), ["#86c79a", "#9ad7a8", "#79bb92"][(i + k) % 3], ao=0.5, crease=180)
    p.pivot("bloom", 0, 0.3, 0)
    for x, y, z in tips:
        for k in range(5):
            ring_ = 0.024 - k * 0.004
            for j in range(4):
                a = j * math.pi / 2 + k * 0.7
                p.add(egg(0.015, 0.017, 0.015, 5, 4).move(x + ring_ * math.cos(a), y + 0.012 + k * 0.024, z + ring_ * math.sin(a)), ["#a98be0", "#c2a8f0"][(j + k) % 2], node="bloom", ao=0, crease=180)
    return p


def sunflower():
    p = Prop("sunflower", floor=False)
    p.add(tube(spline([(0, 0, 0), (0.012, 0.2, -0.005), (0, 0.42, 0.0), (0.0, 0.52, 0.02)], 4), 0.014, 9), LEAF)
    for y, s, a in ((0.12, 0.085, 20), (0.2, 0.09, 200), (0.3, 0.075, 320), (0.36, 0.065, 130)):
        p.add(egg(s, 0.011, s * 0.62, 14, 8).move(s * 0.95, 0, 0).turn(z=14).turn(y=a).move(0.006, y, 0), (LEAF, LEAF_LIGHT), ao=0.4, crease=180)
    p.add(egg(0.05, 0.05, 0.035, 12, 8).turn(x=-12).move(0, 0.545, 0.02), LEAF_LIGHT, ao=0, crease=180)
    p.pivot("bloom", 0, 0.55, 0.03)
    for row, (n, r, ln, tone) in enumerate(((15, 0.085, 0.085, "#ffc23d"), (13, 0.075, 0.07, "#ffd766"))):
        for i in range(n):
            a = (i + row * 0.5) * 360 / n
            p.add(egg(0.024, ln * 0.62, 0.009, 8, 6, 0.6).move(0, r + ln * 0.35, 0).turn(z=a).turn(x=-12).move(0, 0.55, 0.045 + row * 0.01), tone, node="bloom", ao=0, crease=180)
    p.add(egg(0.088, 0.088, 0.034, 18, 12).turn(x=-12).move(0, 0.55, 0.06), ("#8a5536", "#a36b42"), node="bloom", ao=0, crease=180)
    face = Prop("face")
    cat_face(face, 0, 0, 0, 0.13, "#4c2c1c", sleepy=True)
    for q in face.parts:
        p.add(q["s"].turn(x=-12).move(0, 0.552, 0.097), q["c"][0] if len(q["c"]) else DARK, node="bloom", ao=0)
    return p


def thyme():
    """A low cushion of tiny leaves; in bloom it is full of pink dots."""
    p = Prop("thyme", floor=False)
    p.pivot("bloom", 0, 0.15, 0)
    for i in range(19):
        r = 0.145 * math.sqrt((i + 0.5) / 19)
        a = i * 2.4
        h = 0.27 - 4.6 * r * r
        x, z = r * math.cos(a), r * math.sin(a)
        p.add(tube([(x * 0.35, 0, z * 0.35), (x * 0.8, h * 0.6, z * 0.8), (x, h, z)], 0.005, 5), "#8a9a62", ao=0.6)
        for k in range(5):
            t = 0.4 + k * 0.15
            for s in (0, 180):
                lf = egg(0.023, 0.008, 0.016, 6, 3).move(0.021, 0, 0).turn(z=26).turn(y=s + k * 90 + i * 40)
                p.add(lf.move(x * (0.35 + 0.65 * t), h * t, z * (0.35 + 0.65 * t)), ["#7fb488", "#98c898", "#6ea67e"][(i + k) % 3], ao=0.5, crease=180)
        for k in range(3):
            b = k * 2.1 + i
            p.add(egg(0.0145, 0.0135, 0.0145, 6, 4).move(x + 0.013 * math.cos(b), h + 0.008 + 0.007 * k, z + 0.013 * math.sin(b)), ["#ff9ec4", "#ffc3dc", "#f582b4"][k], node="bloom", ao=0, crease=180)
    return p


def rose():
    """Three roses on a little bush."""
    p = Prop("rose", floor=False)
    p.pivot("bloom", 0, 0.35, 0)
    for (x, y, z), r, tones in (((0.0, 0.43, 0.03), 0.072, ("#ff7f9d", "#ff9db4", "#ffbccb")), ((-0.105, 0.31, 0.05), 0.056, ("#ff92a8", "#ffaebf", "#ffcbd6")), ((0.11, 0.33, 0.0), 0.058, ("#f76d90", "#ff8fa9", "#ffb1c3"))):
        p.add(tube(spline([(0, 0, 0), (x * 0.45, y * 0.5, z * 0.2), (x, y, z)], 4), 0.0095, 8), LEAF, ao=0.5)
        for k in range(4):
            t = 0.3 + k * 0.17
            p.add(egg(0.05, 0.009, 0.03, 10, 6).move(0.05, 0, 0).turn(z=20).turn(y=k * 115 + x * 900).move(x * t, y * t, z * t), (LEAF, LEAF_LIGHT), ao=0.5, crease=180)
        p.add(egg(r * 0.5, r * 0.5, r * 0.5, 12, 8).move(x, y + r * 0.1, z), LEAF_LIGHT, ao=0, crease=180)
        # From the bud outwards, each ring of petals opens wider.
        p.add(egg(r * 0.4, r * 0.55, r * 0.4, 12, 8).move(x, y + r * 0.62, z), tones[0], node="bloom", ao=0, crease=180)
        for ring_, (n, out, lean, up) in enumerate(((3, 0.26, 8, 0.56), (5, 0.48, 24, 0.46), (6, 0.72, 46, 0.3))):
            for i in range(n):
                petal = egg(r * 0.46, r * 0.5, r * 0.1, 10, 7).turn(x=lean).move(0, r * up, r * out).turn(y=i * 360 / n + ring_ * 31)
                p.add(petal.move(x, y + r * 0.1, z), tones[min(2, ring_)], node="bloom", ao=0.4, crease=180)
    return p


def dandelion():
    """Leaves on the ground and three clocks of fluff."""
    p = Prop("dandelion", floor=False)
    for i in range(11):
        p.add(leaf_shape(0.17 + 0.03 * (i % 3), 0.026, 1.0, 6, 0.006).turn(y=i * 360 / 11 + 9 * (i % 2)).move(0.03 * math.sin(i * 0.571), 0, 0.03 * math.cos(i * 0.571)), ["#7cc36f", "#68b368", "#93d47e"][i % 3], ao=0.5, edge=0, crease=180)
    p.pivot("bloom", 0, 0.4, 0)
    for (x, y, z), r in (((0.005, 0.46, 0.0), 0.088), ((-0.105, 0.33, 0.03), 0.066), ((0.11, 0.3, 0.04), 0.06)):
        p.add(tube(spline([(0, 0, 0), (x * 0.3, y * 0.5, z * 0.3), (x, y, z)], 4), 0.008, 7), "#b9d58c", ao=0.4)
        p.add(egg(0.017, 0.017, 0.017, 10, 7).move(x, y, z), "#a98a5c", ao=0, crease=180)
        n = 64
        for i in range(n):
            up = 1 - 2 * (i + 0.5) / n
            a = i * 2.39996
            flat = math.sqrt(1 - up * up)
            d = np.array([flat * math.cos(a), up, flat * math.sin(a)])
            tip = np.array([x, y, z]) + d * r
            p.add(tube([tuple(np.array([x, y, z]) + d * 0.014), tuple(tip)], 0.0012, 3, False), "#f0ead8", node="bloom", ao=0)
            p.add(egg(0.0125, 0.0125, 0.0125, 5, 4).move(*tip), ["#ffffff", "#f6f3ff"][i % 2], node="bloom", ao=0, crease=180)
    return p


def buttonbush():
    """A little tree with buttons for fruit."""
    p = Prop("buttonbush", floor=False)
    p.add(tube(spline([(0, 0, 0), (0.014, 0.12, 0), (-0.006, 0.25, 0)], 4), lambda t: 0.021 - 0.007 * t, 10), "#b98257", ao=0.6)
    crown = ((0.0, 0.4, 0.0, 0.115), (-0.1, 0.31, 0.01, 0.088), (0.1, 0.315, 0.0, 0.09), (0.0, 0.3, 0.07, 0.085), (0.0, 0.31, -0.07, 0.08))
    for x, y, z, r in crown:
        p.add(egg(r, r * 0.95, r, 26, 18).move(x, y, z), ("#6fb07a", "#a5d68f"), ao=0.7, crease=180)
    p.pivot("bloom", 0, 0.34, 0.1)
    # On the round parts of the crown: which one, how far to the side and how far up.
    for at, side, up, tone, hole in ((0, -14, 20, "#ff8f7d", "#b9503f"), (0, 42, 34, "#8fc4ee", "#3f78a5"), (1, -42, 12, "#ffcb5c", "#b57a1d"), (2, 40, 10, "#7fc8bd", "#3f837a"), (3, -20, -4, "#b79af0", "#6f54ab"), (3, 34, 2, "#ff9fb9", "#b5506f")):
        x, y, z, r = crown[at]
        a, e = math.radians(side), math.radians(up)
        spot = (x + r * math.sin(a) * math.cos(e), y + r * 0.95 * math.sin(e), z + r * math.cos(a) * math.cos(e))
        parts = [(lathe([(0, 0), (0.032, 0, 0.005), (0.032, 0.012, 0.006), (0.0235, 0.012, 0.003), (0.022, 0.0075), (0, 0.0075)], 20, 2).turn(x=90), tone)]
        parts += [(egg(0.0045, 0.0045, 0.002, 8, 5).move(sx * 0.0085, sy * 0.0085, 0.0082), hole) for sx in (-1, 1) for sy in (-1, 1)]
        for shape, color in parts:
            p.add(shape.turn(x=-up).turn(y=side).move(*spot), color, color == tone, node="bloom", ao=0, crease=60)
    return p


def balloonia():
    """Balloons that grow on curly stalks."""
    p = Prop("balloonia", floor=False)
    for i in range(7):
        p.add(egg(0.06, 0.011, 0.042, 12, 7).move(0.066, 0, 0).turn(z=20 + 8 * (i % 2)).turn(y=i * 360 / 7).move(0, 0.03 + 0.02 * (i % 2), 0), (LEAF, "#b5e0a0"), ao=0.5, crease=180)
    p.pivot("bloom", 0, 0.4, 0)
    for (x, y, z), r, tone, light in (((0.005, 0.44, 0.0), 0.082, "#ff8577", "#ffc0b4"), ((-0.112, 0.33, 0.035), 0.068, "#ffc94f", "#ffe8a8"), ((0.115, 0.315, 0.03), 0.068, "#76bff0", "#c2e5ff")):
        curl = [(x * t + 0.013 * math.sin(t * 15) * (1 - t * 0.4), y * t * 0.94, z * t + 0.013 * math.cos(t * 15) * (1 - t * 0.4) - 0.013 * (1 - t)) for t in np.linspace(0, 1, 9)]
        p.add(tube(spline(curl, 3), 0.0065, 7), "#8fca7c", ao=0.4)
        tx, ty, tz = curl[-1]
        # A bud until it is blown up.
        p.add(egg(0.02, 0.026, 0.02, 12, 8).move(tx, ty + 0.012, tz), "#a5d68f", ao=0, crease=180)
        p.add(lathe([(0, 0), (0.016, 0, 0.003), (0.006, 0.016)], 12, 1).move(tx, ty + 0.026, tz), tone, True, node="bloom", ao=0)
        p.add(egg(r, r * 1.16, r, 24, 18).warp(lambda a, b, c, r=r: (a * (1 + 0.16 * b / r), b, c * (1 + 0.16 * b / r))).move(tx, ty + 0.036 + r * 1.14, tz), (tone, light), True, node="bloom", ao=0, crease=180)
    return p


def starflower():
    """Stars on dark stalks. It opens for those who catch falling ones."""
    p = Prop("starflower", floor=False)
    for i in range(9):
        p.add(leaf_shape(0.21 + 0.04 * (i % 3), 0.02, 0.75, 6, 0.005).turn(y=i * 40).move(0.02 * math.sin(i * 0.7), 0, 0.02 * math.cos(i * 0.7)), ["#5f9fa0", "#74b5ae", "#528f98"][i % 3], ao=0.5, edge=0, crease=180)
    p.pivot("bloom", 0, 0.4, 0.02)
    for (x, y, z), size, tone, core, roll in (((0.0, 0.5, 0.02), 0.175, "#ffd65c", "#fff3bd", 6), ((-0.112, 0.36, 0.05), 0.135, "#ffc0dc", "#fff0f6", -16), ((0.115, 0.375, 0.04), 0.14, "#a9d3ff", "#f0f8ff", 18)):
        p.add(tube(spline([(0, 0, 0), (x * 0.3, y * 0.5, -0.01), (x, y, z)], 4), 0.0085, 7), "#5f9fa0", ao=0.4)
        p.add(egg(0.021, 0.024, 0.018, 12, 8).move(x, y, z), "#8fc4bd", ao=0, crease=180)
        p.add(badge(smooth(star(size, 5, 0.56), 2), 0.03, 0.012, 0.012).turn(z=roll).turn(x=-10).move(x, y, z + 0.018), (tone, core), True, node="bloom", ao=0, crease=180)
    return p


def hammock():
    """A cat's hammock in a wooden frame; the cloth's middle is at y = 0.3."""
    p = Prop("hammock")
    for s in (-1, 1):
        p.add(tube([(s * 0.47, 0.0, -0.26), (s * 0.4, 0.52, 0), (s * 0.47, 0.0, 0.26)], 0.024, 9), WOOD)
        p.add(egg(0.035, 0.035, 0.035, 12, 9).move(s * 0.4, 0.535, 0), HONEY, True)
    p.add(tube([(-0.43, 0.2, 0.17), (0.43, 0.2, 0.17)], 0.016, 8), WOOD_DEEP)
    p.add(tube([(-0.43, 0.2, -0.17), (0.43, 0.2, -0.17)], 0.016, 8), WOOD_DEEP)
    nx, nz = 18, 8
    verts = []
    for i in range(nx + 1):
        u = i / nx * 2 - 1
        for j in range(nz + 1):
            w = j / nz * 2 - 1
            narrow = 0.06 + 0.2 * math.sqrt(max(0, 1 - u ** 4))
            verts.append((u * 0.39, 0.5 - 0.22 * math.sqrt(max(0, 1 - u * u)) + 0.085 * w * w * (1 - u * u), w * narrow))
    quads = [(i * (nz + 1) + j, i * (nz + 1) + j + 1, (i + 1) * (nz + 1) + j + 1, (i + 1) * (nz + 1) + j) for i in range(nx) for j in range(nz)]
    v = np.array(verts)
    tone = faces(lambda c: pick((np.floor((c[:, 0] + 2) / 0.087) % 2).astype(bool), "#7fc8bd", "#fff6ea"))
    p.add(Shape(v, quads), tone, ao=0.4, edge=0, crease=180)
    p.add(Shape(v - (0, 0.012, 0), [q[::-1] for q in quads]), tone, ao=0.4, edge=0, crease=180)
    return p


def watering_can():
    p = Prop("watering-can")
    b = p.add(lathe([(0, 0), (0.115, 0, 0.02), (0.1, 0.17, 0.02), (0.085, 0.18, 0.01), (0.08, 0.165), (0, 0.16)], 28, 3), "#7fc8bd", True)
    p.add(tube(spline([(0.09, 0.05, 0), (0.16, 0.09, 0), (0.22, 0.18, 0), (0.245, 0.215, 0)], 4), lambda t: 0.03 - 0.013 * t, 10), "#7fc8bd", True)
    p.add(lathe([(0, 0), (0.02, 0), (0.048, 0.035, 0.006), (0.044, 0.044, 0.006), (0, 0.05)], 18, 2).turn(z=-50).move(0.24, 0.21, 0), HONEY, True)
    p.add(tube(spline([(-0.1, 0.05, 0), (-0.185, 0.08, 0), (-0.19, 0.17, 0), (-0.09, 0.215, 0), (0.06, 0.2, 0), (0.075, 0.175, 0)], 4), 0.015, 9), HONEY, True)
    p.add(stick(badge(heart(0.085), 0.012, 0.006).move(-0.005, 0.085, 0.12), b), CORAL, True, ao=0)
    return p


def bubble_bottle():
    """Soap bubbles: a bottle, its wand and three bubbles."""
    p = Prop("icon-bubble-bottle")
    b = p.add(lathe([(0, 0), (0.07, 0, 0.018), (0.07, 0.14, 0.03), (0.04, 0.175, 0.01), (0.04, 0.2, 0.005), (0, 0.2)], 26, 3), "#ff9fb4", True)
    p.add(stick(badge(star(0.085), 0.012, 0.006).move(0, 0.075, 0.075), b), HONEY, True, ao=0)
    p.add(tube([(0, 0.18, 0), (0.05, 0.31, 0)], 0.01, 7), "#8f7fd0", True)
    p.add(ring(0.042, 0.011, 22, 8).turn(x=90).move(0.068, 0.355, 0), "#8f7fd0", True)
    for x, y, r, c in ((-0.085, 0.3, 0.05, "#d3efff"), (-0.03, 0.41, 0.034, "#ffe0f0"), (-0.14, 0.4, 0.024, "#e5ddff")):
        p.add(egg(r, r, r, 18, 12).move(x, y, 0), (c, "#ffffff"), True, ao=0)
    return p


def robin():
    """Looks towards +z. The wings are nodes with their hinges at the shoulders."""
    p = Prop("robin", floor=False)
    back, breast, belly = rgb("#9c7a62"), rgb("#ff7f42"), rgb("#fff4e2")

    def plumage(v):
        near = np.linalg.norm((v - (0, 0.108, 0.062)) / (0.05, 0.062, 0.062), axis=1)
        red = np.clip((1.12 - near) / 0.16, 0, 1)[:, None]
        low = np.clip((0.062 + v[:, 2] * 0.22 - v[:, 1]) / 0.016, 0, 1)[:, None]
        c = back * (1 - low) + belly * low
        return c * (1 - red) + breast * red

    p.add(egg(0.064, 0.058, 0.078, 26, 18).turn(x=-12).move(0, 0.072, -0.004), plumage, crease=180, ao=0.4)
    p.add(egg(0.053, 0.05, 0.05, 26, 18).move(0, 0.132, 0.028), plumage, crease=180, ao=0.4)
    for side in (-1, 1):
        p.add(egg(0.0105, 0.0125, 0.007, 12, 8).turn(y=side * 34).move(side * 0.0325, 0.141, 0.066), "#26150f", True, ao=0, crease=180)
        p.add(egg(0.0036, 0.0036, 0.003, 8, 5).move(side * 0.0325 + 0.001, 0.146, 0.0725), "#ffffff", True, ao=0, crease=180)
        p.pivot(f"wing{side}", side * 0.056, 0.098, 0.016)
        p.add(egg(0.012, 0.03, 0.056, 14, 10).turn(x=14, y=side * 10).move(side * 0.061, 0.08, -0.022), ("#7f604b", "#a5826a"), node=f"wing{side}", crease=180, ao=0.2)
        p.add(egg(0.007, 0.018, 0.045, 10, 7).turn(x=18, y=side * 8).move(side * 0.063, 0.07, -0.052), "#6f523f", node=f"wing{side}", crease=180, ao=0.2)
        p.add(tube([(side * 0.02, 0.03, 0.004), (side * 0.021, 0.004, 0.008)], 0.0032, 6), "#c9803f", ao=0)
        for toe in (-1, 0, 1):
            p.add(tube([(side * 0.021, 0.003, 0.006), (side * 0.021 + toe * 0.009, 0.002, 0.022)], 0.0026, 5), "#c9803f", ao=0)
    p.add(egg(0.0095, 0.0075, 0.02, 10, 8).move(0, 0.131, 0.081), "#5d4030", True, ao=0, crease=180)
    p.add(egg(0.02, 0.0065, 0.052, 12, 8).turn(x=22).move(0, 0.078, -0.102), "#7f604b", crease=180, ao=0.3)
    return p


PROPS = {
    "robin": robin,
    "railing": railing, "railing-winter": lambda: railing("winter"), "railing-autumn": lambda: railing("autumn"), "awning": awning, "plant-bench": plant_bench,
    "pot-coral": lambda: pot("pot-coral", CORAL_LIGHT, CORAL), "pot-mint": lambda: pot("pot-mint", "#bfe7da", MINT_DEEP), "pot-honey": lambda: pot("pot-honey", "#ffe0a3", HONEY),
    "sprout": sprout, "grass": grass, "catnip": catnip, "sunflower": sunflower,
    "thyme": thyme, "rose": rose, "dandelion": dandelion, "buttonbush": buttonbush, "balloonia": balloonia, "starflower": starflower,
    "hammock": hammock, "watering-can": watering_can, "icon-bubble-bottle": bubble_bottle,
}
