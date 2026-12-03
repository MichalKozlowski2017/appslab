"""Things to save up for. Seats are exactly where the plain ones have them."""
import math

import numpy as np

from bathroom import bathtub
from bedroom import bedding
from kit import *  # noqa: F403
from living import platform, rope_post, toss_pillow

RAINBOW = ("#ff9a8b", "#ffc27a", "#ffe08a", "#a9dfc0", "#a9cdf0", "#c9b6ec")


def puff(p, x, y, z, r, color=("#dfeafd", "#ffffff")):
    p.add(egg(r * 1.12, r * 0.94, r, 14, 10).move(x, y, z), color, crease=180, ao=0.5, edge=0)


def sofa_rainbow():
    """A rainbow between two clouds."""
    p = Prop("sofa-rainbow")
    seat = 0.4
    for i, color in enumerate(RAINBOW):
        rx, ry = 0.64 - i * 0.083, 0.6 - i * 0.083
        arc = [(rx * math.cos(a), 0.34 + ry * math.sin(a), -0.24) for a in (math.pi * k / 22 for k in range(23))]
        p.add(tube(arc, 0.056, 10), color, crease=180, ao=0.5)
    p.add(badge(smooth([(-0.24, 0.3), (0.24, 0.3), (0.2, 0.46), (0, 0.56), (-0.2, 0.46)], 2), 0.06, 0.03, back=True).move(0, 0, -0.28), "#fff3e2")
    p.add(box(1.16, 0.3, 0.56, 0.09, 2, (3, 1, 1)).move(0, 0.03, 0.02), "#e6eefc")
    for x in (-0.27, 0.27):
        p.add(cushion(0.54, 0.16, 0.56, 0.07, 0.012).move(x, seat - 0.167, 0.06), "#fff7fb")
    for side in (-1, 1):
        for x, y, z, r in ((0.57, 0.16, 0.14, 0.15), (0.6, 0.15, -0.12, 0.145), (0.58, 0.36, 0.1, 0.145), (0.6, 0.4, -0.13, 0.155), (0.49, 0.11, 0.25, 0.1), (0.6, 0.53, -0.02, 0.1)):
            puff(p, side * x, y, z, r)
    for i in range(7):
        puff(p, -0.39 + i * 0.13, 0.095 + 0.02 * (i % 2), 0.285, 0.088 + 0.014 * (i % 2))
    toss_pillow(p, -0.37, seat + 0.13, -0.04, 0.24, HONEY_LIGHT, (-18, 22, 8), badge(star(0.14), 0.01))
    toss_pillow(p, 0.38, seat + 0.125, -0.04, 0.23, PINK, (-18, -22, -6), badge(heart(0.12), 0.01))
    return p


def bed_royal():
    """A tufted shell behind the mattress, gold posts with hearts."""
    p = Prop("bed-royal")
    w, d, top = 1.75, 1.05, 0.45
    velvet, deep, gold = "#f58fb2", "#e2749c", "#f6c566"
    outline = [(-0.84, 0.12), (0.84, 0.12)]
    scallops = 7
    for k in range(scallops):
        a = math.pi * (k + 0.5) / scallops
        cx, cy = 0.7 * math.cos(a), 0.62 + 0.3 * math.sin(a)
        outline += [(cx + 0.175 * math.cos(b), cy + 0.15 * math.sin(b)) for b in (a - 1.0, a - 0.5, a, a + 0.5, a + 1.0)]
    board = smooth(outline, 1)
    back = p.add(badge(board, 0.1, 0.045, n_in=2, back=True).move(0, 0, -d / 2 - 0.02), velvet)
    rim = [(x, y, -d / 2 + 0.065) for x, y in board if y > 0.45]
    p.add(tube(rim, 0.021, 8), gold, True, ao=0.3)
    for row, y in enumerate((0.6, 0.76, 0.92)):
        for k in range(-3, 4):
            x = k * 0.2 + (0.1 if row % 2 else 0)
            if abs(x) < 0.68 - row * 0.12:
                p.add(stick(dome(0.04, 0.04, 0.012, 9, 1).move(x, y), back), gold, True, ao=0.3)
    p.add(box(w - 0.1, 0.2, d - 0.05, 0.06, 2, (2, 1, 1)).move(0, 0.08, 0), velvet)
    for x in (-w / 2 + 0.055, w / 2 - 0.055):
        for z in (-d / 2 + 0.05, d / 2 - 0.05):
            tall = 0.6 if x < 0 else 0.52
            p.add(lathe([(0, 0), (0.05, 0, 0.01), (0.034, 0.06, 0.02), (0.03, tall, 0.01), (0, tall)], 14, 2).move(x, 0, z), gold, True)
            p.add(badge(heart(0.13), 0.05, 0.022, n_in=2, back=True).move(x, tall + 0.05, z - 0.025), deep, True)
    bedding(p, w, d, top, "#ffd0de", "#f8a9c2", MILK, "#fff0f5")
    return p


def cat_tree_blossom():
    """A cherry tree in bloom, its seats are flowers."""
    p = Prop("cat-tree-blossom")
    bark, bark_light = "#b98262", "#d3a17d"
    p.add(slab(0.95, 0.08, 0.62, 0.2, 0.035, 4, 2), "#a8d99a")
    trunk = [(-0.06, 0.04, -0.17), (-0.13, 0.5, -0.18), (-0.06, 1.0, -0.2), (-0.17, 1.5, -0.2), (-0.14, 2.0, -0.2)]
    p.add(tube(spline(trunk, 5), lambda t: 0.1 - 0.045 * t, 12), (bark, bark_light), crease=180)
    rope_post(p, -0.25, 0.08, 0.07, 0.48)
    p.add(tube(spline([(-0.13, 0.62, -0.21), (0.06, 0.8, -0.13), (0.2, 0.93, -0.03), (0.22, 1.04, 0)], 5), lambda t: 0.062 - 0.016 * t, 10), bark_light, crease=180)
    p.add(tube(spline([(-0.16, 1.35, -0.23), (-0.3, 1.5, -0.12), (-0.15, 1.64, -0.05)], 5), 0.045, 10), bark_light, crease=180)
    for x, z, y, r, petal, heart_ in ((-0.25, 0.08, 0.55, 0.2, "#ffb3cb", "#ffe9a8"), (0.22, 0.0, 1.1, 0.215, "#ffc9d9", "#ffe9a8"), (-0.15, -0.05, 1.7, 0.22, "#ffb3cb", "#ffe9a8")):
        platform(p, x, z, y, r, petal, heart_)
        for k in range(9):
            a = k * math.tau / 9
            p.add(egg(0.082, 0.03, 0.082, 10, 6).move(x + (r + 0.018) * math.cos(a), y - 0.05, z + (r + 0.018) * math.sin(a)), petal, crease=180, ao=0.3)
    crown = ((-0.42, 1.95, -0.2, 0.155), (-0.3, 2.11, -0.21, 0.165), (-0.07, 2.17, -0.21, 0.18), (0.14, 2.06, -0.21, 0.165), (0.27, 1.89, -0.2, 0.14), (-0.2, 1.97, -0.25, 0.13), (0.02, 2.0, -0.25, 0.13), (-0.44, 1.79, -0.19, 0.09), (0.36, 1.42, -0.18, 0.1), (0.26, 1.5, -0.19, 0.12))
    p.add(tube(spline([(-0.1, 1.05, -0.2), (0.12, 1.28, -0.2), (0.3, 1.42, -0.19)], 5), 0.034, 9), bark_light, crease=180)
    p.add(tube(spline([(-0.16, 1.7, -0.2), (0.05, 1.82, -0.2), (0.22, 1.9, -0.2)], 5), 0.034, 9), bark_light, crease=180)
    n = 0
    for x, y, z, r in crown:
        p.add(egg(r, r * 0.9, r * 0.8, 14, 10).move(x, y, z), ("#ffa9c6", "#ffd3e1"), crease=180, ao=0.5)
        for k in range(7):
            # Blossoms spread over the side that can be seen.
            t, u = (k + 0.5) / 7, k * 2.399
            up, out = 1 - 1.5 * t, math.sqrt(max(0, 1 - (1 - 1.5 * t) ** 2))
            nx, nz = out * math.sin(u), abs(out * math.cos(u))
            size = 0.032 + 0.008 * (n % 3)
            n += 1
            place = lambda s: s.turn(x=-math.degrees(math.asin(max(-1, min(1, up)))) * 0.8, y=math.degrees(math.atan2(nx, nz + 1e-3))).move(x + nx * r, y + up * r * 0.9, z + nz * r * 0.8)
            for q in range(5):
                p.add(place(egg(size * 0.5, size * 0.62, size * 0.2, 5, 2).move(0, size * 0.62, 0).turn(z=q * 72)), "#fff4f8", crease=180, ao=0)
            p.add(place(egg(size * 0.34, size * 0.34, size * 0.3, 5, 2)), HONEY, crease=180, ao=0)
    # Two cherries on a string.
    px, py, pz = 0.36, 1.0, 0.17
    p.pivot("pompom", px, py, pz)
    for side in (-1, 1):
        p.add(tube(spline([(px, py, pz), (px + side * 0.01, py - 0.12, pz), (px + side * 0.045, py - 0.22, pz)], 4), 0.006, 5), "#7fb36e", node="pompom")
        p.add(egg(0.05, 0.05, 0.05, 14, 10).move(px + side * 0.048, py - 0.265 - side * 0.012, pz), "#f0506a", True, node="pompom", ao=0.3)
    return p


def bathtub_shell():
    """The tub with an open shell behind it."""
    p = bathtub("bathtub-shell", "#ffc2d2", "#f391b0", "#fff6e2")
    for k in range(9):
        a = (k - 4) * 17.5
        rib = egg(0.15, 0.37, 0.055, 16, 12).warp(lambda x, y, z: (x * np.clip((y + 0.42) / 0.62, 0.12, 1.05), y, z))
        tall = 1 - 0.0022 * abs(a)
        p.add(rib.move(0, 0.37, 0).scale(1, tall, 1).turn(z=a).scale(1.02, 0.9, 1).turn(x=-5).move(0, 0.42, -0.37 - 0.004 * abs(k - 4)), ("#f78fb2", "#ffe6ee") if k % 2 else ("#ff9fbe", "#fff3f6"), True, crease=180, ao=0.6)
    for x in (-0.6, 0.6):
        p.add(egg(0.06, 0.06, 0.06, 16, 12).move(x, 0.57, 0.14), ("#e9e2f4", "#ffffff"), True, ao=0.2)
    return p


PROPS = {"sofa-rainbow": sofa_rainbow, "bed-royal": bed_royal, "cat-tree-blossom": cat_tree_blossom, "bathtub-shell": bathtub_shell}
