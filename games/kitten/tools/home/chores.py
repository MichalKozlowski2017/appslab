"""Things for cleaning up after the kitten, and the running wheel for a round belly."""
import math

import numpy as np

from kit import *  # noqa: F403

SOIL, SOIL_DEEP = "#8a5c3e", "#74492f"


def broom():
    """Hand broom. The tips of the bristles are at the origin, the handle leans to the player."""
    p = Prop("broom", floor=False)
    bristles = []
    for i in range(9):
        for j in range(3):
            x, z = (i - 4) * 0.034, (j - 1) * 0.03
            bristles.append(tube([(x * 1.16, 0.0, z * 1.7), (x * 1.05, 0.06, z * 1.2), (x, 0.13, z)], lambda t: 0.019 - 0.004 * t, 7))
    for i, q in enumerate(bristles):
        p.add(q, HONEY if i % 2 else HONEY_LIGHT, ao=0.7)
    p.add(box(0.33, 0.075, 0.12, 0.034, 3).move(0, 0.115, 0), CORAL, True)
    p.add(tube(spline([(0, 0.17, 0), (0, 0.32, 0.03), (0, 0.54, 0.1)], 4), lambda t: 0.024 + 0.006 * math.sin(t * 3.1), 12), CREAM, True)
    p.add(egg(0.036, 0.04, 0.036, 12, 8).move(0, 0.56, 0.107), TEAL, True)
    p.add(stick(heart_mark(0.06), p.parts[-3]["s"], 0.002).move(0, 0.0, 0), MILK, ao=0)
    return p


def heart_mark(size):
    return badge(heart(size), 0.006).move(0, 0.152, 0)


def dustpan():
    """Open to the left."""
    p = Prop("dustpan")
    floor_ = box(0.36, 0.026, 0.38, 0.012, 2, (4, 1, 1)).warp(lambda x, y, z: (x, y + 0.02 * np.clip((x + 0.18) / 0.36, 0, 1), z))
    p.add(floor_, TEAL, True)
    for z in (-0.18, 0.18):
        side = box(0.34, 0.1, 0.03, 0.014, 2, (4, 1, 1)).move(0.01, 0.012, z)
        side.warp(lambda x, y, z: (x, y * (0.3 + 0.7 * np.clip((x + 0.17) / 0.2, 0, 1)), z))
        p.add(side, TEAL, True)
    p.add(box(0.034, 0.115, 0.39, 0.016, 2).move(0.175, 0.012, 0), TEAL, True)
    p.add(tube(spline([(0.18, 0.085, 0), (0.27, 0.11, 0), (0.4, 0.15, 0)], 4), lambda t: 0.026 + 0.006 * t, 12), CREAM, True)
    p.add(egg(0.036, 0.034, 0.036, 12, 8).move(0.42, 0.156, 0), HONEY, True)
    return p


def trash():
    """A bin that is a cat. Its head is the lid, hinged at the back."""
    p = Prop("trash")
    body = p.add(lathe([(0, 0), (0.135, 0, 0.03), (0.168, 0.3, 0.012), (0.15, 0.3), (0.13, 0.05), (0, 0.04)], 34, 3), LAVENDER, True)
    p.add(stick(paw(0.12, 0.008, 12).move(0, 0.15, 0), body, 0.002), MILK, ao=0)
    p.pivot("lid", 0, 0.3, -0.16)
    lid = p.add(lathe([(0.182, 0.0), (0.186, 0.022, 0.01), (0.15, 0.085, 0.05), (0, 0.115)], 34, 3).move(0, 0.296, 0), LAVENDER_LIGHT, True, node="lid")
    for s in (-1, 1):
        p.add(egg(0.05, 0.062, 0.028, 12, 8, 0.3).turn(z=-s * 16).move(s * 0.095, 0.4, 0), LAVENDER_LIGHT, True, node="lid", ao=0.3)
        p.add(egg(0.028, 0.036, 0.012, 10, 7, 0.3).turn(z=-s * 16).move(s * 0.095, 0.397, 0.024), PINK, True, node="lid", ao=0)
    face = Prop("face")
    cat_face(face, 0, 0.345, 0, 0.17, sleepy=True)
    for q in face.parts:
        p.add(stick(q["s"], lid), q["c"][0], node="lid", ao=0)
    return p


def sponge():
    p = Prop("sponge", floor=False)
    p.add(box(0.25, 0.04, 0.17, 0.018, 3), MINT_DEEP)
    top = p.add(box(0.25, 0.075, 0.17, 0.032, 3, (3, 1, 2), 0.008).move(0, 0.036, 0), HONEY)
    for i in range(15):
        a = i * 2.4
        r = 0.095 * math.sqrt((i + 0.5) / 15)
        p.add(egg(0.011 + 0.003 * (i % 3), 0.004, 0.011, 8, 5).move(math.cos(a) * r * 1.15, 0.117, math.sin(a) * r * 0.72), "#e9a83c", ao=0)
    return p


def roll():
    """Toilet paper, centred, its axis towards the player: it rolls along x."""
    p = Prop("roll", floor=False)
    p.add(lathe([(0.032, -0.08), (0.1, -0.08, 0.014), (0.1, 0.08, 0.014), (0.032, 0.08)], 34, 3, False).turn(x=90), "#fffdf9")
    p.add(lathe([(0.026, -0.0805), (0.04, -0.0805), (0.04, 0.0805), (0.026, 0.0805)], 22, 1, False).turn(x=90), WOOD)
    for r in (0.058, 0.076):
        p.add(ring(r, 0.0022, 30, 5).turn(x=90).move(0, 0, 0.0802), "#e7ddd3", ao=0)
    return p


def feather():
    """Lies on its back, 0.2 long."""
    p = Prop("feather", floor=False)
    blade = smooth([(0, -0.1), (0.032, -0.05), (0.043, 0.01), (0.028, 0.07), (0, 0.105), (-0.024, 0.07), (-0.036, 0.01), (-0.028, -0.05)], 2)
    s = badge(blade, 0.008, 0.004, back=True).turn(x=-90).warp(lambda x, y, z: (x, y + 0.5 * x * x * 8 + 0.9 * z * z * 2, z))
    p.add(s, "#ffffff")
    p.add(tube([(0, 0.008, 0.135), (0, 0.009, 0.05), (0, 0.016, -0.075)], lambda t: 0.0032 - 0.0012 * t, 6), "#f4d9b8", ao=0)
    return p


def pillow():
    """Lies flat with the seam open towards the player."""
    p = Prop("pillow")
    body = p.add(cushion(0.56, 0.16, 0.42, 0.075, 0.035, (5, 1, 4)), LAVENDER_LIGHT)
    up = body.copy().turn(x=90)
    face = Prop("face")
    cat_face(face, 0, -0.02, 0, 0.36, sleepy=True, color="#8d74c4")
    for q in face.parts:
        p.add(stick(q["s"], [up]).turn(x=-90), q["c"][0], ao=0)
    for s in (-1, 1):
        p.add(egg(0.06, 0.03, 0.075, 12, 8).move(s * 0.2, 0.08, -0.21), LAVENDER_LIGHT)
    for i in range(7):
        p.add(egg(0.034 + 0.008 * (i % 3), 0.026, 0.03, 9, 6).move((i - 3) * 0.05, 0.085 + 0.012 * (i % 2), 0.245), "#ffffff", ao=0.4, crease=180)
    return p


def flowerpot():
    """A daisy in a pot with a face. Stands on y = 0."""
    p = Prop("flowerpot")
    b = p.add(lathe([(0, 0), (0.1, 0, 0.02), (0.14, 0.16, 0.015), (0.16, 0.165, 0.01), (0.15, 0.205)], 30, 2, False), TEAL, True)
    face = Prop("face")
    cat_face(face, 0, 0.092, 0, 0.19, sleepy=False)
    for q in face.parts:
        p.add(stick(q["s"], b), q["c"][0], ao=0)
    p.add(lathe([(0.135, 0.166), (0.163, 0.166, 0.006), (0.163, 0.216, 0.012), (0.135, 0.216, 0.006), (0.133, 0.17)], 30, 2, False), MINT, True, ao=0.3)
    p.add(lathe([(0, 0.18), (0.13, 0.182), (0.07, 0.2), (0, 0.205)], 18, 1), SOIL, crease=180)
    stem = spline([(0, 0.19, 0), (0.02, 0.32, 0), (0.0, 0.45, 0.01)], 5)
    p.add(tube(stem, 0.013, 8), "#76b871")
    for side, y in ((1, 0.27), (-1, 0.33)):
        leaf = egg(0.035, 0.085, 0.012, 10, 7, 0.3).move(0, 0.085, 0).turn(z=-side * 58).move(side * 0.008, y, 0.0)
        p.add(leaf, LEAF, True, crease=180)
    for i in range(9):
        p.add(egg(0.036, 0.062, 0.016, 10, 7, 0.7).move(0, 0.085, 0).turn(z=i * 40).move(0, 0.47, 0.02), "#fffdf8" if i % 2 else "#fff3e8", True, ao=0.4)
    p.add(egg(0.052, 0.052, 0.03, 14, 9).move(0, 0.47, 0.035), HONEY, True)
    return p


def wheel():
    """The kitten runs inside, from the left to the right. `drum` turns around its middle."""
    p = Prop("wheel", floor=True)
    y, r, w = 0.86, 0.78, 0.56
    p.pivot("drum", 0, y, 0)
    n = 48
    angle = lambda v: np.arctan2(v[:, 1] - y, v[:, 0])
    # The track: soft planks in two colours, so one sees it turn.
    track = lathe([(r - 0.035, -w / 2), (r - 0.035, w / 2)], n, 1, False)
    track.f = [f[::-1] for f in track.f]
    planks = faces(lambda v: pick(np.floor((angle(v) + math.pi) / (2 * math.pi) * 24).astype(int) % 2 == 0, "#ffd9c9", "#ffc3ae"))
    p.add(track.turn(x=90).move(0, y, 0), planks, node="drum", ao=0.4)
    p.add(lathe([(r + 0.012, -w / 2), (r + 0.012, w / 2)], n, 1, False).turn(x=90).move(0, y, 0), CORAL, True, node="drum", ao=0.3)
    for z in (-w / 2, w / 2):
        p.add(ring(r - 0.01, 0.036, n, 10).turn(x=90).move(0, y, z), CORAL if z > 0 else CORAL_DEEP, True, node="drum")
    # Open at the front, a star of soft spokes at the back.
    for i in range(6):
        a = math.radians(i * 60 + 30)
        p.add(tube([(0.1 * math.cos(a), y + 0.1 * math.sin(a), -w / 2 - 0.02), ((r - 0.03) * math.cos(a), y + (r - 0.03) * math.sin(a), -w / 2)], 0.026, 9), CREAM, True, node="drum")
    p.add(lathe([(0, -0.03), (0.13, -0.03, 0.02), (0.13, 0.03, 0.02), (0, 0.03)], 26, 2).turn(x=90).move(0, y, -w / 2 - 0.01), HONEY, True, node="drum")
    p.add(paw(0.14, 0.012, 12).move(0, y, -w / 2 + 0.022), MILK, node="drum", ao=0)
    for i in range(8):
        a = math.radians(i * 45 + 10)
        p.add(egg(0.03, 0.03, 0.012, 10, 6).move((r - 0.01) * math.cos(a), y + (r - 0.01) * math.sin(a), w / 2 + 0.032), HONEY_LIGHT, True, node="drum", ao=0)
    # The stand.
    for s in (-1, 1):
        p.add(tube(spline([(s * 0.04, y, -w / 2 - 0.09), (s * 0.3, 0.4, -w / 2 - 0.1), (s * 0.5, 0.05, -w / 2 - 0.08)], 5), 0.042, 12), TEAL, True)
        p.add(tube(spline([(s * 0.5, 0.05, -w / 2 - 0.08), (s * 0.54, 0.045, 0), (s * 0.5, 0.045, w / 2 + 0.06)], 5), 0.045, 12), TEAL, True)
        p.add(egg(0.06, 0.05, 0.06, 12, 8).move(s * 0.5, 0.046, w / 2 + 0.08), HONEY, True)
    p.add(tube([(0, y, -w / 2 - 0.12), (0, y, -w / 2)], 0.05, 12), TEAL, True)
    return p


def icon_needle():
    """Needle with a thread in a button."""
    p = Prop("icon-needle", floor=False)
    p.add(tube([(0.16, 0.36, 0.0), (0.0, 0.2, 0), (-0.16, 0.02, 0)], lambda t: 0.02 - 0.015 * t, 10), "#cfdde4", True)
    p.add(tube(spline([(0.155, 0.35, 0.015), (0.1, 0.42, 0.02), (-0.04, 0.38, 0.02), (-0.12, 0.27, 0.02), (-0.03, 0.2, 0.03), (0.1, 0.16, 0.02), (0.14, 0.05, 0.02)], 5), 0.0135, 8), CORAL)
    p.add(badge(heart(0.17), 0.04, 0.016).move(0.0, 0.2, -0.05), PINK, True)
    return p


PROPS = {
    "broom": broom, "dustpan": dustpan, "trash": trash, "sponge": sponge, "roll": roll, "feather": feather, "pillow": pillow,
    "flowerpot": flowerpot, "wheel": wheel, "icon-needle": icon_needle,
}
