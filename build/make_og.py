"""Draw the 1200x630 link-preview images. Usage: python make_og.py <out_dir>"""
import sys, os, math
from PIL import Image, ImageDraw, ImageFont

OUT = sys.argv[1]
F = "C:/Windows/Fonts/"
def font(name, size): return ImageFont.truetype(F + name, size)
B, SB, R, L = "segoeuib.ttf", "seguisb.ttf", "segoeui.ttf", "segoeuil.ttf"
W, H = 1200, 630
SS = 2  # supersample for smooth curves

def bezier(p0, p1, p2, p3, n=40):
    return [((1-t)**3*p0[0] + 3*(1-t)**2*t*p1[0] + 3*(1-t)*t*t*p2[0] + t**3*p3[0],
             (1-t)**3*p0[1] + 3*(1-t)**2*t*p1[1] + 3*(1-t)*t*t*p2[1] + t**3*p3[1]) for t in (i / n for i in range(n + 1))]

def band(d, x0, y0, x1, y1, th, color):
    cx = (x0 + x1) / 2
    top = bezier((x0, y0), (cx, y0), (cx, y1), (x1, y1))
    bot = bezier((x1, y1 + th), (cx, y1 + th), (cx, y0 + th), (x0, y0 + th))
    d.polygon([(x * SS, y * SS) for x, y in top + bot], fill=color)

def chip(d, x, y, text, fill, fg, f, padx=16, h=40, r=20):
    w = d.textlength(text, font=f) + padx * 2
    d.rounded_rectangle((x, y, x + w, y + h), radius=r, fill=fill)
    d.text((x + padx, y + h / 2), text, font=f, fill=fg, anchor="lm")
    return x + w

# ---------- explorer ----------
bg, ink, ink2, teal = (13, 26, 32), (228, 238, 240), (150, 178, 186), (79, 192, 200)
plans = [("UDF", (143, 158, 240)), ("Urban Development", (79, 192, 200)), ("Social", (224, 143, 206)),
         ("Transport", (240, 166, 74)), ("Environment", (116, 196, 119)), ("Landscape", (185, 204, 92))]
img = Image.new("RGB", (W * SS, H * SS), bg)
d = ImageDraw.Draw(img, "RGBA")
# flow motif on the right: issues (left stubs) -> themes
lx, rx = 850, 1120
lefts = [(70 + i * 47, 10 + (i * 7) % 18) for i in range(11)]
rights = []
y = 82
for k, (_, col) in enumerate(plans):
    h = 52 + (k % 3) * 14
    rights.append((y, h, col)); y += h + 14
off = [r[0] for r in rights]
for i, (ly, th) in enumerate(lefts):
    k = (i * 5) % len(rights)
    ry, rh, col = rights[k]
    band(d, lx + 10, ly, rx, off[k], th, col + (110,))
    off[k] = min(off[k] + th, ry + rh - th)
    d.rectangle(((lx) * SS, ly * SS, (lx + 10) * SS, (ly + th) * SS), fill=(178, 198, 203, 255))
for ry, rh, col in rights:
    d.rectangle((rx * SS, ry * SS, (rx + 12) * SS, (ry + rh) * SS), fill=col + (255,))
# fade the motif under the text
grad = Image.new("L", (W * SS, 1))
for x in range(W * SS):
    grad.putpixel((x, 0), int(255 * max(0, min(1, (x / SS - 760) / 200))))
img = Image.composite(img, Image.new("RGB", img.size, bg), grad.resize(img.size))
img = img.resize((W, H), Image.LANCZOS)
d = ImageDraw.Draw(img, "RGBA")
d.text((72, 92), "VALIDATION WORKSHOP · HOUSING DEVELOPMENT CORPORATION", font=font(SB, 21), fill=teal)
d.text((70, 136), "Hulhumalé", font=font(B, 84), fill=ink)
d.text((70, 228), "Master Plan Validation", font=font(B, 66), fill=ink)
d.text((72, 360), "148 issues traced to the vision, objectives and", font=font(R, 31), fill=ink2)
d.text((72, 400), "actions of six plans, quoted from the drafts.", font=font(R, 31), fill=ink2)
x = 72; f = font(SB, 19)
for name, col in plans:
    x = chip(d, x, 500, name, col, bg, f, padx=13, h=36, r=18) + 9
img.save(os.path.join(OUT, "og.png"), optimize=True)

# ---------- cards ----------
band_c, ink, ink2, gold = (28, 38, 84), (238, 240, 255), (184, 190, 226), (232, 163, 23)
img = Image.new("RGB", (W, H), band_c)
d = ImageDraw.Draw(img, "RGBA")
# stacked card mock on the right
for i, (dx, dy, a) in enumerate([(36, -26, 70), (18, -13, 140), (0, 0, 255)]):
    x0, y0 = 760 + dx, 120 + dy
    d.rounded_rectangle((x0, y0, x0 + 360, y0 + 400), radius=18, fill=(255, 255, 255, a))
cx, cy = 760, 120
d.rounded_rectangle((cx, cy, cx + 360, cy + 10), radius=5, fill=(47, 125, 50))
d.text((cx + 26, cy + 34), "Environment · Appendix G", font=font(SB, 17), fill=(115, 120, 145))
d.text((cx + 26, cy + 62), "Urban drainage, flooding,", font=font(B, 25), fill=(21, 26, 51))
d.text((cx + 26, cy + 94), "and water management", font=font(B, 25), fill=(21, 26, 51))
for k in range(3):
    d.rounded_rectangle((cx + 26, cy + 146 + k * 40, cx + 334 - k * 40, cy + 174 + k * 40), radius=6, fill=(238, 240, 246))
rates = [("Yes", (43, 122, 75)), ("Partly", (192, 129, 0)), ("No", (184, 58, 46)), ("Not sure", (124, 129, 150))]
x = cx + 26; f = font(SB, 16)
for name, col in rates:
    w = d.textlength(name, font=f) + 22
    d.rounded_rectangle((x, cy + 300, x + w, cy + 338), radius=8, outline=col, width=2, fill=(col + (40,)) if name == "Partly" else None)
    d.text((x + w / 2, cy + 319), name, font=f, fill=col, anchor="mm"); x += w + 8
d.text((72, 92), "HULHUMALÉ MASTERPLANS · VALIDATION WORKSHOP", font=font(SB, 21), fill=gold)
d.text((70, 132), "Validation", font=font(B, 96), fill=ink)
d.text((70, 236), "Cards", font=font(B, 96), fill=ink)
d.text((72, 372), "Does each plan respond to what was raised?", font=font(R, 30), fill=ink2)
d.text((72, 412), "Rate it card by card, with live results.", font=font(R, 30), fill=ink2)
img.save(os.path.join(OUT, "og-cards.png"), optimize=True)
print("ok")
