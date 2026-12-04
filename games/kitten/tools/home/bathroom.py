"""Bathroom props, accent sky blue."""
import math
import random

import numpy as np

from kit import *  # noqa: F403


def litter_box():
    p = Prop("litter-box")
    w, d = 0.9, 0.62
    prof = curve([(0.2, 0), (0.06, 0, 0.03), (0.035, 0.17, 0.015), (0.0, 0.18, 0.018), (0.0, 0.26, 0.024), (0.05, 0.26, 0.022), (0.075, 0.06, 0.04), (0.2, 0.06)], 3)

    def low_front(x, y, z):
        t = np.clip((z - 0.1) / 0.17, 0, 1)
        top = 0.26 - 0.1 * t * t * (3 - 2 * t)
        return x, np.where(y > 0.06, 0.06 + (y - 0.06) * (top - 0.06) / 0.2, y), z
    s = sweep(rect(w, d, 0.15, 5, 4), prof).warp(low_front)
    row = np.repeat(np.arange(len(prof) - 1), len(rect(w, d, 0.15, 5, 4)(0, 0)))
    rim_from = next(i for i, q in enumerate(prof) if q[1] > 0.168)
    row = np.concatenate([row, np.full(len(s.f) - len(row), -1)])
    p.add(s, faces(lambda v: pick((row > rim_from) & (row < rim_from + 12), MILK, pick(row > rim_from, "#d9eff6", SKY_DEEP))), ao=0.8)
    front = s
    p.add(stick(paw(0.085, 0.01).move(0, 0.062), front), MILK)
    # Sand: rings of a bumpy surface with a few coloured grains.
    rng = np.random.default_rng(4)
    edge_ = rect(w, d, 0.15, 4, 5)(0.072, 0)
    sand = loft([at_y(edge_ * k, 0.12 if k < 0.97 else 0.112) for k in (1.0, 0.94, 0.82, 0.68, 0.52, 0.35, 0.16)], False, True)
    inner = np.abs(sand.v[:, 1] - 0.12) < 1e-6
    sand.v[:, 1] += inner * (rng.normal(0, 0.004, len(sand.v)) + 0.007 * np.sin(sand.v[:, 0] * 17) * np.cos(sand.v[:, 2] * 15))
    grain = rng.random(len(sand.v))[:, None]
    p.pivot("sand", 0, 0.12, 0)
    p.add(sand, lambda v: rgb("#f0dcb8") * (0.86 + 0.16 * grain), node="sand", ao=0.5, edge=0.25, crease=180)
    for i in range(26):
        a, r = i * 2.399, math.sqrt((i + 0.5) / 26)
        c = ["#fff6e4", "#a9d8e8", "#e3c08d", "#fff6e4"][i % 4]
        p.add(egg(0.011, 0.007, 0.011, 5, 3).move(0.35 * r * math.cos(a), 0.126, 0.2 * r * math.sin(a)), c, node="sand", ao=0.4, crease=180)
    return p


SOCKS = [CORAL, HONEY, "#8fd0b4", LAVENDER, CREAM, SKY_DEEP]


def washer():
    p = Prop("washer")
    w, h, d, cy, hole = 0.75, 0.8, 0.56, 0.36, 0.215
    for x in (-0.28, 0.28):
        for z in (-0.2, 0.2):
            p.add(lathe([(0, 0), (0.045, 0), (0.04, 0.06), (0, 0.06)], 10, 1).move(x, 0, z), SKY_DEEP)
    # Case lies on its back while it is built: outline in x/height, sweep along the depth.
    n = 4 * (5 + 3)
    box_ = rect(w, h, 0.1, 5, 4)
    ring_ = [at_y(box_(i, 0), y) for i, y in curve([(0.2, 0), (0, 0, 0.05), (0, d, 0.06), (0.07, d)], 3)]
    flat_hole = []
    for x, z in box_(0.07, 0):
        a = math.atan2(z - (h / 2 - cy), x)
        flat_hole.append((hole * math.cos(a), hole * math.sin(a) + (h / 2 - cy)))
    flat_hole = np.array(flat_hole)
    ring_ += [at_y((box_(0.07, 0) + flat_hole) / 2, d), at_y(flat_hole, d), at_y(flat_hole, d - 0.06)]
    case = loft(ring_, True).turn(x=90).move(0, 0.05 + h / 2, -d / 2)
    p.add(case, ("#cfe9f2", "#f3fbfd"))
    y0 = 0.05 + cy
    lift = lambda s: s.turn(x=90).move(0, y0, d / 2)
    p.add(lift(lathe([(0.235, -0.1), (0.255, -0.02), (0.285, 0.0, 0.01), (0.275, 0.05, 0.03), (0.2, 0.05, 0.02), (0.185, -0.05), (0.185, -0.3), (0.12, -0.3)], 26, 2, False)), faces(lambda v: pick(v[:, 2] < d / 2 - 0.01, "#8aa9bb", SKY)), True, ao=0.9)
    p.add(box(0.05, 0.11, 0.035, 0.016, 1).move(0.235, y0 - 0.055, d / 2 + 0.028), CORAL, True)
    # Control strip with a sleepy face.
    front = d / 2
    p.add(badge(rect(0.66, 0.12, 0.05, 4)(0, 0), 0.018, 0.012).move(0, 0.775, front - 0.003), SKY)
    p.add(badge(rect(0.2, 0.08, 0.035, 3)(0, 0), 0.01).move(-0.2, 0.775, front + 0.014), MILK)
    for x in (-0.245, -0.155):
        p.add(tube([(x + 0.016 * math.cos(a), 0.785 - 0.016 * math.sin(a), front + 0.026) for a in np.linspace(0, math.pi, 6)], 0.0045, 5), DARK)
    p.add(tube([(-0.2 + 0.01 * math.cos(a), 0.765 - 0.01 * math.sin(a), front + 0.026) for a in np.linspace(0, math.pi, 5)], 0.0035, 4), DARK)
    for x in (-0.275, -0.125):
        p.add(dome(0.026, 0.016, 0.004, 8).move(x, 0.763, front + 0.024), PINK)
    p.add(lathe([(0, 0), (0.042, 0), (0.038, 0.03, 0.01), (0, 0.03)], 16, 2).turn(x=90).move(0.06, 0.775, front + 0.012), HONEY, True)
    p.add(box(0.01, 0.034, 0.01, 0.004, 1).move(0.06, 0.773, front + 0.04), MILK)
    for x, c in ((0.16, CORAL), (0.225, "#8fd0b4"), (0.29, MILK)):
        p.add(dome(0.042, 0.042, 0.016, 10).move(x, 0.775, front + 0.014), c, True)
    # Drum with clothes, turning around z.
    p.pivot("drum", 0, y0, d / 2 - 0.13)
    z0 = d / 2 - 0.2
    p.add(lathe([(0, 0), (0.18, 0), (0.18, 0.02), (0, 0.02)], 20, 1).turn(x=90).move(0, y0, z0), "#a7c3d1", node="drum")
    for i in range(6):
        a = i * math.pi / 3 + 0.5
        p.add(dome(0.03, 0.03, 0.003, 8, 1).move(0.135 * math.cos(a), y0 + 0.135 * math.sin(a), z0 + 0.021), "#6f90a2", node="drum")
    rng = random.Random(8)
    for i, c in enumerate(SOCKS + [CORAL_LIGHT]):
        a = -2.9 + i * 0.44
        r = 0.095 + 0.02 * (i % 2)
        cloth = egg(0.07, 0.045, 0.05, 9, 6).warp(lambda x, y, z: (x, y + 0.012 * np.sin(x * 60 + i), z + 0.012 * np.cos(x * 70 + y * 50 + i)))
        p.add(cloth.turn(z=math.degrees(a) + 90 + rng.uniform(-25, 25)).move(r * math.cos(a), y0 + r * math.sin(a), z0 + 0.065 + 0.02 * (i % 3)), c, node="drum", crease=180)
    # A shine on the glass.
    for a0, a1, r in ((2.0, 2.75, 0.155), (2.9, 3.05, 0.155)):
        p.add(tube([(r * math.cos(a), y0 + r * math.sin(a), d / 2 + 0.005) for a in np.linspace(a0, a1, 6)], 0.008, 5), "#ffffff", True, ao=0)
    p.add(stick(paw(0.1, 0.008).move(-0.27, 0.12), case), SKY)
    return p


def bathtub(name="bathtub", light=SKY, deep=SKY_DEEP, mark=MILK):
    p = Prop(name)
    w, d, h = 1.5, 0.75, 0.55
    out = rect(w, d, 0.35, 6, 2)
    prof = curve([(0.3, 0.085), (0.17, 0.085, 0.08), (0.075, 0.3, 0.2), (0.05, 0.47, 0.02), (0.0, 0.485, 0.03), (0.0, 0.55, 0.03), (0.07, 0.55, 0.03), (0.105, 0.4, 0.1), (0.17, 0.14, 0.09), (0.3, 0.14)], 2)
    tub = sweep(out, prof)
    tub.warp(lambda x, y, z: (x, y - np.clip((y - 0.3) / 0.25, 0, 1) * 0.045 * (1 - np.clip(np.abs(x) / 0.72, 0, 1) ** 2), z))
    n = len(out(0, 0))
    row = np.repeat(np.arange(len(prof) - 1), n)
    row = np.concatenate([row, [-1] * n, [99] * n])
    lip = next(i for i, q in enumerate(prof) if q[1] > 0.46)
    p.add(tub, faces(lambda v: pick(row > lip, MILK, rgb(deep) * (1 - v[:, 1:2]) + rgb(light) * v[:, 1:2])), True, ao=0.75)
    # Paw-shaped feet.
    for x in (-0.46, 0.46):
        for z in (-0.17, 0.2):
            p.add(tube([(x * 0.93, 0.16, z * 0.9), (x, 0.06, z)], lambda t: 0.055 - 0.01 * t, 9), BRASS, True, ao=0.4)
            p.add(egg(0.072, 0.045, 0.08, 10, 6).move(x, 0.044, z + 0.015), BRASS, True)
            if z > 0:
                for t in (-0.042, 0, 0.042):
                    p.add(egg(0.026, 0.026, 0.026, 7, 4).move(x + t, 0.03, z + 0.078), "#ffd98f", True)
    p.add(stick(badge(heart(0.15), 0.012, n_in=2).move(0, 0.31), tub), mark)
    # Foam: soft mound with bubbles.
    rng = random.Random(2)
    p.pivot("foam", 0, 0.4, 0)
    mound = sweep(rect(w - 0.2, d - 0.2, 0.26, 4, 2), [(0.0, 0.37), (0.02, 0.405), (0.08, 0.43), (0.16, 0.435), (0.24, 0.43)])
    m = len(rect(1, 1, 0.2, 4, 2)(0, 0))
    mound.f = [f for f in mound.f if len(mound.v) - 2 not in f]
    mound.v[:, 1] += np.array([rng.uniform(-0.008, 0.012) for _ in mound.v])
    p.add(mound, "#f4fbff", node="foam", ao=0.4, crease=180)
    for i in range(17):
        a = i * 2.399
        q = math.sqrt((i + 0.6) / 17)
        r = rng.uniform(0.07, 0.125) * (1.1 - 0.3 * q)
        p.add(egg(r, r * 0.85, r, 9, 6).move(0.54 * q * math.cos(a), 0.425 + r * 0.05, 0.2 * q * math.sin(a)), ("#e6f5fc", "#ffffff"), node="foam", ao=0.35, crease=180)
    for i in range(5):
        a = i * 1.3
        r = 0.02 + 0.008 * (i % 2)
        p.add(egg(r, n=8, m=5).move(0.4 * math.cos(a), 0.54, 0.16 * math.sin(a)), ["#ffd9e4", "#cfeaff", "#fff3c9"][i % 3], True, "foam", ao=0.2)
    return p


def paper_holder():
    p = Prop("paper-holder", wall=True)
    # Wall plate: a cat's head.
    half = [(0.06, 0.105), (0.095, 0.165), (0.13, 0.15), (0.14, 0.05), (0.135, -0.04), (0.08, -0.11)]
    head = [(0, 0.1)] + half + [(0, -0.12)] + [(-x, y) for x, y in half[::-1]]
    p.add(badge(smooth(head, 2), 0.028, 0.014, n_in=2), SKY)
    for x in (-0.045, 0.045):
        p.add(egg(0.011, 0.014, 0.008, 8, 5).move(x, 0.092, 0.03), DARK, True)
    for x in (-0.125, 0.125):
        p.add(tube([(x, 0.0, 0.015), (x, 0.0, 0.1)], 0.016, 8), MILK, True)
    p.add(tube([(-0.14, 0, 0.1), (0.14, 0, 0.1)], 0.015, 8), WOOD_DEEP)
    for x in (-0.135, 0.135):
        p.add(egg(0.02, n=10, m=6).move(x, 0, 0.1), HONEY, True)
    p.pivot("roll", 0, -0.005, 0.1)
    roll = lathe([(0.026, -0.1), (0.078, -0.1, 0.012), (0.078, 0.1, 0.012), (0.026, 0.1)], 22, 2, False)
    p.add(roll.turn(z=90).move(0, -0.005, 0.1), "#fffdf9", node="roll")
    for x in (-0.1006, 0.1006):
        p.add(lathe([(0.022, 0), (0.034, 0), (0.034, 0.003), (0.022, 0.003)], 14, 1, False).turn(z=90).move(x + 0.0015, -0.005, 0.1), WOOD, node="roll")
    sheet = panel(0.19, 0.13, 0.006, 0.012, 0.002, flat=3).warp(lambda x, y, z: (x, y - 0.145 + 0.006 * np.cos(x * 60), z + 0.172 + 0.012 * (0.13 - y) / 0.13))
    p.pivot("sheet", 0, -0.005, 0.175)
    p.add(sheet, "#fffdf9", node="sheet")
    p.add(stick(paw(0.06, 0.003).move(0, -0.08), sheet), SKY, node="sheet")
    return p


def cabinet():
    p = Prop("cabinet", wall=True)
    p.add(panel(0.6, 0.6, 0.16, 0.1, 0.03, seg=5, flat=3).move(0, -0.3, 0), (SKY_DEEP, SKY))
    face = p.add(door(0.5, 0.5, 0.035, 0.07, 0.05, 0.012, 4).move(0, -0.25, 0.155), ("#e6f5f9", "#f8fdfe"))
    sign = p.add(stick(badge(heart(0.3, 3), 0.022, 0.016, dome=0.012, n_in=3).move(0, 0.005), face), "#7cc48a", True)
    p.add(stick(paw(0.12, 0.01).move(0, 0.01), sign), MILK)
    p.add(egg(0.022, n=10, m=6).move(0.215, -0.02, 0.2), HONEY, True)
    for y in (-0.15, 0.15):
        p.add(tube([(-0.262, y - 0.03, 0.168), (-0.262, y + 0.03, 0.168)], 0.014, 7), HONEY, True)
    return p


def laundry_basket():
    p = Prop("laundry-basket")
    # Thick rope coiled into a pot.
    coils, prof = 7, [(0.0, 0.004), (0.14, 0.004)]
    for i in range(coils):
        r = 0.175 + 0.035 * math.sin((i + 0.6) / coils * 2.6)
        for t in (-70, -25, 25, 70):
            prof.append((r + 0.026 * math.cos(math.radians(t)) - 0.01, 0.03 + i * 0.055 + 0.03 * math.sin(math.radians(t))))
    s = sweep(lambda inset, _: circle(28)(0, max(inset, 1e-3)), prof)
    s.f = s.f[:-28]
    p.add(s, faces(lambda v: pick((np.round((v[:, 1] - 0.03) / 0.055) % 3 == 1), "#f3c08f", "#fbe6c4")), edge=0.25, crease=180)
    for x in (-1, 1):
        p.add(tube(spline([(x * 0.2, 0.3, -0.05), (x * 0.225, 0.35, -0.045), (x * 0.228, 0.365, 0), (x * 0.225, 0.35, 0.045), (x * 0.2, 0.3, 0.05)], 2), 0.015, 6), "#e2b47a")
    # Cloth lining folded over the rim.
    lip = sweep(lambda inset, _: circle(28)(0, 0.222 - inset), curve([(0.022, 0.335), (0.0, 0.345, 0.012), (0.004, 0.43, 0.02), (0.045, 0.43, 0.02), (0.06, 0.3)], 2))
    k = 28
    lip.f = lip.f[:-2 * k]
    lip.v[:, 1] -= np.where(lip.v[:, 1] < 0.37, 0.012 * np.cos(np.arctan2(lip.v[:, 2], lip.v[:, 0]) * 14), 0)
    p.add(lip, SKY)
    p.add(stick(badge(heart(0.06), 0.006).move(0, 0.385), lip), MILK)
    # Laundry heap.
    rng = random.Random(6)
    for i, (x, z, r, c) in enumerate(((0, -0.02, 0.13, CREAM), (-0.09, 0.07, 0.1, CORAL_LIGHT), (0.09, 0.06, 0.1, HONEY_LIGHT), (0.07, -0.08, 0.1, LAVENDER), (-0.08, -0.07, 0.11, "#a9dccb"))):
        q = egg(r, r * 0.62, r, 14, 8).warp(lambda x_, y_, z_: (x_ + 0.008 * np.sin(y_ * 60 + i), y_ + 0.012 * np.sin(x_ * 45 + i) * np.cos(z_ * 40), z_))
        p.add(q.turn(y=rng.uniform(0, 90)).move(x * 0.95, 0.4 if i else 0.4, z * 0.95), c, crease=180)
    sock = tube(spline([(0.07, 0.44, 0.09), (0.1, 0.46, 0.165), (0.115, 0.41, 0.212), (0.115, 0.32, 0.212), (0.145, 0.285, 0.212)], 3), lambda t: 0.028 + 0.006 * t, 9)
    stripe = faces(lambda v: pick((np.arange(len(v)) // 9) % 3 == 0, CORAL, MILK))
    p.add(sock, stripe)
    return p


def mirror():
    """A cat's head of glass over a little shelf. The shelf is at y = 0."""
    p = Prop("mirror", wall=True)
    p.add(badge(cat_head(0.66, 0.9, 3), 0.05, 0.022, n_in=2, back=True).move(0, 0.4, 0), (SKY_DEEP, SKY))
    glass = p.add(badge(cat_head(0.54, 0.8, 3), 0.012, 0.006, n_in=3).move(0, 0.395, 0.047), ("#a5d3e8", "#e4f5fd"), True, ao=0.2)
    # Two streaks of light.
    for x, w, h in ((-0.07, 0.035, 0.26), (0.0, 0.018, 0.2)):
        p.add(stick(badge(rect(w, h, w * 0.48, 4)(0, 0), 0.003, 0.002).turn(z=-32).move(x, 0.42), glass), "#ffffff", True, ao=0)
    p.add(slab(0.6, 0.035, 0.16, 0.06, 0.016, 5, 2).move(0, -0.035, 0.09), WOOD)
    for x in (-0.2, 0.2):
        p.add(tube(spline([(x, -0.13, 0.02), (x, -0.1, 0.07), (x, -0.035, 0.12)], 3), 0.013, 8), WOOD_DEEP)
    # A cup with two brushes, a bottle and a duckling.
    p.add(lathe([(0, 0), (0.043, 0, 0.012), (0.048, 0.085, 0.006), (0.04, 0.085), (0.036, 0.02), (0, 0.02)], 18, 2).move(-0.19, 0, 0.1), CORAL_LIGHT, True)
    for dx, a, color in ((-0.012, 10, TEAL), (0.014, -12, HONEY)):
        p.add(tube([(0, 0.02, 0), (0, 0.15, 0)], 0.008, 7).turn(z=a).move(-0.19 + dx, 0, 0.1), color, True, ao=0.2)
        p.add(box(0.02, 0.035, 0.016, 0.006, 1).move(0, 0.135, 0.008).turn(z=a).move(-0.19 + dx, 0, 0.1), MILK, ao=0.2)
    p.add(lathe([(0, 0), (0.04, 0, 0.012), (0.042, 0.09, 0.025), (0.014, 0.12, 0.008), (0.014, 0.145), (0, 0.145)], 18, 3).move(0.07, 0, 0.1), (LAVENDER, LAVENDER_LIGHT), True)
    p.add(egg(0.02, 0.014, 0.02, 12, 8).move(0.07, 0.15, 0.1), MILK, True)
    p.add(egg(0.05, 0.035, 0.038, 14, 10).move(0.2, 0.033, 0.1), HONEY_LIGHT, True)
    p.add(egg(0.032, n=14, m=10).move(0.18, 0.083, 0.105), HONEY_LIGHT, True)
    p.add(egg(0.013, 0.007, 0.016, 8, 6).move(0.165, 0.079, 0.137), CORAL, True, ao=0)
    for dx in (-0.016, 0.014):
        p.add(egg(0.005, n=8, m=6).move(0.178 + dx, 0.092, 0.134), DARK, True, ao=0)
    return p


PROPS = {"mirror": mirror, "litter-box": litter_box, "washer": washer, "bathtub": bathtub, "paper-holder": paper_holder, "cabinet": cabinet, "laundry-basket": laundry_basket}
