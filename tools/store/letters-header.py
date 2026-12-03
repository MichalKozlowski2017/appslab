"""App Store header of Na Literę (5244x2950). Builds the paper, rays and doodles procedurally and places
the Flux item sprites (games/letters/store/keyart/header-items/) around the game tile.
No text: the store lays the name over it. Usage: letters-header.py <out.png>  (run via letters-header.sh)"""
import math, random, sys, os
from PIL import Image, ImageDraw, ImageFilter, ImageChops

W, H = 5244, 2950
CX, CY = W // 2, 1000
NAVY = (36, 48, 74)
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
KEY = os.path.join(ROOT, "games/letters/store/keyart/header-items")
rnd = random.Random(7)

def paper():
    img = Image.new("RGB", (W, H), (252, 238, 178))
    d = ImageDraw.Draw(img)
    step = 92
    for x in range(30, W, step):
        d.line([(x, 0), (x, H)], fill=(184, 202, 208), width=3)
    for y in range(30, H, step):
        d.line([(0, y), (W, y)], fill=(184, 202, 208), width=3)
    # soft warm vignette in the middle so the motif sits on a lighter patch
    glow = Image.new("L", (W, H), 0)
    ImageDraw.Draw(glow).ellipse((CX - 1500, CY - 1100, CX + 1500, CY + 1100), fill=120)
    glow = glow.filter(ImageFilter.GaussianBlur(300))
    return Image.composite(Image.new("RGB", (W, H), (255, 246, 205)), img, glow)

def vfade(y):  # 1 above 56 % of the height, 0 below 76 %
    a, b = H * 0.56, H * 0.76
    return 1.0 if y < a else max(0.0, 1 - (y - a) / (b - a))

def rays(base):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    cols = [(232, 66, 58), (47, 127, 214), (255, 200, 40), (60, 174, 75), (255, 216, 74), (232, 66, 58), (36, 48, 74)]
    n = 150
    for i in range(n):
        ang = 2 * math.pi * (i + rnd.uniform(-.4, .4)) / n
        r0 = rnd.uniform(650, 900)
        horiz = abs(math.cos(ang))
        r1 = r0 + rnd.uniform(500, 1100) + 2200 * horiz ** 1.5
        col = rnd.choice(cols)
        wid = rnd.uniform(14, 38)
        wob = rnd.uniform(-14, 14); ph = rnd.uniform(0, 6)
        steps = 70
        for s in range(steps):
            t0, t1 = s / steps, (s + 1) / steps
            def pt(t):
                r = r0 + (r1 - r0) * t
                off = wob * math.sin(t * 5 + ph)
                return (CX + math.cos(ang) * r - math.sin(ang) * off, CY * 1.0 + math.sin(ang) * r * 0.92 + math.cos(ang) * off)
            p0, p1 = pt(t0), pt(t1)
            al = (1 - t0) ** 1.3 * vfade(p0[1])
            if al <= 0.02: continue
            w = max(3, int(wid * (1 - 0.6 * t0)))
            d.line([p0, p1], fill=col + (int(255 * al),), width=w)
            d.ellipse((p0[0] - w / 2, p0[1] - w / 2, p0[0] + w / 2, p0[1] + w / 2), fill=col + (int(255 * al),))
    base.paste(layer, (0, 0), layer)

def star(d, x, y, r, rot, fill):
    pts = []
    for k in range(10):
        rr = r if k % 2 == 0 else r * 0.45
        a = rot + k * math.pi / 5
        pts.append((x + math.cos(a) * rr + rnd.uniform(-r * .04, r * .04), y + math.sin(a) * rr + rnd.uniform(-r * .04, r * .04)))
    d.polygon(pts, fill=fill)
    d.line(pts + [pts[0]], fill=NAVY, width=max(5, int(r / 11)), joint="curve")

def doodles(base):
    d = ImageDraw.Draw(base)
    placed = []
    tries = 0
    while len(placed) < 46 and tries < 4000:
        tries += 1
        x, y = rnd.uniform(60, W - 60), rnd.uniform(60, H * 0.7)
        dx = abs(x - CX) / (W / 2)
        if dx < 0.36: continue  # the motif area
        if rnd.random() > min(1, (dx - 0.3) * 1.6) * vfade(y): continue
        r = rnd.uniform(40, 110)
        if any((x - px) ** 2 + (y - py) ** 2 < (r + pr + 70) ** 2 for px, py, pr in placed): continue
        placed.append((x, y, r))
        kind = rnd.random()
        if kind < 0.6:
            star(d, x, y, r, rnd.uniform(0, 6.28), (255, 216, 74))
        elif kind < 0.8:  # three short dashes
            a = rnd.uniform(0, 3.14)
            for k in (-1, 0, 1):
                ox, oy = -math.sin(a) * k * 30, math.cos(a) * k * 30
                d.line([(x + ox - math.cos(a) * r * .5, y + oy - math.sin(a) * r * .5), (x + ox + math.cos(a) * r * .5, y + oy + math.sin(a) * r * .5)], fill=NAVY, width=9)
        else:  # little loop scribble
            pts = [(x + math.cos(t) * (r * .25 + t * 6), y + math.sin(t) * (r * .25 + t * 6)) for t in [i * 0.3 for i in range(34)]]
            d.line(pts, fill=NAVY, width=7, joint="curve")

def solidify(sp):
    """BiRefNet cuts holes in windows and white parts: fill every transparent area not connected to the outside."""
    a = sp.split()[3].point(lambda v: 255 if v > 40 else 0)
    pad = Image.new("L", (a.width + 2, a.height + 2), 0); pad.paste(a, (1, 1))
    ImageDraw.floodfill(pad, (0, 0), 128)
    inside = pad.crop((1, 1, a.width + 1, a.height + 1)).point(lambda v: 255 if v != 128 else 0)
    sp = sp.copy(); sp.putalpha(ImageChops.lighter(sp.split()[3], inside)); return sp

def sticker(sprite, outline=14):
    a = sprite.split()[3]
    grown = a.filter(ImageFilter.MaxFilter(outline * 2 + 1)).filter(ImageFilter.GaussianBlur(1.5))
    halo = Image.new("RGBA", sprite.size, (255, 248, 222, 0)); halo.putalpha(grown)
    out = Image.new("RGBA", (sprite.width, sprite.height), (0, 0, 0, 0))
    out.alpha_composite(halo); out.alpha_composite(sprite)
    return out

def place(base, name, cx, cy, height, rot=0, flip=False):
    sp = Image.open(os.path.join(KEY, name + ".png")).convert("RGBA")
    sp = solidify(sp); sp = sp.crop(sp.getbbox())
    sc = height / sp.height
    sp = sp.resize((int(sp.width * sc), height), Image.LANCZOS)
    if flip: sp = sp.transpose(Image.FLIP_LEFT_RIGHT)
    pad = 40
    big = Image.new("RGBA", (sp.width + 2 * pad, sp.height + 2 * pad), (0, 0, 0, 0)); big.alpha_composite(sp, (pad, pad))
    big = sticker(big)
    if rot: big = big.rotate(rot, resample=Image.BICUBIC, expand=True)
    # soft shadow
    sh = Image.new("RGBA", big.size, (36, 48, 74, 0)); sh.putalpha(big.split()[3].point(lambda v: int(v * .28)).filter(ImageFilter.GaussianBlur(14)))
    base.paste(sh, (int(cx - big.width / 2) + 14, int(cy - big.height / 2) + 20), sh)
    base.paste(big, (int(cx - big.width / 2), int(cy - big.height / 2)), big)

def main(out):
    base = paper()
    rays(base)
    doodles(base)
    import json
    layout = json.load(open(os.path.join(KEY, "layout.json")))
    for it in layout:
        place(base, it["file"], it["x"], it["y"], it["h"], it.get("rot", 0), it.get("flip", False))
    base.save(out)

if __name__ == "__main__":
    main(sys.argv[1])
