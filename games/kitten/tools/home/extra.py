"""Food for the bowl, mess to clean, softer versions of the first room's furniture and variants for the shop."""
import math
import random

import numpy as np

from bedroom import bed_model
from kit import *  # noqa: F403
from kitchen import kibble
from living import CORAL_SET, cat_tree_model, couch, plush, rope_post, platform, sofa_model

R = 0.128  # Fits inside `bowl`; same origin, so it can be parented to the bowl directly.


def food_dry():
    p = Prop("food-dry")
    p.add(lathe([(0, 0.06), (0.12, 0.075), (0.08, 0.108, 0.04), (0, 0.112)], 14, 1), "#b87745")
    rng = random.Random(2)
    spots = [(0.11 * math.sqrt((i + 0.5) / 22) * math.cos(i * 2.4), 0.116 - 0.0007 * i + rng.random() * 0.008, 0.11 * math.sqrt((i + 0.5) / 22) * math.sin(i * 2.4)) for i in range(22)]
    kibble(p, spots, 0.03)
    return p


def mound(p, color, height=0.12, seed=0.0):
    s = lathe([(0, 0.055), (R - 0.012, 0.072), (0.1, height - 0.015, 0.03), (0.04, height), (0, height)], 18, 2)
    p.add(s.warp(lambda x, y, z: (x, y + (y > 0.08) * 0.006 * np.sin(x * 75 + seed) * np.cos(z * 70), z)), color, crease=180)


def food_wet():
    p = Prop("food-wet")
    mound(p, "#d98a78")
    for i in range(7):
        s = brick(0.036, 0.026, 0.032, 0.008).turn(x=12, y=i * 51, z=8)
        p.add(s.move(0.07 * math.cos(i * 2.4) * (i / 6) ** 0.5, 0.108, 0.07 * math.sin(i * 2.4) * (i / 6) ** 0.5), ["#e6a08c", "#c97563", "#f0b49a"][i % 3])
    for x, z in ((0.03, 0.05), (-0.05, 0.03), (0.0, -0.05)):
        p.add(egg(0.011, n=7, m=5).move(x, 0.132, z), LEAF, True)
    return p


def food_fish():
    p = Prop("food-fish")
    mound(p, "#fff1da", 0.105)
    body = egg(0.115, 0.034, 0.05, 14, 8).warp(lambda x, y, z: (x, y, z * (1 - 0.4 * np.clip(x / 0.1, 0, 1)))).turn(z=6).move(-0.025, 0.128, 0)
    p.add(body, lambda v: np.where((np.abs(v[:, 2]) > 0.036)[:, None], rgb("#eaf6fa"), rgb(SKY_DEEP)), True, crease=180)
    tail = smooth([(0, 0.02), (0.06, 0.06), (0.07, 0.03), (0.05, 0), (0.07, -0.03), (0.06, -0.06), (0, -0.02)], 1)
    p.add(badge(tail, 0.014, 0.006, back=True).turn(x=-90, z=10).move(0.075, 0.13, 0), CORAL)
    p.add(egg(0.012, 0.007, 0.012, 8, 4).move(-0.1, 0.139, 0.024), "#ffffff", True, ao=0)
    p.add(egg(0.0065, 0.004, 0.0065, 7, 4).move(-0.101, 0.145, 0.026), DARK, True, ao=0)
    return p


def food_spoiled():
    p = Prop("food-spoiled")
    mound(p, "#a3ab6a", 0.112, 2)
    for i in range(8):
        a, r = i * 2.4, 0.085 * math.sqrt((i + 0.5) / 8)
        p.add(egg(0.022 - 0.0015 * i, 0.008, 0.02 - 0.0015 * i, 8, 4).move(r * math.cos(a), 0.113, r * math.sin(a)), ["#7f9a68", "#c7cf95", "#8b7f9e"][i % 3])
    p.pivot("flies", 0, 0.2, 0)
    for i in range(3):
        a = i * 2.1
        x, y, z = 0.09 * math.cos(a), 0.2 + 0.035 * i, 0.09 * math.sin(a)
        p.add(egg(0.011, 0.009, 0.013, 7, 5).move(x, y, z), DARK, True, "flies", ao=0)
        for s in (-1, 1):
            p.add(egg(0.011, 0.002, 0.006, 6, 4).turn(z=s * 30).move(x + s * 0.011, y + 0.009, z), "#e4eff5", True, "flies", ao=0)
    return p


def puddle():
    p = Prop("puddle")
    t = np.linspace(0, 2 * math.pi, 26, False)
    r = 0.13 * (1 + 0.16 * np.sin(t * 3 + 1) + 0.09 * np.sin(t * 5))
    p.add(badge(np.stack([r * 1.2 * np.cos(t), r * np.sin(t)], -1), 0.012, 0.009, dome=0.002, n_in=2).turn(x=-90), "#cfd98e", True, ao=0.3)
    for x, z, q in ((0.2, 0.07, 0.022), (-0.17, 0.12, 0.016), (0.03, 0.17, 0.013)):
        p.add(dome(q * 2.2, q * 2, 0.01, 10).turn(x=-90).move(x, 0, z), "#cfd98e", True, ao=0.3)
    for i in range(5):
        p.add(egg(0.012, 0.009, 0.012, 7, 4).move(0.08 * math.cos(i * 2.4), 0.012, 0.06 * math.sin(i * 2.4)), "#e0b98a")
    return p


def hairball():
    p = Prop("hairball")
    p.add(egg(0.05, 0.04, 0.062, 12, 8).warp(lambda x, y, z: tuple(q * (1 + 0.07 * np.sin(x * 110 + 1) * np.cos(z * 100)) for q in (x, y, z))).move(0, 0.037, 0), "#e09a5c", crease=180)
    for i, (tilt, spin) in enumerate(((20, 0), (-35, 60), (70, 25), (-70, 130), (5, 100))):
        loop = ring(1.0, 0.07, 18, 5).turn(z=tilt).turn(y=spin).scale(0.051, 0.041, 0.063).move(0, 0.037, 0)
        p.add(loop, "#f3c08b" if i % 2 else "#c67c40", crease=180)
    return p


def pet_bed(name, base, rim, cush):
    p = Prop(name)
    p.add(lathe([(0, 0), (0.41, 0, 0.04), (0.43, 0.08, 0.04), (0.36, 0.14), (0, 0.14)], 30, 2), base)
    roll = ring(0.335, 0.105, 34, 11).warp(lambda x, y, z: (x * (1 + 0.014 * np.cos(np.arctan2(z, x) * 10)), y * (1 - 0.35 * np.clip(z / 0.33, 0, 1) ** 2 * (np.abs(x) < 0.2)) + 0.16, z * (1 + 0.014 * np.cos(np.arctan2(z, x) * 10))))
    p.add(roll, rim)
    p.add(lathe([(0, 0.08), (0.27, 0.08, 0.03), (0.26, 0.17, 0.045), (0.1, 0.165), (0, 0.16)], 24, 3), cush)
    for side in (-1, 1):
        p.add(egg(0.075, 0.1, 0.05, 10, 7, 0.35).turn(z=-side * 20).move(side * 0.19, 0.275, -0.27), rim, crease=180)
        p.add(egg(0.042, 0.062, 0.02, 9, 6, 0.35).turn(z=-side * 20).move(side * 0.19, 0.27, -0.228), PINK, crease=180)
    p.add(paw(0.09, 0.012).move(0, 0.055, 0.418), CREAM)
    return p


def plant(dug=False):
    p = Prop("plant-dug" if dug else "plant")
    pot = p.add(lathe([(0, 0), (0.15, 0, 0.03), (0.215, 0.25, 0.02), (0.24, 0.26, 0.012), (0.24, 0.33, 0.018), (0.205, 0.33, 0.01), (0.2, 0.27), (0, 0.27)], 28, 2), CORAL_LIGHT, True)
    face = Prop("face")
    cat_face(face, 0, 0.145, 0, 0.3, sleepy=True)
    for q in face.parts:
        p.add(stick(q["s"], pot), q["c"][0], ao=0)
    p.add(lathe([(0, 0.26), (0.2, 0.262), (0.1, 0.285), (0, 0.29)], 18, 1).warp(lambda x, y, z: (x, y + 0.006 * np.sin(x * 60) * np.cos(z * 55), z)), "#9a6a4a", crease=180)
    leaves = 12 if not dug else 8
    for i in range(leaves):
        inner = i / leaves
        ln, bend = 0.62 + inner * 0.36, 0.62 - inner * 0.42
        verts, rows = [], 8
        for j in range(rows + 1):
            t = j / rows
            w = 0.014 + 0.085 * math.sin(min(1, max(0, (t - 0.16) / 0.84)) ** 0.85 * math.pi)
            a = t * (0.3 + bend * 1.5)
            y, z = ln * t * math.cos(a * 0.6), ln * t * math.sin(a * 0.62) + 0.02
            for s, lift in ((-1, 0.016), (0, 0), (1, 0.016)):
                verts.append((s * w, y + lift * math.sin(t * 3), z - abs(s) * 0.012))
        faces_ = []
        for j in range(rows):
            for k in range(2):
                q = (j * 3 + k, j * 3 + k + 1, j * 3 + k + 4, j * 3 + k + 3)
                faces_.append(q)
        front = Shape(verts, faces_)
        back = Shape(np.array(verts) - (0, 0, 0.004), [f[::-1] for f in faces_])
        tone = ["#7fbf7f", "#93cc88", "#6fb07a"][i % 3]
        grad = lambda v, c=rgb(tone), c2=rgb("#acd992"): c + (c2 - c) * np.clip((v[:, 1:2] - 0.3) / 0.75, 0, 1) ** 1.5
        for s in (front, back):
            if dug and i in (2, 5):
                # Bitten off and lying on the floor.
                s.scale(0.55).turn(x=80).turn(y=i * 45 - 120)
                s.warp(lambda x, y, z: (x - 0.1 * (i - 4), 0.012 + 0.12 * (y - y.min()), z + 0.2))
            else:
                s.turn(y=i * 137.5).move(0, 0.27, 0)
            p.add(s, grad, ao=0.8, edge=0, crease=180)
    if dug:
        rng = random.Random(1)
        for i in range(16):
            a = rng.uniform(-0.3, 2.2)
            d = rng.uniform(0.22, 0.45)
            q = rng.uniform(0.014, 0.034)
            p.add(egg(q * 1.2, q * 0.7, q, 7, 4).move(d * math.cos(a), q * 0.7, d * math.sin(a)), ["#9a6a4a", "#85573a"][i % 2], crease=180)
        p.add(egg(0.1, 0.02, 0.07, 10, 5).move(0.24, 0.016, 0.2), "#9a6a4a", crease=180)
    return p


def table():
    p = Prop("table")
    for x in (-0.23, 0.23):
        for z in (-0.12, 0.12):
            p.add(tube([(x * 1.12, 0.01, z * 1.15), (x * 0.95, 0.34, z * 0.95)], lambda t: 0.022 + 0.012 * t, 9), WOOD_DEEP)
    p.add(slab(0.8, 0.06, 0.5, 0.22, 0.028, 6, 3).move(0, 0.34, 0), WOOD)
    p.add(slab(0.5, 0.008, 0.3, 0.14, 0.003, 5, 1).move(0, 0.398, 0), CREAM)
    return p


def castle():
    """Cat tree as a little castle: same platform heights as the plain one."""
    p = Prop("cat-tree-castle")
    wall, roof, trim = LAVENDER_LIGHT, LAVENDER_DEEP, HONEY
    p.add(slab(0.95, 0.08, 0.62, 0.16, 0.035, 4, 2), "#a9dccb")
    rope_post(p, -0.25, 0.08, 0.07, 0.48)
    rope_post(p, -0.15, -0.21, 0.07, 1.63)
    platform(p, -0.25, 0.08, 0.55, 0.225, trim, CREAM)
    # Round tower with a doorway under the middle platform.
    p.add(lathe([(0.19, 0.07), (0.2, 0.2), (0.2, 0.9), (0.225, 0.97, 0.02), (0.225, 1.03)], 26, 2, False).move(0.22, 0, 0), wall)
    arch = smooth([(-0.1, 0), (0.1, 0), (0.1, 0.24), (0.05, 0.33), (-0.05, 0.33), (-0.1, 0.24)], 2)
    body = p.parts[-1]["s"]
    p.add(stick(badge(arch * 1.22, 0.014, 0.01, n_in=2).move(0.22, 0.1), body, 0.001), trim)
    p.add(stick(badge(arch, 0.004, n_in=3).move(0.22, 0.1), body, 0.014), "#6d5a86", ao=0)
    for y in (0.62,):
        p.add(stick(badge(heart(0.15), 0.012, n_in=2).move(0.22, y), body), CORAL)
    platform(p, 0.22, 0.0, 1.1, 0.245, trim, CREAM)
    platform(p, -0.15, -0.05, 1.7, 0.25, trim, CREAM)
    for i in range(7):
        a = math.pi + (i + 0.0) * math.pi / 6
        p.add(brick(0.075, 0.1, 0.045, 0.014).turn(y=90 - math.degrees(a)).move(-0.15 + 0.232 * math.cos(a), 1.67, -0.05 + 0.2 * math.sin(a)), wall)
    # Turret with a pointed roof and a flag.
    p.add(lathe([(0, 1.62), (0.07, 1.62, 0.01), (0.07, 1.88), (0, 1.88)], 14, 1).move(-0.35, 0, -0.22), wall)
    p.add(lathe([(0, 1.86), (0.1, 1.86, 0.015), (0.012, 2.05), (0, 2.05)], 14, 2).move(-0.35, 0, -0.22), roof)
    p.add(badge(smooth([(0, 0), (0.1, -0.03), (0, -0.065)], 1), 0.01, 0.004, back=True).move(-0.345, 2.1, -0.22), CORAL)
    p.add(tube([(-0.35, 2.03, -0.215), (-0.35, 2.095, -0.215)], 0.006, 5), BRASS, True)
    px, py, pz = 0.36, 1.03, 0.19
    p.pivot("pompom", px, py, pz)
    p.add(tube([(px, py, pz), (px, py - 0.25, pz)], 0.005, 5), CREAM, node="pompom")
    p.add(ball(0.062, k=2).warp(lambda x, y, z: tuple(q * (1 + 0.1 * np.sin(x * 130 + 1) * np.sin(y * 130) * np.sin(z * 130 + 2)) for q in (x, y, z))).move(px, py - 0.3, pz), CORAL, node="pompom", ao=0.4, crease=180)
    return p


def crescent(size, n=18, open_=0.62):
    """Moon outline, horns to the right."""
    a = np.linspace(0.62, 2 * math.pi - 0.62, n)
    outer = np.stack([np.cos(a), np.sin(a)], -1)
    tip = outer[0]
    c = np.array([0.46, 0.0])
    r = np.linalg.norm(tip - c)
    b0 = math.atan2(tip[1], tip[0] - c[0])
    b = np.linspace(2 * math.pi - b0, b0, n - 4)[1:-1]
    inner = np.stack([c[0] + r * np.cos(b), r * np.sin(b)], -1)
    return np.vstack([outer, inner]) * size / 2


def puffy_moon(size, t):
    """Crescent as a bent sausage: round from every side."""
    a = np.linspace(0.75, 2 * math.pi - 0.75, 17)
    path = np.stack([0.36 * size * np.cos(a), 0.4 * size * np.sin(a), a * 0], -1)
    s = tube(path, lambda q: t * (0.16 + 0.84 * math.sin(math.pi * np.clip(q, 0.0, 1.0)) ** 0.8), 12)
    return s


def curled_cat(p, x, y, z, s, fur, belly=CREAM, node=None):
    p.add(egg(0.5 * s, 0.3 * s, 0.34 * s, 14, 9).move(x, y + 0.27 * s, z), fur, node=node, crease=180)
    hx, hz = x - 0.34 * s, z + 0.16 * s
    p.add(egg(0.31 * s, 0.25 * s, 0.25 * s, 14, 9).move(hx, y + 0.26 * s, hz), fur, node=node, crease=180)
    for side in (-1, 1):
        p.add(egg(0.1 * s, 0.17 * s, 0.06 * s, 8, 6, 0.25).turn(z=-side * 22).move(hx + side * 0.18 * s, y + 0.5 * s, hz), fur, node=node, crease=180)
    face = Prop("face")
    cat_face(face, hx, y + 0.25 * s, 0, 0.52 * s)
    head = p.parts[-3]["s"]
    for q in face.parts:
        p.add(stick(q["s"], head, 0.002), q["c"][0], node=node, ao=0)
    p.add(tube(spline([(x + 0.4 * s, y + 0.2 * s, z), (x + 0.48 * s, y + 0.1 * s, z + 0.2 * s), (x + 0.2 * s, y + 0.08 * s, z + 0.34 * s), (x + 0.02 * s, y + 0.08 * s, z + 0.36 * s)], 3), 0.075 * s, 8), belly, node=node, crease=180)


def fountain():
    p = Prop("fountain")
    p.add(lathe([(0, 0), (0.185, 0, 0.02), (0.2, 0.1, 0.03), (0.2, 0.125, 0.014), (0.172, 0.125, 0.012), (0.15, 0.07, 0.02), (0, 0.07)], 28, 2), faces(lambda v: pick((np.hypot(v[:, 0], v[:, 2]) < 0.178) & (v[:, 1] > 0.06), "#dff1f6", SKY)), True, ao=0.8)
    p.add(paw(0.07, 0.008, 8).turn(x=-6).move(0, 0.052, 0.193), MILK)
    p.pivot("water", 0, 0.1, 0)
    p.add(lathe([(0, 0.09), (0.16, 0.09), (0.163, 0.1, 0.003), (0, 0.1)], 24, 1), "#bfe9f5", True, "water", ao=0.3)
    p.add(lathe([(0, 0.07), (0.055, 0.07), (0.038, 0.2), (0, 0.2)], 14, 1), MILK, True)
    for i in range(6):
        a = i * math.pi / 3 + math.pi / 6
        p.add(egg(0.04, 0.013, 0.027, 10, 5).turn(y=-math.degrees(a)).move(0.052 * math.cos(a), 0.212, 0.052 * math.sin(a)), CORAL_LIGHT, True, crease=180)
    p.add(egg(0.032, 0.024, 0.032, 12, 7).move(0, 0.222, 0), HONEY, True)
    p.pivot("stream", 0, 0.1, 0)
    for i in range(6):
        a = i * math.pi / 3
        arc = [(q * math.cos(a), h, q * math.sin(a)) for q, h in ((0.03, 0.225), (0.06, 0.245), (0.09, 0.225), (0.108, 0.17), (0.115, 0.1))]
        p.add(tube(spline(arc, 2), lambda t: 0.007 + 0.005 * t, 6), "#e3f6fc", True, "stream", ao=0)
    return p


def small_fish(p, node, x, y, z, s, color, fin):
    p.pivot(node, x, y, z)
    p.add(egg(0.06 * s, 0.04 * s, 0.028 * s, 12, 8).move(x, y, z), color, True, node, crease=180, ao=0.2)
    tail = smooth([(0, 0.012), (-0.05, 0.045), (-0.04, 0), (-0.05, -0.045), (0, -0.012)], 1) * s
    for t, k in ((0, 1), (180, -1)):
        p.add(badge(tail * (k, 1), 0.006 * s, 0.004).turn(y=t).move(x - 0.048 * s, y, z), fin, node=node, ao=0)
        p.add(badge(smooth([(-0.02, 0), (-0.015, 0.03), (0.02, 0.02), (0.025, 0)], 1) * s * (k, 1), 0.005 * s, 0.003).turn(y=t).move(x, y + 0.034 * s, z), fin, node=node, ao=0)
        p.add(egg(0.0095 * s, n=8, m=5).move(x + 0.035 * s, y + 0.008 * s, z + k * 0.02 * s), DARK, True, node, ao=0)


def aquarium():
    """The bowl is a sphere seen from inside: the near half is culled, so it looks like glass without transparency."""
    p = Prop("aquarium")
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        p.add(tube([(0.2 * math.cos(a), 0.01, 0.2 * math.sin(a)), (0.15 * math.cos(a), 0.2, 0.15 * math.sin(a))], lambda t: 0.018 + 0.014 * t, 8), WOOD_DEEP)
    p.add(lathe([(0, 0.18), (0.22, 0.18, 0.02), (0.235, 0.235, 0.025), (0, 0.235)], 26, 2), WOOD)
    cy, r = 0.475, 0.285
    ang = np.linspace(math.radians(22), math.radians(146), 15)
    prof = [(r * math.sin(t), cy - 0.9 * r * math.cos(t)) for t in ang]
    bowl = sweep(lambda a, _: circle(30)(0, max(a, 1e-3)), prof)
    bowl.f = [f[::-1] for f in bowl.f[:-30]]
    water = cy + 0.1
    p.add(bowl, faces(lambda v: pick(v[:, 1] > water, "#e6f6fa", rgb("#8fd2e6") + (rgb("#c4ecf6") - rgb("#8fd2e6")) * np.clip((v[:, 1:2] - 0.22) / 0.35, 0, 1))), ao=0.25, edge=0)
    p.add(ring(prof[-1][0], 0.014, 28, 7).move(0, prof[-1][1], 0), "#f6fcfe", True)
    p.add(ring(prof[0][0] + 0.02, 0.016, 24, 6).move(0, prof[0][1] + 0.003, 0), "#d9f1f8", True)
    p.add(lathe([(0, 0.23), (0.13, 0.235), (0.2, 0.3), (0.1, 0.315), (0, 0.32)], 18, 1).warp(lambda x, y, z: (x, y + (y > 0.28) * 0.008 * np.sin(x * 40) * np.cos(z * 37), z)), "#f7dfb4", crease=180, ao=0.4)
    for i, (x, z, c) in enumerate(((0.1, 0.1, CORAL), (0.05, 0.14, TEAL), (-0.05, 0.13, HONEY), (-0.12, 0.08, LAVENDER), (0.0, 0.1, CORAL_LIGHT), (0.14, 0.04, MILK))):
        p.add(egg(0.022, 0.014, 0.019, 8, 5).move(x, 0.318, z), c, True, ao=0.3)
    for i, (x, z, h) in enumerate(((-0.13, -0.04, 0.2), (-0.09, -0.08, 0.15), (-0.16, -0.0, 0.13))):
        path = [(x + 0.014 * math.sin(q * 1.6 + i), 0.3 + h * q / 5, z) for q in range(6)]
        p.add(tube(path, lambda t: 0.016 * (1 - 0.75 * t), 6), [TEAL, LEAF, SAGE][i], ao=0.2)
    # Tiny castle.
    p.add(lathe([(0, 0.3), (0.05, 0.3), (0.045, 0.4), (0, 0.4)], 12, 1).move(0.1, 0, -0.06), PINK, ao=0.3)
    p.add(lathe([(0, 0.395), (0.062, 0.395, 0.01), (0.006, 0.465), (0, 0.465)], 12, 1).move(0.1, 0, -0.06), CORAL, ao=0.3)
    small_fish(p, "fish1", -0.04, 0.47, 0.08, 1.1, CORAL, HONEY)
    small_fish(p, "fish2", 0.08, 0.535, 0.0, 0.85, HONEY, MILK)
    # Shine on the glass.
    for a0, a1, q in ((2.2, 2.75, 1.0), (2.9, 3.05, 1.0)):
        arc = []
        for a in np.linspace(a0, a1, 6):
            x, y = 0.2 * math.cos(a), 0.19 * math.sin(a)
            arc.append((x, cy + y, math.sqrt(max(r * r - x * x - (y / 0.9) ** 2, 0)) + 0.002))
        p.add(tube(arc, 0.008, 5), "#ffffff", True, ao=0)
    return p


def tunnel():
    p = Prop("tunnel")
    r, n, length = 0.215, 24, 1.0
    cy = r + 0.008
    bays = 6
    xs, rs = [], []
    for i in range(bays):
        for t in (0, 0.25, 0.5, 0.75):
            xs.append(-length / 2 + 0.015 + (length - 0.03) * (i + t) / bays)
            rs.append(r - 0.018 * math.sin(math.pi * t) ** 0.8)
    xs.append(length / 2 - 0.015)
    rs.append(r)
    ring_at = lambda x, q: np.stack([np.full(n, x), cy + q * np.sin(np.arange(n) / n * 2 * math.pi), q * np.cos(np.arange(n) / n * 2 * math.pi)], -1)
    outside = loft([ring_at(x, q) for x, q in zip(xs, rs)])
    f = outside.f[0]
    normal = np.cross(outside.v[f[1]] - outside.v[f[0]], outside.v[f[2]] - outside.v[f[0]])
    if normal @ (outside.v[f[0]] - (xs[0], cy, 0)) < 0:
        outside.f = [g[::-1] for g in outside.f]
    inside = Shape(np.vstack([ring_at(x, q - 0.008) for x, q in zip(xs[::2], rs[::2])]), [])
    m = len(xs[::2])
    for j in range(m - 1):
        for i in range(n):
            k = (i + 1) % n
            g = (j * n + i, (j + 1) * n + i, (j + 1) * n + k, j * n + k)
            inside.f.append(g)
    g = inside.f[0]
    normal = np.cross(inside.v[g[1]] - inside.v[g[0]], inside.v[g[2]] - inside.v[g[0]])
    if normal @ (inside.v[g[0]] - (xs[0], cy, 0)) > 0:
        inside.f = [q[::-1] for q in inside.f]
    tones = np.array([rgb(c) for c in (CORAL, CREAM, HONEY, CREAM, TEAL, CREAM)])
    p.add(outside, faces(lambda v: tones[np.clip(((v[:, 0] + length / 2) / length * bays).astype(int), 0, bays - 1)]), edge=0.2)
    p.add(inside, "#e9b79a", ao=0.9, edge=0)
    for i in (0, bays // 2, bays):
        x = -length / 2 + 0.015 + (length - 0.03) * i / bays
        p.add(ring(r, 0.017, 26, 7).turn(z=90).move(x, cy + 0.0, 0), CORAL_DEEP if i != bays // 2 else TEAL)
    p.add(stick(paw(0.15, 0.01).move(0.0 - 0.083, cy), outside), CORAL)
    p.add(stick(badge(star(0.13), 0.01).move(0.25, cy), outside), HONEY)
    p.add(stick(badge(heart(0.12), 0.01).move(-0.4, cy), outside), CREAM)
    p.pivot("pompom", length / 2 - 0.03, cy + r - 0.01, 0)
    p.add(tube([(length / 2 - 0.03, cy + r - 0.01, 0), (length / 2 - 0.03, cy + 0.08, 0)], 0.004, 4), CREAM, node="pompom")
    p.add(egg(0.035, n=10, m=7).move(length / 2 - 0.03, cy + 0.055, 0), HONEY, node="pompom")
    return p


def lantern():
    p = Prop("lantern")
    p.add(lathe([(0, 0), (0.17, 0, 0.02), (0.16, 0.045, 0.02), (0.03, 0.06, 0.03), (0.02, 0.12), (0, 0.12)], 24, 2), LAVENDER)
    p.add(tube([(0, 0.08, 0), (0, 0.62, 0)], 0.02, 9), WOOD)
    p.add(egg(0.034, 0.026, 0.034, 10, 6).move(0, 0.63, 0), HONEY, True)
    cy = 0.86
    p.pivot("glow", 0, cy, 0)
    moon = puffy_moon(0.5, 0.09).move(-0.0, 0, 0).turn(z=72)
    low = moon.v[:, 1].min()
    moon.move(0, 0.635 - low, 0)
    p.add(moon, ("#ffd27a", "#fff0c0"), node="glow", ao=0.3)
    curled_cat(p, 0.005, 0.8, 0.0, 0.3, "#fff3e2", CORAL_LIGHT)
    right = moon.v[moon.v[:, 0] > 0.1]
    tip = right[np.argmax(right[:, 1])]
    x, y = tip[0] - 0.01, tip[1]
    p.add(tube([(x, y - 0.02, 0.0), (x, y - 0.01, 0.075), (x, y - 0.1, 0.085)], 0.004, 4), HONEY, node="glow")
    p.add(badge(star(0.1), 0.022, 0.013, back=True).move(x, y - 0.14, 0.078), CORAL, True, "glow", ao=0)
    return p


def xmas_tree():
    """Branches in four plump layers; the lights, baubles and star glow in the evening."""
    p = Prop("xmas-tree")
    p.add(lathe([(0, 0), (0.125, 0, 0.02), (0.15, 0.16, 0.02), (0.13, 0.16, 0.01), (0, 0.15)], 26, 2), CORAL)
    p.add(tube([(0, 0.1, 0), (0, 0.4, 0)], 0.035, 9), WOOD_DEEP)
    layers = [(0.29, 0.26, 0.34), (0.245, 0.52, 0.32), (0.19, 0.76, 0.3), (0.13, 0.98, 0.28)]
    for k, (r, y, h) in enumerate(layers):
        wave = lambda x, y_, z, r=r, k=k: (x * (1 + 0.07 * np.cos(np.arctan2(z, x) * 9 + k)), y_ + 0.022 * np.cos(np.arctan2(z, x) * 9 + k) * np.hypot(x, z) / r, z * (1 + 0.07 * np.cos(np.arctan2(z, x) * 9 + k)))
        p.add(lathe([(0, y + 0.03), (r * 0.9, y, 0.03), (r, y + 0.035, 0.03), (r * 0.32, y + h, 0.05), (0, y + h)], 45, 3).warp(wave), ["#5fae86", "#69b88e", "#74c297", "#80cba1"][k], ao=0.7)
    p.pivot("glow", 0, 0.7, 0)
    for k, (r, y, h) in enumerate(layers):
        n = [9, 8, 6, 4][k]
        for i in range(n):
            a = (i + 0.5 * k) * 2 * math.pi / n + 0.35
            big = (i + k) % 2 == 0
            size = 0.036 if big else 0.019
            x, z = r * math.cos(a), r * math.sin(a)
            p.add(egg(size, size * 1.1, size, 12, 9).move(x * 1.02, y + (0.0 if big else 0.055), z * 1.02), [CORAL, HONEY, "#fff0c4", LAVENDER_DEEP, "#f4586a"][(i * 2 + k) % 5] if big else "#fff3c9", True, "glow", ao=0)
    p.add(badge(star(0.17), 0.04, 0.03, dome=0.02, back=True).move(0, 1.33, 0), "#ffcf52", True, "glow", ao=0)
    return p


def garland(name="garland", spans=4, bulb=0.036):
    """Lights on a wire along the top of one wall, 0.825 for each span."""
    p = Prop(name, floor=False)
    half = spans * 0.4125
    height = lambda x: 0.34 - 0.26 * abs(math.sin((x + half) / 0.825 * math.pi)) ** 0.75
    p.add(tube([(x, height(x), 0.03) for x in np.linspace(-half, half, spans * 10 + 1)], 0.007, 4), "#8a7f6a", ao=0)
    p.pivot("glow", 0, 0.2, 0)
    colors = ["#ffd76a", "#ff9f8d", "#fff1c4", "#a9dccb", "#cdb9ea"]
    for i in range(spans * 5):
        x = -half + 0.825 * (i + 0.5) / 5
        y = height(x)
        p.add(tube([(x, y, 0.03), (x, y - 0.03, 0.03)], bulb * 0.4, 5), "#8a7f6a", True, ao=0)
        p.add(egg(bulb, bulb * 1.35, bulb, 10, 6).move(x, y - 0.03 - bulb, 0.03), colors[i % 5], True, "glow", ao=0)
    for i in range(1, spans):
        p.add(badge(star(0.13), 0.024, 0.014, back=True).move(-half + i * 0.825, 0.35, 0.03), HONEY, True)
    return p


def feeder():
    """Keeps three portions of dry food. The spout points at +x, where the bowl stands."""
    p = Prop("feeder")
    base = p.add(slab(0.3, 0.12, 0.28, 0.1, 0.035, 6, 3), TEAL)
    body = p.add(lathe([(0, 0.1), (0.1, 0.1), (0.115, 0.17, 0.02), (0.13, 0.36, 0.02), (0, 0.36)], 30, 2), ("#fff6e6", "#fffdf6"))
    p.add(stick(badge(rect(0.12, 0.17, 0.055, 4)(0, 0), 0.006, 0.004, n_in=3).move(0, 0.26), body), "#d49150", ao=0)
    rng = random.Random(4)
    kibble(p, [(rng.uniform(-0.034, 0.034), 0.205 + i * 0.009, 0.124) for i in range(12)], 0.014)
    lid = p.add(lathe([(0, 0.355), (0.14, 0.355, 0.015), (0.135, 0.4, 0.03), (0.05, 0.43, 0.03), (0, 0.43)], 30, 3), CORAL)
    for s in (-1, 1):
        p.add(egg(0.042, 0.062, 0.03, 12, 8, 0.3).turn(z=-s * 18).move(s * 0.082, 0.44, 0), CORAL, crease=180)
        p.add(egg(0.022, 0.036, 0.012, 10, 6, 0.3).turn(z=-s * 18).move(s * 0.082, 0.438, 0.026), PINK, crease=180)
    p.add(tube([(0.08, 0.14, 0), (0.16, 0.105, 0), (0.2, 0.075, 0)], 0.034, 12), MILK, True)
    p.add(stick(paw(0.085, 0.01).move(0, 0.055), base), CREAM)
    return p


def mushroom_house():
    """Hideout: round room, doorway 0.78 wide and 0.95 high, floor at y = 0.03."""
    p = Prop("mushroom-house")
    r, top, door_w, door_h, n = 0.54, 1.02, 0.39, 0.95, 34
    p.add(lathe([(0, 0), (0.58, 0, 0.012), (0.57, 0.03, 0.012), (0, 0.03)], 36, 1), SAGE)
    heights = [0.02, 0.2, 0.4, 0.55, 0.68, 0.78, 0.86, 0.915, 0.95, top]

    def half(y):
        arch = door_h - door_w
        return door_w if y <= arch else math.sqrt(max(door_w ** 2 - (y - arch) ** 2, 0))

    def wall(rad, flip):
        verts = []
        for y in heights:
            a0 = math.asin(half(y) / r)
            for a in np.linspace(a0, 2 * math.pi - a0, n):
                verts.append((rad * math.sin(a), y, rad * math.cos(a)))
        quads = []
        for j in range(len(heights) - 1):
            for i in range(n - 1):
                q = (j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i)
                quads.append(q[::-1] if flip else q)
        return Shape(verts, quads)
    p.add(wall(r, False), ("#f7dfc0", "#fff3e0"))
    p.add(wall(r - 0.03, True), "#f3c9a8", ao=0.9)
    edge = []
    for side, ys in ((1, heights[:-1]), (-1, heights[-3::-1])):
        for y in ys:
            h = half(y)
            edge.append((side * h, y, math.sqrt((r - 0.015) ** 2 - h * h)))
    p.add(tube(edge, 0.036, 8), WOOD_DEEP, ao=0.5)
    cap = lathe([(0, 1.12), (0.4, 1.0), (0.6, 0.93, 0.01), (0.68, 0.96, 0.05), (0.6, 1.24, 0.2), (0.34, 1.47, 0.2), (0, 1.52)], 34, 4)
    p.add(cap, faces(lambda v: pick((v[:, 1] < 1.1) & (np.hypot(v[:, 0], v[:, 2]) < 0.6) & (v[:, 1] < 1.0 + (0.6 - np.hypot(v[:, 0], v[:, 2])) * 0.6), "#ffe3c9", CORAL)))
    for x, y, q in ((0.0, 1.21, 0.2), (-0.36, 1.1, 0.14), (0.36, 1.12, 0.15), (-0.2, 1.37, 0.11), (0.22, 1.36, 0.1)):
        p.add(stick(badge(circle(16)(0, q / 2), 0.016, 0.012, n_in=2).move(x, y), cap), "#fff6e6")
    for a, c in ((55, HONEY), (305, CORAL_LIGHT)):
        t = math.radians(a)
        for k in range(5):
            b = k * 2 * math.pi / 5
            p.add(egg(0.022, 0.012, 0.022, 7, 4).move(0.63 * math.sin(t) + 0.03 * math.cos(b), 0.07, 0.63 * math.cos(t) + 0.03 * math.sin(b)), c, crease=180)
        p.add(egg(0.016, n=8, m=5).move(0.63 * math.sin(t), 0.078, 0.63 * math.cos(t)), MILK)
        p.add(tube([(0.63 * math.sin(t), 0.0, 0.63 * math.cos(t)), (0.63 * math.sin(t), 0.07, 0.63 * math.cos(t))], 0.007, 5), LEAF)
    return p


def piano():
    """Toy piano: eight keys named key1..key8 (pivot at the back, press by turning around x), flat lid at y = 0.72."""
    p = Prop("piano")
    w = 0.92
    for x in (-0.4, 0.4):
        p.add(lathe([(0, 0), (0.028, 0), (0.042, 0.3), (0, 0.3)], 10, 1).move(x, 0, 0.18), WOOD_DEEP)
    p.add(box(w, 0.62, 0.26, 0.06, 2, (2, 1, 1)).move(0, 0.06, -0.13), (TEAL, "#6cbcb1"))
    p.add(slab(w + 0.04, 0.045, 0.31, 0.08, 0.02, 4, 2).move(0, 0.675, -0.12), WOOD)
    p.add(box(w, 0.1, 0.24, 0.035, 2, (2, 1, 1)).move(0, 0.27, 0.11), "#6cbcb1")
    for x in (-1, 1):
        p.add(box(0.07, 0.15, 0.25, 0.03, 1).move(x * (w / 2 - 0.035), 0.29, 0.11), TEAL)
    step = (w - 0.16) / 8
    for i in range(8):
        x = -(w - 0.16) / 2 + step * (i + 0.5)
        p.pivot(f"key{i + 1}", x, 0.375, 0.0)
        p.add(brick(step - 0.008, 0.032, 0.215, 0.008).move(x, 0.368, 0.112), "#fffaf0", True, f"key{i + 1}", ao=0.6)
        p.add(badge(circle(10)(0, 0.018), 0.003).turn(x=-90).move(x, 0.4, 0.175), [CORAL, "#ffb877", HONEY, LEAF, TEAL, SKY_DEEP, LAVENDER_DEEP, PINK][i], node=f"key{i + 1}", ao=0)
        if i in (0, 1, 3, 4, 5):
            p.add(brick(0.042, 0.035, 0.12, 0.01).move(x + step / 2, 0.39, 0.065), "#7a6072", True, ao=0.4)
    front = [p.parts[2]["s"]]
    board = p.add(badge(rect(0.34, 0.2, 0.02, 3)(0, 0), 0.014, 0.008).turn(x=-10).move(0, 0.56, 0.012), MILK)
    for x, y in ((-0.1, 0.55), (-0.03, 0.585), (0.05, 0.54), (0.11, 0.575)):
        p.add(stick(dome(0.028, 0.022, 0.004, 8).turn(z=20).move(x, y), board), DARK, ao=0)
        p.add(stick(badge(rect(0.006, 0.05, 0.003, 1)(0, 0), 0.003).move(x + 0.012, y + 0.026), board), DARK, ao=0)
    return p


def pouf():
    """Round footstool, flat top at y = 0.34."""
    p = Prop("pouf")
    n = 40
    prof = curve([(0, 0), (0.22, 0, 0.05), (0.32, 0.17, 0.14), (0.24, 0.335, 0.05), (0.1, 0.34), (0, 0.338)], 4)
    s = sweep(lambda a, _: circle(n)(0, max(a, 1e-3)), prof)
    ang = np.arctan2(s.v[:, 2], s.v[:, 0])
    rad = np.hypot(s.v[:, 0], s.v[:, 2])
    k = 1 - 0.055 * (np.abs(np.cos(ang * 5)) ** 6) * np.clip(rad / 0.3, 0, 1)
    s.v[:, 0] *= k
    s.v[:, 2] *= k
    tones = np.array([rgb(c) for c in (CORAL_LIGHT, CREAM)])

    def wedge(v):
        a = (np.arctan2(v[:, 2], v[:, 0]) + math.pi / 10) / (math.pi / 5)
        return tones[np.floor(a).astype(int) % 2]
    p.add(s, faces(wedge), crease=180)
    p.add(egg(0.035, 0.014, 0.035, 12, 5).move(0, 0.343, 0), HONEY, True)
    return p


def cat_shelf():
    """Wall step for climbing; the cushion's top is at y = 0.05."""
    p = Prop("cat-shelf", wall=True)
    p.add(slab(0.72, 0.05, 0.36, 0.13, 0.022, 5, 2).move(0, -0.045, 0.18), WOOD)
    p.add(slab(0.62, 0.05, 0.28, 0.11, 0.024, 5, 2).move(0, 0.0, 0.185), CORAL_LIGHT)
    for x in (-0.22, 0.22):
        p.add(tube(spline([(x, -0.22, 0.025), (x, -0.2, 0.1), (x, -0.13, 0.19), (x, -0.04, 0.23)], 3), 0.02, 8), WOOD_DEEP)
    p.add(tube([(0, -0.04, 0.31), (0, -0.17, 0.31)], 0.004, 4), CREAM)
    p.add(egg(0.035, n=10, m=7).move(0, -0.2, 0.31), HONEY)
    return p


def window_seat():
    """Deep shelf for a cat at the window, hung on two cords; the cushion's top is at y = 0.06."""
    p = Prop("window-seat", wall=True)
    p.add(slab(0.8, 0.055, 0.66, 0.16, 0.024, 5, 2).move(0, -0.05, 0.33), WOOD)
    p.add(cushion(0.7, 0.075, 0.54, 0.12, 0.02).move(0, -0.005, 0.335), "#9fd6ca")
    p.add(badge(heart(0.2), 0.016, 0.006).turn(x=-90).move(0, 0.078, 0.45), MILK, ao=0)
    for x in (-0.34, 0.34):
        p.add(tube([(x, 0.0, 0.58), (x, 0.4, 0.02)], 0.009, 8), CREAM, ao=0)
        p.add(egg(0.026, n=10, m=7).move(x, 0.4, 0.025), HONEY)
        p.add(egg(0.026, n=10, m=7).move(x, 0.005, 0.575), HONEY)
        p.add(tube(spline([(x * 0.7, -0.26, 0.025), (x * 0.7, -0.23, 0.14), (x * 0.7, -0.15, 0.28), (x * 0.7, -0.05, 0.38)], 3), 0.022, 8), WOOD_DEEP)
    return p


def pendant():
    """Kitchen lamp on a cord: a shade with cat ears. y = 0 is its lower edge, the cord leaves the picture."""
    p = Prop("pendant", floor=False)
    p.add(tube([(0, 0.3, 0), (0, 1.5, 0)], 0.011, 7), WOOD_DEEP, ao=0)
    shade = lathe([(0.26, 0.012), (0.285, 0.0, 0.012), (0.25, 0.13, 0.07), (0.14, 0.25, 0.06), (0.035, 0.275, 0.02), (0.03, 0.33, 0.012), (0, 0.335)], 32, 4)
    p.add(shade, (CORAL, CORAL_LIGHT), ao=0.3)
    p.add(lathe([(0.262, 0.014), (0.268, -0.006, 0.006), (0.29, -0.006, 0.006), (0.292, 0.016, 0.006), (0.27, 0.02)], 32, 2), MILK, ao=0)
    for side in (-1, 1):
        p.add(egg(0.06, 0.1, 0.04, 10, 7, 0.3).turn(z=-side * 30).move(side * 0.155, 0.235, 0.02), CORAL, ao=0.2, crease=180)
        p.add(egg(0.034, 0.06, 0.02, 9, 6, 0.3).turn(z=-side * 30).move(side * 0.155, 0.235, 0.052), PINK, ao=0)
    p.pivot("glow", 0, 0.02, 0)
    p.add(lathe([(0, 0.02), (0.255, 0.02), (0, 0.02)], 28, 1), "#fff3cf", node="glow", ao=0)
    p.add(egg(0.085, 0.08, 0.085, 14, 10).move(0, 0.0, 0), "#fff6da", True, "glow", ao=0)
    return p


def bubbles():
    """Bathroom lamp: frosted soap bubbles that hang from a cloud's height, each on its own cord."""
    p = Prop("bubbles", floor=False)
    p.pivot("glow", 0, 0.3, 0)
    for x, y, z, r in ((-0.2, 0.3, 0.0, 0.1), (0.03, 0.14, 0.06, 0.135), (0.24, 0.4, -0.02, 0.085)):
        p.add(tube([(x, y + r * 0.9, z), (x, 1.6, z)], 0.008, 6), "#8fb9d6", ao=0)
        p.add(lathe([(0, 0), (r * 0.42, 0, 0.01), (r * 0.3, 0.05, 0.012), (0, 0.055)], 16, 2).move(x, y + r * 0.88, z), "#7fb6da", ao=0)
        p.add(egg(r, r, r, 22, 16).move(x, y, z), ("#eaf6ff", "#ffffff"), True, "glow", ao=0)
    return p


def wall_clock():
    """Cat clock: hands turn around z, the tail swings."""
    p = Prop("wall-clock", wall=True)
    head = p.add(badge(cat_head(0.46), 0.06, 0.035, n_in=2).move(0, 0.1, 0), LAVENDER)
    dial = p.add(stick(badge(circle(28)(0, 0.15), 0.014, 0.01, n_in=2).move(0, 0.075), head), MILK)
    for side in (-1, 1):
        ear = smooth([(-0.035, -0.04), (0.035, -0.04), (0.012, 0.045), (-0.012, 0.045)], 1)
        p.add(stick(badge(ear, 0.006).turn(z=-side * 14).move(side * 0.172, 0.235), head), PINK)
    for i in range(12):
        a = i * math.pi / 6
        p.add(stick(dome(*((0.022, 0.022) if i % 3 == 0 else (0.012, 0.012)), 0.005, 8, 1).move(0.125 * math.sin(a), 0.075 + 0.125 * math.cos(a)), dial), CORAL if i % 3 == 0 else LAVENDER_DEEP, ao=0)
    z = float(dial.v[:, 2].max())
    for node, ln, w, lift, c in (("hour", 0.07, 0.017, 0.003, DARK), ("minute", 0.105, 0.012, 0.009, DARK)):
        p.pivot(node, 0, 0.075, z + lift)
        p.add(badge(rect(w, ln, w / 2, 2)(0, 0), 0.005).move(0, 0.075 + ln / 2 - 0.008, z + lift), c, node=node, ao=0)
    p.add(egg(0.015, n=9, m=5).move(0, 0.075, z + 0.012), CORAL, True, ao=0)
    p.pivot("tail", 0, -0.07, 0.02)
    p.add(tube(spline([(0, -0.06, 0.02), (0, -0.17, 0.02), (0.02, -0.24, 0.02), (0.065, -0.26, 0.02), (0.08, -0.215, 0.02)], 3), lambda t: 0.019 + 0.004 * t, 8), LAVENDER, node="tail")
    return p


def rug_cat():
    """Flat rug shaped like a cat's head, 0.014 thick."""
    p = Prop("rug-cat")
    out = cat_head(1.5, 0.7, 3) * (1, 0.95)
    lay = lambda q: q.turn(x=-90)
    p.add(lay(badge(out, 0.012, 0.006, n_in=2)), HONEY_LIGHT, ao=0)
    p.add(lay(badge(out * 0.9, 0.0135, 0.002, n_in=2).move(0, 0, 0)), CREAM, ao=0)
    for s in (-1, 1):
        eye = [(s * 0.3 + 0.11 * math.cos(a), 0.02 - 0.09 * math.sin(a)) for a in np.linspace(0.1, math.pi - 0.1, 10)]
        band = np.array(eye + [(s * 0.3 + (x - s * 0.3) * 0.78, (y - 0.02) * 0.72 + 0.02) for x, y in eye[::-1]])
        n = len(eye)
        strip = Shape([(x, y, 0.016) for x, y in band], [(i, i + 1, 2 * n - 2 - i, 2 * n - 1 - i) for i in range(n - 1)])
        g = strip.f[0]
        if np.cross(strip.v[g[1]] - strip.v[g[0]], strip.v[g[2]] - strip.v[g[0]])[2] < 0:
            strip.f = [q[::-1] for q in strip.f]
        p.add(lay(strip), "#a9764f", ao=0)
        p.add(lay(badge(np.stack([0.09 * np.cos(np.linspace(0, 6.28, 16, False)), 0.055 * np.sin(np.linspace(0, 6.28, 16, False))], -1) + (s * 0.5, -0.17), 0.016, 0.001)), PINK, ao=0)
    p.add(lay(badge(smooth([(-0.06, 0.03), (0.06, 0.03), (0, -0.05)], 2) + (0, -0.13), 0.017, 0.002)), CORAL, ao=0)
    return p


def cat_balloon(p, tone, x=0.0, y=0.0, z=0.0, lean=0.0):
    """A balloon with ears and a sleepy face; its knot is at (x, y, z)."""
    put = lambda s: s.turn(z=lean).move(x, y, z)
    skin = egg(0.15, 0.178, 0.145, 26, 18).warp(lambda a, b, c: (a * (1 + 0.22 * b / 0.178 * (b < 0)), b, c * (1 + 0.22 * b / 0.178 * (b < 0)))).move(0, 0.205, 0)
    for side in (-1, 1):
        skin = skin + egg(0.052, 0.07, 0.04, 14, 10, 0.45).turn(z=-side * 26).move(side * 0.088, 0.352, 0)
    face = Prop("face")
    cat_face(face, 0, 0.215, 0, 0.27, "#5b3a34", sleepy=True, blush="#ff8fa0")
    marks = [(stick(q["s"], skin), q["c"][0]) for q in face.parts]
    p.add(put(skin), tone, True, ao=0.25)
    for mark, color in marks:
        p.add(put(mark), color, ao=0)
    p.add(put(stick(dome(0.055, 0.03, 0.006, 10).turn(z=38).move(-0.062, 0.305), skin)), "#ffffff", True, ao=0)
    p.add(put(lathe([(0, 0.0), (0.026, -0.006, 0.004), (0.012, 0.03), (0, 0.032)], 12, 1)), tone, ao=0)


def balloon():
    """White, the game tints it."""
    p = Prop("balloon", floor=False)
    cat_balloon(p, "#ffffff")
    return p


def icon_balloons():
    p = Prop("icon-balloons", floor=False)
    for tone, x, y, z, lean in (("#ffc94f", 0.0, 0.5, -0.06, 0), ("#ff8f86", -0.16, 0.3, 0.06, 10), ("#74cdb4", 0.16, 0.32, 0.05, -10)):
        cat_balloon(p, tone, x, y, z, lean)
        p.add(tube(spline([(x, y, z), (x * 0.7, y * 0.6, z), (0, 0, 0)], 4), 0.006, 6), "#c79a78", ao=0)
    return p


def jar_of_light(p, lid):
    """A jar of night sky with fireflies in it and a cloth cap."""
    glass = p.add(lathe([(0, 0), (0.07, 0, 0.022), (0.085, 0.05, 0.03), (0.084, 0.155, 0.03), (0.056, 0.187, 0.01), (0.056, 0.205, 0.006), (0.046, 0.205, 0.004), (0.044, 0.185), (0, 0.185)], 26, 3), ("#39508f", "#7d93dc"), True, ao=0.15)
    for x, y, r, lean in ((-0.018, 0.088, 0.034, 8), (0.04, 0.123, 0.021, -14), (0.047, 0.056, 0.026, 12), (-0.056, 0.135, 0.018, 0), (-0.056, 0.04, 0.019, -16), (0.004, 0.03, 0.016, 20)):
        p.add(stick(badge(smooth(star(r * 2), 1), 0.005, 0.002).turn(z=lean).move(x, y), glass), "#ffe27a", ao=0)
    p.add(tube([(0.058 * math.cos(i * math.pi / 12), 0.193, 0.058 * math.sin(i * math.pi / 12)) for i in range(24)], 0.006, 7, loop=True), HONEY, ao=0)
    if lid:
        p.add(lathe([(0.072, 0.178), (0.078, 0.181, 0.004), (0.063, 0.2, 0.004), (0.052, 0.226, 0.012), (0, 0.234)], 26, 3), CORAL, ao=0.2)
        p.add(egg(0.014, 0.012, 0.014, 12, 8).move(0, 0.238, 0), CREAM, ao=0)


def firefly_jar():
    p = Prop("firefly-jar")
    jar_of_light(p, False)
    return p


def icon_fireflies():
    p = Prop("icon-fireflies", floor=False)
    jar_of_light(p, True)
    return p


def wishing_star():
    """A falling star fast asleep."""
    p = Prop("wishing-star", floor=False)
    skin = p.add(badge(smooth(star(0.32, inner=0.5), 2), 0.05, 0.026, dome=0.016, n_in=4).turn(z=-8), ("#ffd24f", "#ffe88f"), True, ao=0.1)
    face = Prop("face")
    cat_face(face, 0, 0.0, 0, 0.16, "#8a5a2a", sleepy=True, blush="#ff9f7a")
    for q in face.parts:
        p.add(stick(q["s"].turn(z=-8), skin), q["c"][0], ao=0)
    return p


def icon_stars():
    p = Prop("icon-stars", floor=False)
    for part in wishing_star().parts:
        p.parts.append(part)
    for x, y, r, color in ((0.17, 0.16, 0.05, "#fff0b0"), (0.235, 0.075, 0.032, "#8fc3ee"), (0.1, 0.235, 0.028, "#ff9fc4")):
        p.add(badge(smooth(star(r * 2), 2), 0.02, 0.008, n_in=2).turn(z=10).move(x, y, 0.01), color, True, ao=0)
    return p


def herb_rack():
    """Rail with hooks for the kitchen wall: herbs, a copper pan with ears, a spoon. y = 0 is the rail."""
    p = Prop("herb-rack", wall=True)
    p.add(tube([(-0.43, 0, 0.09), (0.43, 0, 0.09)], 0.02, 10), WOOD)
    for x in (-0.4, 0.4):
        p.add(egg(0.034, n=10, m=7).move(x * 1.1, 0, 0.09), HONEY, True)
        p.add(tube([(x, 0, 0.0), (x, 0, 0.09)], 0.016, 8), WOOD_DEEP)
        p.add(dome(0.09, 0.09, 0.014, 12).move(x, 0, 0), WOOD_DEEP)

    def hook(x):
        p.add(tube(spline([(x, 0.026, 0.09), (x, 0.005, 0.117), (x, -0.045, 0.105), (x, -0.055, 0.085)], 3), 0.006, 6), BRASS, True, ao=0)

    def bunch(x, tones, seed, flowers=None):
        hook(x)
        rng = random.Random(seed)
        p.add(lathe([(0, -0.1), (0.024, -0.1, 0.006), (0.024, -0.065, 0.006), (0, -0.065)], 12, 1).move(x, 0, 0.1), CORAL, ao=0)
        for i in range(15):
            a, r = i * 2.4, 0.085 * math.sqrt((i + 0.5) / 15)
            top = (x + r * math.cos(a), -0.19 - 0.1 * rng.random(), 0.1 + r * 0.55 * math.sin(a))
            p.add(tube([(x, -0.09, 0.1), top], 0.006, 5), tones[0], ao=0.4)
            p.add(egg(0.026, 0.044, 0.016, 7, 5).turn(z=math.degrees(r * math.cos(a) * 5), y=i * 40).move(*top), tones[i % len(tones)], ao=0.4, crease=180)
            if flowers and i % 2:
                p.add(egg(0.019, n=6, m=5).move(top[0], top[1] - 0.035, top[2] + 0.018), flowers[i % len(flowers)], ao=0, crease=180)

    bunch(-0.29, ["#7fbf86", "#9ad7a8", "#8ccc92"], 1)
    bunch(0.31, ["#86b98e", "#a3cf9e"], 4, ["#b79be8", "#cdb6f4"])
    # A copper pan with the ears of a cat.
    hook(0.0)
    copper, deep = "#f0a177", "#d98058"
    p.add(panel(0.032, 0.16, 0.016, 0.014, 0.006).move(0, -0.15, 0.1), deep, True)
    body = p.add(badge(circle(26)(0, 0.125), 0.045, 0.016, n_in=2).move(0, -0.32, 0.06), copper, True)
    for s in (-1, 1):
        p.add(egg(0.036, 0.056, 0.016, 9, 6, 0.3).turn(z=-s * 32).move(s * 0.075, -0.212, 0.08), copper, True, crease=180)
    face = Prop("face")
    cat_face(face, 0, -0.325, 0, 0.19, "#8a4a2c", sleepy=True)
    for q in face.parts:
        p.add(stick(q["s"], body), q["c"][0], ao=0)
    return p


def hanging_pot(name="hanging-pot", knot=0.72, top=2.2):
    """Plant in a hanging pot with a sleeping face. y = 0 is the bottom of the pot, the cords leave the picture."""
    p = Prop(name, floor=False)
    pot = p.add(lathe([(0, 0), (0.08, 0.0, 0.03), (0.16, 0.09, 0.05), (0.165, 0.17, 0.02), (0.175, 0.19, 0.012), (0.15, 0.2, 0.01), (0.14, 0.165), (0, 0.165)], 28, 3), "#ffd9a8", True)
    face = Prop("face")
    cat_face(face, 0, 0.1, 0, 0.24, sleepy=True)
    for q in face.parts:
        p.add(stick(q["s"], pot), q["c"][0], ao=0)
    for a in (30, 150, 270):
        x, z = 0.165 * math.cos(math.radians(a)), 0.165 * math.sin(math.radians(a))
        p.add(tube([(x, 0.18, z), (0, knot, 0), (0, top, 0)], 0.007, 6), CREAM, ao=0)
        p.add(egg(0.016, n=8, m=6).move(x, 0.185, z), CORAL, True, ao=0)
    p.add(egg(0.026, n=10, m=7).move(0, knot, 0), CORAL, True, ao=0)
    tones = ["#7cc08a", "#95d39d", "#b5e2ae"]
    for i in range(16):
        a, r = i * 2.4, 0.11 * math.sqrt((i + 0.5) / 16)
        p.add(egg(0.06, 0.03, 0.045, 9, 6).turn(z=20, y=-math.degrees(a)).move(r * math.cos(a) * 1.15, 0.215 + 0.04 * (1 - r / 0.11), r * math.sin(a) * 1.15), tones[i % 3], ao=0.5, crease=180)
    for i, (a, ln) in enumerate(((20, 0.42), (62, 0.28), (118, 0.3), (160, 0.5), (205, 0.3), (250, 0.36), (300, 0.3), (340, 0.26))):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        path = [(0.1 * c, 0.2, 0.1 * s), (0.19 * c, 0.2, 0.19 * s), (0.225 * c, 0.1, 0.225 * s), (0.215 * c, 0.2 - ln * 0.7, 0.215 * s), (0.235 * c, 0.2 - ln, 0.235 * s)]
        line = spline(path, 4)
        p.add(tube(line[::2], 0.006, 4), "#6fae7c", ao=0.3)
        for k, at in enumerate(line[4::2]):
            size = 0.036 - 0.0012 * k
            p.add(badge(heart(size * 2.1, 0), 0.01).turn(x=-14, z=(-1) ** k * 26, y=90 - a).move(at[0] + 0.014 * c + (-1) ** k * 0.016 * -s, at[1], at[2] + 0.014 * s + (-1) ** k * 0.016 * c), tones[(i + k) % 3], ao=0.2)
    return p


def moon_mobile(name="moon-mobile", top=2.2):
    """Sleeping moon that shines at night, with stars and clouds going round it. y = 0 is the middle of the moon."""
    p = Prop(name, floor=False)
    p.add(tube([(0, 0.46, 0), (0, top, 0)], 0.007, 6), CREAM, ao=0)
    p.add(tube([(0, 0.14, 0), (0, 0.46, 0)], 0.004, 5), CREAM, ao=0)
    p.pivot("glow", 0, 0, 0)
    a = np.linspace(0.75, 2 * math.pi - 0.75, 21)
    path = np.stack([0.13 * np.cos(a), 0.144 * np.sin(a), a * 0], -1)
    p.add(tube(path, lambda q: 0.025 + 0.062 * max(0, math.sin(math.pi * q)) ** 0.9, 14, caps=False), ("#ffd86e", "#fff0b4"), node="glow", ao=0)
    for side, tone in ((-1, "#ffd86e"), (1, "#fff0b4")):
        p.add(egg(0.0252, n=14, m=9).move(0.0951, side * 0.0982, 0), tone, node="glow", ao=0)
    p.pivot("mobile", 0, 0.46, 0)
    p.add(ring(0.31, 0.016, 34, 8).move(0, 0.46, 0), LAVENDER_LIGHT, node="mobile", ao=0)
    for a in (0, 90):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        p.add(tube([(-0.31 * c, 0.46, -0.31 * s), (0.31 * c, 0.46, 0.31 * s)], 0.009, 6), LAVENDER, node="mobile", ao=0)
    p.add(egg(0.035, n=10, m=7).move(0, 0.46, 0), CORAL, True, "mobile", ao=0)
    for i, (drop, kind, tone) in enumerate(((0.34, "star", "#ffc95c"), (0.58, "cloud", MILK), (0.42, "star", "#ff9fb2"), (0.3, "cloud", "#dfeafd"), (0.6, "star", "#8fcdea"), (0.46, "star", "#b9a4e6"))):
        a = math.radians(i * 60 + 15)
        x, z = 0.31 * math.cos(a), 0.31 * math.sin(a)
        y = 0.46 - drop
        p.add(tube([(x, y + 0.04, z), (x, 0.46, z)], 0.0035, 4), CREAM, node="mobile", ao=0)
        if kind == "star":
            p.add(badge(smooth(star(0.13, inner=0.52), 1), 0.034, 0.014, dome=0.006, n_in=2, back=True).turn(y=i * 35 - 20).move(x, y, z), tone, True, "mobile", ao=0)
        else:
            for dx, dy, r in ((-0.05, -0.006, 0.037), (0, 0.016, 0.05), (0.053, -0.004, 0.035)):
                p.add(egg(r, r * 0.9, r * 0.8, 12, 8).move(x + dx, y + dy, z), tone, node="mobile", ao=0)
    return p


PROPS = {
    "moon-mobile": moon_mobile, "icon-moon-mobile": lambda: moon_mobile("icon-moon-mobile", 0.56),
    "herb-rack": herb_rack, "hanging-pot": hanging_pot, "icon-hanging-pot": lambda: hanging_pot("icon-hanging-pot", 0.4, 0.44),
    "wishing-star": wishing_star, "icon-stars": icon_stars,
    "balloon": balloon, "icon-balloons": icon_balloons, "firefly-jar": firefly_jar, "icon-fireflies": icon_fireflies,
    "garland": garland, "feeder": feeder, "pendant": pendant, "bubbles": bubbles,
    "mushroom-house": mushroom_house, "piano": piano, "pouf": pouf, "cat-shelf": cat_shelf, "window-seat": window_seat, "wall-clock": wall_clock, "rug-cat": rug_cat,
    "fountain": fountain, "aquarium": aquarium, "tunnel": tunnel, "lantern": lantern, "xmas-tree": xmas_tree,
    "food-dry": food_dry, "food-wet": food_wet, "food-fish": food_fish, "food-spoiled": food_spoiled,
    "puddle": puddle, "hairball": hairball,
    "pet-bed": lambda: pet_bed("pet-bed", CORAL_LIGHT, CREAM, CORAL),
    "pet-bed-mint": lambda: pet_bed("pet-bed-mint", MINT_DEEP, "#d8f1e6", HONEY_LIGHT),
    "plant": plant, "plant-dug": lambda: plant(True), "table": table,
    "sofa-teal": lambda: sofa_model(False, "sofa-teal", ("#4b9f95", "#6cbcb1", "#a6dbd1"), (HONEY_LIGHT, CORAL_LIGHT)),
    "sofa-honey": lambda: sofa_model(False, "sofa-honey", ("#e9ad48", "#f7c873", "#ffe0a3"), (CORAL_LIGHT, "#a6dbd1")),
    "bed-honey": lambda: bed_model("bed-honey", "#f3c77d", "#ffe7b3", "#f7c873", MILK, "#cfe9f2"),
    "bed-mint": lambda: bed_model("bed-mint", MINT_DEEP, "#d3f0e4", MINT, MILK, CORAL_LIGHT),
    "cat-tree-castle": castle,
    "cat-tree-mint": lambda: cat_tree_model("cat-tree-mint", MINT_DEEP, "#fff1d2", WOOD, "#a9dccb"),
}
