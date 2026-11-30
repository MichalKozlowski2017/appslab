"""Header composite: Flux meadow background + the game's own character poses inside Apple's visible crop.
usage: python3 games/bystrzakowo/scripts/store-header.py bg.png out.png preview.jpg"""
import os
import sys
from PIL import Image, ImageFilter, ImageDraw, ImageOps
W, H = 5244, 2950
POSES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'store', 'poses', '')
bg_path, out, prev = sys.argv[1:4]
bg = Image.open(bg_path).convert('RGB')
bg = bg.crop((0, (bg.height - 1080) // 2, 1920, (bg.height - 1080) // 2 + 1080)).resize((W, H), Image.LANCZOS)

def load(name, flip=False):
    im = Image.open(POSES + name).convert('RGBA')
    im = im.crop(im.getbbox())
    return ImageOps.mirror(im) if flip else im

lusia, bazyl = load('lusia-teacher.png'), load('bazyl-thumbs.png')
# Visible on a phone: about x 33–67 %, y 0–52 % of the image. Characters stand inside x 36–64 %, feet at 50 %.
feet = int(0.585 * H)
height = int(0.32 * H)
area_l, area_r = int(0.345 * W), int(0.655 * W)
gap = int(0.005 * W)
def scaled(im, h):
    return im.resize((int(im.width * h / im.height), h), Image.LANCZOS)
while True:
    l, b = scaled(lusia, height), scaled(bazyl, height)
    if l.width + b.width + gap <= area_r - area_l: break
    height -= 10
total = l.width + b.width + gap
x0 = W // 2 - total // 2
shadow = Image.new('L', (W, H), 0)
d = ImageDraw.Draw(shadow)
for im, x in ((l, x0), (b, x0 + l.width + gap)):
    cx = x + im.width // 2
    d.ellipse((cx - im.width * 0.42, feet - 40, cx + im.width * 0.42, feet + 50), fill=110)
shadow = shadow.filter(ImageFilter.GaussianBlur(35))
bg = Image.composite(Image.new('RGB', (W, H), (40, 70, 30)), bg, shadow)
bg.paste(l, (x0, feet - l.height), l)
bg.paste(b, (x0 + l.width + gap, feet - b.height), b)
bg = ImageOps.posterize(bg, 6)
bg.save(out, optimize=True)
# Preview: what the phone and the iPad show (estimated from App Store Connect's preview).
phone = bg.crop((int(0.31 * W), int(0.05 * H), int(0.69 * W), int(0.62 * H))).resize((600, 517))
ipad = bg.crop((int(0.04 * W), int(0.05 * H), int(0.96 * W), int(0.62 * H))).resize((1600, 516))
full = bg.resize((900, 506))
sheet = Image.new('RGB', (1600 + 40, 517 + 516 + 60), 'white')
sheet.paste(ipad, (20, 20)); sheet.paste(phone, (20, 556)); sheet.paste(full, (660, 562))
sheet.save(prev, quality=85)
print('characters height', height, 'px; x', x0, '-', x0 + total)
