"""Extract the outlines used by the 3D letters from League Gothic (SIL OFL 1.1).

  pip install fonttools
  python scripts/hero/make-glyphs.py LeagueGothic[wdth].ttf src/components/hero/glyphs.json
"""
import json
import sys
from fontTools.pens.basePen import BasePen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

font = instantiateVariableFont(TTFont(sys.argv[1]), {"wdth": 92})
glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
_bounds = BoundsPen(glyphs)
glyphs[cmap[ord("I")]].draw(_bounds)
cap = _bounds.bounds[3]


class Pen(BasePen):
    """Flat command list, scaled so the cap height is 1."""

    def __init__(self):
        super().__init__(glyphs)
        self.d = []

    def add(self, op, *pts):
        self.d.append([op, *(round(v / cap, 5) for p in pts for v in p)])

    def _moveTo(self, p): self.add("M", p)
    def _lineTo(self, p): self.add("L", p)
    def _qCurveToOne(self, c, p): self.add("Q", c, p)
    def _curveToOne(self, a, b, p): self.add("C", a, b, p)
    def _closePath(self): self.d.append(["Z"])


out = {}
for ch in "PORTFLI":
    pen = Pen()
    glyphs[cmap[ord(ch)]].draw(pen)
    bounds = BoundsPen(glyphs)
    glyphs[cmap[ord(ch)]].draw(bounds)
    out[ch] = {"left": round(bounds.bounds[0] / cap, 5), "right": round(bounds.bounds[2] / cap, 5), "path": pen.d}
json.dump(out, open(sys.argv[2], "w"), separators=(",", ":"))
