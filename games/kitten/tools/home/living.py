"""Living room props, accent coral."""
import math
import random

import numpy as np

from kit import *  # noqa: F403


def couch(p, w, h, d, seat, colors, pads, arm=0.2, back=0.2):
    """Base, arms, back and seat cushions; the seat surface is exactly at y = seat."""
    base, body, light = colors
    for x in (-w / 2 + 0.12, w / 2 - 0.12):
        for z in (-d / 2 + 0.11, d / 2 - 0.11):
            p.add(lathe([(0, 0), (0.026, 0), (0.042, 0.1), (0, 0.1)], 9, 1).move(x, 0, z), WOOD_DEEP)
    inner = w - 2 * arm
    front = p.add(box(w - 0.08, seat - 0.17, d - 0.06, 0.06, 2, (3, 1, 1)).move(0, 0.07, 0.0), base)
    # Back: one soft roll with cat ears on its corners.
    half = [(w * 0.2, h), (w * 0.3, h + 0.0), (w * 0.4, h + 0.11), (w * 0.49, h + 0.02), (w * 0.5, seat * 0.9), (w * 0.49, 0.1)]
    outline = smooth([(0, h - 0.02)] + half + [(0, 0.1)] + [(-x, y) for x, y in half[::-1]], 2)
    k = (h - 0.1) / (outline[:, 1].max() - 0.1)
    outline[:, 1] = 0.1 + (outline[:, 1] - 0.1) * k
    p.add(badge(outline, back * 0.8, 0.065, n_in=2, back=True).move(0, 0, -d / 2), body)
    pad_w = inner / pads
    for i in range(pads):
        x = -inner / 2 + pad_w * (i + 0.5)
        p.add(cushion(pad_w - 0.004, 0.17, d - back * 0.7, 0.07, 0.012).move(x, seat - 0.177, back * 0.35 - 0.005), light)
        p.add(cushion(pad_w - 0.012, 0.15, h - seat - 0.02, 0.07, 0.02, (2, 1, 1)).turn(x=76).move(x, seat + (h - seat) * 0.42, -d / 2 + back * 0.62), light)
        p.add(dome(0.05, 0.05, 0.016, 10).turn(x=-14).move(x, seat + (h - seat) * 0.47, -d / 2 + back * 0.62 + 0.174), HONEY, True)
    for side in (-1, 1):
        a = cushion(arm, seat + 0.2 - 0.08, d - 0.02, 0.09, 0.01, (1, 1, 2)).move(side * (w / 2 - arm / 2), 0.08, 0.005)
        p.add(a, body)
        p.add(badge(circle(18)(0, arm * 0.3), 0.012, 0.01).move(side * (w / 2 - arm / 2), seat + 0.09, d / 2 + 0.002), light)
        p.add(badge(heart(arm * 0.3, 1), 0.01).move(side * (w / 2 - arm / 2), seat + 0.088, d / 2 + 0.012), base)
    return front


def toss_pillow(p, x, y, z, size, color, turn=(0, 0, 0), mark=None):
    s = cushion(size, size, size * 0.42, size * 0.2, size * 0.04, (2, 1, 1)).move(0, -size / 2, 0).warp(lambda a, b, c: (a, b, c * (1.12 - 1.1 * (np.abs(a * b) / (size * size / 4)))))
    place = lambda q: q.turn(*turn).move(x, y, z)
    decals = []
    if mark is not None:
        decals.append(stick(mark, s, 0.0))
    p.add(place(s), color)
    for q in decals:
        p.add(place(q), CREAM)


def sofa_model(scratched, name, colors, accents):
    p = Prop(name)
    w, h, d, seat = 1.5, 0.85, 0.72, 0.4
    couch(p, w, h, d, seat, colors, 2)
    toss_pillow(p, -0.44, seat + 0.135, -0.02, 0.27, accents[0], (-18, 24, 8), paw(0.15, 0.01))
    toss_pillow(p, 0.45, seat + 0.125, -0.02, 0.25, accents[1], (-18, -22, -6), badge(heart(0.13), 0.01))
    if scratched:
        rng = random.Random(4)

        body = join([q["s"] for q in p.parts])

        def claws(x, y, size, tilt, count=4):
            for i in range(count):
                n = size * (1 - 0.16 * abs(i - (count - 1) / 2 - 0.3))
                cut = lambda k: dome(0.05 * k, n * (0.65 + 0.35 * k), 0.003 + 0.01 * (1 - k), 10, 1).warp(lambda x, y, z: (x * (1.1 - (2 * np.abs(y) / n) ** 1.5), y, z))
                ox, oy = (i - (count - 1) / 2) * 0.052, 0.014 * (i % 2)
                place = lambda q: q.turn(z=tilt).move(x + ox, y + oy)
                p.add(stick(place(cut(1)), body, 0.003), "#b5605a", ao=0)
                p.add(stick(place(cut(0.5)), body, 0.006), "#fffaf0", ao=0)
        claws(-0.65, 0.23, 0.24, 14, 3)
        claws(0.65, 0.25, 0.26, -14, 3)
        claws(0.02, 0.17, 0.17, 16)
        claws(0.2, 0.66, 0.2, -18)
        # Fluff bursting out of the arm.
        for i in range(7):
            a = i * 2.4
            r = 0.026 + 0.01 * (i % 3)
            p.add(egg(r * 1.1, r, r, 8, 5).move(0.655 + 0.011 * i * math.cos(a), 0.115 + 0.006 * i * math.sin(a), d / 2 + 0.008 - i * 0.002), "#fffaf0", ao=0.5, crease=180)
        # Torn seat cushion with stuffing coming out.
        for i in range(9):
            a = i * 2.4
            r = 0.03 + 0.012 * (i % 3)
            p.add(egg(r * 1.2, r * 0.8, r, 8, 5).move(-0.25 + 0.016 * i * math.cos(a), 0.397, 0.22 + 0.009 * i * math.sin(a)), "#fffaf0", ao=0.5, crease=180)
        for x, z in ((0.28, 0.45), (0.36, 0.42), (-0.1, 0.44)):
            p.add(egg(0.034, 0.024, 0.03, 8, 5).move(x, 0.02, z), "#fffaf0", crease=180)
    return p


CORAL_SET = (CORAL_DEEP, CORAL, CORAL_LIGHT)


def rope_post(p, x, z, y0, y1, r=0.065):
    turns = max(2, round((y1 - y0) / 0.085))
    step = (y1 - y0) / turns
    prof = []
    for i in range(turns):
        prof += [(r - 0.008, y0 + i * step), (r + 0.006, y0 + (i + 0.5) * step)]
    prof.append((r - 0.008, y1))
    s = sweep(lambda inset, _: circle(10)(0, inset), prof)
    s.f = s.f[:-20]
    p.add(s.move(x, 0, z), faces(lambda v: pick(np.floor((v[:, 1] - y0) / step) % 2 == 0, "#f8e4c0", "#eed2a2")), edge=0.2, crease=180)


def platform(p, x, z, top, r, rim, pad):
    p.add(lathe([(0, 0), (r, 0, 0.03), (r, 0.085, 0.035), (r * 0.86, 0.08), (0, 0.06)], 22, 2).move(x, top - 0.09, z), rim)
    p.add(lathe([(0, 0), (r * 0.88, 0), (r * 0.88, 0.036, 0.026), (r * 0.5, 0.04), (0, 0.04)], 20, 1).move(x, top - 0.04, z), pad)


def cat_tree_model(name, rim, pad, base, head):
    p = Prop(name)
    p.add(slab(0.95, 0.08, 0.62, 0.2, 0.035, 4, 2), base)
    rope_post(p, -0.25, 0.08, 0.07, 0.48)
    rope_post(p, 0.22, 0.0, 0.07, 1.03)
    rope_post(p, -0.15, -0.21, 0.07, 1.63)
    platform(p, -0.25, 0.08, 0.55, 0.225, rim, pad)
    platform(p, 0.22, 0.0, 1.1, 0.245, rim, pad)
    platform(p, -0.15, -0.05, 1.7, 0.25, rim, pad)
    # A sleepy cat watches from the top.
    board = p.add(badge(cat_head(0.46), 0.05, 0.028, n_in=2, back=True).move(-0.15, 1.87, -0.3), head)
    cat_face(p, -0.15, 1.9, -0.246, 0.3)
    for side in (-1, 1):
        ear = smooth([(-0.035, -0.04), (0.035, -0.04), (0.012, 0.045), (-0.012, 0.045)], 1)
        p.add(stick(badge(ear, 0.006).turn(z=-side * 14).move(-0.15 + side * 0.172, 2.005), board), PINK)
    p.add(stick(paw(0.2, 0.01).turn(x=0), [box(2, 2, 0.01).move(0, -1, 0)]).turn(x=-90).move(0.2, 0.082, 0.2), CREAM)
    # Pompom on a string.
    px, py, pz = 0.36, 1.03, 0.17
    p.pivot("pompom", px, py, pz)
    p.add(tube([(px, py, pz), (px, py - 0.25, pz)], 0.005, 5), CREAM, node="pompom")
    rng = random.Random(1)
    core = ball(0.062, k=2).warp(lambda x, y, z: tuple(q * (1 + 0.1 * np.sin(x * 130 + 1) * np.sin(y * 130) * np.sin(z * 130 + 2)) for q in (x, y, z)))
    p.add(core.move(px, py - 0.3, pz), HONEY, node="pompom", ao=0.4, crease=180)
    return p


def carton():
    p = Prop("carton")
    w, d, h, t = 0.78, 0.62, 0.42, 0.016
    tan, dark, inside = "#e8bd86", "#c9965c", "#d8a86f"
    out = rect(w, d, 0.022, 2, 4)
    prof = [(0.2, 0), (0.004, 0), (0, 0.006), (0, h * 0.5), (0, h - 0.004), (0.004, h), (t - 0.004, h), (t, h - 0.004), (t, h * 0.5), (t, 0.03), (t + 0.01, 0.02), (0.15, 0.02), (0.25, 0.02)]
    s = sweep(out, prof)
    n = len(out(0, 0))
    row = np.concatenate([np.repeat(np.arange(len(prof) - 1), n), [-1] * n, [99] * n])
    front = p.add(s, faces(lambda v: pick(row > 6, inside, pick((row >= 4) & (row <= 6), "#f6d7a8", tan))), edge=0.2)
    # Flaps hang outwards.
    for turn, length, reach, tilt in ((0, w, 0.17, 38), (180, w, 0.17, 20), (90, d, 0.16, 30), (270, d, 0.16, 42)):
        f = slab(length - 0.03, 0.014, reach, 0.02, 0.005, 2, 1, flat=3).warp(lambda x, y, z: (x * (1 - 0.1 * (z / reach + 0.5)), y, z + reach / 2))
        f.turn(x=tilt).move(0, h - 0.012, (d if length == w else w) / 2 - 0.008).turn(y=turn)
        p.add(f, "#efc892")
    p.add(stick(paw(0.2, 0.004).move(0.2, 0.14), front), dark)
    p.add(stick(badge(rect(0.14, 0.09, 0.02, 2)(0, 0), 0.005).move(-0.23, 0.13), front), CREAM)
    p.add(stick(badge(heart(0.05), 0.004).move(-0.23, 0.13), front, 0.005), CORAL)
    for x in (-1, 1):
        hole = badge(rect(0.14, 0.045, 0.022, 3)(0, 0), 0.003).turn(y=x * 90).move(x * (w / 2 + 0.0), 0.28, 0)
        p.add(hole, "#8a5f3c", ao=0)
    return p


def book(p, x, y, z, w, h, color, tilt=0, lay=False):
    b = brick(w, h, 0.17, 0.009)
    band = brick(w + 0.003, h * 0.07, 0.174, 0.003).move(0, h * 0.74, 0)
    for s, c in ((b, color), (band, CREAM)):
        if lay:
            s.turn(z=90).move(h / 2, w / 2, 0)
        p.add(s.turn(z=tilt).move(x, y, z), c, edge=0.16)


def plush(p, x, y, z, s, fur, belly=CREAM):
    """Small sitting cat toy."""
    p.add(egg(0.34 * s, 0.36 * s, 0.3 * s, 10, 7).move(x, y + 0.34 * s, z), fur, crease=180)
    p.add(egg(0.2 * s, 0.24 * s, 0.1 * s, 8, 5).move(x, y + 0.33 * s, z + 0.23 * s), belly, crease=180)
    p.add(egg(0.42 * s, 0.35 * s, 0.34 * s, 12, 8).move(x, y + 0.92 * s, z), fur, crease=180)
    for side in (-1, 1):
        p.add(egg(0.12 * s, 0.2 * s, 0.07 * s, 6, 4, 0.2).turn(z=-side * 22).move(x + side * 0.26 * s, y + 1.24 * s, z), fur, crease=180)
        p.add(egg(0.1 * s, 0.08 * s, 0.15 * s, 7, 4).move(x + side * 0.18 * s, y + 0.08 * s, z + 0.24 * s), fur, crease=180)
    cat_face(p, x, y + 0.92 * s, z + 0.335 * s, 0.62 * s, sleepy=False)


def bookshelf():
    p = Prop("bookshelf")
    w, h, d = 0.9, 1.7, 0.32
    for x in (-0.36, 0.36):
        p.add(lathe([(0, 0), (0.035, 0), (0.05, 0.08), (0, 0.08)], 10, 1).move(x, 0, 0.03), WOOD_DEEP)
    s, inside = frame(w, h - 0.06, d, w - 0.13, h - 0.2, 0.07, 0.13, 0.08, seg=3, flat=2)
    p.add(s.move(0, 0.06, 0), faces(lambda v: pick(inside, "#ffd9c4", WOOD)))
    levels = [0.13, 0.5, 0.87, 1.24]
    for y in levels[1:]:
        p.add(box(w - 0.12, 0.035, d - 0.06, 0.012, 1, (3, 1, 1)).move(0, y - 0.035, -0.0), "#f7dab0")
    z = 0.02
    x = -0.35
    for wd, ht, c in ((0.05, 0.25, CORAL), (0.04, 0.22, HONEY), (0.06, 0.27, TEAL), (0.045, 0.23, LAVENDER)):
        book(p, x + wd / 2, levels[2], z, wd, ht, c)
        x += wd + 0.004
    book(p, x + 0.06, levels[2] + 0.008, z, 0.045, 0.24, SKY_DEEP, 14)
    plush(p, 0.22, levels[2], z + 0.02, 0.16, "#f5b487")
    for i, (wd, ln, c) in enumerate(((0.05, 0.3, SAGE), (0.045, 0.26, CORAL_LIGHT), (0.04, 0.22, HONEY_LIGHT))):
        book(p, 0.02 + i * 0.02, levels[1] + (0, 0.052, 0.099)[i], z, wd, ln, c, lay=True)
    for i, (r, c) in enumerate(((0.085, TEAL), (0.07, HONEY), (0.055, CORAL), (0.038, LAVENDER))):
        p.add(ring(r * 0.62, r * 0.42, 11, 6).move(-0.2, levels[1] + 0.03 + i * 0.047, z), c, True)
    p.add(egg(0.03, n=8, m=6).move(-0.2, levels[1] + 0.215, z), CREAM, True)
    # Top: plant and a framed heart. Bottom: basket with a ball.
    p.add(lathe([(0, 0), (0.05, 0, 0.012), (0.068, 0.1, 0.01), (0, 0.095)], 14, 2).move(-0.24, levels[3], z), TEAL, True)
    for i in range(8):
        p.add(egg(0.026, 0.085, 0.014, 6, 5).move(0, 0.07, 0).turn(x=12 + i * 5).turn(y=i * 137).move(-0.24, levels[3] + 0.08, z), (SAGE, "#b9e0a8"))
    pic = p.add(badge(rect(0.2, 0.24, 0.03, 3)(0, 0), 0.03, 0.012).turn(x=-8).move(0.15, levels[3] + 0.125, z - 0.03), HONEY_LIGHT)
    inner = p.add(stick(badge(rect(0.14, 0.18, 0.02, 2)(0, 0), 0.004).move(0.15, levels[3] + 0.125), pic), MILK)
    p.add(stick(badge(heart(0.1), 0.006).move(0.15, levels[3] + 0.125), inner), CORAL)
    tub = lathe([(0, 0), (0.12, 0, 0.03), (0.145, 0.15, 0.015), (0.125, 0.15, 0.01), (0.11, 0.08), (0, 0.08)], 18, 2)
    p.add(tub.move(-0.18, levels[0], z), CORAL_LIGHT)
    for q, (a, b, c, r) in enumerate(((-0.22, 0.17, 0.03, 0.06), (-0.13, 0.17, -0.02, 0.055), (-0.16, 0.19, 0.07, 0.045))):
        p.add(egg(r, n=10, m=7).move(a, levels[0] + b, z + c), [HONEY, SKY_DEEP, MILK][q], True)
    book(p, 0.1, levels[0], z, 0.05, 0.24, HONEY)
    book(p, 0.155, levels[0], z, 0.05, 0.27, CORAL_DEEP)
    book(p, 0.235, levels[0] + 0.01, z, 0.05, 0.25, MINT, 12)
    return p


def lamp():
    p = Prop("lamp")
    p.add(lathe([(0, 0), (0.17, 0, 0.02), (0.16, 0.045, 0.02), (0.04, 0.06, 0.03), (0.022, 0.12), (0, 0.12)], 24, 3), CORAL)
    p.add(tube([(0, 0.08, 0), (0, 0.6, 0), (0, 1.2, 0)], 0.02, 8), WOOD)
    for y in (0.14, 1.08):
        p.add(egg(0.036, 0.028, 0.036, 10, 6).move(0, y, 0), HONEY, True)
    # Shade with cat ears; a separate node so the game can make it glow.
    p.pivot("shade", 0, 1.1, 0)
    shade = lathe([(0.17, 1.14), (0.225, 1.1, 0.02), (0.155, 1.44, 0.07), (0.03, 1.455), (0, 1.455)], 26, 3)
    shade.f = shade.f[:-2 * 26] + shade.f[-26:]
    p.add(shade, ("#ffe3a8", "#fff4da"), node="shade", ao=0.3)
    p.add(lathe([(0, 1.13), (0.21, 1.13), (0, 1.13)], 20, 1), "#fff6d6", node="shade", ao=0)
    for side in (-1, 1):
        p.add(egg(0.055, 0.09, 0.035, 9, 6, 0.3).turn(z=-side * 24).move(side * 0.1, 1.45, 0), "#ffeec8", node="shade", ao=0.3, crease=180)
    face = Prop("face")
    cat_face(face, 0, 1.25, 0, 0.32, "#a9764f")
    for part in face.parts:
        p.add(stick(part["s"], shade), part["c"][0], node="shade", ao=0)
    p.add(tube([(0.1, 1.12, 0.1), (0.1, 0.94, 0.1)], 0.004, 4), CREAM)
    p.add(badge(heart(0.06), 0.02, 0.012).move(0.1, 0.92, 0.09), CORAL, True)
    return p


PROPS = {
    "sofa": lambda: sofa_model(False, "sofa", CORAL_SET, (HONEY_LIGHT, "#8fd0c4")),
    "sofa-scratched": lambda: sofa_model(True, "sofa-scratched", CORAL_SET, (HONEY_LIGHT, "#8fd0c4")),
    "cat-tree": lambda: cat_tree_model("cat-tree", CORAL, CREAM, SAGE, CORAL_LIGHT),
    "carton": carton, "bookshelf": bookshelf, "lamp": lamp,
}
