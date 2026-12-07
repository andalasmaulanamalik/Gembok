"""Gambar ikon aplikasi Gembok: gembok kuningan di atas biru tua (gaya "Brankas").

Menghasilkan:
  icon.png                      1024 px, ikon penuh (latar + gembok)
  android-icon-background.png   1024 px, latar biru tua dengan gradasi halus
  android-icon-foreground.png   1024 px, gembok saja (transparan), di dalam safe zone adaptive icon
  android-icon-monochrome.png   1024 px, siluet putih untuk ikon bertema Android 13+
  splash-icon.png               1024 px, gembok saja (transparan)
"""
import math
import sys
from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[1]
SIZE = 1024
SS = 4  # supersampling untuk tepi halus
NAVY_IN = (32, 51, 84)
NAVY_OUT = (15, 27, 45)
BRASS_TOP = (240, 186, 66)
BRASS_BOTTOM = (214, 148, 28)
STEEL = (214, 221, 232)
STEEL_SHADE = (168, 179, 196)
KEYHOLE = (22, 36, 61)


def background():
    """Gradasi radial biru tua: sedikit lebih terang di tengah atas."""
    im = Image.new('RGB', (SIZE, SIZE))
    px = im.load()
    cx, cy = SIZE * 0.5, SIZE * 0.38
    maxd = math.hypot(SIZE, SIZE) * 0.62
    for y in range(SIZE):
        for x in range(SIZE):
            t = min(1.0, math.hypot(x - cx, y - cy) / maxd)
            t = t * t * (3 - 2 * t)
            px[x, y] = tuple(round(NAVY_IN[i] + (NAVY_OUT[i] - NAVY_IN[i]) * t) for i in range(3))
    return im


def lock_layers(scale, mono=False):
    """Kembalikan gambar RGBA gembok berukuran SIZE (digambar 4x lalu diperkecil)."""
    S = SIZE * SS
    k = scale * SS
    cx = S / 2
    # Geometri dalam satuan kanvas 1024 (sebelum skala), dipusatkan secara vertikal.
    body_w, body_h, body_r = 430, 340, 78
    shackle_r_out, shackle_w = 168, 68
    leg_len = 70  # kaki shackle masuk ke badan
    total_h = shackle_r_out + leg_len + body_h - 20
    top = (SIZE - total_h) / 2 + 6  # sedikit turun agar seimbang secara visual

    def U(v):
        return v * k

    arc_cy = top + shackle_r_out  # pusat busur
    body_top = arc_cy + leg_len - 20
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    ox = cx - U(SIZE / 2)  # offset agar pusat horizontal tetap di tengah
    def X(v):
        return ox + U(v)

    def Y(v):
        return (S - U(SIZE)) / 2 + U(v)

    steel = (255, 255, 255, 255) if mono else STEEL + (255,)
    # Shackle: busur tebal + dua kaki.
    r_out, r_in = shackle_r_out, shackle_r_out - shackle_w
    c = SIZE / 2
    d.pieslice([X(c - r_out), Y(arc_cy - r_out), X(c + r_out), Y(arc_cy + r_out)], 180, 360, fill=steel)
    d.rectangle([X(c - r_out), Y(arc_cy), X(c - r_in), Y(body_top + 40)], fill=steel)
    d.rectangle([X(c + r_in), Y(arc_cy), X(c + r_out), Y(body_top + 40)], fill=steel)
    # Lubangi bagian dalam busur.
    d.pieslice([X(c - r_in), Y(arc_cy - r_in), X(c + r_in), Y(arc_cy + r_in)], 180, 360, fill=(0, 0, 0, 0))
    d.rectangle([X(c - r_in + 1), Y(arc_cy - 1), X(c + r_in - 1), Y(body_top + 40)], fill=(0, 0, 0, 0))
    # Badan gembok dengan gradasi kuningan (atau putih untuk monokrom).
    bx0, by0 = c - body_w / 2, body_top
    bx1, by1 = c + body_w / 2, body_top + body_h
    mask = Image.new('L', (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([X(bx0), Y(by0), X(bx1), Y(by1)], radius=U(body_r), fill=255)
    if mono:
        fill = Image.new('RGBA', (S, S), (255, 255, 255, 255))
    else:
        fill = Image.new('RGBA', (S, S))
        fd = ImageDraw.Draw(fill)
        y0, y1 = int(Y(by0)), int(Y(by1))
        for yy in range(y0, y1 + 1):
            t = (yy - y0) / max(1, y1 - y0)
            col = tuple(round(BRASS_TOP[i] + (BRASS_BOTTOM[i] - BRASS_TOP[i]) * t) for i in range(3))
            fd.line([(0, yy), (S, yy)], fill=col + (255,))
    im.paste(fill, (0, 0), mask)

    # Lubang kunci: lingkaran + kaki meruncing.
    kc_y = by0 + body_h * 0.44
    kr = 46
    hole = Image.new('L', (S, S), 0)
    hd = ImageDraw.Draw(hole)
    hd.ellipse([X(c - kr), Y(kc_y - kr), X(c + kr), Y(kc_y + kr)], fill=255)
    hd.polygon(
        [(X(c - 22), Y(kc_y + 10)), (X(c + 22), Y(kc_y + 10)), (X(c + 32), Y(kc_y + 128)), (X(c - 32), Y(kc_y + 128))],
        fill=255,
    )
    if mono:
        # Monokrom: lubang kunci dibuat transparan (siluet).
        alpha = im.getchannel('A')
        alpha.paste(0, (0, 0), hole)
        im.putalpha(alpha)
    else:
        im.paste(Image.new('RGBA', (S, S), KEYHOLE + (255,)), (0, 0), hole)
        # Kilau tipis di tepi atas badan.
        gloss = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        gm = Image.new('L', (S, S), 0)
        ImageDraw.Draw(gm).rounded_rectangle(
            [X(bx0 + 26), Y(by0 + 18), X(bx1 - 26), Y(by0 + 44)], radius=U(13), fill=70
        )
        gloss.paste(Image.new('RGBA', (S, S), (255, 245, 220, 255)), (0, 0), gm)
        im = Image.alpha_composite(im, gloss)

    return im.resize((SIZE, SIZE), Image.LANCZOS)


def with_shadow(lock):
    """Bayangan lembut di bawah gembok (untuk ikon penuh di atas latar)."""
    a = lock.getchannel('A').filter(ImageFilter.GaussianBlur(18))
    shadow = Image.new('RGBA', lock.size, (0, 0, 0, 0))
    shadow.putalpha(a.point(lambda v: v * 0.45))
    shifted = Image.new('RGBA', lock.size, (0, 0, 0, 0))
    shifted.paste(shadow, (0, 16))
    return Image.alpha_composite(shifted, lock)


bg = background()
bg.save(f'{OUT}/android-icon-background.png')

# Adaptive icon: konten utama di dalam lingkaran aman (~66% dari kanvas).
fg = with_shadow(lock_layers(scale=0.56))
fg.save(f'{OUT}/android-icon-foreground.png')

mono = lock_layers(scale=0.56, mono=True)
mono.save(f'{OUT}/android-icon-monochrome.png')

# Ikon penuh (legacy / pratinjau): gembok sedikit lebih besar.
full = bg.convert('RGBA')
full = Image.alpha_composite(full, with_shadow(lock_layers(scale=0.8)))
full.convert('RGB').save(f'{OUT}/icon.png')

lock_layers(scale=0.62).save(f'{OUT}/splash-icon.png')
print('ok')
