"""Pieces from the packs bought for real money (src/sim/packs.ts): a winter evening and a Japanese garden.

Each takes the place of a piece the flat already has, so it stands where that one stands.
"""
import math

import numpy as np

from balcony import WIDE, awning, leaf_shape
from kit import *  # noqa: F403
from wear import settle

IRON, IRON_LIGHT, EMBER = "#5d5168", "#7a6d86", "#ffb04a"
# Red enamel, so the stove reads as warm and not as a dark machine next to the pastel furniture.
ENAMEL, ENAMEL_LIGHT = "#d9604f", "#ef8a72"
LACQUER, LACQUER_DEEP, PAPER = "#d9534a", "#b93f3c", "#fff4dc"
MOSS, STONE = "#8fbf73", "#c9c1b6"


def fireplace():
    """A round enamel stove with a big glowing door and cat ears, a kettle on top. Takes the place of the aquarium (0.6 x 0.75)."""
    p = Prop("fireplace")
    for a in (45, 135, 225, 315):
        t = math.radians(a)
        p.add(tube([(0.16 * math.cos(t), 0.1, 0.16 * math.sin(t)), (0.21 * math.cos(t), 0.0, 0.21 * math.sin(t))], 0.022, 8), DARK)
    body = p.add(lathe([(0, 0.08), (0.2, 0.08, 0.03), (0.235, 0.18, 0.04), (0.235, 0.5, 0.04), (0.2, 0.6, 0.04), (0, 0.6)], 30, 3), (ENAMEL, ENAMEL_LIGHT), True)
    for y in (0.12, 0.56):
        p.add(ring(0.222 if y < 0.3 else 0.205, 0.014, 30, 6).move(0, y, 0), BRASS, True, ao=0.3)
    # The door with the fire behind round glass: its own node, so the game makes it glow.
    p.add(stick(badge(circle(24)(0, 0.13), 0.03, 0.012, n_in=2).move(0, 0.32), body), BRASS, True, ao=0.3)
    p.pivot("glow", 0, 0.32, 0.24)
    p.add(stick(badge(circle(24)(0, 0.11), 0.012, 0.006, dome=0.01).move(0, 0.32), body).move(0, 0, 0.022), EMBER, True, node="glow", ao=0)
    for k, (x, h) in enumerate(((-0.045, 0.09), (0.0, 0.13), (0.05, 0.085))):
        flame = badge(smooth([(x - 0.032, 0.25), (x + 0.032, 0.25), (x + 0.015, 0.25 + h * 0.6), (x, 0.25 + h), (x - 0.018, 0.25 + h * 0.55)], 2), 0.006, 0.003)
        p.add(stick(flame, body).move(0, 0, 0.036), ["#ffe07a", "#fff3b0", "#ffcf5c"][k], node="glow", ao=0)
    for s in (-1, 1):
        p.add(egg(0.06, 0.085, 0.035, 10, 7, 0.3).turn(z=-s * 22).move(s * 0.13, 0.63, 0), ENAMEL, True, crease=180)
        p.add(egg(0.032, 0.05, 0.012, 9, 6, 0.3).turn(z=-s * 22).move(s * 0.13, 0.625, 0.03), PINK, crease=180)
    # The pipe goes straight up, out of sight, with a brass band. The icon shows only its start.
    p.add(tube([(0.0, 0.58, -0.1), (0.0, 0.92, -0.1)], 0.04, 14), DARK, True)
    p.add(ring(0.045, 0.008, 20, 6).move(0, 0.75, -0.1), BRASS, True, ao=0.3)
    p.pivot("chimney", 0, 0.92, -0.1)
    p.add(tube([(0.0, 0.9, -0.1), (0.0, 2.6, -0.1)], 0.04, 14), DARK, True, "chimney")
    p.add(lathe([(0.0, 0.6), (0.11, 0.6), (0.1, 0.66, 0.02), (0.06, 0.7, 0.02), (0, 0.7)], 20, 2).move(0.09, 0, 0.03), MINT_DEEP, True)
    p.add(tube(spline([(0.02, 0.68, 0.03), (0.06, 0.76, 0.03), (0.16, 0.76, 0.03), (0.17, 0.68, 0.03)], 3), 0.008, 6), MINT_DEEP, True)
    p.add(tube([(0.18, 0.64, 0.03), (0.24, 0.68, 0.03)], 0.014, 7), MINT_DEEP, True)
    # A rug in front, where the kitten lies.
    p.add(slab(0.5, 0.012, 0.3, 0.12, 0.006, 4, 1).move(-0.02, 0.0, 0.33), "#c9473a")
    p.add(slab(0.42, 0.014, 0.22, 0.09, 0.005, 4, 1).move(-0.02, 0.0, 0.33), "#fff1dc")
    return p


def awning_lights():
    """The awning with warm lights hanging along its front."""
    p = awning()
    p.name = "awning-lights"
    p.pivot("glow", 0, 0.0, 0.3)
    span = WIDE - 0.1
    colors = ["#ffd76a", "#fff1c4", "#ffb35c"]
    for i in range(27):
        x = -span / 2 + span * i / 26
        drop = 0.04 + 0.06 * abs(math.sin(i * math.pi / 3.0))
        p.add(tube([(x, 0.0, 0.32), (x, -drop, 0.32)], 0.0025, 3, False), "#8a7f6a", ao=0)
        p.add(egg(0.024, 0.032, 0.024, 9, 6).move(x, -drop - 0.026, 0.32), colors[i % 3], True, "glow", ao=0)
    p.add(tube([(-span / 2, 0.0, 0.32), (span / 2, 0.0, 0.32)], 0.004, 4), "#8a7f6a", ao=0)
    return p


def pagoda():
    """A little lacquered pavilion over a cushion, open at the front. The cushion is at y = 0.1, like the plain bed."""
    p = Prop("pagoda")
    p.add(slab(0.84, 0.06, 0.8, 0.06, 0.02, 4, 1), WOOD_DEEP)
    p.add(slab(0.8, 0.04, 0.76, 0.05, 0.015, 4, 1).move(0, 0.06, 0), WOOD)
    p.add(cushion(0.62, 0.06, 0.58, 0.06, 0.02).move(0, 0.09, 0.02), "#f7c9a8")
    for x in (-0.36, 0.36):
        for z in (-0.34, 0.34):
            p.add(tube([(x, 0.08, z), (x, 0.7, z)], 0.028, 10), LACQUER, True)
    p.add(panel(0.76, 0.48, 0.02, 0.03, 0.008).move(0, 0.12, -0.35), PAPER)
    for x in (-0.19, 0.0, 0.19):
        p.add(box(0.016, 0.48, 0.02, 0.006, 1).move(x, 0.12, -0.335), WOOD_DEEP)
    p.add(box(0.74, 0.016, 0.02, 0.006, 1).move(0, 0.36, -0.335), WOOD_DEEP)
    for z in (-0.34, 0.34):
        p.add(box(0.8, 0.05, 0.04, 0.012, 1).move(0, 0.68, z), LACQUER_DEEP, True)

    def roof(y, w, h, color):
        """A square roof whose eaves turn up at the corners."""
        n = 12
        rings = []
        for j, (half, up) in enumerate(((w / 2, 0.0), (w / 2 * 0.78, h * 0.45), (w / 2 * 0.4, h * 0.85), (0.02, h))):
            ring_ = []
            for i in range(4 * n):
                t = i / (4 * n) * 2 * math.pi
                c, s = math.cos(t), math.sin(t)
                k = max(abs(c), abs(s))
                corner = (abs(c * s) * 2) ** 2
                ring_.append((half * c / k, y + up + (0.07 * corner if j == 0 else 0), half * s / k))
            rings.append(ring_)
        p.add(loft(rings, False, True), color, True, crease=60)
        return rings[0]

    eave = roof(0.72, 1.06, 0.22, LACQUER)
    p.add(tube(eave + eave[:1], 0.014, 6), BRASS, True, ao=0.3)
    p.add(tube([(0, 0.92, 0), (0, 1.12, 0)], 0.014, 6), BRASS, True)
    for y in (0.98, 1.04):
        p.add(egg(0.03, 0.02, 0.03, 10, 6).move(0, y, 0), BRASS, True)
    for s in (-1, 1):
        p.add(egg(0.05, 0.07, 0.03, 9, 6, 0.3).turn(z=-s * 20).move(s * 0.16, 0.92, 0.1), LACQUER, True, crease=180)
        p.add(egg(0.026, 0.04, 0.012, 9, 6, 0.3).turn(z=-s * 20).move(s * 0.16, 0.915, 0.126), PINK, crease=180)
    # A paper lantern on the corner.
    p.add(tube([(0.36, 0.68, 0.36), (0.36, 0.6, 0.36)], 0.003, 4, False), DARK, ao=0)
    p.add(egg(0.045, 0.06, 0.045, 12, 8).move(0.36, 0.54, 0.36), PAPER, node="glow", ao=0)
    return p


def screen():
    """A three-fold paper screen with a light behind it, in place of the lamp (0.44 x 1.2)."""
    p = Prop("screen")
    w, h = 0.2, 1.2
    p.pivot("shade", 0, 0.6, 0)
    for i, a in enumerate((32, 0, -32)):
        t = math.radians(a)
        cx, cz = (i - 1) * w * math.cos(t) * 0.98, -abs(i - 1) * w * 0.3
        part = []
        part.append(box(0.024, h, 0.026, 0.008, 1).move(-w / 2, 0, 0))
        part.append(box(0.024, h, 0.026, 0.008, 1).move(w / 2, 0, 0))
        for y in (0.04, h - 0.03, 0.42, 0.8):
            part.append(box(w, 0.022, 0.026, 0.006, 1).move(0, y - 0.011, 0))
        for shape in part:
            p.add(shape.turn(y=a).move(cx, 0, cz), WOOD_DEEP)
        paper = panel(w - 0.02, h - 0.06, 0.008, 0.004, 0.002).move(0, 0.04, 0)
        p.add(paper.turn(y=a).move(cx, 0, cz), PAPER, node="shade", ao=0)
        # Thin bars of the grid, in front of the paper.
        for x in (-w / 4, w / 4):
            p.add(box(0.008, h - 0.08, 0.008, 0.003, 1).move(x, 0.05, 0.012).turn(y=a).move(cx, 0, cz), WOOD, ao=0)
    # A branch of blossom painted on the middle panel.
    for k, (x, y) in enumerate(((-0.06, 0.95), (0.0, 1.0), (0.05, 0.9), (-0.02, 0.84), (0.06, 1.05))):
        for j in range(5):
            b = j * 2 * math.pi / 5
            p.add(egg(0.012, 0.012, 0.004, 6, 4).move(x + 0.012 * math.cos(b), y + 0.012 * math.sin(b), 0.012), "#f7a3b8", node="shade", ao=0)
    p.add(tube(spline([(-0.09, 0.78, 0.011), (-0.02, 0.88, 0.011), (0.03, 0.97, 0.011), (0.07, 1.06, 0.011)], 3), 0.005, 4), "#7a5a48", node="shade", ao=0)
    return p


def bonsai():
    """A shelf for the kitchen wall with a bonsai, stones and a stone lantern. y = 0 is the shelf board."""
    p = Prop("bonsai", wall=True)
    p.add(slab(0.8, 0.035, 0.2, 0.03, 0.012, 3, 1).move(0, -0.035, 0.1), WOOD)
    for x in (-0.32, 0.32):
        p.add(badge(smooth([(0, 0), (0.0, -0.14), (0.12, 0.0)], 1), 0.03, 0.01).turn(y=90).move(x, -0.035, 0.0), WOOD_DEEP)
    tray = p.add(slab(0.3, 0.06, 0.14, 0.03, 0.012, 3, 1).move(-0.12, 0.0, 0.1), "#4f7f9a", True)
    p.add(slab(0.27, 0.01, 0.11, 0.025, 0.004, 3, 1).move(-0.12, 0.055, 0.1), "#8a6a4a")
    trunk = spline([(-0.12, 0.06, 0.1), (-0.14, 0.12, 0.1), (-0.09, 0.18, 0.11), (-0.13, 0.24, 0.1), (-0.07, 0.29, 0.1)], 4)
    p.add(tube(trunk, lambda q: 0.026 * (1 - 0.6 * q), 9), "#7a5a48")
    for (x, y, z), r in (((-0.2, 0.22, 0.1), 0.06), ((-0.04, 0.27, 0.1), 0.07), ((-0.1, 0.33, 0.09), 0.065), ((0.02, 0.2, 0.11), 0.045)):
        p.add(egg(r * 1.4, r * 0.7, r, 12, 8).move(x, y, z), (MOSS, "#a9d68c"), crease=180, ao=0.6)
    for k, (x, r) in enumerate(((0.09, 0.03), (0.13, 0.022), (0.06, 0.018))):
        p.add(egg(r * 1.3, r, r, 9, 6).move(x, r * 0.8, 0.12 - 0.02 * k), STONE, crease=180)
    # A stone lantern on the right.
    lx = 0.27
    p.add(slab(0.07, 0.02, 0.07, 0.01, 0.004, 2, 1).move(lx, 0, 0.1), STONE)
    p.add(tube([(lx, 0.02, 0.1), (lx, 0.09, 0.1)], 0.014, 8), STONE)
    p.add(box(0.07, 0.05, 0.07, 0.01, 1).move(lx, 0.09, 0.1), STONE)
    p.add(box(0.04, 0.03, 0.074, 0.006, 1).move(lx, 0.1, 0.1), "#ffd98f", node="glow", ao=0)
    p.add(lathe([(0, 0.14), (0.06, 0.14), (0.05, 0.16, 0.01), (0.012, 0.185), (0, 0.19)], 4, 1).turn(y=45).move(lx, 0, 0.1), STONE)
    return p


def pompom():
    """A knitted hat with a bobble: on the head of the kitten, between the ears."""
    p = Prop("hat-pompom", floor=False)
    rows = 18
    stripes = ("#c9473a", "#fff6ea")

    cap = lathe([(0.13, -0.005), (0.135, 0.03), (0.133, 0.055), (0.125, 0.08), (0.11, 0.105), (0.09, 0.13), (0.06, 0.148), (0.03, 0.155), (0, 0.157)], 30, 1)
    p.add(settle(cap), faces(lambda v: pick((v[:, 1] > 0.045) & (v[:, 1] < 0.09), stripes[1], stripes[0])), ao=0.4)
    p.add(settle(ring(0.135, 0.022, 30, 8).move(0, 0.012, 0)), "#e9e0d2", ao=0.3)
    p.pivot("pompom", 0, 0.17, 0)
    for i in range(rows):
        a, h = i * 2.4, 1 - 2 * (i + 0.5) / rows
        r = math.sqrt(1 - h * h)
        p.add(egg(0.026, n=8, m=6).move(0.04 * r * math.cos(a), 0.19 + 0.04 * h, 0.04 * r * math.sin(a)), MILK, node="pompom", ao=0)
    return p


def maple():
    """A little maple with red star leaves; when ripe it is full of them."""
    p = Prop("maple", floor=False)
    p.add(tube(spline([(0, 0, 0), (0.02, 0.15, 0.0), (-0.02, 0.3, 0.01), (0.01, 0.42, 0.0)], 4), lambda q: 0.018 * (1 - 0.6 * q), 8), "#7a5a48")
    for b, (x, y, z) in enumerate(((-0.12, 0.34, 0.03), (0.12, 0.38, 0.0), (-0.04, 0.46, -0.04), (0.06, 0.48, 0.05))):
        p.add(tube([(0.0, y - 0.08, 0.0), (x, y, z)], 0.007, 5), "#7a5a48")
    p.pivot("bloom", 0, 0.4, 0)
    for i in range(40):
        a, r = i * 2.4, 0.16 * math.sqrt((i + 0.5) / 40)
        x, z, y = r * math.cos(a), r * math.sin(a) * 0.8, 0.4 + 0.1 * math.cos(i * 1.7) * (1 - r * 4)
        leaf = badge(star(0.06, 5, 0.5), 0.004, 0.002).turn(x=-60 + 30 * math.sin(i)).turn(y=i * 47)
        p.add(leaf.move(x, y, z), ["#d8432c", "#f0742f", "#c22f3c"][i % 3], node="bloom", ao=0.3)
    for i in range(7):
        a = i * 0.9
        p.add(badge(star(0.032, 5, 0.5), 0.004, 0.002).turn(x=-60).turn(y=i * 51).move(0.09 * math.cos(a), 0.34 + 0.02 * i, 0.07 * math.sin(a)), "#7cbf6a", ao=0.3)
    return p


def iris():
    """Sword leaves and three violet flowers."""
    p = Prop("iris", floor=False)
    for i in range(9):
        p.add(leaf_shape(0.3 + 0.06 * (i % 3), 0.018, 0.25, 6, 0.004).turn(y=i * 40).move(0.02 * math.sin(i), 0, 0.02 * math.cos(i)), ["#6fae74", "#8fcb86"][i % 2], ao=0.5, edge=0, crease=180)
    p.pivot("bloom", 0, 0.4, 0)
    for k, (x, y, z) in enumerate(((0.0, 0.46, 0.02), (-0.08, 0.38, 0.03), (0.08, 0.4, -0.01))):
        p.add(tube([(x * 0.3, 0.0, z * 0.3), (x, y, z)], 0.006, 5), "#6fae74")
        for i in range(3):
            up = egg(0.022, 0.05, 0.01, 8, 5).move(0, 0.045, 0).turn(x=-20).turn(y=i * 120 + k * 30).move(x, y, z)
            fall = egg(0.026, 0.05, 0.01, 8, 5).move(0, 0.04, 0).turn(x=-110).turn(y=i * 120 + 60 + k * 30).move(x, y, z)
            p.add(up, "#8f6fd6", node="bloom", ao=0.3, crease=180)
            p.add(fall, "#b49af0", node="bloom", ao=0.3, crease=180)
            p.add(egg(0.006, 0.02, 0.004, 6, 4).turn(x=-100).turn(y=i * 120 + 60 + k * 30).move(x, y + 0.004, z), "#f7d35c", node="bloom", ao=0)
    return p


def bamboo():
    """Three jointed stems with leaves; new shoots when it is ripe."""
    p = Prop("bamboo", floor=False)
    for k, (x, z, h) in enumerate(((-0.05, 0.0, 0.5), (0.05, 0.03, 0.42), (0.0, -0.05, 0.36))):
        p.add(tube([(x, 0, z), (x, h, z)], 0.016, 10), ("#8fcb6e", "#b5dd8a"))
        for y in np.arange(0.1, h, 0.12):
            p.add(ring(0.017, 0.005, 10, 5).move(x, y, z), "#6fae5a", ao=0.3)
        for j in range(3):
            leaf = leaf_shape(0.11, 0.013, 0.6, 5, 0.003).turn(z=-70).turn(y=j * 120 + k * 50)
            p.add(leaf.move(x, h - 0.06 * j, z), ["#6fae5a", "#86c46a"][j % 2], ao=0.4, edge=0, crease=180)
    p.pivot("bloom", 0, 0.1, 0)
    for k, (x, z) in enumerate(((0.1, 0.06), (-0.1, 0.05))):
        p.add(egg(0.022, 0.07, 0.022, 9, 6, 0.4).move(x, 0.06, z), ("#b5dd8a", "#e2f2b8"), node="bloom", crease=180)
    return p


def globe():
    """A snow globe with a tiny house, to roll across the floor. Sits on its base, about 0.16 high."""
    p = Prop("icon-globe", floor=False)
    p.add(lathe([(0, 0), (0.07, 0, 0.01), (0.075, 0.03, 0.01), (0.06, 0.045, 0.006), (0, 0.045)], 24, 2), WOOD_DEEP)
    p.add(ring(0.066, 0.006, 24, 5).move(0, 0.022, 0), BRASS, True, ao=0)
    p.add(box(0.05, 0.03, 0.04, 0.006, 1).move(0, 0.05, 0), "#ff9f8d")
    p.add(lathe([(0, 0.098), (0.034, 0.078), (0, 0.078)], 4, 1).turn(y=45).move(0, 0.002, 0), "#c9473a")
    p.add(egg(0.03, 0.012, 0.03, 10, 5).move(0, 0.045, 0), SNOW_WHITE)
    for i in range(9):
        a, h = i * 2.4, 0.06 + 0.07 * ((i * 7) % 9) / 9
        p.add(egg(0.005, n=5, m=4).move(0.04 * math.cos(a), h, 0.04 * math.sin(a)), SNOW_WHITE, ao=0)
    # Glass: its own node, which the game makes clear.
    p.pivot("glass", 0, 0.1, 0)
    p.add(egg(0.068, 0.068, 0.068, 18, 12).move(0, 0.1, 0), "#e3f1fb", True, "glass", ao=0)
    return p


SNOW_WHITE = "#fbfdff"

PROPS = {"fireplace": fireplace, "awning-lights": awning_lights, "pagoda": pagoda, "screen": screen, "bonsai": bonsai, "hat-pompom": pompom, "maple": maple, "iris": iris, "bamboo": bamboo, "icon-globe": globe}
