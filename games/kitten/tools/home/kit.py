"""Small modelling kit for the vinyl-toy furniture: rounded primitives, baked occlusion, GLB writer.

Everything is in glTF space: x right, y up, z towards the player. Runs inside Blender (needs mathutils).
"""
import json
import math
import struct

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

CORAL, CORAL_LIGHT, CORAL_DEEP = "#ff9f8d", "#ffb59f", "#ea8577"
CREAM, MILK = "#fff3e2", "#fff8ee"
TEAL, MINT, MINT_DEEP = "#58b0a5", "#a9dccb", "#7cc7b5"
SAGE, LEAF = "#9fcf9d", "#93cc88"
HONEY, HONEY_LIGHT = "#ffc85c", "#ffd98f"
WOOD, WOOD_DEEP = "#f2cfa0", "#e0a868"
SKY, SKY_DEEP, SKY_LIGHT = "#a9d8e8", "#7fc0d8", "#d3edf4"
LAVENDER, LAVENDER_DEEP, LAVENDER_LIGHT = "#cdb9ea", "#a996d6", "#e6dbf6"
PINK, BRASS, DARK = "#ffb8c0", "#f3bf62", "#6b5563"


def rgb(color):
    """Hex colour to linear RGB, which is what glTF expects in COLOR_0."""
    if not isinstance(color, str):
        return np.array(color, float)
    s = np.array([int(color[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)


class Shape:
    """Polygon soup with shared vertices. Transforms change it in place and return it, so calls can be chained."""

    def __init__(self, verts, faces):
        self.v = np.array(verts, float).reshape(-1, 3)
        self.f = [tuple(f) for f in faces]

    def move(self, x=0.0, y=0.0, z=0.0):
        self.v = self.v + (x, y, z)
        return self

    def scale(self, x, y=None, z=None):
        s = np.array([x, x if y is None else y, x if z is None else z], float)
        self.v = self.v * s
        if np.prod(s) < 0:
            self.f = [f[::-1] for f in self.f]
        return self

    def turn(self, x=0.0, y=0.0, z=0.0):
        """Rotation in degrees, applied around x, then y, then z."""
        for axis, deg in enumerate((x, y, z)):
            if deg:
                c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
                a, b = (axis + 1) % 3, (axis + 2) % 3
                va, vb = self.v[:, a].copy(), self.v[:, b].copy()
                self.v[:, a], self.v[:, b] = c * va - s * vb, s * va + c * vb
        return self

    def warp(self, fn):
        """fn gets columns x, y, z and returns the new ones."""
        self.v = np.stack(np.broadcast_arrays(*fn(*self.v.T)), -1).astype(float)
        return self

    def copy(self):
        return Shape(self.v.copy(), self.f)

    def __add__(self, other):
        n = len(self.v)
        return Shape(np.vstack([self.v, other.v]), self.f + [tuple(i + n for i in f) for f in other.f])


def join(shapes):
    out = Shape(np.zeros((0, 3)), [])
    for s in shapes:
        out = out + s
    return out


def box(w, h, d, r=0.05, k=2, flat=(1, 1, 1), puff=0.0):
    """Rounded box standing on y = 0. k: segments per half edge arc, flat: segments across each side, puff: pillow bulge."""
    half = np.array([w, h, d]) / 2
    r = min(r, half.min() * 0.999)
    core = half - r
    lines = []
    for a in range(3):
        arc = [r * math.tan(math.pi / 4 * i / k) for i in range(1, k + 1)]
        mid = list(np.linspace(-core[a], core[a], flat[a] + 1)) if core[a] > 1e-4 else [0.0]
        lines.append([-core[a] - t for t in arc[::-1]] + mid + [core[a] + t for t in arc])
    verts, index, faces = [], {}, []

    def vert(p):
        key = tuple(np.round(p, 6))
        if key not in index:
            index[key] = len(verts)
            verts.append(p)
        return index[key]

    for a in range(3):
        b, c = (a + 1) % 3, (a + 2) % 3
        for sign in (-1, 1):
            grid = {}
            for i, u in enumerate(lines[b]):
                for j, t in enumerate(lines[c]):
                    p = np.zeros(3)
                    p[a], p[b], p[c] = sign * half[a], u, t
                    grid[i, j] = vert(p)
            for i in range(len(lines[b]) - 1):
                for j in range(len(lines[c]) - 1):
                    q = (grid[i, j], grid[i + 1, j], grid[i + 1, j + 1], grid[i, j + 1])
                    faces.append(q if sign > 0 else q[::-1])
    v = np.array(verts)
    inner = np.clip(v, -core, core)
    out = v - inner
    n = out / np.linalg.norm(out, axis=1, keepdims=True)
    v = inner + r * n
    if puff:
        u = v / half
        for a in range(3):
            b, c = (a + 1) % 3, (a + 2) % 3
            bulge = np.clip(1 - u[:, b] ** 2, 0, 1) * np.clip(1 - u[:, c] ** 2, 0, 1)
            v[:, a] += np.sign(u[:, a]) * np.abs(u[:, a]) ** 2 * bulge * puff
    return Shape(v + (0, half[1], 0), faces)


def brick(w, h, d, e=0.01):
    """Cheapest box with soft edges (44 triangles), standing on y = 0."""
    half = np.array([w, h, d]) / 2
    signs = [(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    verts, at = [], {}
    for s in signs:
        for a in range(3):
            at[s, a] = len(verts)
            verts.append([s[i] * (half[i] - (0 if i == a else e)) for i in range(3)])
    polys = [[at[s, 0], at[s, 1], at[s, 2]] for s in signs]
    for a in range(3):
        b, c = (a + 1) % 3, (a + 2) % 3

        def corner(sa, sb, sc):
            q = [0, 0, 0]
            q[a], q[b], q[c] = sa, sb, sc
            return tuple(q)
        for s in (-1, 1):
            polys.append([at[corner(s, *t), a] for t in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
            for t in (-1, 1):
                polys.append([at[corner(-1, s, t), b], at[corner(1, s, t), b], at[corner(1, s, t), c], at[corner(-1, s, t), c]])
    v, out = np.array(verts), []
    for f in polys:
        n = np.cross(v[f[1]] - v[f[0]], v[f[2]] - v[f[0]])
        out.append(f if n @ v[f].mean(0) > 0 else f[::-1])
    return Shape(v + (0, half[1], 0), out)


def ball(rx, ry=None, rz=None, k=3):
    """Ellipsoid around the origin."""
    s = box(2, 2, 2, 1, k).move(0, -1)
    return s.scale(rx, rx if ry is None else ry, rx if rz is None else rz)


def egg(rx, ry=None, rz=None, n=8, m=5, tip=1.0):
    """Cheap ellipsoid made of m bands around the y axis. tip < 1 sharpens the upper end (leaves, drops)."""
    a = np.linspace(0, math.pi, m + 1)[1:-1]
    rings = [at_y(circle(n)(0, math.sin(t) * (1 if math.cos(t) > 0 else 0.5 + 0.5 * tip)), -math.cos(t)) for t in a]
    s = loft([np.array(r) for r in rings])
    count = len(s.v)
    s.v = np.vstack([s.v, [(0, -1, 0), (0, 1, 0)]])
    s.f += [(count, i, (i + 1) % n) for i in range(n)] + [(count + 1, (m - 2) * n + (i + 1) % n, (m - 2) * n + i) for i in range(n)]
    return s.scale(rx, rx if ry is None else ry, rx if rz is None else rz)


def stick(shape, targets, lift=0.0):
    """Lays a decal (facing +z, back at z = 0) on the front surface of other shapes, following their curvature."""
    t = join(targets if isinstance(targets, (list, tuple)) else [targets])
    tree = BVHTree.FromPolygons([tuple(q) for q in t.v], t.f)
    out = []
    for x, y, z in shape.v:
        hit, *_ = tree.ray_cast(Vector((x, y, 50)), Vector((0, 0, -1)))
        out.append((x, y, z + lift + (hit.z if hit else t.v[:, 2].max())))
    shape.v = np.array(out)
    return shape


def curve(points, segs=4):
    """Rounds the corners of a polyline. Points are (a, b) or (a, b, radius)."""
    out = []
    for i, p in enumerate(points):
        r = p[2] if len(p) > 2 else 0
        q = np.array(p[:2], float)
        if not r or i in (0, len(points) - 1):
            out.append(q)
            continue
        a, b = np.array(points[i - 1][:2], float) - q, np.array(points[i + 1][:2], float) - q
        la, lb = np.linalg.norm(a), np.linalg.norm(b)
        a, b = a / la, b / lb
        half = math.acos(np.clip(a @ b, -1, 1)) / 2
        cut = min(r / math.tan(half), la * 0.499, lb * 0.499)
        r = cut * math.tan(half)
        centre = q + (a + b) / np.linalg.norm(a + b) * r / math.sin(half)
        s, e = q + a * cut - centre, q + b * cut - centre
        sweep = math.pi - 2 * half
        turn = np.sign(s[0] * e[1] - s[1] * e[0])
        for t in range(segs + 1):
            ang = turn * sweep * t / segs
            c, n = math.cos(ang), math.sin(ang)
            out.append(centre + (c * s[0] - n * s[1], n * s[0] + c * s[1]))
    return out


def circle(n=24):
    t = np.arange(n) / n * 2 * math.pi
    unit = np.stack([np.cos(t), np.sin(t)], -1)
    return lambda inset, r: unit * (r - inset)


def rect(w, d, r, seg=4, flat=1):
    """Outline of a rounded rectangle as a function of how far it is pulled in."""
    def at(inset, _):
        hw, hd = max(w / 2 - inset, 1e-4), max(d / 2 - inset, 1e-4)
        rr = min(max(r - inset, min(r, 0.25 * min(hw, hd))), hw, hd)
        pts = []
        corners = [(1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)]
        for c, (sx, sz, start) in enumerate(corners):
            arc = []
            for i in range(seg + 1):
                t = math.radians(start + 90 * i / seg)
                arc.append((sx * (hw - rr) + rr * math.cos(t), sz * (hd - rr) + rr * math.sin(t)))
            pts += arc
            nx, nz, ns = corners[(c + 1) % 4]
            t = math.radians(ns)
            end = np.array((nx * (hw - rr) + rr * math.cos(t), nz * (hd - rr) + rr * math.sin(t)))
            for i in range(1, flat):
                pts.append(tuple(np.array(arc[-1]) + (end - arc[-1]) * i / flat))
        return np.array(pts)
    return at


def sweep(outline, profile, r=0.0, closed=False):
    """Sweeps a profile of (inset, y) pairs around an outline. Start and end rings collapse into caps unless closed.

    Go from the bottom centre outwards and up: faces then point outwards. A hollow tub continues over the rim and down.
    """
    rings = [np.asarray(outline(p[0], r)) for p in profile]
    n = len(rings[0])
    verts = [(x, p[1], z) for ring, p in zip(rings, profile) for x, z in ring]
    faces = []
    count = len(profile)
    for j in range(count if closed else count - 1):
        a, b = j * n, ((j + 1) % count) * n
        for i in range(n):
            k = (i + 1) % n
            faces.append((a + i, b + i, b + k, a + k))
    if not closed:
        for j, flip in ((0, False), (count - 1, True)):
            mid = len(verts)
            c = rings[j].mean(0)
            verts.append((c[0], profile[j][1], c[1]))
            for i in range(n):
                k = (i + 1) % n
                f = (mid, j * n + i, j * n + k)
                faces.append(f[::-1] if flip else f)
    return Shape(verts, faces)


def loft(rings, start=False, end=False):
    """Skin over 3D rings with equal vertex counts, optionally closed with caps."""
    n, m = len(rings[0]), len(rings)
    verts = [tuple(p) for ring_ in rings for p in ring_]
    faces = [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(m - 1) for i in range(n)]
    for j, flip, on in ((0, False, start), (m - 1, True, end)):
        if on:
            verts.append(tuple(np.mean(rings[j], 0)))
            for i in range(n):
                f = (len(verts) - 1, j * n + i, j * n + (i + 1) % n)
                faces.append(f[::-1] if flip else f)
    return Shape(verts, faces)


def at_y(outline, y, x=0.0, z=0.0):
    """Outline points placed at a height, for loft()."""
    return [(a + x, y, b + z) for a, b in outline]


def door(w, h, t=0.035, r=0.06, frame=0.06, sink=0.014, seg=3):
    """Cupboard front with a raised frame, facing +z, bottom edge on y = 0, back at z = 0."""
    p = curve([(0, 0), (0, t, t * 0.5), (frame, t, sink * 0.6), (frame + sink * 0.8, t - sink, sink * 0.5), (frame + 0.05, t - sink)], 2)
    s = sweep(rect(w, h, r, seg), p)
    s.f = [f for f in s.f[:-2 * 4 * (seg + 1)]] + s.f[-4 * (seg + 1):]
    return s.turn(x=90).move(0, h / 2, 0)


def lathe(profile, n=24, segs=4, ends=True):
    """Profile of (radius, y[, fillet]) from the bottom up."""
    p = curve(profile, segs)
    s = sweep(lambda inset, _: circle(n)(0, max(inset, 1e-4)), p)
    if not ends:
        s.f = s.f[:-2 * n]
    return s


def slab(w, h, d, r=0.1, e=0.03, seg=4, segs=2, dome=0.0, flat=1, bottom=True):
    """Plate lying on y = 0 with corner radius r (seen from above) and edge rounding e."""
    e = min(e, h / 2 * 0.999)
    low = [(min(w, d) * 0.3, 0), (0, 0, e)] if bottom else [(0, 0)]
    p = curve(low + [(0, h, e), (min(w, d) * 0.12, h + dome * 0.45), (min(w, d) * 0.3, h + dome)], segs)
    s = sweep(rect(w, d, r, seg, flat), p)
    if not bottom:
        n = len(rect(w, d, r, seg, flat)(0, 0))
        s.f = s.f[:-2 * n] + s.f[-n:]
    return s


def panel(w, h, t, r=0.08, e=0.025, **kw):
    """Slab standing up, its face towards +z, bottom edge on y = 0, back at z = 0."""
    return slab(w, t, h, r, e, **kw).turn(x=90).move(0, h / 2, 0)


def badge(points, t, e=None, dome=0.0, n_in=1, back=False):
    """Flat figure from a 2D outline (x, y), facing +z. The back at z = 0 is open unless asked for."""
    p = np.array(points, float)
    if sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p))) < 0:
        p = p[::-1]
    c = p.mean(0)
    size = np.abs(p - c).max()
    e = min(t * 0.8 if e is None else e, size * 0.3)
    steps = [(0, 0), (e * 0.3, t - e * 0.3), (e, t)] + [(size * i / (n_in + 1), t + dome * (1 - (1 - i / (n_in + 1)) ** 2)) for i in range(1, n_in + 1)]
    verts, n = [], len(p)
    for inset, z in steps:
        q = c + (p - c) * (1 - inset / size)
        verts += [(x, y, z) for x, y in q]
    faces = []
    for j in range(len(steps) - 1):
        for i in range(n):
            k = (i + 1) % n
            faces.append((j * n + i, j * n + k, (j + 1) * n + k, (j + 1) * n + i))
    verts.append((c[0], c[1], t + dome))
    for i in range(n):
        faces.append(((len(steps) - 1) * n + i, (len(steps) - 1) * n + (i + 1) % n, len(verts) - 1))
    if back:
        start = len(verts)
        verts += [(x, y, -0.2 * e) for x, y in c + (p - c) * (1 - 0.35 * e / size)] + [(c[0], c[1], -0.2 * e)]
        for i in range(n):
            k = (i + 1) % n
            faces += [(k, i, start + i, start + k), (start + k, start + i, start + n)]
    return Shape(verts, faces)


def heart(size, rounds=2):
    half = [(0.2, -0.36), (0.47, -0.06), (0.52, 0.26), (0.33, 0.47), (0.1, 0.42)]
    return smooth([(0, -0.5)] + half + [(0, 0.24)] + [(-x, y) for x, y in half[::-1]], rounds) * size


def star(size, points=5, inner=0.55):
    out = []
    for i in range(points * 2):
        a = math.pi / 2 + i * math.pi / points
        r = size / 2 * (1 if i % 2 == 0 else inner)
        out.append((r * math.cos(a), r * math.sin(a)))
    return smooth(out, 2)


def smooth(points, rounds=2):
    """Chaikin corner cutting of a closed outline."""
    p = np.array(points, float)
    for _ in range(rounds):
        q = np.roll(p, -1, 0)
        p = np.stack([p * 0.75 + q * 0.25, p * 0.25 + q * 0.75], 1).reshape(-1, 2)
    return p


def dome(w, h, t, n=12, rings=2):
    """Half ellipsoid button facing +z, back open."""
    verts, faces = [], []
    for j in range(rings):
        a = math.pi / 2 * j / rings
        for i in range(n):
            b = 2 * math.pi * i / n
            verts.append((w / 2 * math.cos(a) * math.cos(b), h / 2 * math.cos(a) * math.sin(b), t * math.sin(a)))
    verts.append((0, 0, t))
    for j in range(rings - 1):
        for i in range(n):
            k = (i + 1) % n
            faces.append((j * n + i, j * n + k, (j + 1) * n + k, (j + 1) * n + i))
    for i in range(n):
        faces.append(((rings - 1) * n + i, (rings - 1) * n + (i + 1) % n, len(verts) - 1))
    return Shape(verts, faces)


def paw(size, t=0.012, n=10):
    """Paw print facing +z, back at z = 0."""
    s = size
    pad = badge(smooth([(-0.17, -0.4), (0, -0.34), (0.17, -0.4), (0.32, -0.36), (0.33, -0.17), (0.12, 0.1), (-0.12, 0.1), (-0.33, -0.17), (-0.32, -0.36)], 1), t, dome=t * 0.4)
    pad.scale(s, s, 1)
    toes = [dome(0.2 * s, 0.28 * s, t * 1.2, n).turn(z=a).move(x * s, y * s) for x, y, a in
            ((-0.38, 0.08, 22), (-0.145, 0.3, 7), (0.145, 0.3, -7), (0.38, 0.08, -22))]
    return join([pad] + toes)


def spline(points, per=5):
    """Catmull-Rom curve through the points."""
    p = [np.array(q, float) for q in points]
    p = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]
    out = []
    for i in range(1, len(p) - 2):
        for s in range(per):
            t = s / per
            a, b, c, d = p[i - 1:i + 3]
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [p[-2]]


def tube(points, r, n=10, caps=True, loop=False):
    """Pipe along 3D points. r is a number or a function of the position along the path (0..1)."""
    p = np.array(points, float)
    m = len(p)
    if loop:
        tan = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    else:
        tan = np.gradient(p, axis=0)
    tan /= np.linalg.norm(tan, axis=1, keepdims=True)
    up = np.array([0, 1, 0]) if abs(tan[0][1]) < 0.9 else np.array([0, 0, 1])
    side = np.cross(tan[0], up)
    side /= np.linalg.norm(side)
    rings, radii = [], []
    for i in range(m):
        side = side - tan[i] * (side @ tan[i])
        side /= np.linalg.norm(side)
        rings.append((p[i], side.copy(), np.cross(tan[i], side)))
        radii.append(r(i / (m - 1)) if callable(r) else r)
    if caps and not loop:
        for i, sign in ((0, -1), (m - 1, 1)):
            c, a, b = rings[i]
            extra = [((c + tan[i] * sign * radii[i] * 0.7, a, b), radii[i] * 0.7)]
            if sign < 0:
                rings, radii = [extra[0][0]] + rings, [extra[0][1]] + radii
                first = c + tan[i] * sign * radii[1]
            else:
                rings, radii = rings + [extra[0][0]], radii + [extra[0][1]]
                last = c + tan[i] * sign * radii[-2]
    verts, faces = [], []
    ang = np.arange(n) / n * 2 * math.pi
    for (c, a, b), rad in zip(rings, radii):
        for t in ang:
            verts.append(c + rad * (math.cos(t) * a + math.sin(t) * b))
    count = len(rings)
    for j in range(count if loop else count - 1):
        a, b = j * n, ((j + 1) % count) * n
        for i in range(n):
            k = (i + 1) % n
            faces.append((a + i, a + k, b + k, b + i))
    if caps and not loop:
        verts += [first, last]
        for i in range(n):
            k = (i + 1) % n
            faces.append((len(verts) - 2, k, i))
            faces.append((len(verts) - 1, (count - 1) * n + i, (count - 1) * n + k))
    return Shape(verts, faces)


def ring(radius, r, n=24, m=8):
    """Torus lying flat around the origin."""
    t = np.arange(n) / n * 2 * math.pi
    return tube(np.stack([radius * np.cos(t), t * 0, radius * np.sin(t)], -1), r, m, loop=True)


def stitches(points, length=0.03, r=0.005, gap=0.6):
    """Dashes along a polyline."""
    p = np.array(points, float)
    seg = np.linalg.norm(np.diff(p, axis=0), axis=1)
    at = np.concatenate([[0], np.cumsum(seg)])
    count = max(1, int(at[-1] / (length * (1 + gap))))
    step = at[-1] / count
    out = []
    for i in range(count):
        ends = [(i + 0.5) * step - length / 2, (i + 0.5) * step + length / 2]
        a, b = (np.array([np.interp(e, at, p[:, c]) for c in range(3)]) for e in ends)
        out.append(tube([a, b], r, 4, caps=False))
    return join(out)


def s_mean(v, f):
    return v[list(f)].mean(0)


class faces:
    """Colour chosen per face from its centre: borders stay sharp while the shading stays smooth."""

    def __init__(self, fn):
        self.fn = fn


def pick(mask, a, b):
    """Colour a where the mask is true, b elsewhere."""
    a, b = (rgb(c) if isinstance(c, str) else c for c in (a, b))
    return np.where(np.asarray(mask)[:, None], a, b)


class Prop:
    def __init__(self, name, wall=False, floor=True):
        self.name, self.wall, self.floor = name, wall, floor
        self.parts = []
        self.pivots = {}

    def pivot(self, node, x=0.0, y=0.0, z=0.0):
        self.pivots[node] = np.array([x, y, z], float)

    def add(self, shape, color, gloss=False, node=None, ao=1.0, edge=0.10, crease=75):
        """color: hex, (bottom, top) gradient, a function of the vertices, or faces(fn) for crisp borders.

        Geometry is given in prop space also for nodes."""
        paint = None
        if isinstance(color, faces):
            paint = np.array(color.fn(np.array([s_mean(shape.v, f) for f in shape.f])))
            c = np.ones((len(shape.v), 3))
        elif callable(color):
            c = np.array(color(shape.v))
        elif isinstance(color, tuple):
            y = shape.v[:, 1]
            t = ((y - y.min()) / max(float(np.ptp(y)), 1e-6))[:, None]
            c = rgb(color[0]) * (1 - t) + rgb(color[1]) * t
        else:
            c = np.tile(rgb(color), (len(shape.v), 1))
        self.parts.append(dict(s=shape, c=c, gloss=gloss, node=node, ao=ao, edge=edge, crease=crease, paint=paint))
        if node and node not in self.pivots:
            self.pivots[node] = np.zeros(3)
        return shape


def cushion(w, h, d, r=0.08, puff=0.02, flat=(3, 1, 2), k=2):
    """Stuffed pad standing on y = 0; its top centre reaches about h + puff."""
    return box(w, h, d, min(r, h / 2 * 0.98), k, flat, puff)


def frame(w, h, d, hole_w, hole_h, hole_y, r=0.08, hole_r=0.05, wall=0.04, e=0.03, seg=4, flat=3):
    """Open cupboard standing on y = 0, centred in depth, its front towards +z with a rounded opening. Returns shape and face rows."""
    outer, hole = rect(w, h, r, seg, flat), rect(hole_w, hole_h, hole_r, seg, flat)(0, 0)
    shift = (0, h / 2 - hole_y - hole_h / 2)
    p = curve([(0.1, 0), (0, 0, e * 0.6), (0, d, e), (e * 1.2, d)], 2)
    rings = [at_y(outer(i, 0), y) for i, y in p]
    front = len(rings)
    rings += [at_y(hole + shift, d), at_y(hole + shift, d * 0.55), at_y(hole + shift, wall)]
    s = loft(rings, True, True)
    n = len(hole)
    row = np.concatenate([np.repeat(np.arange(len(rings) - 1), n), [-1] * n, [99] * n])
    return s.turn(x=90).move(0, h / 2, -d / 2), row >= front


def quilt(path, x0, x1, nx, ny, puff=0.02, sub=3):
    """Padded blanket: path is a (z, y) polyline over the bed, seen from the side, running from back to front."""
    q = np.array(curve(path, 3))
    at = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
    t = np.linspace(0, at[-1], ny * sub + 1)
    z, y = np.interp(t, at, q[:, 0]), np.interp(t, at, q[:, 1])
    tz, ty = np.gradient(z), np.gradient(y)
    ln = np.hypot(tz, ty)
    verts = []
    cols = nx * sub + 1
    for j in range(len(t)):
        for i in range(cols):
            u, v = i / sub % 1, j / sub % 1
            b = puff * (math.sin(math.pi * u) * math.sin(math.pi * v)) ** 0.6 if u and v else 0.0
            verts.append((x0 + (x1 - x0) * i / (cols - 1), y[j] + b * tz[j] / ln[j], z[j] - b * ty[j] / ln[j]))
    quads = [(j * cols + i, (j + 1) * cols + i, (j + 1) * cols + i + 1, j * cols + i + 1) for j in range(len(t) - 1) for i in range(cols - 1)]
    s = Shape(verts, quads)
    edge = lambda x: [(x, y[j], z[j]) for j in range(0, len(t), 2)]
    return s, [edge(x0), edge(x1), [verts[-cols], verts[-1]]]


def cat_head(size, ears=1.0, rounds=2):
    """Outline of a cat's head, about size wide, centred."""
    half = [(0.16, 0.3), (0.3, 0.3 + 0.2 * ears), (0.46, 0.28 + 0.2 * ears), (0.5, 0.05), (0.47, -0.2), (0.28, -0.38)]
    return smooth([(0, 0.3)] + half + [(0, -0.4)] + [(-x, y) for x, y in half[::-1]], rounds) * size


def cat_face(p, x, y, z, size, color=DARK, node=None, sleepy=True, blush=PINK):
    """Tiny drawn face on a surface facing +z."""
    r = 0.07 * size
    for side in (-1, 1):
        cx = x + side * 0.2 * size
        if sleepy:
            p.add(tube([(cx + r * math.cos(a), y + 0.04 * size - r * math.sin(a), z) for a in np.linspace(0.1, math.pi - 0.1, 6)], 0.018 * size, 5), color, node=node, ao=0)
        else:
            p.add(dome(0.11 * size, 0.14 * size, 0.03 * size, 9).move(cx, y + 0.03 * size, z - 0.01 * size), color, True, node, ao=0)
        if blush:
            p.add(dome(0.13 * size, 0.08 * size, 0.012 * size, 8).move(x + side * 0.33 * size, y - 0.07 * size, z - 0.008 * size), blush, node=node, ao=0)
        p.add(tube([(x + side * 0.035 * size + 0.035 * size * math.cos(a), y - 0.08 * size - 0.035 * size * math.sin(a), z) for a in np.linspace(0, math.pi, 5)], 0.014 * size, 5), color, node=node, ao=0)
    p.add(dome(0.07 * size, 0.05 * size, 0.025 * size, 8).move(x, y - 0.045 * size, z), "#ff8f8f", node=node, ao=0)


SHADE = np.array([0.50, 0.34, 0.33])
RAYS = 72


def hemisphere(count):
    i = np.arange(count) + 0.5
    r, a = np.sqrt(i / count), i * 2.39996
    return np.stack([r * np.cos(a), r * np.sin(a), np.sqrt(1 - r * r)], -1)


DIRS = hemisphere(RAYS)


def shade_part(part, tree, reach):
    """Vertex normals, occlusion (0..1) and how convex the surface is."""
    s = part["s"]
    v, normal = s.v, np.zeros_like(s.v)
    links = [set() for _ in v]
    for f in s.f:
        p = v[list(f)]
        n = np.cross(p[1] - p[0], p[2] - p[0])
        if len(f) == 4:
            n = n + np.cross(p[2] - p[0], p[3] - p[0])
        for i, a in enumerate(f):
            normal[a] += n
            links[a].update((f[i - 1], f[(i + 1) % len(f)]))
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-12)
    light, buried = np.ones(len(v)), np.zeros(len(v), bool)
    for i in range(len(v)):
        n = normal[i]
        t = np.cross(n, (0, 1, 0) if abs(n[1]) < 0.9 else (1, 0, 0))
        t /= max(np.linalg.norm(t), 1e-9)
        dirs = DIRS @ np.stack([t, np.cross(n, t), n])
        start = Vector(v[i] + n * 0.004)
        blocked, inside = 0.0, 0
        for d in dirs:
            hit, hn, _, dist = tree.ray_cast(start, Vector(d), reach)
            if hit is not None:
                blocked += (1 - dist / reach) ** 1.2
                inside += hn.dot(Vector(d)) > 0
        light[i] = 1 - blocked / RAYS
        buried[i] = inside > RAYS * 0.45
    # Vertices hidden in another part would smear black over the visible ones.
    light[buried] = np.nan
    for _ in range(12):
        gaps = np.nonzero(np.isnan(light))[0]
        if not len(gaps):
            break
        fill = {}
        for i in gaps:
            near = [light[j] for j in links[i] if not np.isnan(light[j])]
            if near:
                fill[i] = np.mean(near) * 0.82
        for i, value in fill.items():
            light[i] = value
    light = np.nan_to_num(light, nan=0.6)
    convex = np.zeros(len(v))
    for i, near in enumerate(links):
        if near:
            d = v[list(near)] - v[i]
            convex[i] = np.mean(-(d @ normal[i]) / np.maximum(np.linalg.norm(d, axis=1), 1e-6))
    return normal, light, np.clip(convex * 3.2, 0, 1)


def corner_normals(s, crease):
    """Smooth normals weighted by face area, split where faces meet at more than the crease angle."""
    v = s.v
    fn, fa = [], []
    at = [[] for _ in v]
    for k, f in enumerate(s.f):
        p = v[list(f)]
        n = np.cross(p[1] - p[0], p[2] - p[0])
        if len(f) == 4:
            n = n + np.cross(p[2] - p[0], p[3] - p[0])
        a = np.linalg.norm(n)
        fn.append(n / max(a, 1e-14))
        fa.append(a)
        for i in f:
            at[i].append(k)
    limit = math.cos(math.radians(crease))
    out = []
    for k, f in enumerate(s.f):
        row = []
        for i in f:
            n = sum((fn[j] * fa[j] for j in at[i] if fn[j] @ fn[k] > limit), np.zeros(3))
            row.append(n / max(np.linalg.norm(n), 1e-14))
        out.append(row)
    return out


def bake(prop, reach=None):
    """Turns the parts into primitives per (node, material) with shading baked into the colours."""
    pts = np.vstack([p["s"].v for p in prop.parts])
    low, high = pts.min(0), pts.max(0)
    reach = reach or float(np.clip((high - low).max() * 0.45, 0.06, 0.55))

    def tree_of(parts):
        verts, polys = [], []
        for p in parts:
            o = len(verts)
            verts += [tuple(x) for x in p["s"].v]
            polys += [tuple(i + o for i in f) for f in p["s"].f]
        o, far = len(verts), 6
        if prop.wall:
            verts += [(-far, -far, -0.001), (far, -far, -0.001), (far, far, -0.001), (-far, far, -0.001)]
            polys.append((o, o + 1, o + 2, o + 3))
        elif prop.floor:
            verts += [(-far, -0.001, -far), (-far, -0.001, far), (far, -0.001, far), (far, -0.001, -far)]
            polys.append((o, o + 1, o + 2, o + 3))
        return BVHTree.FromPolygons(verts, polys)

    trees = {}
    out = {}
    for part in prop.parts:
        node = part["node"]
        if node not in trees:
            trees[node] = tree_of([p for p in prop.parts if p["node"] in (None, node)])
        s = part["s"]
        _, light, convex = shade_part(part, trees[node], reach)
        dark = (1 - np.clip(light, 0, 1)) * part["ao"]
        dark = np.clip(dark * 1.15 - 0.06, 0, 1)[:, None]
        edge = (convex * part["edge"] * np.clip(light, 0, 1))[:, None]
        paint = part["paint"]
        target = out.setdefault((node, part["gloss"]), dict(index={}, pos=[], nor=[], col=[], tri=[]))
        base = prop.pivots.get(node, np.zeros(3))
        for number, (f, normals) in enumerate(zip(s.f, corner_normals(s, part["crease"]))):
            ids = []
            for i, n in zip(f, normals):
                flat = part["c"][i] if paint is None else paint[number]
                key = (id(s), i, *np.round(n, 2), *(() if paint is None else np.round(flat, 3)))
                if key not in target["index"]:
                    target["index"][key] = len(target["pos"])
                    target["pos"].append(s.v[i] - base)
                    target["nor"].append(n)
                    c = flat * (1 - dark[i] + dark[i] * SHADE)
                    target["col"].append(np.clip(c * (1 - edge[i]) + edge[i] * (0.45 + 0.65 * flat ** 0.5), 0, 1))
                ids.append(target["index"][key])
            for i in range(1, len(ids) - 1):
                a, b, d = (np.array(target["pos"][ids[q]]) for q in (0, i, i + 1))
                if np.linalg.norm(np.cross(b - a, d - a)) > 1e-9:
                    target["tri"] += [ids[0], ids[i], ids[i + 1]]
    return out, low, high


def write(prop, path):
    prims, low, high = bake(prop)
    blob, views, accessors = bytearray(), [], []

    def accessor(array, kind, component, target, **extra):
        while len(blob) % 4:
            blob.append(0)
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=array.nbytes, target=target))
        blob.extend(array.tobytes())
        accessors.append(dict(bufferView=len(views) - 1, componentType=component, count=len(array), type=kind, **extra))
        return len(accessors) - 1

    meshes, nodes = [], [dict(name=prop.name, children=[])]
    for node in dict.fromkeys(n for n, _ in prims):
        primitives = []
        for (owner, gloss), p in prims.items():
            if owner != node or not p["tri"]:
                continue
            pos, nor = np.array(p["pos"], np.float32), np.array(p["nor"], np.float32)
            col = np.ones((len(pos), 4), np.float32)
            col[:, :3] = p["col"]
            tri = np.array(p["tri"], np.uint16 if len(pos) < 65535 else np.uint32)
            primitives.append(dict(
                attributes=dict(
                    POSITION=accessor(pos, "VEC3", 5126, 34962, min=pos.min(0).tolist(), max=pos.max(0).tolist()),
                    NORMAL=accessor(nor, "VEC3", 5126, 34962),
                    COLOR_0=accessor((col * 255 + 0.5).astype(np.uint8), "VEC4", 5121, 34962, normalized=True)),
                indices=accessor(tri, "SCALAR", 5123 if tri.dtype == np.uint16 else 5125, 34963), material=int(gloss)))
        meshes.append(dict(name=node or "body", primitives=primitives))
        entry = dict(name=node or "body", mesh=len(meshes) - 1)
        if node and prop.pivots[node].any():
            entry["translation"] = prop.pivots[node].tolist()
        nodes.append(entry)
        nodes[0]["children"].append(len(nodes) - 1)
    while len(blob) % 4:
        blob.append(0)

    def material(name, roughness):
        return dict(name=name, pbrMetallicRoughness=dict(baseColorFactor=[1, 1, 1, 1], metallicFactor=0, roughnessFactor=roughness))

    doc = dict(asset=dict(version="2.0", generator="appslab home kit"), scene=0, scenes=[dict(nodes=[0])], nodes=nodes, meshes=meshes,
               materials=[material("matte", 0.75), material("gloss", 0.3)], accessors=accessors, bufferViews=views,
               buffers=[dict(byteLength=len(blob))])
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    with open(path, "wb") as out:
        out.write(struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(blob)))
        out.write(struct.pack("<II", len(text), 0x4E4F534A) + text)
        out.write(struct.pack("<II", len(blob), 0x004E4942) + blob)
    tris = sum(len(p["tri"]) // 3 for p in prims.values())
    if tris > 5000:
        heavy = sorted(((sum(len(f) - 2 for f in q["s"].f), i) for i, q in enumerate(prop.parts)), reverse=True)[:9]
        print("heavy parts (triangles, index):", heavy)
    size = high - low
    names = [n["name"] for n in nodes[2:]] if nodes[1]["name"] == "body" else [n["name"] for n in nodes[1:]]
    print(f"PROP {prop.name:16} {size[0]:.2f}x{size[1]:.2f}x{size[2]:.2f} y{low[1]:+.2f} z{low[2]:+.2f}..{high[2]:+.2f} tris {tris} nodes {names}", flush=True)
