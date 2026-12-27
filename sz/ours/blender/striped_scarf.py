"""striped_scarf.py: what the knitted scarf hangs on or is worn round: a hall rail (oak back board, a brass bar on two brackets, screws) and a turned wooden shop bust (neck, shoulders, foot). The scarf
itself bends to its place: the module computes it. Output striped_scarf_mesh.js; module lib/en/props/striped_scarf.js."""
import math
import sys
from pathlib import Path

import shapes as S
import ward_parts as P

OUT = Path(sys.argv[-1])
S.reset()
BAR_Y, BAR_Z, BAR_R = .985, .070, .0105   # the bar the scarf is folded over

# ── the hall rail; its back is the wall, z = 0 ──
S.node("rail", (0, BAR_Y, 0))
with S.part(name="back board", longest=.03):
    S.plate(P.rounded(.170, .036, .014, 0, 6), [], .016, (0, BAR_Y + .004, 0), "rail", "oak", .004)
for i, x in enumerate((-.143, .143)):
    with S.part(name=f"rosette {i + 1}", longest=.02):
        S.lathe([(0, 0), (.019, 0), (.020, .003), (.013, .006), (.010, .008), (0, .009)], (x, BAR_Y, .016), "rail", "brass", "Z", 48)
    with S.part(name=f"bracket {i + 1}", longest=.015):
        P.sweep([(x, BAR_Y, .020), (x, BAR_Y, BAR_Z)], .0065, "rail", "brass", 32)
        S.lathe([(0, -.014), (.0115, -.013), (.0140, -.006), (.0145, .006), (.0110, .012), (0, .016)], (x, BAR_Y, BAR_Z), "rail", "brass", "X", 48) if i else S.lathe([(0, -.016), (.0110, -.012), (.0145, -.006), (.0140, .006), (.0115, .013), (0, .014)], (x, BAR_Y, BAR_Z), "rail", "brass", "X", 48)
    P.screw((x + (.019 if i else -.019), BAR_Y + .019, .0162), .0036, "rail", "brass", "Z", 35 * i + 20)
with S.part(name="bar", longest=.02):
    S.cyl(BAR_R, .286, (0, BAR_Y, BAR_Z), "rail", "brass", "X", 64, .0005)

# ── the bust: a turned neck and shoulders of pale wood on a foot; the neck's middle is at y = .82, its radius .058 ──
S.node("form", (0, 0, 0))


def turned(name, profile, mat, sx=1.0, sz=1.0, at=(0, 0, 0), seg=72):
    """a lathed section with an oval plan"""
    rings = [[(at[0] + r * sx * math.cos(2 * math.pi * i / seg), at[1] + y, at[2] + r * sz * math.sin(2 * math.pi * i / seg)) for i in range(seg)] for r, y in profile]
    with S.part(name=name, longest=.03):
        P.shell(rings, "form", mat)


turned("foot", [(.100, 0), (.108, .006), (.106, .020), (.080, .030), (.040, .040), (.022, .060)], "walnut")
turned("stem", [(.021, .055), (.017, .120), (.024, .200), (.015, .280), (.022, .450)], "walnut")
turned("shoulders", [(.090, .440), (.115, .460), (.118, .560), (.150, .640), (.195, .685), (.200, .710), (.170, .735), (.110, .760), (.070, .770), (.050, .775)], "beech", 1.0, .62)
turned("neck", [(.062, .760), (.056, .785), (.053, .820), (.054, .870), (.050, .878)], "beech")
turned("neck top", [(.052, .875), (.056, .880), (.050, .892), (.018, .898), (.012, .910), (.022, .920), (.018, .932), (.004, .938)], "walnut")
S.write(str(OUT / "striped_scarf_mesh.js"), longest=.03)
