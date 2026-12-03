"""Things the kitten wears on its head. The origin is the top of the skull, between the ears, which are 0.15 to each side."""
import math

import numpy as np

from kit import *  # noqa: F403

GOLD, STRAWBERRY, VIOLET = "#ffc94f", "#f4586a", "#7d6bc4"


def settle(shape):
    """Bends the lower edge down the way the skull curves away to the front and the back."""
    return shape.warp(lambda x, y, z: (x, y - 1.5 * z * z * np.clip(1 - y / 0.12, 0, 1), z))


def flower(p, petal, middle, size, x, y, z, turn=0.0, lean=0.0):
    for i in range(5):
        a = i * 2 * math.pi / 5
        q = egg(size * 0.3, size * 0.16, size * 0.3, 10, 7).move(size * 0.3 * math.cos(a), 0, size * 0.3 * math.sin(a))
        p.add(q.turn(x=lean).turn(y=turn).move(x, y, z), petal, ao=0.3)
    p.add(egg(size * 0.2, size * 0.16, size * 0.2, 10, 7).move(0, size * 0.08, 0).turn(x=lean).turn(y=turn).move(x, y, z), middle, True, ao=0)


def bow():
    p = Prop("hat-bow", floor=False)
    for s in (-1, 1):
        loop = egg(0.105, 0.078, 0.05, 20, 14).warp(lambda x, y, z: (x, y * (0.5 + 0.5 * np.clip((x * s + 0.105) / 0.13, 0, 1)), z))
        p.add(loop.turn(z=s * 14).move(s * 0.105, 0.075, 0.02), STRAWBERRY, True, ao=0.5)
        p.add(egg(0.05, 0.034, 0.012, 14, 8).turn(z=s * 14).move(s * 0.115, 0.078, 0.066), "#e04560", True, ao=0)
        p.add(badge(smooth([(-0.03, 0), (0.03, 0), (0.045, -0.1), (0, -0.075), (-0.045, -0.1)], 1), 0.02, 0.008, dome=0.006).turn(z=s * 38).move(s * 0.03, 0.045, 0.045), "#d93d55", True, ao=0.3)
    p.add(egg(0.038, 0.044, 0.044, 16, 12).move(0, 0.066, 0.03), "#ff8494", True, ao=0.2)
    return p


def wreath():
    p = Prop("hat-wreath", floor=False)
    p.add(settle(ring(0.135, 0.02, 40, 8).move(0, 0.032, 0)), LEAF)
    colors = [(PINK, HONEY), (MILK, HONEY), (LAVENDER, "#fff0c4"), ("#ff9f8d", "#fff0c4")]
    for i in range(9):
        a = math.pi / 2 + i * 2 * math.pi / 9
        x, z = 0.14 * math.cos(a), 0.14 * math.sin(a)
        flower(p, *colors[i % 4], 0.115 if i % 2 == 0 else 0.09, x, 0.062 - 0.6 * z * z, z, turn=math.degrees(math.pi / 2 - a), lean=42)
        b = a + math.pi / 9
        x, z = 0.15 * math.cos(b), 0.15 * math.sin(b)
        p.add(egg(0.042, 0.01, 0.02, 10, 6).turn(y=-math.degrees(b) + 40).move(x, 0.045 - 0.6 * z * z, z), LEAF, ao=0)
    return p


def party():
    p = Prop("hat-party", floor=False)
    p.add(settle(lathe([(0, -0.02), (0.112, -0.015, 0.01)] + [(0.11 * (1 - k / 14), 0.02 * k) for k in range(1, 13)] + [(0, 0.262)], 48, 2)), TEAL, ao=0.4)
    t = np.linspace(0.06, 0.95, 90)
    r, a = 0.113 * (1 - t) + 0.002, t * 2 * math.pi * 3.2
    p.add(tube(np.stack([r * np.cos(a), 0.275 * t, r * np.sin(a)], -1), lambda q: 0.012 * (1 - 0.6 * np.clip(q, 0, 1)), 8), HONEY_LIGHT, ao=0)
    for i in range(14):
        a = i * 2 * math.pi / 14
        z = 0.112 * math.sin(a)
        p.add(egg(0.025, 0.02, 0.025, 9, 6).move(0.112 * math.cos(a), -0.002 - 1.5 * z * z, z), CORAL, ao=0)
    for i in range(16):
        a, h = i * 2.4, 1 - 2 * (i + 0.5) / 16
        r = math.sqrt(1 - h * h)
        p.add(egg(0.02, n=8, m=6).move(0.022 * r * math.cos(a), 0.268 + 0.022 * h, 0.022 * r * math.sin(a)), CORAL, ao=0)
    return p


def crown():
    p = Prop("hat-crown", floor=False)
    band = lathe([(0.1, 0), (0.118, 0, 0.008)] + [(0.118 + 0.003 * k, 0.02 * k) for k in range(1, 6)] + [(0.134, 0.106, 0.006), (0.12, 0.106, 0.006), (0.1, 0.004)], 60, 2)
    point = lambda x, z: np.abs(np.mod(np.arctan2(z, x) / (2 * math.pi) * 6 + 0.5, 1) - 0.5) * 2
    p.add(settle(band.warp(lambda x, y, z: (x, y * (1.5 - 0.95 * point(x, z)), z))), GOLD, True, ao=0.5)
    for i in range(6):
        a = i * math.pi / 3
        x, z = math.cos(a), math.sin(a)
        p.add(egg(0.017, n=12, m=8).move(0.137 * x, 0.168, 0.137 * z), "#fff0c4", True, ao=0)
        b = a + math.pi / 6
        x, z = 0.121 * math.cos(b), 0.121 * math.sin(b)
        p.add(egg(0.02, n=12, m=8).move(x, 0.034 - 1.2 * z * z, z), [STRAWBERRY, TEAL, VIOLET][i % 3], True, ao=0)
    return p


def wizard():
    p = Prop("hat-wizard", floor=False)
    p.add(settle(lathe([(0, 0.006), (0.18, -0.004, 0.012), (0.19, 0.008, 0.01), (0.1, 0.03, 0.02), (0, 0.03)], 44, 3)), VIOLET, ao=0.5)
    bend = lambda x, y, z: (x + 1.7 * np.clip(y - 0.12, 0, 1) ** 2, y, z)
    p.add(lathe([(0, 0), (0.118, 0.0)] + [(0.115 * (1 - k / 13) ** 0.85, 0.028 * k) for k in range(1, 12)] + [(0, 0.335)], 36, 2).warp(bend), VIOLET, ao=0.4)
    p.add(lathe([(0.1, 0.02), (0.124, 0.02, 0.006), (0.118, 0.056, 0.006), (0.1, 0.056)], 36, 2), GOLD, True, ao=0.2)
    for x, y, s, turn in ((0.0, 0.1, 0.07, 8), (0.045, 0.17, 0.05, -14), (-0.06, 0.16, 0.038, 20)):
        r = 0.115 * (1 - y / 0.364) ** 0.85
        q = badge(star(s), 0.012, 0.006).turn(z=turn)
        p.add(q.turn(x=-16).move(x + 1.7 * max(0, y - 0.12) ** 2, y, math.sqrt(max(0.0, r * r - x * x)) + 0.004), "#ffe08f", True, ao=0)
    return p


def santa():
    p = Prop("hat-santa", floor=False)
    path = spline([(0, 0.02, 0), (0, 0.08, -0.005), (0.03, 0.16, -0.01), (0.1, 0.19, 0.0), (0.16, 0.14, 0.03)], 7)
    p.add(tube(path, lambda q: 0.125 * (1 - 0.8 * np.clip(q, 0, 1) ** 1.1), 26).warp(lambda x, y, z: (x, np.maximum(y, -0.02), z)), "#ef5350", ao=0.4)
    for i in range(22):
        a = i * 2 * math.pi / 22
        z = 0.125 * math.sin(a)
        p.add(egg(0.036 + 0.004 * (i % 3), n=9, m=7).move(0.125 * math.cos(a), 0.018 - 1.5 * z * z, z), MILK, ao=0.2)
    for i in range(18):
        a, h = i * 2.4, 1 - 2 * (i + 0.5) / 18
        r = math.sqrt(1 - h * h)
        p.add(egg(0.026, n=8, m=6).move(0.175 + 0.03 * r * math.cos(a), 0.115 + 0.03 * h, 0.04 + 0.03 * r * math.sin(a)), MILK, ao=0)
    return p


def strawberry():
    p = Prop("hat-strawberry", floor=False)
    p.add(settle(egg(0.15, 0.1, 0.145, 30, 20).move(0, 0.055, 0)), STRAWBERRY, True, ao=0.5)
    for i in range(30):
        h = 0.86 - 1.1 * (i + 0.5) / 30
        a, r = i * 2.4, math.sqrt(1 - h * h)
        x, y, z = 0.15 * r * math.cos(a), 0.1 * h, 0.145 * r * math.sin(a)
        p.add(egg(0.007, 0.011, 0.007, 7, 5).move(x, 0.055 + y - 1.5 * z * z * min(1, max(0, 1 - (0.055 + y) / 0.12)), z), "#ffe3a0", True, ao=0)
    for i in range(6):
        a = i * math.pi / 3
        leaf = egg(0.052, 0.01, 0.023, 12, 7).warp(lambda x, y, z: (x, y - 3.2 * np.clip(x + 0.05, 0, 1) ** 2, z)).move(0.048, 0.162, 0)
        p.add(leaf.turn(y=math.degrees(a)), "#6fb86a", ao=0.2)
    p.add(tube(spline([(0, 0.155, 0), (0.004, 0.185, 0), (0.018, 0.21, 0)], 4), 0.012, 9), "#5aa456", ao=0)
    return p


def chef():
    p = Prop("hat-chef", floor=False)
    p.add(settle(lathe([(0, 0), (0.112, 0, 0.01), (0.118, 0.075, 0.01), (0, 0.075)], 36, 3)), "#fffdf8", ao=0.4)
    for i in range(7):
        a = i * 2 * math.pi / 7
        p.add(egg(0.072, 0.066, 0.072, 16, 12).move(0.086 * math.cos(a), 0.125, 0.086 * math.sin(a)), "#fffdf8", ao=0.5)
    p.add(egg(0.1, 0.07, 0.1, 18, 12).move(0, 0.152, 0), "#fffdf8", ao=0.3)
    p.add(badge(heart(0.05, 1), 0.012, 0.005).move(0, 0.028, 0.113), CORAL, True, ao=0)
    return p


PROPS = {f"hat-{f.__name__}": f for f in (bow, wreath, party, crown, wizard, santa, strawberry, chef)}
