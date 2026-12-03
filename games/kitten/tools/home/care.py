"""Tools and medicine for looking after the kitten. Tools stand upright, their readable side towards +z."""
import math

import numpy as np

from kit import *  # noqa: F403


def rod(points, r, n=8):
    return tube(points, r, n)


def scoop():
    p = Prop("scoop", floor=False)
    tray = sweep(rect(0.2, 0.19, 0.06, 4), curve([(0.06, 0), (0.0, 0, 0.02), (-0.012, 0.055, 0.008), (0.006, 0.055, 0.008), (0.016, 0.016, 0.012), (0.06, 0.016)], 2))
    tray.turn(x=90).move(0, 0.1, 0)
    p.add(tray, "#8fd0c4")
    for i in range(4):
        p.add(badge(rect(0.015, 0.1, 0.0075, 2)(0, 0), 0.003).move(-0.048 + i * 0.032, 0.098, 0.016), "#4f968b", ao=0)
    p.add(tube([(0, 0.2, 0.02), (0, 0.25, 0.03), (0, 0.4, 0.03)], lambda t: 0.017 + 0.009 * t, 9), TEAL)
    p.add(egg(0.036, 0.04, 0.026, 10, 6).move(0, 0.42, 0.03), HONEY, True)
    return p


def brush():
    p = Prop("brush", floor=False)
    p.add(tube(spline([(0, 0.0, 0), (0, 0.08, 0), (0, 0.15, 0)], 3), lambda t: 0.024 + 0.004 * math.sin(t * 5), 9), CORAL_DEEP)
    head = p.add(badge(rect(0.17, 0.22, 0.075, 5)(0, 0), 0.045, 0.02).move(0, 0.25, -0.02), CORAL)
    p.add(badge(rect(0.135, 0.185, 0.06, 4)(0, 0), 0.01).move(0, 0.25, 0.023), CREAM)
    for j in range(6):
        for i in range(4 if j % 2 else 3):
            x = (i - (1.5 if j % 2 else 1)) * 0.031
            q = lathe([(0.0075, 0), (0.005, 0.03), (0, 0.034)], 5, 1, False).turn(x=90)
            p.add(q.move(x, 0.18 + j * 0.028, 0.032), TEAL, ao=0.4, crease=180)
    return p


def label(p, shape, figure, color=MILK, y=0.1, w=0.1, h=0.09, ink=CORAL):
    p.add(stick(badge(rect(w, h, min(w, h) * 0.4, 3, 3)(0, 0), 0.004, n_in=3).move(0, y), shape, 0.002), color)
    p.add(stick(figure.move(0, y), shape, 0.007), ink)


def shampoo():
    p = Prop("shampoo")
    b = p.add(slab(0.17, 0.22, 0.11, 0.054, 0.04, 4, 3), SKY, True)
    label(p, b, paw(0.085, 0.006, 8), MILK, 0.11, 0.115, 0.11, SKY_DEEP)
    p.add(lathe([(0, 0), (0.034, 0), (0.034, 0.04, 0.01), (0.014, 0.045), (0.014, 0.075), (0, 0.075)], 12, 1).move(0, 0.215, 0), CREAM, True)
    p.add(box(0.07, 0.026, 0.045, 0.012, 1).move(-0.012, 0.285, 0), CORAL, True)
    p.add(rod([(-0.04, 0.297, 0), (-0.08, 0.293, 0), (-0.088, 0.278, 0)], 0.01, 7), CORAL, True)
    return p


def pill_jar():
    p = Prop("pill-jar")
    b = p.add(lathe([(0, 0), (0.08, 0, 0.018), (0.08, 0.145, 0.02), (0.055, 0.155), (0, 0.155)], 18, 2), HONEY, True)
    cross = badge(heart(0.075), 0.006)
    label(p, b, cross, MILK, 0.072, 0.11, 0.09, "#7cc48a")
    p.add(lathe([(0, 0), (0.074, 0, 0.01), (0.07, 0.055, 0.014), (0, 0.055)], 18, 2).move(0, 0.15, 0), CREAM)
    for x, z, c in ((0.12, 0.05, CORAL), (0.085, 0.1, SKY_DEEP)):
        s = tube([(-0.016, 0, 0), (0.0, 0, 0), (0.016, 0, 0)], 0.015, 8).turn(y=35 + x * 300).move(x, 0.015, z)
        p.add(s, MILK if c == CORAL else c, True)
    return p


def squeeze(name, color, dark, figure, ink):
    """Tube standing on its cap, flat crimped end up."""
    p = Prop(name)
    p.add(lathe([(0, 0), (0.036, 0, 0.006), (0.042, 0.05, 0.008), (0, 0.05)], 14, 1), CREAM, True)
    rings = []
    t = np.linspace(0, 2 * math.pi, 20, False)
    for f, y in ((0.02, 0.045), (0.75, 0.05), (1, 0.066), (1, 0.11), (1, 0.17), (1, 0.235), (1, 0.262), (0.98, 0.268)):
        k = np.clip((y - 0.08) / 0.16, 0, 1)
        rx, rz = 0.057 + 0.012 * k, 0.05 * (1 - k) + 0.009 * k
        rings.append(np.stack([rx * f * np.cos(t), np.full(20, y), rz * f * np.sin(t)], -1))
    b = p.add(loft(rings, True, True), faces(lambda v: pick(v[:, 1] > 0.236, dark, color)), True)
    p.add(stick(badge(circle(16)(0, 0.042), 0.004, n_in=2).move(0, 0.14), b, 0.001), MILK)
    p.add(stick(figure.move(0, 0.14), b, 0.006), ink)
    return p


def drops():
    p = Prop("drops")
    b = p.add(lathe([(0, 0), (0.056, 0, 0.014), (0.056, 0.1, 0.024), (0.026, 0.112), (0, 0.112)], 16, 2), SKY_DEEP, True)
    drop = badge(smooth([(0, 0.6), (0.36, -0.1), (0.22, -0.45), (-0.22, -0.45), (-0.36, -0.1)], 1) * 0.055, 0.005)
    label(p, b, drop, MILK, 0.052, 0.074, 0.066, SKY_DEEP)
    p.add(lathe([(0, 0), (0.03, 0, 0.005), (0.03, 0.035, 0.006), (0.02, 0.04), (0.013, 0.085, 0.008), (0, 0.092)], 12, 2).move(0, 0.108, 0), CREAM, True)
    return p


def thermometer():
    p = Prop("thermometer", floor=False)
    b = p.add(badge(smooth([(-0.012, 0.06), (0.012, 0.06), (0.036, 0.13), (0.04, 0.3), (0.026, 0.335), (-0.026, 0.335), (-0.04, 0.3), (-0.036, 0.13)], 2), 0.034, 0.014, n_in=2).move(0, 0, -0.017), "#f6fbfc", True)
    p.add(tube([(0, 0.0, 0), (0, 0.09, 0)], 0.0095, 8), "#b9cbd3", True)
    p.add(stick(badge(rect(0.045, 0.08, 0.014, 2)(0, 0), 0.004).move(0, 0.225), b), "#a9dccb")
    p.add(stick(badge(rect(0.012, 0.045, 0.006, 2)(0, 0), 0.003).move(0, 0.215), b, 0.004), CORAL_DEEP)
    p.add(stick(dome(0.03, 0.03, 0.008, 10).move(0, 0.292), b), CORAL, True)
    return p


def stethoscope():
    p = Prop("stethoscope", floor=False)
    for side in (-1, 1):
        p.add(tube(spline([(side * 0.075, 0.42, 0), (side * 0.1, 0.36, 0), (side * 0.07, 0.25, 0), (0, 0.2, 0)], 3), 0.0105, 7), TEAL)
        p.add(egg(0.02, 0.016, 0.018, 8, 5).move(side * 0.066, 0.43, 0), CREAM, True)
    p.add(tube(spline([(0, 0.2, 0), (0.0, 0.11, 0), (-0.05, 0.06, 0), (-0.1, 0.1, 0), (-0.11, 0.16, 0.0)], 4), 0.0125, 7), TEAL)
    p.add(lathe([(0, 0), (0.052, 0, 0.01), (0.052, 0.026, 0.01), (0, 0.026)], 18, 2).turn(x=90).move(-0.11, 0.2, -0.013), HONEY, True)
    p.add(badge(circle(16)(0, 0.038), 0.006).move(-0.11, 0.2, 0.012), CREAM, True)
    p.add(badge(heart(0.042, 1), 0.005).move(-0.11, 0.2, 0.017), CORAL)
    return p


def magnifier():
    p = Prop("magnifier", floor=False)
    p.add(tube([(0, 0.02, 0), (0, 0.16, 0)], lambda t: 0.026 - 0.006 * t, 9), CORAL)
    p.add(tube([(0, 0.15, 0), (0, 0.19, 0)], 0.015, 8), BRASS, True)
    p.add(ring(0.105, 0.021, 26, 8).turn(x=90).move(0, 0.305, 0), HONEY, True)
    p.add(lathe([(0, -0.005), (0.1, -0.003), (0.1, 0.003), (0.05, 0.012), (0, 0.014)], 22, 1).turn(x=90).move(0, 0.305, 0), "#d3eef6", True, ao=0)
    p.add(tube([(0.068 * math.cos(a), 0.305 + 0.068 * math.sin(a), 0.013) for a in np.linspace(1.9, 2.8, 6)], 0.007, 5), "#ffffff", True, ao=0)
    return p


def folded(name, colors, w, d, layers, mark):
    """Stack of soft folds with the rounded side to the player."""
    p = Prop(name)
    h = 0.055
    for i in range(layers):
        s = cushion(w - 0.012 * i, h, d - 0.012 * i, 0.0265, 0.004, (3, 1, 1)).move(0, i * (h - 0.006), 0)
        s.warp(lambda x, y, z: (x, y + 0.004 * np.sin(x * 14 + i), z + 0.004 * np.sin(x * 11 + i * 2)))
        p.add(s, colors[i % len(colors)])
    top = layers * (h - 0.006)
    flat = [q["s"] for q in p.parts]
    p.add(stick(mark, [s.copy().turn(x=90) for s in flat]).turn(x=-90), CREAM)
    return p


def cone():
    """Origin in the middle of the neck opening; the wide side points towards +z."""
    p = Prop("cone", floor=False)
    prof = [(0.15, 0), (0.158, -0.004), (0.43, 0.285), (0.437, 0.3), (0.425, 0.3), (0.15, 0.012)]
    s = sweep(lambda r, _: circle(32)(0, r), curve([(a, b) for a, b in prof], 1), closed=True).turn(x=90)
    p.add(s, "#e3f4f8", True, ao=0.35)
    p.add(ring(0.154, 0.022, 26, 7).turn(x=90), CORAL)
    p.add(ring(0.431, 0.012, 32, 6).turn(x=90).move(0, 0, 0.296), SKY_DEEP)
    p.add(badge(heart(0.06), 0.02).move(0, -0.165, 0.02), HONEY, True)
    return p


DROP_ = lambda k: badge(smooth([(0, 0.6), (0.36, -0.1), (0.22, -0.45), (-0.22, -0.45), (-0.36, -0.1)], 1) * k, 0.004)
PROPS = {
    "scoop": scoop, "brush": brush, "shampoo": shampoo, "pill-jar": pill_jar,
    "ointment": lambda: squeeze("ointment", "#fbf7f0", CORAL, badge(heart(0.05, 1), 0.004), CORAL),
    "paste": lambda: squeeze("paste", HONEY, "#eaa83d", paw(0.06, 0.004, 7), "#e09a35"),
    "drops": drops, "thermometer": thermometer, "stethoscope": stethoscope, "magnifier": magnifier,
    "blanket": lambda: folded("blanket", [LAVENDER, LAVENDER_LIGHT], 0.46, 0.36, 4, paw(0.17, 0.006, 8)),
    "towel": lambda: folded("towel", [SKY, "#f4fbfd", SKY_DEEP], 0.36, 0.28, 3, badge(heart(0.12), 0.006)),
    "cone": cone,
}
