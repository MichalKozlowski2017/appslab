"""Toys, food and small things, plus objects that exist only as interface icons."""
import math
import random

import numpy as np

from kit import *  # noqa: F403
from kitchen import bowl_shell, kibble


def can():
    p = Prop("can")
    fish_mark = smooth([(-0.5, 0), (-0.2, 0.24), (0.15, 0.16), (0.3, 0.04), (0.5, 0.2), (0.5, -0.2), (0.3, -0.04), (0.15, -0.16), (-0.2, -0.24)], 2)
    b = p.add(lathe([(0, 0), (0.1, 0, 0.012), (0.1, 0.085, 0.01), (0.09, 0.085), (0.088, 0.07), (0, 0.07)], 24, 2), faces(lambda v: pick((v[:, 1] > 0.015) & (v[:, 1] < 0.07) & (np.hypot(v[:, 0], v[:, 2]) > 0.094), CORAL, "#f1d59a")), True)
    p.add(stick(badge(fish_mark * 0.09, 0.004).move(0, 0.042), b), CREAM)
    meat = lathe([(0, 0.05), (0.086, 0.07), (0.07, 0.088, 0.02), (0, 0.092)], 16, 2).warp(lambda x, y, z: (x, y + 0.004 * np.sin(x * 130) * np.cos(z * 120), z))
    p.add(meat, "#d98a78", crease=180)
    lid = lathe([(0, 0), (0.092, 0, 0.004), (0.092, 0.008, 0.004), (0, 0.008)], 20, 1)
    p.add(lid.turn(x=72).move(0, 0.16, -0.122), CORAL, True)
    p.add(lathe([(0, 0), (0.076, 0, 0.003), (0.076, 0.004, 0.003), (0, 0.004)], 20, 1).turn(x=72).move(0, 0.161, -0.1135), "#ffe9c4", True)
    p.add(ring(0.024, 0.007, 14, 6).turn(x=72).move(0, 0.176, -0.103), BRASS, True)
    return p


def fish():
    p = Prop("fish")
    body = egg(0.155, 0.085, 0.052, 16, 10).warp(lambda x, y, z: (x, y * (1 - 0.35 * np.clip(x / 0.155, 0, 1)), z)).move(-0.03, 0.09, 0)
    p.add(body, lambda v: np.where((v[:, 1] < 0.07)[:, None], rgb("#eaf6fa"), rgb(SKY_DEEP)), True, crease=180)
    tail = smooth([(0, 0.02), (0.085, 0.085), (0.095, 0.05), (0.065, 0), (0.095, -0.05), (0.085, -0.085), (0, -0.02)], 1)
    for turn in (0, 180):
        p.add(badge(tail * (1 if turn == 0 else -1, 1), 0.012, 0.008).turn(y=turn).move(0.1, 0.09, 0), CORAL)
        fin = smooth([(-0.05, 0), (-0.015, 0.045), (0.05, 0.035), (0.045, 0)], 1)
        p.add(badge(fin * (1 if turn == 0 else -1, 1), 0.01, 0.006).turn(y=turn).move(-0.03, 0.166, 0), CORAL)
    for side in (-1, 1):
        p.add(egg(0.018, 0.018, 0.009, 9, 5).move(-0.12, 0.105, side * 0.036), "#ffffff", True, ao=0)
        p.add(egg(0.011, 0.012, 0.006, 8, 5).move(-0.122, 0.105, side * 0.043), DARK, True, ao=0)
        p.add(egg(0.03, 0.018, 0.008, 8, 5).turn(z=-20).move(-0.02, 0.075, side * 0.053), CORAL_LIGHT, crease=180)
    return p


def goldfish():
    p = fish()
    p.name = "goldfish"
    for part in p.parts:
        if part["gloss"] and len(part["s"].v) > 100:
            part["c"] = np.tile(rgb("#ffc93d"), (len(part["s"].v), 1))
        elif not part["gloss"]:
            part["c"] = np.tile(rgb("#ff9f43"), (len(part["s"].v), 1))
    return p


def cucumber():
    """Every cat knows that it bites."""
    p = Prop("cucumber")
    path = spline([(-0.17, 0.075, 0), (-0.08, 0.1, 0), (0.06, 0.1, 0), (0.17, 0.07, 0)], 5)
    p.add(tube(path, lambda t: 0.062 * np.sqrt(np.clip(1 - (2 * t - 1) ** 6, 0.05, 1)), 16), lambda v: np.where((np.sin(np.arctan2(v[:, 2], v[:, 1] - 0.09) * 6) > 0.35)[:, None], rgb("#4f9a4c"), rgb("#74c062")), True, ao=0.3)
    for i in range(16):
        a = i * 2.4
        x = -0.14 + 0.28 * i / 15
        p.add(egg(0.007, n=7, m=5).move(x, 0.094 + 0.06 * math.cos(a), 0.06 * math.sin(a)), "#d9f0b8", ao=0)
    p.add(egg(0.016, 0.02, 0.016, 8, 6).move(-0.178, 0.075, 0), "#ffd45e", True, ao=0)
    for side in (-1, 1):
        for x in (0.03, 0.1):
            p.add(egg(0.019, 0.021, 0.008, 10, 7).move(x, 0.112, side * 0.058), "#ffffff", True, ao=0)
            p.add(egg(0.011, 0.013, 0.006, 8, 6).move(x - 0.002, 0.108, side * 0.066), DARK, True, ao=0)
        p.add(tube([(x, 0.135 + y, side * 0.054) for x, y in ((0.005, 0.014), (0.045, 0))], 0.005, 6), DARK, ao=0)
        p.add(tube([(x, 0.135 + y, side * 0.054) for x, y in ((0.085, 0), (0.125, 0.014))], 0.005, 6), DARK, ao=0)
    return p


def cup(tone, dark, name="cup"):
    """Stands upside down, with ears."""
    p = Prop(name)
    b = p.add(lathe([(0.0, 0.0), (0.142, 0.0), (0.156, 0.004, 0.006), (0.156, 0.034, 0.012), (0.143, 0.042, 0.006), (0.118, 0.235, 0.04), (0, 0.245)], 32, 3), tone, True, ao=0.5)
    face = Prop("face")
    cat_face(face, 0, 0.13, 0, 0.2, sleepy=True)
    for q in face.parts:
        p.add(stick(q["s"], b), q["c"][0], ao=0)
    for s in (-1, 1):
        p.add(egg(0.045, 0.05, 0.024, 12, 8, 0.3).turn(z=-s * 14).move(s * 0.075, 0.245, 0), tone, True, ao=0.2)
        p.add(egg(0.026, 0.03, 0.01, 10, 7, 0.3).turn(z=-s * 14).move(s * 0.075, 0.242, 0.02), dark, True, ao=0)
    p.add(lathe([(0.157, 0.006), (0.161, 0.01), (0.161, 0.028), (0.157, 0.032)], 32, 1), dark, True, ao=0)
    return p


def treats():
    p = Prop("treats")
    b = p.add(lathe([(0, 0), (0.1, 0, 0.03), (0.105, 0.13, 0.045), (0.075, 0.165), (0.0, 0.165)], 20, 2), ("#ffe7c2", "#fff3dd"), True)
    p.add(stick(badge(rect(0.13, 0.08, 0.034, 3, 4)(0, 0), 0.004, n_in=3).move(0, 0.072), b, 0.002), TEAL)
    p.add(stick(paw(0.07, 0.005, 8).move(0, 0.072), b, 0.007), CREAM)
    p.add(lathe([(0, 0), (0.086, 0, 0.01), (0.083, 0.04, 0.016), (0, 0.045)], 20, 2).move(0, 0.16, 0), CORAL)
    p.add(egg(0.02, n=9, m=5).move(0, 0.215, 0), HONEY, True)
    for x, z, t, c in ((0.135, 0.05, 20, WOOD_DEEP), (0.1, 0.11, -35, "#eab676")):
        s = badge(star(0.062) if x > 0.12 else heart(0.055, 1), 0.016, 0.008).turn(x=-90).turn(y=t).move(x, 0.002, z)
        p.add(s, c)
    return p


def laser():
    p = Prop("laser", floor=False)
    p.add(tube([(0, 0.015, 0), (0, 0.18, 0)], 0.026, 12), TEAL, True)
    p.add(tube([(0, 0.175, 0), (0, 0.215, 0)], lambda t: 0.03 - 0.006 * t, 12), HONEY, True)
    p.add(egg(0.02, n=10, m=6).move(0, 0.214, 0), "#ff4d5e", True, ao=0)
    p.add(dome(0.026, 0.034, 0.012, 10).move(0, 0.14, 0.023), CORAL, True)
    for y in (0.05, 0.068, 0.086):
        p.add(ring(0.0265, 0.004, 12, 4).move(0, y, 0), CREAM)
    return p


def toy_ball():
    p = Prop("ball")
    r = 0.1
    s = sweep(lambda a, _: circle(20)(0, max(a, 1e-4)), [(r * math.sin(t), r - r * math.cos(t)) for t in np.linspace(0.001, math.pi - 0.001, 13)])
    s.move(0, -r, 0)
    n = np.array([x.mean(0) for x in (s.v[list(f)] for f in s.f)])
    turn = np.floor((np.arctan2(n[:, 2], n[:, 0]) + math.pi) / (2 * math.pi) * 5 + 1e-6).astype(int) % 5
    tones = np.array([rgb(c) for c in (CORAL, CREAM, TEAL, HONEY, CREAM)])
    cap = np.abs(n[:, 1]) > r * 0.86
    p.add(s.turn(z=24, x=14).move(0, r, 0), faces(lambda v: np.where(cap[:, None], rgb(HONEY_LIGHT), tones[turn])), True, ao=0.7)
    return p


def mouse():
    p = Prop("mouse")
    p.add(egg(0.065, 0.058, 0.105, 14, 9).warp(lambda x, y, z: (x * (1 - 0.35 * np.clip(z / 0.105, 0, 1)), y * (1 - 0.3 * np.clip(z / 0.105, 0, 1)), z)).move(0, 0.055, 0), "#c9b8d8", crease=180)
    for side in (-1, 1):
        p.add(lathe([(0, 0), (0.034, 0, 0.006), (0.034, 0.014, 0.006), (0, 0.01)], 14, 1).turn(x=75).turn(y=side * 14).move(side * 0.045, 0.108, 0.018), "#c9b8d8")
        p.add(dome(0.042, 0.042, 0.004, 12).turn(x=-15).turn(y=side * 14).move(side * 0.0475, 0.1085, 0.0345), PINK, ao=0)
        p.add(egg(0.0095, n=8, m=5).move(side * 0.03, 0.07, 0.08), DARK, True, ao=0)
        for a in (-12, 12):
            p.add(tube([(side * 0.015, 0.045, 0.1), (side * 0.06, 0.045 + a * 0.0011, 0.102)], 0.0022, 4), CREAM, ao=0)
    p.add(egg(0.013, n=9, m=5).move(0, 0.053, 0.106), "#ff9fa8", True)
    p.add(tube(spline([(0, 0.04, -0.1), (0.03, 0.02, -0.15), (-0.02, 0.016, -0.2), (0.03, 0.02, -0.245)], 4), lambda t: 0.009 - 0.003 * t, 6), CORAL)
    seam = [(0.0, 0.055 + 0.0585 * math.sin(a), 0.105 * math.cos(a) * 0.98) for a in np.linspace(1.15, 2.7, 10)]
    p.add(stitches(seam, 0.014, 0.003), CREAM, ao=0)
    return p


def hoop():
    p = Prop("hoop")
    r, cy = 0.43, 0.66
    n = 40
    s = ring(r, 0.042, n, 10)
    stripe = (np.arange(len(s.f)) // 10) // 4
    tones = np.array([rgb(c) for c in (CORAL, CREAM, HONEY, CREAM, TEAL)])
    p.add(s.turn(x=90).move(0, cy, 0), faces(lambda v: tones[stripe % 5]), True)
    p.add(tube([(0, 0.05, 0), (0, cy - r, 0)], 0.032, 9), WOOD)
    p.add(slab(0.62, 0.07, 0.34, 0.15, 0.03, 4, 2), TEAL)
    p.add(stick(badge(star(0.17), 0.018).move(0, cy + r - 0.005), [box(1, 3, 0.07)]), HONEY, True)
    return p


def button(color=TEAL, rim="#74c4b9"):
    p = Prop("button-coin", floor=False)
    face = sweep(lambda a, _: circle(26)(0, max(a, 1e-4)), curve([(0, 0), (0.07, 0, 0.012), (0.07, 0.03, 0.012), (0.056, 0.03, 0.006), (0.05, 0.02, 0.006), (0, 0.02)], 2))
    p.add(face.turn(x=90).move(0, 0.07, -0.015), faces(lambda v: pick(np.hypot(v[:, 0], v[:, 1] - 0.07) > 0.052, CORAL, CORAL_LIGHT)), True)
    for x in (-1, 1):
        for y in (-1, 1):
            p.add(dome(0.018, 0.018, 0.0015, 9, 1).move(x * 0.0165, 0.07 + y * 0.0165, 0.0055), "#a34f48", ao=0)
    for k in (-1, 1):
        p.add(tube([(k * 0.0165, 0.0535, 0.007), (0, 0.07, 0.011 + 0.002 * k), (-k * 0.0165, 0.0865, 0.007)], 0.0048, 6), CREAM, ao=0)
    return p


def poop():
    p = Prop("poop")
    for x, z, r, t in ((0, 0.012, 0.04, 0), (0.045, -0.018, 0.027, 60), (-0.042, -0.014, 0.024, -30)):
        p.add(egg(r * 1.12, r * 0.85, r, 12, 8).turn(y=t).move(x, r * 0.8, z), "#bd9270", crease=180)
    for i in range(9):
        a = i * 2.4
        p.add(egg(0.0055, n=5, m=3).move(0.03 * math.cos(a), 0.046 + 0.012 * math.sin(i * 1.7), 0.012 - 0.026 * abs(math.sin(a))), "#f3e2c0", ao=0, crease=180)
    for side in (-1, 1):
        p.add(egg(0.0048, 0.0066, 0.003, 7, 4).move(side * 0.014, 0.038, 0.05), DARK, True, ao=0)
        p.add(tube([(side * 0.0035 + 0.0035 * math.cos(a), 0.0285 - 0.0035 * math.sin(a), 0.052) for a in np.linspace(0, math.pi, 5)], 0.0013, 4), DARK, ao=0)
    return p


def kibble_box():
    p = Prop("kibble-box")
    w, h, d = 0.27, 0.34, 0.14
    prof = [(0.05, 0), (0.0, 0), (0, 0.02), (0, h * 0.5), (0, h), (0.007, h), (0.009, h - 0.04), (0.06, h - 0.045)]
    s = sweep(rect(w, d, 0.025, 3, 2), curve([(*q, 0.012) if i in (1,) else q for i, q in enumerate(prof)], 2))
    front = p.add(s, faces(lambda v: pick(v[:, 1] < 0.07, TEAL, "#7cc7b5")))
    for z, t in ((d / 2, 35), (-d / 2, -12)):
        f = brick(w - 0.03, 0.075, 0.008, 0.003).turn(x=t).move(0, h - 0.004, z - 0.004 * np.sign(z))
        p.add(f, "#a9dccb")
    p.add(stick(badge(circle(22)(0, 0.092), 0.006, n_in=2).move(0, 0.185), front), CREAM)
    p.add(stick(paw(0.125, 0.008, 8).move(0, 0.18), front, 0.006), CORAL)
    rng = random.Random(9)
    kibble(p, [(rng.uniform(-0.1, 0.1), h - 0.028 + rng.random() * 0.02, rng.uniform(-0.04, 0.04)) for _ in range(11)], 0.023)
    return p


# Only drawn as icons; build.sh keeps these out of the game.
def icon_heart():
    p = Prop("icon-heart", floor=False)
    for turn in (0, 180):
        p.add(badge(heart(0.4, 3), 0.085, 0.08, dome=0.045, n_in=5).turn(y=turn).move(0, 0.2, 0), "#ff5566", True, ao=0.3)
    p.add(egg(0.05, 0.028, 0.012, 10, 6).turn(z=40).move(-0.105, 0.295, 0.115), "#ffc2c8", True, ao=0)
    return p


def icon_bowl():
    p = Prop("icon-bowl")
    bowl_shell(p, 0.36, 0.12, TEAL, CREAM)
    p.add(paw(0.075, 0.008, 10).turn(x=-13).move(0, 0.058, 0.166), CREAM)
    rng = random.Random(2)
    spots = [(0.115 * math.sqrt((i + 0.5) / 34) * math.cos(i * 2.4), 0.125 - 0.00011 * i * i / 4 + rng.random() * 0.01, 0.115 * math.sqrt((i + 0.5) / 34) * math.sin(i * 2.4)) for i in range(34)]
    p.add(lathe([(0, 0.06), (0.125, 0.08), (0.08, 0.115, 0.04), (0, 0.12)], 16, 2), "#b87745")
    kibble(p, spots, 0.027)
    return p


def icon_paw():
    p = Prop("icon-paw", floor=False)
    p.add(paw(0.5, 0.085, 18).move(0, 0.25, 0), CORAL, True, ao=0.2)
    return p


def icon_wand():
    p = Prop("icon-wand", floor=False)
    p.add(tube([(-0.2, 0.0, 0), (0.0, 0.22, 0), (0.12, 0.35, 0)], lambda t: 0.026 - 0.008 * t, 10), WOOD_DEEP)
    p.add(tube([(-0.215, -0.017, 0), (-0.13, 0.077, 0)], 0.036, 12), CORAL)
    p.add(tube(spline([(0.12, 0.35, 0), (0.18, 0.37, 0), (0.2, 0.31, 0), (0.19, 0.25, 0)], 3), 0.009, 6), CREAM)
    for a, c, k in ((-44, CORAL, 1), (44, HONEY, 1), (0, TEAL, 1.2)):
        z = 0.02 if a == 0 else 0
        p.add(egg(0.056 * k, 0.115 * k, 0.024, 14, 9, 0.6).move(0, -0.11 * k, 0).turn(z=a).move(0.19, 0.25, z), c)
        p.add(tube([(0, -0.03, 0.024), (0, -0.18 * k, 0.024)], 0.005, 5).turn(z=a).move(0.19, 0.25, z), CREAM, ao=0)
    p.add(egg(0.036, n=12, m=8).move(0.19, 0.25, 0.02), "#ffdf8a", True)
    return p


def icon_spin():
    """Two arrows chasing each other."""
    p = Prop("icon-spin", floor=False)
    for start, color in ((20, CORAL), (200, TEAL)):
        a = [math.radians(start + 125 * k / 14) for k in range(15)]
        p.add(tube([(0.15 * math.cos(t), 0.15 * math.sin(t), 0) for t in a], 0.034, 12), color, True, crease=180)
        end = math.radians(start + 128)
        tip = lathe([(0, 0), (0.078, 0, 0.012), (0.008, 0.105, 0.008), (0, 0.105)], 18, 2).turn(z=start + 134)
        p.add(tip.move(0.15 * math.cos(end), 0.15 * math.sin(end), 0), color, True)
    return p


def icon_lamp():
    p = Prop("icon-lamp")
    p.add(lathe([(0, 0), (0.12, 0, 0.016), (0.09, 0.05, 0.03), (0.035, 0.09, 0.03), (0.03, 0.22), (0, 0.22)], 26, 3), CORAL, True)
    shade = p.add(lathe([(0, 0.2), (0.2, 0.2, 0.02), (0.13, 0.44, 0.06), (0, 0.455)], 30, 4), ("#ffd98f", "#fff0c8"), ao=0.3)
    for side in (-1, 1):
        p.add(egg(0.055, 0.085, 0.035, 12, 8, 0.3).turn(z=-side * 24).move(side * 0.085, 0.44, 0), "#ffe6ae", ao=0.3, crease=180)
    face = Prop("face")
    cat_face(face, 0, 0.3, 0, 0.36, "#a9764f")
    for part in face.parts:
        p.add(stick(part["s"], shade), part["c"][0], ao=0)
    return p


def icon_bag():
    p = Prop("icon-bag")
    s = sweep(rect(0.36, 0.2, 0.035, 3, 2), curve([(0.08, 0), (0.01, 0, 0.02), (-0.015, 0.36), (-0.005, 0.365), (0.0, 0.3), (0.05, 0.3)], 2))
    b = p.add(s, faces(lambda v: pick(v[:, 1] > 0.315, CORAL_DEEP, CORAL)))
    for z in (-0.085, 0.085):
        p.add(tube(spline([(-0.09, 0.33, z), (-0.085, 0.43, z), (0, 0.475, z), (0.085, 0.43, z), (0.09, 0.33, z)], 4), 0.014, 7), CREAM)
    p.add(stick(paw(0.22, 0.014, 10).move(0, 0.16), b), CREAM)
    return p


def icon_basket():
    p = Prop("icon-basket")
    prof = [(0.0, 0.004), (0.14, 0.004)]
    for i in range(5):
        r = 0.165 + 0.04 * (i / 4)
        for t in (-70, -25, 25, 70):
            prof.append((r + 0.026 * math.cos(math.radians(t)) - 0.01, 0.028 + i * 0.05 + 0.028 * math.sin(math.radians(t))))
    prof += [(0.19, 0.2), (0.0, 0.18)]
    s = sweep(lambda a, _: circle(32)(0, max(a, 1e-3)), prof)
    wave = (np.arange(len(s.f)) % 32) // 2
    row = (np.arange(len(s.f)) // 32) // 4
    p.add(s, faces(lambda v: pick((wave + row) % 2 == 0, "#eab676", "#f7d7a4")), edge=0.2, crease=180)
    p.add(ring(0.215, 0.022, 28, 7).move(0, 0.265, 0), "#e0a868")
    p.add(tube(spline([(-0.215, 0.26, 0), (-0.19, 0.42, 0), (0, 0.5, 0), (0.19, 0.42, 0), (0.215, 0.26, 0)], 5), 0.02, 8), "#e0a868")
    for x, z, r, c in ((-0.08, 0.04, 0.09, CORAL), (0.08, 0.05, 0.085, TEAL), (0, -0.07, 0.09, HONEY)):
        p.add(egg(r, n=16, m=10).move(x, 0.28, z), c, True)
    return p


GOLD = "#ffc94f"


def icon_star():
    p = Prop("icon-star", floor=False)
    for turn in (0, 180):
        p.add(badge(smooth([(0.25 * math.cos(math.pi / 2 + i * math.pi / 5) * (1 if i % 2 == 0 else 0.6), 0.25 * math.sin(math.pi / 2 + i * math.pi / 5) * (1 if i % 2 == 0 else 0.6)) for i in range(10)], 3), 0.05, 0.045, dome=0.04, n_in=5).turn(y=turn).move(0, 0.25, 0), GOLD, True, ao=0.3)
    p.add(egg(0.035, 0.02, 0.01, 10, 6).turn(z=50).move(-0.06, 0.33, 0.066), "#fff0c4", True, ao=0)
    return p


def icon_gift():
    p = Prop("icon-gift")
    p.add(box(0.36, 0.25, 0.3, 0.035, 2), CORAL)
    p.add(box(0.4, 0.09, 0.34, 0.03, 2).move(0, 0.23, 0), CORAL_LIGHT)
    p.add(box(0.075, 0.262, 0.312, 0.02, 1).move(0, -0.002, 0), HONEY)
    p.add(box(0.372, 0.262, 0.07, 0.02, 1).move(0, -0.002, 0), HONEY)
    p.add(box(0.08, 0.1, 0.352, 0.02, 1).move(0, 0.226, 0), HONEY)
    p.add(box(0.412, 0.1, 0.075, 0.02, 1).move(0, 0.226, 0), HONEY)
    for s in (-1, 1):
        loop = [(0, 0.33, 0), (s * 0.07, 0.42, 0), (s * 0.15, 0.43, 0), (s * 0.16, 0.36, 0), (s * 0.08, 0.33, 0), (0, 0.33, 0)]
        p.add(tube(spline(loop, 4), 0.03, 10).warp(lambda x, y, z: (x, y, z * 1.4)), GOLD)
    p.add(egg(0.05, 0.042, 0.05, 12, 8).move(0, 0.345, 0), GOLD)
    return p


def icon_moon():
    p = Prop("icon-moon", floor=False)
    a = np.linspace(0.8, 2 * math.pi - 0.8, 33)
    path = np.stack([0.2 * np.cos(a), 0.22 * np.sin(a), a * 0], -1)
    p.add(tube(path, lambda q: 0.085 * (0.12 + 0.88 * math.sin(math.pi * np.clip(q, 0, 1)) ** 0.85), 18).turn(z=-25).move(0, 0.3, 0), ("#ffc04a", "#ffe08f"), ao=0.2)
    p.add(badge(star(0.15), 0.035, 0.025, dome=0.01, n_in=2).move(0.12, 0.4, 0), "#b9a2e6", True, ao=0)
    p.add(badge(star(0.09), 0.025, 0.018).move(0.15, 0.24, 0), "#cdb9ea", True, ao=0)
    return p


def icon_collar():
    p = Prop("icon-collar", floor=False)
    band = ring(0.2, 0.03, 44, 10).warp(lambda x, y, z: (x, y * 1.35, z))
    p.add(band.turn(x=24).move(0, 0.2, 0), CORAL)
    for i in range(7):
        t = math.pi * (0.06 + 0.88 * i / 6)
        if i != 3:
            q = egg(0.018, 0.018, 0.018, 9, 6).move(0.228 * math.cos(t), 0, 0.228 * math.sin(t)).turn(x=24).move(0, 0.2, 0)
            p.add(q, CREAM, True, ao=0)
    p.add(egg(0.068, n=18, m=12).move(0, 0.06, 0.235), GOLD, True)
    p.add(ring(0.068, 0.007, 22, 6).move(0, 0.06, 0.235), "#e9a832", True)
    p.add(egg(0.013, n=9, m=6).move(0, 0.035, 0.295), DARK, ao=0)
    p.add(tube([(0, 0.035, 0.297), (0, 0.005, 0.275)], 0.006, 5), DARK, ao=0)
    return p


def icon_wallpaper():
    p = Prop("icon-wallpaper")
    sheet = panel(0.34, 0.42, 0.012, 0.01, 0.004, flat=3)
    p.add(sheet, "#bfe6d8")
    marks = []
    for j in range(3):
        for i in range(3):
            f = badge(heart(0.06), 0.004) if (i + j) % 2 else paw(0.07, 0.004, 8)
            p.add(stick(f.move(-0.11 + i * 0.11, 0.07 + j * 0.115), sheet), CORAL if (i + j) % 2 else MILK)
    roll = lathe([(0.03, -0.18), (0.068, -0.18, 0.008), (0.068, 0.18, 0.008), (0.03, 0.18)], 26, 2, False).turn(z=90).move(0, 0.43, 0.035)
    p.add(roll, "#a9dccb")
    for x in (-0.181, 0.181):
        p.add(lathe([(0.026, 0), (0.04, 0), (0.04, 0.004), (0.026, 0.004)], 18, 1, False).turn(z=90).move(x, 0.43, 0.035), WOOD_DEEP)
    for k in range(5):
        p.add(ring(0.0688, 0.004, 22, 4).turn(z=90).move(-0.12 + k * 0.06, 0.43, 0.035), MILK, ao=0)
    return p


def icon_trophy():
    p = Prop("icon-trophy")
    p.add(lathe([(0, 0), (0.12, 0, 0.015), (0.11, 0.07, 0.015), (0, 0.07)], 24, 2), CORAL)
    cup = p.add(lathe([(0, 0.07), (0.075, 0.07, 0.01), (0.03, 0.12, 0.03), (0.035, 0.16, 0.03), (0.14, 0.24, 0.07), (0.16, 0.42, 0.015), (0.14, 0.42, 0.01), (0.12, 0.28), (0, 0.27)], 32, 3), GOLD, True, ao=0.6)
    for s in (-1, 1):
        p.add(tube(spline([(s * 0.15, 0.39, 0), (s * 0.23, 0.38, 0), (s * 0.22, 0.29, 0), (s * 0.12, 0.24, 0)], 5), 0.018, 9), "#f5b636", True)
    p.add(stick(paw(0.14, 0.012, 12).move(0, 0.325), cup), MILK)
    return p


def icon_shower():
    p = Prop("icon-shower", floor=False)
    p.add(tube(spline([(0.2, 0.18, 0), (0.2, 0.4, 0), (0.15, 0.5, 0), (0.03, 0.5, 0), (-0.04, 0.42, 0)], 5), 0.026, 12), "#f4fbfd", True)
    head = lathe([(0, 0), (0.15, 0, 0.012), (0.145, 0.03, 0.015), (0.05, 0.085, 0.03), (0.03, 0.11), (0, 0.11)], 28, 3).turn(z=26, x=0).move(-0.1, 0.32, 0)
    p.add(head, SKY_DEEP, True)
    down = np.array([math.sin(math.radians(26)), -math.cos(math.radians(26)), 0]) * (1, 1, 1)
    side = np.array([math.cos(math.radians(26)), math.sin(math.radians(26)), 0])
    for j, row in enumerate(((-0.1, -0.035, 0.035, 0.1), (-0.07, 0.0, 0.07), (-0.1, -0.03, 0.04))):
        for x in row:
            c = np.array([-0.1, 0.31, 0.03]) + side * x + down * (0.075 + 0.088 * j)
            q = egg(0.019, 0.034, 0.019, 10, 7, 0.1).turn(z=26).move(*c)
            p.add(q, "#8ed3ee", True, ao=0, crease=180)
    return p


def icon_note():
    p = Prop("icon-note", floor=False)
    for x in (-0.1, 0.16):
        p.add(egg(0.085, 0.065, 0.06, 18, 12).turn(z=20).move(x - 0.07, 0.1 + (x + 0.1) * 0.16, 0), CORAL, True, ao=0.2)
        p.add(tube(spline([(x, 0.11 + (x + 0.1) * 0.16, 0), (x, 0.28 + (x + 0.1) * 0.16, 0), (x, 0.44 + (x + 0.1) * 0.16, 0)], 3), 0.024, 12), CORAL, True, ao=0)
    p.add(box(0.31, 0.085, 0.07, 0.03, 2).turn(z=9).move(0.03, 0.4, 0), CORAL, True, ao=0)
    return p


def icon_bell():
    p = Prop("icon-bell", floor=False)
    p.add(egg(0.05, 0.05, 0.05, 14, 10).move(0, 0.05, 0), "#e0902f", True)
    p.add(lathe([(0, 0.08), (0.2, 0.08, 0.02), (0.205, 0.115, 0.02), (0.15, 0.19, 0.05), (0.135, 0.32, 0.06), (0.06, 0.42, 0.04), (0, 0.43)], 32, 4), GOLD, True, ao=0.3)
    p.add(ring(0.042, 0.016, 20, 10).turn(x=90).move(0, 0.455, 0), "#f5b636", True)
    return p


def icon_camera():
    p = Prop("icon-camera", floor=False)
    p.add(box(0.54, 0.36, 0.17, 0.08, 3), CORAL, True)
    p.add(box(0.552, 0.11, 0.182, 0.04, 2).move(0, 0.07, 0), CREAM, True, ao=0)
    for s in (-1, 1):
        p.add(egg(0.06, 0.085, 0.045, 14, 9, 0.3).turn(z=-s * 16).move(s * 0.17, 0.385, 0), CORAL, True, crease=180)
        p.add(egg(0.032, 0.05, 0.02, 12, 8, 0.3).turn(z=-s * 16).move(s * 0.17, 0.38, 0.034), PINK, True, crease=180)
    lens = lambda r, z, d: lathe([(0, 0), (r, 0, 0.01), (r, d, 0.015), (0, d)], 30, 2).turn(x=90).move(0, 0.17, z)
    p.add(lens(0.135, 0.08, 0.05), MILK, True)
    p.add(lens(0.1, 0.12, 0.025), DARK, True, ao=0)
    p.add(dome(0.15, 0.15, 0.03, 20).move(0, 0.17, 0.142), "#6fc6d6", True, ao=0)
    p.add(egg(0.022, 0.018, 0.01, 10, 7).move(-0.03, 0.2, 0.17), "#ffffff", True, ao=0)
    p.add(egg(0.026, 0.026, 0.012, 12, 8).move(0.2, 0.29, 0.085), HONEY, True, ao=0)
    return p


def icon_garland():
    from extra import garland
    return garland("icon-garland", 2, 0.075)


PROPS = {
    "icon-camera": icon_camera, "icon-garland": icon_garland,
    "icon-note": icon_note, "icon-bell": icon_bell,
    "can": can, "fish": fish, "goldfish": goldfish, "cucumber": cucumber, "cup": lambda: cup(CORAL_LIGHT, CORAL), "cup-mint": lambda: cup("#a9dccb", TEAL, "cup-mint"), "cup-honey": lambda: cup("#ffdf8f", HONEY, "cup-honey"), "treats": treats, "laser": laser, "ball": toy_ball, "mouse": mouse, "hoop": hoop, "button-coin": button,
    "poop": poop, "kibble-box": kibble_box, "icon-heart": icon_heart, "icon-paw": icon_paw, "icon-star": icon_star, "icon-gift": icon_gift, "icon-moon": icon_moon,
    "icon-collar": icon_collar, "icon-wallpaper": icon_wallpaper, "icon-trophy": icon_trophy, "icon-shower": icon_shower, "icon-lamp": icon_lamp, "icon-bowl": icon_bowl, "icon-spin": icon_spin, "icon-wand": icon_wand, "icon-bag": icon_bag, "icon-basket": icon_basket,
}
