"""More mischief and what it takes to put it right, things to play with, and the rest of the first-aid kit."""
import math

import numpy as np

from chores import SOIL, SOIL_DEEP
from kit import *  # noqa: F403

SOCKS = {"coral": (CORAL, MILK), "teal": (TEAL, HONEY_LIGHT), "honey": (HONEY, CORAL), "lavender": (LAVENDER_DEEP, MINT)}
TULIPS = {"coral": (CORAL, CORAL_DEEP), "honey": (HONEY, "#f0ab3c"), "lavender": (LAVENDER, LAVENDER_DEEP)}


def disc(r, n=18):
    t = np.arange(n) / n * 2 * math.pi
    return np.stack([np.cos(t), np.sin(t)], -1) * r


def yarn():
    """A ball of wool around the origin."""
    p = Prop("yarn", floor=False)
    p.add(ball(0.104), "#7f6fc4", ao=0.3)
    for k, (tilt, spin) in enumerate(((10, 0), (75, 20), (100, 80), (50, 140), (125, 200))):
        for i in range(-2, 3):
            off = i * 0.032
            r = math.sqrt(max(0.0, 0.114 ** 2 - off * off))
            loop = ring(r, 0.0155, 24, 5).move(0, off, 0).turn(x=tilt).turn(y=spin)
            p.add(loop, ("#8f7fd0", "#a596e0", "#8f7fd0")[(i + k) % 3], ao=0.35)
    return p


def sock(name, color, trim):
    """Lies on the floor, its toe to the right."""
    def make():
        p = Prop(f"sock-{name}", floor=False)
        outline = smooth([(-0.06, 0.15), (0.05, 0.15), (0.05, 0.0), (0.15, -0.05), (0.175, -0.11), (0.12, -0.16), (0.0, -0.15), (-0.06, -0.08)], 2)
        body = badge(outline, 0.045, 0.022, 0.008, 2, back=True)
        parts = [(body.copy(), color)]
        for y in (0.03, 0.075):
            parts.append((stick(badge(box_outline(0.094, 0.022), 0.004).move(-0.005, y, 0), body, 0.001), trim))
        parts.append((badge(box_outline(0.135, 0.05), 0.056, 0.02, back=True).move(-0.005, 0.15, 0), trim))
        parts.append((stick(badge(disc(0.04), 0.004).move(0.11, -0.105, 0), body, 0.001), trim))
        parts.append((stick(badge(heart(0.05), 0.004).move(-0.003, -0.07, 0), body, 0.001), trim))
        for shape, tone in parts:
            p.add(shape.turn(x=-90), tone, ao=0.3)
        return p
    return make


def box_outline(w, h):
    return smooth([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], 1)


def vacuum():
    """A cat that sucks in everything. The nozzle is at the origin, the handle leans to the player."""
    p = Prop("vacuum", floor=False)
    p.add(box(0.36, 0.075, 0.13, 0.034, 3).move(0, 0.004, 0), TEAL, True)
    p.add(box(0.3, 0.022, 0.1, 0.01, 2).move(0, 0.0, -0.022), DARK, ao=0)
    p.add(tube(spline([(0, 0.06, 0.01), (0, 0.13, 0.07), (0, 0.19, 0.17)], 5), 0.04, 14), CREAM, True)
    p.add(egg(0.165, 0.155, 0.17, 26, 16).move(0, 0.2, 0.27), MINT, True)
    band = ring(0.163, 0.016, 34, 8).turn(x=90).move(0, 0.2, 0.25)
    p.add(band, HONEY, True)
    for s in (-1, 1):
        p.add(egg(0.05, 0.065, 0.03, 12, 8, 0.3).turn(z=-s * 20).move(s * 0.092, 0.345, 0.26), MINT, True, ao=0.3)
        p.add(egg(0.028, 0.038, 0.012, 10, 7, 0.3).turn(z=-s * 20).move(s * 0.089, 0.342, 0.286), PINK, True, ao=0)
    shell = p.parts[3]["s"]
    face = Prop("face")
    cat_face(face, 0, 0.2, 0, 0.2, sleepy=False)
    for q in face.parts:
        p.add(stick(q["s"], shell), q["c"][0], ao=0)
    p.add(tube(spline([(0, 0.33, 0.2), (0, 0.45, 0.22), (0, 0.5, 0.34), (0, 0.4, 0.42)], 6), 0.026, 12), CORAL, True)
    return p


def planter():
    """A wooden box with three empty holes. The soil is at y = 0.19, the holes 0.28 apart."""
    p = Prop("planter")
    p.add(slab(0.96, 0.2, 0.34, 0.06, 0.03, 4, 2), WOOD, True)
    for s in (-1, 1):
        p.add(box(0.98, 0.05, 0.36, 0.02, 2).move(0, 0.03 if s < 0 else 0.15, 0), WOOD_DEEP, True, ao=0.4)
    p.add(slab(0.86, 0.03, 0.25, 0.05, 0.014, 4, 2).move(0, 0.178, 0), SOIL)
    for i in (-1, 0, 1):
        p.add(lathe([(0.052, 0.0), (0.07, 0.012, 0.008), (0.09, 0.0)], 22, 2, False).move(i * 0.28, 0.206, 0), SOIL, ao=0.2)
        p.add(lathe([(0, 0), (0.06, 0.002)], 22, 1).move(i * 0.28, 0.2085, 0), "#4d2f1f", ao=0)
    front = [p.parts[0]["s"], p.parts[1]["s"], p.parts[2]["s"]]
    p.add(stick(paw(0.11, 0.01, 10).move(0, 0.115, 0), front, 0.003), MILK, ao=0)
    return p


def tulip(name, color, deep):
    """With its roots. The root ball is at the origin, the plant is up."""
    def make():
        p = Prop(f"tulip-{name}", floor=False)
        clod = egg(0.06, 0.052, 0.06, 14, 9)
        p.add(clod, SOIL_DEEP, crease=180)
        for i in range(5):
            a = i * 1.257
            p.add(tube([(0.03 * math.cos(a), -0.035, 0.03 * math.sin(a)), (0.05 * math.cos(a), -0.075, 0.05 * math.sin(a))], lambda t: 0.008 - 0.005 * t, 6), "#d9b58a", ao=0)
        p.add(tube(spline([(0, 0.03, 0), (0.008, 0.16, 0), (0, 0.29, 0)], 5), 0.014, 9), "#76b871")
        for s in (-1, 1):
            p.add(egg(0.028, 0.11, 0.011, 12, 9, 0.5).move(0, 0.1, 0).turn(z=-s * 26).move(s * 0.008, 0.05, 0.0), LEAF, True, crease=180)
        for i in range(6):
            inner = i % 2
            a = i * 60
            petal = egg(0.042, 0.066, 0.02, 12, 9, 0.6).move(0, 0.05, 0.03 - inner * 0.01).turn(x=-6).turn(y=a).move(0, 0.275, 0)
            p.add(petal, deep if inner else color, True, ao=0.4, crease=180)
        return p
    return make


def hurdle():
    """Across the way of the kitten, which runs along x. The bar is 0.2 high."""
    p = Prop("hurdle")
    for s in (-1, 1):
        p.add(slab(0.2, 0.04, 0.1, 0.04, 0.016, 3, 2).move(0, 0, s * 0.3), TEAL, True)
        p.add(tube([(0, 0.03, s * 0.3), (0, 0.27, s * 0.3)], 0.024, 12), MILK, True, ao=0.15)
        p.add(egg(0.036, 0.036, 0.036, 12, 8).move(0, 0.29, s * 0.3), HONEY, True)
    for i in range(6):
        z = -0.25 + i * 0.1
        p.add(tube([(0, 0.2, z - 0.05), (0, 0.2, z + 0.05)], 0.022, 12, False), CORAL if i % 2 else MILK, True, ao=0.15)
    return p


def easel():
    """The sheet is 0.78 wide and 0.6 high, its middle at (0, 0.78, 0.06), upright."""
    p = Prop("easel")
    for s in (-1, 1):
        p.add(tube([(s * 0.4, 0.02, 0.0), (s * 0.14, 1.22, -0.05)], 0.026, 12), WOOD_DEEP, True)
    p.add(tube([(0, 0.02, -0.34), (0, 1.16, -0.04)], 0.024, 12), WOOD_DEEP, True)
    p.add(box(0.9, 0.05, 0.13, 0.02, 2).move(0, 0.42, 0.075), WOOD, True)
    p.add(box(0.86, 0.68, 0.035, 0.015, 2).move(0, 0.44, 0.012), WOOD, True)
    p.add(box(0.8, 0.62, 0.02, 0.006, 1).move(0, 0.47, 0.036), "#fffdf9", ao=0.2)
    for s in (-1, 1):
        p.add(egg(0.05, 0.06, 0.02, 12, 8, 0.3).turn(z=-s * 18).move(s * 0.3, 1.15, 0.03), WOOD, True, ao=0.2)
    return p


def paint():
    """A jar of paint. `color` is what is inside."""
    p = Prop("paint")
    p.add(lathe([(0, 0), (0.08, 0, 0.016), (0.085, 0.09, 0.01), (0.072, 0.092), (0.07, 0.07)], 26, 2, False), "#f6fbfc", True)
    p.pivot("color", 0, 0.07, 0)
    p.add(lathe([(0, 0.0), (0.072, 0.0)], 26, 1).move(0, 0.078, 0), "#ffffff", True, node="color", ao=0)
    return p


def icon_clipper():
    p = Prop("icon-clipper", floor=False)
    for s in (-1, 1):
        p.add(tube(spline([(s * 0.03, 0.22, 0), (s * 0.09, 0.14, 0), (s * 0.1, 0.02, 0), (s * 0.07, -0.08, 0)], 6), lambda t: 0.024 + 0.012 * t, 12), CORAL if s < 0 else CORAL_DEEP, True)
        p.add(tube(spline([(s * -0.01, 0.2, 0.0), (s * -0.06, 0.27, 0), (s * -0.015, 0.36, 0)], 5), lambda t: 0.022 - 0.014 * t, 10), "#cfdde4", True)
    p.add(egg(0.03, 0.03, 0.026, 12, 8).move(0, 0.21, 0.018), HONEY, True)
    p.add(badge(heart(0.1), 0.02, 0.008).move(0.0, 0.03, 0.0), PINK, True)
    return p


def icon_swabs():
    p = Prop("icon-swabs", floor=False)
    for x, a in ((-0.05, 16), (0.0, 0), (0.05, -16)):
        stem = tube([(0, -0.16, 0), (0, 0.16, 0)], 0.013, 9)
        tips = join([egg(0.028, 0.05, 0.028, 12, 8).move(0, s * 0.17, 0) for s in (-1, 1)])
        p.add(stem.turn(z=a).move(x, 0.18, x * 0.3), SKY_DEEP, True)
        p.add(tips.turn(z=a).move(x, 0.18, x * 0.3), "#ffffff")
    p.add(tube([(-0.075, 0.18, 0.02), (0, 0.175, 0.04), (0.075, 0.18, 0.02)], 0.02, 10), CORAL, True)
    return p


def icon_eyewash():
    """An eye bath: a bottle with an eye on it."""
    p = Prop("icon-eyewash")
    b = p.add(lathe([(0, 0), (0.095, 0, 0.022), (0.1, 0.16, 0.04), (0.04, 0.19), (0, 0.19)], 26, 3), MINT, True)
    eye = smooth([(-0.07, 0), (-0.035, 0.036), (0.035, 0.036), (0.07, 0), (0.035, -0.036), (-0.035, -0.036)], 2)
    p.add(stick(badge(eye, 0.006).move(0, 0.1, 0), b, 0.002), "#ffffff", ao=0)
    p.add(stick(badge(disc(0.026), 0.006).move(0, 0.1, 0), b, 0.008), TEAL, True, ao=0)
    p.add(stick(badge(disc(0.012), 0.005).move(0, 0.1, 0), b, 0.014), DARK, True, ao=0)
    p.add(lathe([(0, 0), (0.045, 0, 0.01), (0.045, 0.05, 0.012), (0, 0.055)], 20, 2).move(0, 0.185, 0), CREAM, True)
    return p


def icon_tweezers():
    p = Prop("icon-tweezers", floor=False)
    for s in (-1, 1):
        p.add(tube(spline([(0, 0.38, 0), (s * 0.04, 0.3, 0), (s * 0.06, 0.16, 0), (s * 0.018, 0.0, 0)], 6), lambda t: 0.025 - 0.014 * t, 10), "#bcd3dc" if s < 0 else "#d9e8ee", True)
    p.add(egg(0.04, 0.034, 0.03, 12, 8).move(0, 0.385, 0), CORAL, True)
    p.add(tube([(0, -0.07, 0), (0, 0.03, 0)], lambda t: 0.003 + 0.011 * t, 8), WOOD_DEEP, True)
    return p


def icon_toothbrush():
    p = Prop("icon-toothbrush", floor=False)
    parts = [
        (tube([(0, 0, 0), (0, 0.2, 0), (0, 0.42, 0)], lambda t: 0.03 - 0.01 * t, 12), TEAL),
        (box(0.045, 0.13, 0.05, 0.02, 2).move(0, 0.36, 0), TEAL),
        (join([tube([(0.01, 0.385 + i * 0.027, j * 0.017 - 0.0085), (0.07, 0.385 + i * 0.027, j * 0.017 - 0.0085)], 0.0125, 7) for i in range(4) for j in range(2)]), "#ffffff"),
        (tube(spline([(0.078, 0.37, 0), (0.092, 0.4, 0.005), (0.08, 0.43, 0), (0.09, 0.47, 0)], 4), lambda t: 0.024 - 0.006 * t, 10), MINT),
        (egg(0.02, 0.034, 0.02, 12, 8).move(0, 0.12, 0.02), HONEY),
    ]
    for shape, tone in parts:
        p.add(shape.turn(z=32), tone, True)
    return p


def icon_sock():
    """Upright, as on a washing line."""
    flat = sock("icon", *SOCKS["coral"])()
    p = Prop("icon-sock", floor=False)
    for q in flat.parts:
        p.add(q["s"].turn(x=90), q["c"][0], ao=0.3)
    return p


def icon_syrup():
    p = Prop("icon-syrup")
    b = p.add(lathe([(0, 0), (0.1, 0, 0.022), (0.1, 0.15, 0.05), (0.036, 0.2), (0, 0.2)], 28, 3), "#e4697a", True)
    p.add(stick(badge(heart(0.1), 0.006).move(0, 0.09, 0), b, 0.002), MILK, ao=0)
    p.add(lathe([(0, 0), (0.048, 0, 0.01), (0.048, 0.055, 0.012), (0, 0.06)], 20, 2).move(0, 0.195, 0), CREAM, True)
    p.add(tube(spline([(0.1, 0.05, 0.1), (0.16, 0.14, 0.1), (0.2, 0.25, 0.1)], 5), 0.011, 9), "#cfdde4", True)
    p.add(egg(0.045, 0.016, 0.034, 14, 8).turn(z=40).move(0.09, 0.03, 0.1), "#e4697a", True)
    return p


def icon_vitamins():
    """Gummy fish and hearts in a jar."""
    p = Prop("icon-vitamins")
    b = p.add(lathe([(0, 0), (0.11, 0, 0.026), (0.115, 0.15, 0.03), (0.08, 0.175), (0, 0.175)], 28, 3), HONEY_LIGHT, True)
    p.add(stick(badge(star(0.13), 0.008).move(0, 0.085, 0), b, 0.002), CORAL, True, ao=0)
    p.add(lathe([(0, 0), (0.1, 0, 0.012), (0.096, 0.05, 0.016), (0, 0.055)], 28, 2).move(0, 0.168, 0), TEAL, True)
    for x, z, c in ((0.15, 0.06, CORAL), (0.1, 0.12, MINT_DEEP), (-0.13, 0.09, LAVENDER_DEEP)):
        p.add(badge(heart(0.07), 0.03, 0.014, back=True).turn(x=-70).move(x, 0.02, z), c, True)
    return p


PROPS = {
    "yarn": yarn, "vacuum": vacuum, "planter": planter, "hurdle": hurdle, "easel": easel, "paint": paint,
    **{f"sock-{k}": sock(k, *v) for k, v in SOCKS.items()},
    **{f"tulip-{k}": tulip(k, *v) for k, v in TULIPS.items()},
    "icon-clipper": icon_clipper, "icon-sock": icon_sock, "icon-swabs": icon_swabs, "icon-eyewash": icon_eyewash, "icon-tweezers": icon_tweezers,
    "icon-toothbrush": icon_toothbrush, "icon-syrup": icon_syrup, "icon-vitamins": icon_vitamins,
}
