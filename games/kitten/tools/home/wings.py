"""Wings for the kitten. The origin is on the back, between the shoulders. Each wing turns around its own root."""
import math

import numpy as np

from kit import *  # noqa: F403

SIDES = (("left", -1), ("right", 1))


def wings(name):
    p = Prop(f"wings-{name}", floor=False)
    for side, s in SIDES:
        p.pivot(side, 0.03 * s, 0.02, 0)
    # A soft harness that the wings grow from.
    p.add(egg(0.062, 0.05, 0.035, 16, 10).move(0, 0.02, -0.005), {"butterfly": "#f58bb0", "bat": "#6a58b0"}.get(name, "#ffc94f"), True, ao=0.3)
    return p


def flat(p, side, s, outline, color, t=0.028, z=0.0, shrink=1.0, gloss=True, rounds=2):
    q = np.array(outline, float)
    c = (q.min(0) + q.max(0)) / 2
    q = (c + (q - c) * shrink) * (s, 1)
    p.add(badge(smooth([tuple(a) for a in q], rounds), t, t * 0.45, dome=0.012, back=True).move(0, 0, z), color, gloss, side, ao=0.25)


def butterfly():
    p = wings("butterfly")
    upper = [(0.02, 0.03), (0.1, 0.2), (0.27, 0.41), (0.46, 0.44), (0.54, 0.31), (0.44, 0.14), (0.22, 0.03)]
    lower = [(0.03, 0.01), (0.2, 0.03), (0.39, 0.0), (0.43, -0.12), (0.32, -0.21), (0.16, -0.14)]
    for side, s in SIDES:
        flat(p, side, s, lower, "#b99af0")
        flat(p, side, s, lower, "#e2d2ff", 0.012, 0.03, 0.62)
        flat(p, side, s, upper, "#ff8fb8", z=0.008)
        flat(p, side, s, upper, "#ffcfe0", 0.012, 0.04, 0.66)
        for x, y, r in ((0.45, 0.35, 0.026), (0.37, 0.37, 0.018), (0.46, 0.265, 0.018), (0.36, -0.1, 0.02)):
            p.add(egg(r, r, 0.012, 12, 8).move(x * s, y, 0.05 if y > 0 else 0.036), "#fffaf0", True, side, ao=0)
        p.add(badge(heart(0.1, 1), 0.012, 0.005).move(0.27 * s, 0.24, 0.053), "#ff6f9f", True, side, ao=0)
    return p


def bat():
    p = wings("bat")
    tips = [(0.53, 0.15), (0.35, 0.0), (0.18, -0.07)]
    elbow = (0.2, 0.36)
    outline = [(0.01, 0.05), elbow, (0.36, 0.42), (0.52, 0.33), tips[0], (0.43, 0.15), tips[1], (0.27, 0.06), tips[2], (0.09, 0.0)]
    for side, s in SIDES:
        flat(p, side, s, outline, "#a591ea", 0.02, rounds=1)
        arm = [(0.01, 0.04, 0.02), (0.1, 0.21, 0.028), (*elbow, 0.03), (0.36, 0.41, 0.026), (0.51, 0.33, 0.018)]
        p.add(tube([(x * s, y, z) for x, y, z in spline(arm, 5)], lambda q: 0.026 * (1 - 0.5 * np.clip(q, 0, 1)), 10), "#6a58b0", True, side, ao=0)
        for x, y in tips:
            p.add(tube([(elbow[0] * s, elbow[1], 0.028), ((elbow[0] + x) / 2 * s + 0.02 * s, (elbow[1] + y) / 2 + 0.02, 0.034), (x * s * 0.98, y + 0.01, 0.018)], lambda q: 0.015 * (1 - 0.5 * np.clip(q, 0, 1)), 8), "#6a58b0", True, side, ao=0)
        p.add(egg(0.028, 0.034, 0.024, 12, 8, 0.4).move(elbow[0] * s, elbow[1] + 0.035, 0.03), HONEY, True, side, ao=0)
        p.add(badge(star(0.075), 0.012, 0.005).move(0.36 * s, 0.25, 0.03), "#ffe08a", True, side, ao=0)
    return p


def feathered(name, rows):
    """`rows` go from the long feathers at the back to the short ones in front: (length, width, z, colour for a place 0..1)."""
    p = wings(name)
    arc = np.array(spline([(0.02, 0.03), (0.1, 0.24), (0.24, 0.39), (0.39, 0.4)], 8))
    for side, s in SIDES:
        for length, width, z, tone in rows:
            n = round(0.52 / width / 1.35)
            for i in range(n):
                t = i / (n - 1)
                x, y = arc[round(t * (len(arc) - 1))]
                ln = length * (0.62 + 0.38 * math.sin(t * 2.2))
                q = egg(width, ln / 2, 0.016, 10, 7).move(0, -ln / 2 + 0.02, 0).turn(z=s * (12 + 46 * t)).move(x * s, y, z - 0.004 * i / n)
                p.add(q, tone(t), True, side, ao=0.2)
        p.add(tube([(x * s, y, 0.02) for x, y in arc], lambda q: 0.034 * (1 - 0.35 * np.clip(q, 0, 1)), 12), rows[-1][3](0), True, side, ao=0)
        p.add(egg(0.03, n=12, m=9).move(arc[-1][0] * s, arc[-1][1], 0.02), rows[-1][3](0), True, side, ao=0)
    return p


def angel():
    return feathered("angel", [(0.44, 0.062, -0.012, lambda t: "#ffe9c9"), (0.31, 0.056, 0.008, lambda t: "#fff6e6"), (0.17, 0.048, 0.026, lambda t: "#fffdf8")])


def rainbow():
    tones = ["#ff7f7f", "#ffab6b", "#ffd45e", "#8fd78a", "#74c8e8", "#8ea2f2", "#c193ee"]
    light = ["#ffb3ad", "#ffcfa3", "#ffe9a0", "#c2edbc", "#b4e4f5", "#c0ccfa", "#e1c8f9"]
    pick_one = lambda of: lambda t: of[min(6, int(t * 7))]
    return feathered("rainbow", [(0.45, 0.062, -0.012, pick_one(tones)), (0.31, 0.056, 0.008, pick_one(light)), (0.17, 0.048, 0.026, lambda t: "#fffaf2")])


PROPS = {f"wings-{f.__name__}": f for f in (butterfly, bat, angel, rainbow)}
