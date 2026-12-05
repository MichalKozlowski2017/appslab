"""What the wild games in the living room need: a lamp that swings and books that fall down."""
import math

from kit import *  # noqa: F403


def lampion():
    """Living room lamp on a cord: a big round lantern with cat ears. y = 0 is its lower edge, the cord leaves the picture."""
    p = Prop("lampion", floor=False)
    p.add(tube([(0, 0.44, 0), (0, 1.5, 0)], 0.012, 7), WOOD_DEEP, ao=0)
    p.pivot("glow", 0, 0.22, 0)
    for i in range(10):
        # Ribs of paper, each a little rounder than a cone.
        a = i / 10
        y0, y1 = 0.03 + a * 0.38, 0.03 + (a + 0.1) * 0.38
        r0, r1 = (0.1 + 0.2 * math.sin(math.pi * t) ** 0.7 for t in (a, a + 0.1))
        rib = lathe([(r0, y0), ((r0 + r1) / 2 + 0.014, (y0 + y1) / 2, 0.008), (r1, y1)], 36, 3, ends=False)
        p.add(rib, (HONEY_LIGHT, "#fff0c4") if i % 2 else ("#ffe3a6", HONEY_LIGHT), node="glow", ao=0)
    for y, r in ((0.03, 0.112), (0.41, 0.112)):
        p.add(lathe([(0, y - 0.016), (r, y - 0.016, 0.01), (r, y + 0.016, 0.01), (0, y + 0.016)], 28, 2), TEAL)
    for side in (-1, 1):
        p.add(egg(0.062, 0.11, 0.04, 12, 8, 0.3).turn(z=-side * 30).move(side * 0.185, 0.4, 0.0), TEAL, ao=0.2, crease=180)
        p.add(egg(0.036, 0.066, 0.02, 10, 7, 0.3).turn(z=-side * 30).move(side * 0.185, 0.4, 0.032), PINK, ao=0)
    return p


BOOKS = ((0.06, 0.25, CORAL), (0.05, 0.21, HONEY), (0.07, 0.27, TEAL), (0.055, 0.23, LAVENDER_DEEP), (0.06, 0.19, SKY_DEEP))


def book_nook():
    """Wall shelf with books that fall: each is a node that turns around the middle of its lower edge."""
    p = Prop("book-nook", wall=True)
    p.add(panel(0.78, 0.36, 0.025, 0.1, 0.012, flat=3).move(0, 0.0, 0), MINT)
    p.add(box(0.86, 0.045, 0.22, 0.02, 2, (4, 1, 1)).move(0, 0.0, 0.12), WOOD)
    for x in (-0.3, 0.3):
        p.add(tube(spline([(x, -0.12, 0.03), (x, -0.11, 0.08), (x, -0.07, 0.14), (x, -0.01, 0.17)], 3), 0.016, 7), WOOD_DEEP)
    x = -0.29
    for i, (w, h, c) in enumerate(BOOKS):
        node = f"book{i + 1}"
        mid = x + w / 2
        p.pivot(node, mid, 0.046 + h / 2, 0.12)
        p.add(brick(w, h, 0.16, 0.009).move(mid, 0.046, 0.12), c, node=node, edge=0.16)
        p.add(brick(w + 0.003, h * 0.08, 0.164, 0.003).move(mid, 0.046 + h * 0.72, 0.12), CREAM, node=node)
        x += w + 0.012
    p.add(lathe([(0, 0), (0.05, 0, 0.012), (0.066, 0.1, 0.01), (0, 0.095)], 18, 2).move(0.3, 0.046, 0.12), CORAL, True)
    for i in range(8):
        p.add(egg(0.026, 0.08, 0.014, 8, 6).move(0, 0.065, 0).turn(x=14 + i * 5).turn(y=i * 137).move(0.3, 0.125, 0.12), (SAGE, "#b9e0a8"))
    return p


PROPS = {"lampion": lampion, "book-nook": book_nook}
