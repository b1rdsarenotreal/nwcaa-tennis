"""Draws the NWCAA conference logos without a picked logo (img/conf/*.svg):
a slanted badge in the conference's colors with its abbreviation, the
letters as paths from Big Shoulders Display 800 (npm @fontsource/big-shoulders-display;
pass the folder holding big-shoulders-display-latin-800-normal.woff).

python3 tools/nwcaa_conf_logos.py FONT_DIR"""
import sys, pathlib
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

FONT = TTFont(pathlib.Path(sys.argv[1]) / 'big-shoulders-display-latin-800-normal.woff')
OUT = pathlib.Path(__file__).resolve().parent.parent / 'img' / 'conf'
CONFS = {  # file: (abbr, color, second color)
    'big12': ('B12', '#C8102E', '#FFFFFF'), 'sec': ('SEC', '#0B2240', '#C99700'), 'acc': ('ACC', '#013CA6', '#FFFFFF'),
    'bigeast': ('BE', '#C4003E', '#FFFFFF'), 'nec': ('NEC', '#2E7D32', '#FFFFFF'), 'cusa': ('C-USA', '#6B2C91', '#FFFFFF'),
}

def text(s, size):
    gs = FONT.getGlyphSet(); cmap = FONT.getBestCmap(); upm = FONT['head'].unitsPerEm
    out, x = [], 0.0
    for ch in s:
        g = cmap[ord(ch)]; pen = SVGPathPen(gs)
        gs[g].draw(TransformPen(pen, (size / upm, 0, 0, -size / upm, x, 0)))
        out.append(pen.getCommands()); x += gs[g].width * size / upm + size * 0.03
    return ' '.join(out), x - size * 0.03

OUT.mkdir(parents=True, exist_ok=True)
for f, (abbr, c1, c2) in CONFS.items():
    size = 54 if len(abbr) <= 3 else 40
    d, w = text(abbr, size)
    tx, ty = 50 - w / 2, 50 + size * 0.36
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
<path d="M18 8h70l-6 84H12z" fill="{c1}"/><path d="M22 14h60l-5 72H17z" fill="none" stroke="{c2}" stroke-width="3" opacity=".9"/>
<path fill="{c2}" transform="translate({tx:.2f} {ty:.2f}) skewX(-6)" d="{d}"/>
</svg>
'''
    (OUT / f'{f}.svg').write_text(svg)
print('drew', len(CONFS))
