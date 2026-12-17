"""Gera os ícones do app (placa amarela com seta preta e W). Uso: python3 scripts/make-icons.py"""
from PIL import Image, ImageDraw, ImageFont
import os
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'icons')
AMARELO, PRETO = (246, 192, 0), (17, 20, 24)

def icone(tam, margem):
    s = 4  # desenha grande e reduz (borda lisa)
    T = tam * s
    im = Image.new('RGBA', (T, T), AMARELO if margem else (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    m = int(T * margem)
    if not margem:
        d.rounded_rectangle([0, 0, T - 1, T - 1], radius=int(T * .18), fill=AMARELO)
    # placa: seta apontando para a direita, com borda
    x0, y0, x1, y1 = m + T * .10, m + T * .28, T - m - T * .06, T - m - T * .28
    ponta = x1 - (y1 - y0) * .45
    d.polygon([(x0, y0), (ponta, y0), (x1, (y0 + y1) / 2), (ponta, y1), (x0, y1)], fill=PRETO)
    b = T * .025
    d.polygon([(x0 + b, y0 + b), (ponta - b * .4, y0 + b), (x1 - b * 1.8, (y0 + y1) / 2), (ponta - b * .4, y1 - b), (x0 + b, y1 - b)], fill=AMARELO)
    try:
        f = ImageFont.truetype('DejaVuSans-Bold.ttf', int((y1 - y0) * .62))
    except OSError:
        f = ImageFont.load_default()
    d.text(((x0 + ponta) / 2, (y0 + y1) / 2), 'W', font=f, fill=PRETO, anchor='mm')
    return im.resize((tam, tam), Image.LANCZOS)

os.makedirs(OUT, exist_ok=True)
icone(192, 0).save(os.path.join(OUT, 'icon-192.png'))
icone(512, 0).save(os.path.join(OUT, 'icon-512.png'))
icone(512, .1).save(os.path.join(OUT, 'icon-maskable-512.png'))
print('ícones ok')
