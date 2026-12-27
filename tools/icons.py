"""Draws the app icon: a nutrition label cut down to its rules, the thick one in green, with a barcode below."""
import os
from PIL import Image, ImageDraw
os.chdir(os.path.dirname(os.path.abspath(__file__)) + '/../app'); os.makedirs('icons', exist_ok=True)
def draw(size, inset):
    s = 1024; im = Image.new('RGB', (s, s), '#0f6b46'); d = ImageDraw.Draw(im); a = int(s * inset); b = s - a; w = b - a
    d.rounded_rectangle((a, a, b, b), radius=int(w * .07), fill='#ffffff'); x0, x1 = a + w * .12, b - w * .12
    y = a + w * .13; d.rectangle((x0, y, x0 + w * .5, y + w * .10), fill='#121614')
    y += w * .17; d.rectangle((x0, y, x1, y + w * .085), fill='#0f6b46')
    y += w * .15; d.rectangle((x0, y, x1, y + w * .03), fill='#121614')
    y += w * .10; bars = [3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 1, 2, 1, 2, 3]; unit = (x1 - x0) / (sum(bars) + len(bars) - 1); x = x0
    for n in bars: d.rectangle((x, y, x + n * unit - 1, b - w * .13), fill='#121614'); x += (n + 1) * unit
    return im.resize((size, size), Image.LANCZOS)
draw(180, .13).save('icons/apple-touch-icon.png'); draw(192, .13).save('icons/icon-192.png'); draw(512, .13).save('icons/icon-512.png'); draw(512, .2).save('icons/icon-maskable.png')
