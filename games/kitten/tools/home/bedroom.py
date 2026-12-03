"""Bedroom props, accent lavender."""
import math

import numpy as np

from kit import *  # noqa: F403
from living import couch, toss_pillow


def bed_model(name, wood, cover, cover_dark, sheet, pillow):
    p = Prop(name)
    w, d, top = 1.75, 1.05, 0.45
    for x in (-0.76, 0.76):
        for z in (-0.4, 0.4):
            p.add(lathe([(0, 0), (0.04, 0), (0.058, 0.13), (0, 0.13)], 10, 1).move(x, 0, z), WOOD_DEEP)
    # Headboard with cat ears on the left, low board on the right; both face along x.
    half = [(0.14, 0.62), (0.26, 0.64), (0.4, 0.87), (0.5, 0.82), (0.515, 0.4), (0.5, 0.1)]
    outline = smooth([(0, 0.62)] + half + [(0, 0.1)] + [(-x, y) for x, y in half[::-1]], 2)
    outline[:, 1] *= 0.85 / outline[:, 1].max()
    board = badge(outline, 0.1, 0.045, n_in=2, back=True)
    place = lambda s: s.turn(y=90).move(-w / 2, 0, 0)
    p.add(place(board), wood)
    p.add(badge(rect(1.02, 0.42, 0.1, 4)(0, 0), 0.09, 0.04, n_in=2, back=True).turn(y=90).move(w / 2 - 0.09, 0.3, 0), wood)
    p.add(box(w - 0.14, 0.17, d - 0.07, 0.05, 2, (2, 1, 1)).move(0, 0.1, 0), wood)
    bedding(p, w, d, top, cover, cover_dark, sheet, pillow)
    return p


def bedding(p, w, d, top, cover, cover_dark, sheet, pillow):
    """Mattress, patchwork quilt and a pillow with ears. The kitten lies at y = top."""
    p.add(box(w - 0.18, 0.215, d - 0.07, 0.07, 2, (3, 1, 2)).move(-0.005, 0.232, 0), sheet)
    # Quilt hanging over both long sides.
    hz = d / 2 - 0.012
    path = [(-hz, 0.2), (-hz, top + 0.004, 0.09), (hz, top + 0.004, 0.09), (hz, 0.16)]
    cloth, hems = quilt(path, -0.26, w / 2 - 0.082, 6, 8, 0.02)
    # Patchwork.
    i = np.arange(len(cloth.f))
    patch = (i % 18) // 3 * 2 + (i // 18) // 3 * 3
    tones = np.array([rgb(c) for c in (cover, "#fbd9d6", cover_dark, "#fff0cf", cover)])
    p.add(cloth, faces(lambda v: tones[patch % 5]), crease=180, edge=0.15)
    for i, hem in enumerate(hems):
        r = 0.034 if i == 0 else 0.018
        p.add(tube(hem, r, 6), CREAM if i == 0 else cover_dark, crease=180)
    fold = cushion(0.16, 0.05, d + 0.0, 0.024, 0.0, (1, 1, 3)).move(-0.29, top - 0.015, 0)
    p.add(fold.warp(lambda x, y, z: (x, y - 0.12 * np.clip(np.abs(z) - 0.42, 0, 1) * 2, z * 0.985)), CREAM)
    # Pillow with ears.
    pil = cushion(0.36, 0.13, 0.62, 0.064, 0.03, (2, 1, 2)).turn(z=-14).move(-0.57, top + 0.015, 0)
    p.add(pil, pillow)
    for z in (-0.24, 0.24):
        p.add(egg(0.05, 0.1, 0.075, 8, 6, 0.4).turn(z=38).move(-0.735, top + 0.17, z), pillow, crease=180)


def wardrobe():
    p = Prop("wardrobe")
    w, h, d = 1.1, 1.78, 0.5
    for x in (-0.44, 0.44):
        for z in (-0.17, 0.17):
            p.add(lathe([(0, 0), (0.04, 0), (0.055, 0.07), (0, 0.07)], 10, 1).move(x, 0, z), WOOD_DEEP)
    s, inside = frame(w, h - 0.05, d, w - 0.12, h - 0.17, 0.05, 0.14, 0.07)
    p.add(s.move(0, 0.05, -0.02), faces(lambda v: pick(inside, "#f3e6fb", LAVENDER)))
    for side in (-1, 1):
        ear = smooth([(-0.15, 0), (0.15, 0), (0.07, 0.17), (-0.05, 0.17)], 2)
        p.add(badge(ear * (side, 1), 0.1, 0.045, n_in=1, back=True).move(side * 0.34, h - 0.035, -0.08), LAVENDER)
        p.add(badge(ear * (side * 0.5, 0.5), 0.012).move(side * 0.345, h - 0.005, 0.017), PINK)
    # Rail with clothes, high enough for a kitten to hide below.
    p.add(tube([(-0.48, 1.55, -0.06), (0.48, 1.55, -0.06)], 0.015, 7), BRASS, True)
    for i, (x, c, ln, wd) in enumerate(((-0.36, CORAL_LIGHT, 0.5, 0.1), (-0.22, HONEY_LIGHT, 0.42, 0.085), (-0.06, "#a9dccb", 0.55, 0.1), (0.1, MILK, 0.45, 0.09), (0.24, SKY, 0.52, 0.09), (0.37, PINK, 0.4, 0.085))):
        rings = []
        t = np.linspace(0, 2 * math.pi, 14, False)
        for k, (f, g) in enumerate(((0, 0.3), (0.06, 0.85), (0.3, 0.75), (0.7, 1.0), (1, 1.15))):
            wave = 1 + 0.1 * np.sin(t * 4 + i) * f
            rings.append(np.stack([x + wd * 0.5 * g * np.cos(t) * wave, np.full(14, 1.49 - ln + ln * (1 - f)), -0.06 + 0.15 * g * np.sin(t) * wave], -1))
        dress = loft(rings[::-1], True, True)
        p.add(dress, c, crease=180)
        p.add(tube([(x, 1.48, -0.06), (x, 1.53, -0.06), (x, 1.575, -0.06)], 0.007, 5), BRASS, True)
    # Shoe box and folded blanket on the floor, at the back.
    p.add(brick(0.26, 0.12, 0.15, 0.014).move(-0.33, 0.1, -0.15), HONEY_LIGHT)
    p.add(brick(0.27, 0.035, 0.16, 0.01).move(-0.33, 0.2, -0.15), CORAL)
    for side, node in ((-1, "door-left"), (1, "door-right")):
        hinge = side * 0.5
        p.pivot(node, hinge, 0, d / 2 - 0.02)
        dw, dh = 0.495, h - 0.15
        shape = door(dw, dh, 0.04, 0.07, 0.07, 0.014, 3).move(side * (0.003 + dw / 2), 0.1, d / 2 - 0.018)
        p.add(shape, ("#d9c8f1", "#e9ddf9"), node=node)
        # Back of the door.
        p.add(badge(rect(dw - 0.02, dh - 0.02, 0.06, 3)(0, 0), 0.004).turn(y=180).move(side * (0.003 + dw / 2), 0.1 + dh / 2, d / 2 - 0.0185), "#cdb9ea", node=node, ao=0)
        p.add(egg(0.028, n=10, m=6).move(side * 0.055, 0.88, d / 2 + 0.04), HONEY, True, node)
        p.add(stick(paw(0.15, 0.01).move(side * 0.25, 1.33), shape), CREAM, node=node)
    return p


def nightstand():
    p = Prop("nightstand")
    for x in (-0.18, 0.18):
        for z in (-0.13, 0.13):
            p.add(lathe([(0, 0), (0.024, 0), (0.036, 0.1), (0, 0.1)], 9, 1).move(x, 0, z), WOOD_DEEP)
    p.add(box(0.47, 0.31, 0.38, 0.07, 2, (1, 1, 1)).move(0, 0.08, 0), (LAVENDER_DEEP, LAVENDER))
    p.add(slab(0.5, 0.045, 0.42, 0.09, 0.02, 4, 2).move(0, 0.38, 0), WOOD)
    for y in (0.115, 0.245):
        p.add(door(0.37, 0.115, 0.03, 0.035, 0.026, 0.008).move(0, y, 0.172), LAVENDER_LIGHT)
        p.add(egg(0.02, n=9, m=6).move(0, y + 0.057, 0.21), HONEY, True)
    # Mushroom lamp.
    top = 0.425
    p.add(lathe([(0, 0), (0.07, 0, 0.01), (0.045, 0.04, 0.02), (0.035, 0.17), (0, 0.17)], 16, 2).move(-0.09, top, -0.03), CREAM, True)
    p.pivot("shade", -0.09, top + 0.15, -0.03)
    p.add(lathe([(0, 0.135), (0.1, 0.135, 0.01), (0.145, 0.16, 0.025), (0.12, 0.27, 0.07), (0.05, 0.325, 0.04), (0, 0.325)], 20, 3).move(-0.09, top, -0.03), ("#ffd27a", "#ffe9b8"), node="shade", ao=0.3)
    for a, y, r in ((0.3, 0.24, 0.04), (1.3, 0.21, 0.032), (2.3, 0.25, 0.036)):
        q = 0.125 - (y - 0.18) * 0.28
        p.add(dome(r, r, 0.008, 9).turn(x=-22).turn(y=90 - math.degrees(a)).move(-0.09 + q * math.cos(a), top + y, -0.03 + q * math.sin(a)), "#fff8e6", node="shade", ao=0)
    # Book and a small clock.
    p.add(brick(0.12, 0.03, 0.16, 0.007).turn(y=14).move(0.13, top, -0.03), CORAL)
    p.add(brick(0.11, 0.026, 0.14, 0.007).turn(y=-6).move(0.13, top + 0.03, -0.03), SKY)
    p.add(lathe([(0, 0), (0.042, 0, 0.01), (0.042, 0.035, 0.01), (0, 0.035)], 16, 1).turn(x=90).move(0.13, top + 0.1, -0.04), HONEY, True)
    p.add(badge(circle(14)(0, 0.031), 0.003).move(0.13, top + 0.1, -0.004), MILK)
    p.add(brick(0.004, 0.02, 0.003, 0.001).move(0.13, top + 0.1, 0.0), DARK, ao=0)
    p.add(brick(0.015, 0.004, 0.003, 0.001).move(0.137, top + 0.098, 0.0), DARK, ao=0)
    return p


def robot():
    p = Prop("robot")
    for x in (-0.17, 0.17):
        p.add(lathe([(0, -0.02), (0.035, -0.02), (0.035, 0.02), (0, 0.02)], 12, 1).turn(z=90).move(x, 0.035, 0), DARK)
    body = p.add(lathe([(0, 0.02), (0.24, 0.02, 0.015), (0.28, 0.05, 0.02), (0.28, 0.085, 0.025), (0.235, 0.112, 0.02), (0.1, 0.122), (0, 0.124)], 36, 3), faces(lambda v: pick((v[:, 1] < 0.062), LAVENDER_DEEP, pick(np.hypot(v[:, 0], v[:, 2]) > 0.225, LAVENDER, MILK))), True)
    # Friendly face on the lid, readable from the front and above.
    up = lambda s: s.turn(x=-86).move(0, 0.119, 0.02)
    for x in (-0.085, 0.085):
        p.add(up(dome(0.052, 0.064, 0.012, 14, 2).move(x, 0.0)), DARK, True, ao=0)
        p.add(up(dome(0.018, 0.02, 0.006, 8).move(x + 0.01, 0.016, 0.01)), "#ffffff", True, ao=0)
        p.add(up(dome(0.05, 0.03, 0.005, 9).move(x * 1.75, -0.045)), PINK, ao=0)
    for side in (-1, 1):
        p.add(up(tube([(side * 0.018 + 0.018 * math.cos(a), -0.035 - 0.018 * math.sin(a), 0.004) for a in np.linspace(0, math.pi, 7)], 0.005, 5)), DARK, ao=0)
    # Ears and a bumper light.
    for side in (-1, 1):
        p.add(egg(0.04, 0.05, 0.022, 9, 6, 0.4).turn(z=-side * 16, x=-30).move(side * 0.14, 0.105, -0.15), LAVENDER, True, crease=180)
    p.add(tube([(0.283 * math.sin(a), 0.072, 0.283 * math.cos(a)) for a in np.linspace(-0.5, 0.5, 9)], 0.009, 6), "#9fe3d2", True, ao=0)
    p.add(lathe([(0, 0), (0.026, 0), (0.024, 0.01, 0.004), (0, 0.01)], 14, 1).move(0, 0.119, -0.11), TEAL, True)
    for side, node in ((-1, "brush-left"), (1, "brush-right")):
        x, z = side * 0.185, 0.2
        p.pivot(node, x, 0.016, z)
        for k in range(3):
            a = k * 2.094 + 0.4
            p.add(tube([(x, 0.016, z), (x + 0.05 * math.cos(a), 0.01, z + 0.05 * math.sin(a))], lambda t: 0.006 + 0.007 * t, 5), HONEY, node=node, ao=0.3)
    return p


def armchair():
    p = Prop("armchair")
    couch(p, 0.85, 0.85, 0.73, 0.38, (LAVENDER_DEEP, LAVENDER, LAVENDER_LIGHT), 1, 0.19, 0.2)
    toss_pillow(p, 0.13, 0.38 + 0.115, 0.0, 0.23, HONEY_LIGHT, (-18, -14, -8), badge(star(0.14), 0.01))
    return p


PROPS = {"bed": lambda: bed_model("bed", LAVENDER, LAVENDER_LIGHT, LAVENDER, MILK, "#fff1c9"), "wardrobe": wardrobe, "nightstand": nightstand, "robot": robot, "armchair": armchair}
