"""Kitchen props, accent mint and teal."""
import math
import random

import numpy as np

from kit import *  # noqa: F403

KIBBLE = ["#c98a55", "#b87745", "#d99a60"]


def kibble(prop, spots, r=0.02, node=None, seed=3):
    rng = random.Random(seed)
    for x, y, z in spots:
        s = egg(r, r * 0.7, r, 7, 4).turn(rng.uniform(-30, 30), rng.uniform(0, 90), rng.uniform(-30, 30)).move(x, y, z)
        prop.add(s, rng.choice(KIBBLE), node=node, edge=0.15, crease=180)


def knob(prop, x, y, z, color=HONEY, r=0.026):
    prop.add(egg(r, r * 0.8, r, 10, 6).turn(x=90).move(x, y, z + r * 0.6), color, gloss=True)


def counter(name="counter", base=MINT_DEEP, body_color=(MINT, "#b8e6d7"), fronts="#c9eee2", top=None, cloth_color=CORAL_LIGHT):
    p = Prop(name)
    w, d, h = 1.7, 0.6, 0.8
    p.add(box(w - 0.14, 0.1, d - 0.16, 0.02, 1).move(0, 0, -0.03), base)
    # No top: the basin hangs inside.
    body = sweep(rect(w - 0.06, d - 0.08, 0.05, 3, 3), curve([(0.2, 0.06), (0, 0.06, 0.03), (0, 0.3), (0, 0.55), (0, h - 0.06)], 2))
    ring_size = len(rect(1, 1, 0.1, 3, 3)(0, 0))
    body.f = body.f[:-ring_size]
    p.add(body.move(0, 0, -0.02), body_color)
    front = d / 2 - 0.062
    # Two drawers on the left, doors under the sink.
    for i, y in enumerate((0.1, 0.305, 0.51)):
        p.add(door(0.5, 0.185, 0.04, 0.05, 0.035, 0.01, 2).move(-0.54, y, front), fronts)
        knob(p, -0.54, y + 0.092, front + 0.03)
    for x, k in ((0.0, 0.17), (0.53, 0.36)):
        p.add(door(0.5, 0.595, 0.04, 0.06, 0.06, 0.014, 2).move(x, 0.1, front), fronts)
        knob(p, k, 0.52, front + 0.035)
    # A striped towel hangs over the middle door.
    cloth = slab(0.2, 0.02, 0.34, 0.02, 0.008, 2, 1, flat=3, bottom=False).turn(x=90).move(-0.05, 0.43, front + 0.047).warp(lambda x, y, z: (x * (1 + 0.1 * (0.6 - y)), y, z + 0.006 * np.cos(x * 70) * (0.62 - y) * 3))
    p.add(cloth, cloth_color)
    for y in (0.3, 0.34):
        p.add(stick(badge(rect(0.21, 0.022, 0.004, 1)(0, 0), 0.004, 0.002).move(-0.05, y), cloth), MILK)
    p.add(stick(badge(heart(0.07), 0.005).move(-0.05, 0.42), cloth), CORAL_DEEP)
    p.add(tube([(-0.17, 0.6, front + 0.055), (0.07, 0.6, front + 0.055)], 0.014, 6), BRASS, True)
    # Worktop with a hole for the basin.
    hx, hz = 0.42, 0.035
    outer, hole = rect(w, d, 0.07, 4, 3), rect(0.6, 0.36, 0.11, 4, 3)(0, 0)
    prof = curve([(0.05, h - 0.075), (0, h - 0.075, 0.03), (0, h, 0.03), (0.05, h)], 3)
    rings = [at_y(outer(i, 0), y) for i, y in prof]
    rings.append(at_y((outer(0.05, 0) + hole + (hx, hz)) / 2, h))
    rings.append(at_y(hole, h, hx, hz))
    p.add(loft(rings), top or (lambda v: rgb("#f7dcb4") * (1 - 0.1 * (np.sin(v[:, 0] * 9) > 0.2))[:, None]))
    basin = curve([(-0.02, h - 0.01), (-0.02, h + 0.012, 0.011), (0.018, h + 0.012, 0.011), (0.035, h - 0.17, 0.06), (0.13, h - 0.175)], 3)
    s = sweep(rect(0.6, 0.36, 0.11, 4), basin)
    s.f = s.f[:-40] + s.f[-20:]
    p.add(s.move(hx, 0, hz), MILK, gloss=True, ao=0.8)
    p.add(lathe([(0.0, 0), (0.035, 0), (0.03, 0.008, 0.004), (0, 0.008)], 12, 2).move(hx, h - 0.173, hz), BRASS, gloss=True)
    # Tap: a tall gooseneck over the basin.
    tz = -0.2
    p.pivot("tap", hx, h, tz)
    p.add(lathe([(0, 0), (0.05, 0), (0.05, 0.02, 0.01), (0.03, 0.035, 0.01), (0.027, 0.06), (0, 0.06)], 14, 2).move(hx, h, tz), BRASS, True, "tap")
    neck = [(hx, h + 0.04, tz), (hx, h + 0.17, tz)] + [(hx, h + 0.2 + 0.075 * math.sin(a), tz + 0.075 - 0.075 * math.cos(a)) for a in np.linspace(0, math.pi, 8)] + [(hx, h + 0.165, tz + 0.15)]
    p.add(tube(neck, 0.021, 10), BRASS, True, "tap")
    p.add(tube([(hx, h + 0.175, tz + 0.15), (hx, h + 0.145, tz + 0.15)], 0.028, 10), BRASS, True, "tap")
    for side, color in ((-1, CORAL), (1, SKY_DEEP)):
        p.add(tube([(hx, h + 0.06, tz), (hx + side * 0.075, h + 0.075, tz)], 0.012, 8), BRASS, True, "tap")
        p.add(ball(0.026, k=2).move(hx + side * 0.09, h + 0.078, tz), color, True, "tap")
    return p


def fridge():
    p = Prop("fridge")
    for x in (-0.27, 0.27):
        p.add(lathe([(0, 0), (0.05, 0), (0.06, 0.09), (0, 0.09)], 12, 1).move(x, 0, 0.12), BRASS, True)
        p.add(lathe([(0, 0), (0.05, 0), (0.06, 0.09), (0, 0.09)], 12, 1).move(x, 0, -0.18), BRASS, True)
    p.add(slab(0.8, 0.46, 1.74, 0.2, 0.05, 6, 3, flat=2).turn(x=90).move(0, 0.93, -0.3), (MINT_DEEP, MINT))
    shell = lambda h, y: slab(0.78, 0.13, h, 0.18, 0.055, 6, 3, dome=0.012, flat=2).turn(x=90).move(0, y + h / 2, 0.145)
    doors = [p.add(shell(1.13, 0.085), ("#93d3c2", "#b4e4d6")), p.add(shell(0.56, 1.23), ("#b4e4d6", "#c6eee2"))]
    # Chrome handles and a cream belt.
    for y0, y1 in ((0.85, 1.12), (1.3, 1.48)):
        p.add(tube([(-0.29, y0, 0.3), (-0.29, y1, 0.3)], 0.021, 8), MILK, True)
        for y in (y0 + 0.03, y1 - 0.03):
            p.add(tube([(-0.29, y, 0.26), (-0.29, y, 0.3)], 0.016, 6, False), MILK, True)
    # Magnets and a drawing by somebody small.
    p.add(stick(paw(0.2, 0.016).move(0.15, 1.52), doors), CORAL, True)
    p.add(stick(badge(rect(0.21, 0.26, 0.015, 2)(0, 0), 0.006, 0.004).turn(z=-6).move(0.1, 0.8), doors), "#fffdf8")
    p.add(stick(badge(heart(0.11), 0.004).turn(z=-6).move(0.1, 0.79), doors, 0.005), CORAL)
    p.add(stick(dome(0.045, 0.045, 0.02).move(0.115, 0.91), doors, 0.003), HONEY, True)
    p.add(stick(badge(star(0.1), 0.014).move(-0.1, 1.06), doors), HONEY, True)
    return p


def bag_body(w, h, d, top=0.86, flat=(3, 6, 2)):
    """Pillow-shaped paper bag, squeezed flat at the sealed top."""
    s = box(w, h, d, 0.05, 2, flat, 0.0)

    def squeeze(x, y, z):
        t = y / h
        fat = np.interp(t, [0, 0.12, 0.45, 0.75, top, 1], [0.9, 1, 1, 0.75, 0.16, 0.12])
        wide = np.interp(t, [0, 0.12, 0.5, top, 1], [0.93, 1, 0.97, 0.93, 0.97])
        belly = 1 - 0.22 * (2 * x / w) ** 2
        return x * wide, y, z * fat * belly
    return s.warp(squeeze)


def food_bag():
    p = Prop("food-bag")
    bag = p.add(bag_body(0.41, 0.6, 0.25), faces(lambda v: pick(v[:, 1] > 0.5, CORAL_DEEP, CORAL)))
    p.add(stick(join([badge(rect(0.015, 0.05, 0.007, 2)(0, 0), 0.006).move(-0.16 + i * 0.04, 0.555) for i in range(9)]), bag), CREAM)
    p.add(tube([(-0.185, 0.505, 0), (0.185, 0.505, 0)], 0.026, 8), HONEY)
    oval = np.stack([0.135 * np.cos(np.linspace(0, 2 * math.pi, 28, False)), 0.15 * np.sin(np.linspace(0, 2 * math.pi, 28, False))], -1)
    p.add(stick(badge(oval, 0.01, 0.008, n_in=4).move(0, 0.24), bag), CREAM)
    p.add(stick(paw(0.21, 0.014).move(0, 0.235), bag, 0.008), TEAL)
    kibble(p, [(0.17, 0.014, 0.12), (0.2, 0.014, 0.07)], 0.02)
    return p


def food_bag_torn():
    p = Prop("food-bag-torn")
    n, rng = 32, random.Random(5)
    t = np.arange(n) / n * 2 * math.pi
    jag = np.array([(0.0, 0.028, 0.045, 0.022)[i % 4] * (1.0 + 0.5 * math.sin(i * 1.9)) - 0.06 * max(0, math.sin(t[i])) for i in range(n)])

    def ring_(along, w, h, rip=0.0, lift=0.0):
        x = w / 2 * np.sign(np.cos(t)) * np.abs(np.cos(t)) ** 0.75
        y = h / 2 * np.sign(np.sin(t)) * np.abs(np.sin(t)) ** 0.75
        y = np.maximum(y + h / 2 + lift, 0.004 + lift)
        return np.stack([x, y, along + jag * rip], -1)
    out = [ring_(-0.3, 0.3, 0.1), ring_(-0.29, 0.37, 0.17), ring_(-0.24, 0.42, 0.23), ring_(-0.1, 0.43, 0.25), ring_(0.05, 0.42, 0.24), ring_(0.15, 0.43, 0.26, 0.5), ring_(0.21, 0.47, 0.3, 1.2)]
    inn = [ring_(0.205, 0.455, 0.285, 1.2, 0.006), ring_(0.12, 0.4, 0.235, 0.5, 0.01), ring_(0.0, 0.38, 0.2, 0, 0.012), ring_(-0.15, 0.36, 0.16, 0, 0.012)]
    flip = lambda s: Shape(s.v, [f[::-1] for f in s.f])
    s = loft(out, True, False)
    test = np.cross(s.v[s.f[40][1]] - s.v[s.f[40][0]], s.v[s.f[40][2]] - s.v[s.f[40][0]])
    inward = test @ (s.v[s.f[40][0]] - s.v.mean(0)) < 0
    shell, lining = loft(out, True, False), loft([out[-1]] + inn, False, True)
    if inward:
        shell, lining = flip(shell), flip(lining)
    spin = lambda q: q.turn(y=-14)
    p.add(spin(shell), CORAL)
    p.add(spin(lining), faces(lambda v: pick(v[:, 2] > 0.17, CORAL_LIGHT, "#dfb285")), ao=0.8)
    p.add(spin(paw(0.19, 0.014).turn(x=-90).move(0.0, 0.243, -0.1)), CREAM)
    mound = [(rng.gauss(0, 0.09), 0.02, 0.1 + abs(rng.gauss(0, 0.13))) for _ in range(16)] + [(rng.gauss(0, 0.06), 0.05, 0.08 + rng.random() * 0.08) for _ in range(7)]
    c, sn = math.cos(math.radians(-14)), math.sin(math.radians(-14))
    kibble(p, [(c * x + sn * z, y - 0.004, -sn * x + c * z) for x, y, z in mound], 0.024)
    return p


def bowl_shell(p, w, h, color, inside):
    r = w / 2
    p.add(lathe([(0, 0), (r * 0.94, 0), (r, 0.018, 0.016), (r * 0.86, h, 0.016), (r * 0.74, h, 0.012), (r * 0.6, 0.03, 0.03), (0, 0.026)], 26, 3), faces(lambda v: pick(
        (np.hypot(v[:, 0], v[:, 2]) < r * 0.8) & (v[:, 1] > 0.02), inside, color)), gloss=True, ao=0.8)


def bowl():
    p = Prop("bowl")
    bowl_shell(p, 0.36, 0.12, TEAL, CREAM)
    p.add(paw(0.062, 0.008, 8).turn(x=-13).move(0, 0.062, 0.165), CREAM)
    return p


def bowl_water():
    p = Prop("bowl-water")
    bowl_shell(p, 0.34, 0.11, SKY_DEEP, MILK)
    drop = smooth([(0, 0.6), (0.22, 0.18), (0.36, -0.15), (0.2, -0.45), (-0.2, -0.45), (-0.36, -0.15), (-0.22, 0.18)], 1) * 0.055
    p.add(badge(drop, 0.008).turn(x=-13).move(0, 0.055, 0.155), MILK)
    p.pivot("water", 0, 0.082, 0)
    p.add(lathe([(0, 0.07), (0.12, 0.07), (0.122, 0.082, 0.003), (0, 0.082)], 26, 1), "#9fdcf0", True, "water", ao=0.3)
    p.add(tube([(0.085 * math.cos(a), 0.0825, 0.085 * math.sin(a)) for a in np.linspace(3.5, 4.5, 7)], 0.0045, 5), "#ffffff", True, "water", ao=0)
    return p


def jar(p, x, y, z, r, h, fill, lid):
    p.add(lathe([(0, 0), (r, 0, r * 0.3), (r, h, r * 0.35), (r * 0.7, h), (0, h)], 14, 2).move(x, y, z), fill, True)
    p.add(lathe([(0, 0), (r * 0.9, 0, 0.006), (r * 0.9, r * 0.5, 0.012), (0, r * 0.5)], 14, 2).move(x, y + h - 0.004, z), lid)


def wall_shelf():
    p = Prop("wall-shelf", wall=True)
    p.add(panel(0.94, 0.36, 0.025, 0.09, 0.012, flat=3).move(0, -0.2, 0), MINT)
    p.add(box(1.0, 0.045, 0.2, 0.02, 2, (4, 1, 1)).move(0, -0.11, 0.11), WOOD)
    for x in (-0.36, 0.36):
        p.add(tube(spline([(x, -0.225, 0.03), (x, -0.215, 0.08), (x, -0.17, 0.14), (x, -0.11, 0.16)], 3), 0.016, 7), WOOD_DEEP)
    top = -0.066
    jar(p, -0.38, top, 0.12, 0.065, 0.15, HONEY_LIGHT, TEAL)
    jar(p, -0.235, top, 0.11, 0.052, 0.21, "#f3b7a6", CREAM)
    jar(p, -0.11, top, 0.12, 0.055, 0.12, "#cfe6b8", CORAL)
    p.add(badge(heart(0.05), 0.006).move(-0.235, top + 0.1, 0.16), MILK)
    # Cup with a handle and a tiny plant.
    p.add(lathe([(0, 0), (0.045, 0, 0.015), (0.056, 0.1, 0.006), (0.046, 0.1, 0.006), (0.04, 0.02), (0, 0.02)], 14, 2).move(0.06, top, 0.12), CREAM, True)
    p.add(tube([(0.11, top + 0.08, 0.12), (0.14, top + 0.07, 0.12), (0.14, top + 0.04, 0.12), (0.107, top + 0.03, 0.12)], 0.009, 6), CREAM, True)
    p.add(lathe([(0, 0), (0.055, 0, 0.012), (0.07, 0.1, 0.008), (0, 0.1)], 14, 2).move(0.34, top, 0.12), CORAL)
    for i in range(7):
        a = i * 2.4
        leaf = egg(0.028, 0.075, 0.016, 7, 5).move(0, 0.06, 0).turn(x=14 + i * 5).turn(y=math.degrees(a)).move(0.34, top + 0.085, 0.12)
        p.add(leaf, (SAGE, "#b5dfa6"))
    return p


PROPS = {"counter": counter, "fridge": fridge, "food-bag": food_bag, "food-bag-torn": food_bag_torn, "bowl": bowl, "bowl-water": bowl_water, "wall-shelf": wall_shelf}
